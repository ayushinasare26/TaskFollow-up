/**
 * Zod-based input validation schemas for all API endpoints.
 * 
 * OWASP: Validates and sanitizes all user input at the API boundary.
 * - Type checks, length limits, format validation
 * - Rejects unexpected fields via .strict() where appropriate
 * - Strips HTML/script tags from text inputs
 */

import { z } from 'zod'

// ============================================================
// Shared field validators
// ============================================================

/** UUID v4 format */
const uuid = z.string().uuid('Invalid ID format')

/** Safe text: strips control chars, enforces length */
const safeText = (maxLen: number) =>
  z
    .string()
    .max(maxLen, `Must be ${maxLen} characters or fewer`)
    .transform((s) => s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')) // strip control chars

/** Safe name: trimmed, no HTML tags, reasonable length */
const safeName = (maxLen = 200) =>
  safeText(maxLen)
    .transform((s) => s.replace(/<[^>]*>/g, '').trim()) // strip HTML tags

/** Email: lowercase, trimmed, validated */
const safeEmail = z
  .string()
  .email('Invalid email address')
  .max(320, 'Email too long')
  .transform((s) => s.toLowerCase().trim())

/** URL: validated, reasonable length */
const safeUrl = z
  .string()
  .url('Invalid URL')
  .max(2048, 'URL too long')

/** Optional URL */
const optionalUrl = z
  .string()
  .max(2048, 'URL too long')
  .nullable()
  .optional()
  .transform((s) => (s && s.trim() ? s.trim() : null))

// ============================================================
// Onboarding
// ============================================================

export const onboardingSchema = z.object({
  orgName: safeName(100).refine((s) => s.length > 0, 'Organization name is required'),
  domain: z.string().max(253, 'Domain too long').nullable().optional().transform((s) => s ?? ''),
  primaryDomain: z.string().max(253, 'Domain too long').nullable().optional().transform((s) => s ?? ''),
  domainRestrictionEnabled: z.boolean().optional().default(false),
}).strict()

// ============================================================
// Tasks
// ============================================================

const taskAssigneeSchema = z.union([
  z.string().uuid(),
  z.object({
    id: z.string().uuid().optional(),
    userId: z.string().uuid().optional(),
    user_id: z.string().uuid().optional(),
    role: z.enum(['incharge', 'sub-incharge', 'member']).optional().default('member'),
  }),
])

const subtaskSchema = z.object({
  title: safeName(500),
  description: safeText(2000).optional(),
  status: z.enum(['todo', 'in_progress', 'completed']).optional().default('todo'),
  priority: z.enum(['high', 'normal', 'low']).optional(),
  due_date: z.string().datetime({ offset: true }).nullable().optional(),
})

export const createTaskSchema = z.object({
  title: safeName(500).refine((s) => s.length > 0, 'Title is required'),
  description: safeText(5000).optional().default(''),
  status: z.enum(['todo', 'in_progress', 'completed']).optional().default('todo'),
  priority: z.enum(['high', 'normal', 'low']).optional().default('normal'),
  due_date: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  workspace_id: z.string().uuid().optional(),
  workspaceId: z.string().uuid().optional(),
  is_meeting: z.boolean().optional().default(false),
  isMeeting: z.boolean().optional().default(false),
  meeting_link: optionalUrl,
  meetingLink: optionalUrl,
  is_recurring: z.boolean().optional().default(false),
  isRecurring: z.boolean().optional().default(false),
  recurrence_frequency: z.enum(['weekly']).optional(),
  recurrenceFrequency: z.enum(['weekly']).optional(),
  assignees: z.array(taskAssigneeSchema).max(50, 'Too many assignees').optional().default([]),
  subtasks: z.array(subtaskSchema).max(100, 'Too many subtasks').optional().default([]),
}).refine(
  (data) => data.workspace_id || data.workspaceId,
  { message: 'Workspace is required', path: ['workspace_id'] },
)

export const updateTaskSchema = z.object({
  title: safeName(500).optional(),
  description: safeText(5000).optional(),
  status: z.enum(['todo', 'in_progress', 'completed']).optional(),
  priority: z.enum(['high', 'normal', 'low']).optional(),
  due_date: z.string().nullable().optional(),
  progress: z.number().int().min(0).max(100).optional(),
  is_meeting: z.boolean().optional(),
  meeting_link: optionalUrl,
  recurrence_active: z.boolean().optional(),
  recurrenceActive: z.boolean().optional(),
  completed_at: z.string().nullable().optional(),
  assignees: z.array(taskAssigneeSchema).max(50).optional(),
  subtasks: z.array(subtaskSchema).max(100).optional(),
}).strict()

// ============================================================
// Workspaces
// ============================================================

export const createWorkspaceSchema = z.object({
  name: safeName(100).refine((s) => s.length > 0, 'Name is required'),
  color: z.string().max(50, 'Color too long').refine((s) => s.length > 0, 'Color is required'),
  description: safeText(1000).optional(),
  orgId: z.string().uuid().optional(),
}).strict()

export const updateWorkspaceSchema = z.object({
  name: safeName(100).optional(),
  color: z.string().max(50).optional(),
  description: safeText(1000).optional(),
}).strict()

// ============================================================
// Comments
// ============================================================

export const createCommentSchema = z.object({
  taskId: uuid,
  content: safeText(5000).refine((s) => s.trim().length > 0, 'Content is required'),
  parentId: uuid.nullable().optional(),
}).strict()

// ============================================================
// Org Invitations
// ============================================================

export const createInvitationSchema = z.object({
  email: safeEmail,
  role: z.enum(['manager', 'member']).optional().default('member'),
  orgId: uuid,
}).strict()

// ============================================================
// Razorpay
// ============================================================

export const createSubscriptionSchema = z.object({
  orgId: uuid,
  planId: z.string().min(1, 'Plan ID required').max(100),
  couponId: z.string().max(100).nullable().optional(),
  discountAmount: z.number().min(0).nullable().optional(),
}).strict()

export const cancelSubscriptionSchema = z.object({
  orgId: uuid,
}).strict()

// ============================================================
// Org Members
// ============================================================

export const transferOwnershipSchema = z.object({
  orgId: uuid,
  newOwnerId: uuid,
}).strict()

// ============================================================
// Notifications
// ============================================================

export const updateNotificationSchema = z.object({
  is_read: z.boolean().optional(),
}).strict()

// ============================================================
// Meetings
// ============================================================

export const createMeetingSchema = z.object({
  title: safeName(500).refine((s) => s.length > 0, 'Title is required'),
  description: safeText(2000).optional().default(''),
  meeting_link: safeUrl,
  workspace_id: uuid,
  start_time: z.string().datetime({ offset: true }),
  end_time: z.string().datetime({ offset: true }).optional(),
  attendees: z.array(uuid).max(100).optional().default([]),
}).strict()

// ============================================================
// Search query sanitization
// ============================================================

/** Sanitize a search query to prevent SQL injection via Supabase .ilike() */
export function sanitizeSearchQuery(query: string): string {
  // Escape special Postgres LIKE pattern characters
  return query
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_')
    .slice(0, 200) // hard limit on search length
}

// ============================================================
// HTML sanitization for email templates
// ============================================================

/** Escape HTML entities to prevent XSS in email templates */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

// ============================================================
// Validation helper
// ============================================================

/**
 * Parse and validate request body against a Zod schema.
 * Returns { data, error } — if error is set, return it as a 400 response.
 */
export async function validateBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<{ success: true; data: T } | { success: false; error: string }> {
  try {
    const raw = await request.json()
    const result = schema.safeParse(raw)
    if (!result.success) {
      // Return first error message for clarity
      const firstError = result.error.errors[0]
      const path = firstError.path.length > 0 ? `${firstError.path.join('.')}: ` : ''
      return { success: false, error: `${path}${firstError.message}` }
    }
    return { success: true, data: result.data }
  } catch {
    return { success: false, error: 'Invalid JSON body' }
  }
}
