// Plan Limits Management Utility
// This file provides functions to check and enforce plan limits

import { getSupabaseClient } from "./supabase"

// Plan limit keys
export type PlanLimitKey = 
  | 'max_members'
  | 'max_workspaces'
  | 'max_storage_mb'
  | 'max_tasks_per_workspace'
  | 'max_file_size_mb'
  | 'advanced_analytics'
  | 'priority_support'
  | 'custom_branding'
  | 'api_access'

// Default limits (fallback if database is not set up)
export const DEFAULT_PLAN_LIMITS: Record<string, Record<PlanLimitKey, number>> = {
  free: {
    max_members: 5,
    max_workspaces: 3,
    max_storage_mb: 100,
    max_tasks_per_workspace: 50,
    max_file_size_mb: 5,
    advanced_analytics: 0,
    priority_support: 0,
    custom_branding: 0,
    api_access: 0,
  },
  pro: {
    max_members: -1, // -1 = unlimited
    max_workspaces: -1,
    max_storage_mb: 10240, // 10GB
    max_tasks_per_workspace: -1,
    max_file_size_mb: 50,
    advanced_analytics: 1,
    priority_support: 1,
    custom_branding: 0,
    api_access: 1,
  },
  enterprise: {
    max_members: -1,
    max_workspaces: -1,
    max_storage_mb: -1,
    max_tasks_per_workspace: -1,
    max_file_size_mb: 100,
    advanced_analytics: 1,
    priority_support: 1,
    custom_branding: 1,
    api_access: 1,
  },
}

// Get the current plan for an organization
export async function getOrgPlan(orgId: string): Promise<string> {
  const supabase = getSupabaseClient()
  const { data } = await supabase
    .from('orgs' as any)
    .select('plan')
    .eq('id', orgId)
    .single()
  
  return (data as any)?.plan || 'free'
}

// Get all limits for a plan
export async function getPlanLimits(planId: string): Promise<Record<string, number>> {
  const supabase = getSupabaseClient()
  
  try {
    const { data, error } = await supabase
      .from('plan_limits')
      .select('limit_key, limit_value')
      .eq('plan_id', planId)
    
    if (error || !data || data.length === 0) {
      // Return default limits
      return DEFAULT_PLAN_LIMITS[planId] || DEFAULT_PLAN_LIMITS.free
    }
    
    const limits: Record<string, number> = {}
    data.forEach((row: any) => {
      limits[row.limit_key] = row.limit_value
    })
    return limits
  } catch {
    return DEFAULT_PLAN_LIMITS[planId] || DEFAULT_PLAN_LIMITS.free
  }
}

// Get current usage for an organization
export async function getOrgUsage(orgId: string): Promise<{
  memberCount: number
  workspaceCount: number
  storageUsedMb: number
  taskCount: number
}> {
  const supabase = getSupabaseClient()
  
  // Always count from source tables for accuracy
  try {
    // First get all workspace IDs for this org
    const { data: workspaceData } = await supabase
      .from('workspaces')
      .select('id')
      .eq('org_id', orgId)
      .eq('is_personal' as any, false as any)
    
    const workspaceIds = (workspaceData || []).map((w: any) => w.id)
    
    // Count members and workspaces (exclude personal workspaces from plan quota)
    const [members, workspaces] = await Promise.all([
      supabase.from('org_members').select('id', { count: 'exact' }).eq('org_id', orgId),
      supabase.from('workspaces').select('id', { count: 'exact' }).eq('org_id', orgId).eq('is_personal' as any, false as any),
    ])
    
    // Count tasks across all workspaces in this org
    let taskCount = 0
    let storageUsedMb = 0
    
    if (workspaceIds.length > 0) {
      // Count tasks
      const { count } = await supabase
        .from('tasks')
        .select('id', { count: 'exact' })
        .in('workspace_id', workspaceIds)
      taskCount = count || 0
      
      // Get all task IDs for storage calculation
      const { data: taskData } = await supabase
        .from('tasks')
        .select('id')
        .in('workspace_id', workspaceIds)
      
      const taskIds = (taskData || []).map((t: any) => t.id)
      
      // Calculate storage from attachments
      if (taskIds.length > 0) {
        const { data: attachments } = await supabase
          .from('task_attachments')
          .select('file_size')
          .in('task_id', taskIds)
        
        const totalBytes = (attachments || []).reduce((sum: number, att: any) => sum + (att.file_size || 0), 0)
        storageUsedMb = totalBytes / (1024 * 1024) // Convert to MB
      }
    }
  
    return {
      memberCount: members.count || 0,
      workspaceCount: workspaces.count || 0,
      storageUsedMb: Math.round(storageUsedMb * 100) / 100, // Round to 2 decimal places
      taskCount: taskCount,
    }
  } catch {
    return {
      memberCount: 0,
      workspaceCount: 0,
      storageUsedMb: 0,
      taskCount: 0,
    }
  }
}

// Check if an action is allowed based on plan limits
export async function checkPlanLimit(
  orgId: string,
  limitKey: PlanLimitKey
): Promise<{
  allowed: boolean
  currentValue: number
  maxValue: number
  message: string
}> {
  const plan = await getOrgPlan(orgId)
  const limits = await getPlanLimits(plan)
  const usage = await getOrgUsage(orgId)
  
  const maxValue = limits[limitKey] ?? -1
  
  // -1 means unlimited
  if (maxValue === -1) {
    return {
      allowed: true,
      currentValue: 0,
      maxValue: -1,
      message: 'Unlimited',
    }
  }
  
  // Get current value based on limit key
  let currentValue = 0
  switch (limitKey) {
    case 'max_members':
      currentValue = usage.memberCount
      break
    case 'max_workspaces':
      currentValue = usage.workspaceCount
      break
    case 'max_storage_mb':
      currentValue = usage.storageUsedMb
      break
    case 'max_tasks_per_workspace':
      currentValue = usage.taskCount
      break
    default:
      // For feature flags (0 = disabled, 1 = enabled)
      return {
        allowed: maxValue === 1,
        currentValue: 0,
        maxValue,
        message: maxValue === 1 ? 'Feature enabled' : 'Upgrade to access this feature',
      }
  }
  
  const allowed = currentValue < maxValue
  
  return {
    allowed,
    currentValue,
    maxValue,
    message: allowed 
      ? `${currentValue}/${maxValue} used`
      : `Limit reached: ${currentValue}/${maxValue}. Upgrade your plan for more.`,
  }
}

// Check if user can add a member
export async function canAddMember(orgId: string): Promise<boolean> {
  const result = await checkPlanLimit(orgId, 'max_members')
  return result.allowed
}

// Check if user can create a workspace
export async function canCreateWorkspace(orgId: string): Promise<boolean> {
  const result = await checkPlanLimit(orgId, 'max_workspaces')
  return result.allowed
}

// Check if a feature is enabled for the plan
export async function isFeatureEnabled(orgId: string, feature: PlanLimitKey): Promise<boolean> {
  const result = await checkPlanLimit(orgId, feature)
  return result.allowed
}

// Get usage summary for billing page
export async function getUsageSummary(orgId: string): Promise<{
  plan: string
  limits: Record<string, number>
  usage: {
    members: { current: number; max: number; percentage: number }
    workspaces: { current: number; max: number; percentage: number }
    storage: { current: number; max: number; percentage: number }
  }
  features: {
    advancedAnalytics: boolean
    prioritySupport: boolean
    customBranding: boolean
    apiAccess: boolean
  }
}> {
  const plan = await getOrgPlan(orgId)
  const limits = await getPlanLimits(plan)
  const usage = await getOrgUsage(orgId)
  
  const calcPercentage = (current: number, max: number) => {
    if (max === -1) return 0 // Unlimited
    if (max === 0) return 100
    return Math.min(100, Math.round((current / max) * 100))
  }
  
  return {
    plan,
    limits,
    usage: {
      members: {
        current: usage.memberCount,
        max: limits.max_members ?? 5,
        percentage: calcPercentage(usage.memberCount, limits.max_members ?? 5),
      },
      workspaces: {
        current: usage.workspaceCount,
        max: limits.max_workspaces ?? 3,
        percentage: calcPercentage(usage.workspaceCount, limits.max_workspaces ?? 3),
      },
      storage: {
        current: usage.storageUsedMb,
        max: limits.max_storage_mb ?? 100,
        percentage: calcPercentage(usage.storageUsedMb, limits.max_storage_mb ?? 100),
      },
    },
    features: {
      advancedAnalytics: (limits.advanced_analytics ?? 0) === 1,
      prioritySupport: (limits.priority_support ?? 0) === 1,
      customBranding: (limits.custom_branding ?? 0) === 1,
      apiAccess: (limits.api_access ?? 0) === 1,
    },
  }
}
