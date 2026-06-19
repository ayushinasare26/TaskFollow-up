import { NextResponse } from "next/server"
import { createServerSupabaseClientFromHeaders, createServiceRoleClient } from "@/lib/supabase"
import { checkPlanLimit } from "@/lib/plan-limits"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"
import { createTaskSchema, validateBody, sanitizeSearchQuery } from "@/lib/validation"
import { randomUUID } from "crypto"

const isDev = process.env.NODE_ENV !== 'production'

/** Check whether the authenticated user's email matches the configured super-admin. */
function isSuperAdmin(email: string): boolean {
  const superEmail = process.env.SUPER_ADMIN_EMAIL
  return !!superEmail && email === superEmail
}

function addWeeks(date: Date, weeks: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + weeks * 7)
  return next
}

function addMonths(date: Date, months: number): Date {
  const next = new Date(date)
  next.setMonth(next.getMonth() + months)
  return next
}

// Helper: enrich task_assignees with user profiles
async function enrichTasksWithProfiles(supabase: any, tasks: any[]) {
  if (!tasks?.length) return tasks

  // Collect all user IDs
  const userIds = new Set<string>()
  for (const task of tasks) {
    for (const a of task.task_assignees || []) {
      if (a.user_id) userIds.add(a.user_id)
    }
  }
  if (!userIds.size) return tasks

  // Fetch profiles
  const { data: profiles } = await supabase
    .from('user_profiles')
    .select('id, username, full_name, avatar_url')
    .in('id', Array.from(userIds))

  const profileMap = new Map(profiles?.map((p: any) => [p.id, p]) || [])

  // Enrich
  return tasks.map(task => ({
    ...task,
    task_assignees: (task.task_assignees || []).map((a: any) => ({
      ...a,
      user_profiles: profileMap.get(a.user_id) || null
    }))
  }))
}

export async function GET(request: Request) {
  try {
    // OWASP: Rate limit read endpoints
    const rl = rateLimit(request, { name: 'tasks:GET', ...RATE_LIMITS.READ })
    if (rl) return rl

    const { searchParams } = new URL(request.url)
    const workspaceId = searchParams.get("workspaceId")
    const workspaceIds = searchParams.get("workspaceIds") // Support multiple workspace IDs
    const orgId = searchParams.get("orgId")
    const status = searchParams.get("status")
    const my = searchParams.get("my") === '1'
    const rawSearch = searchParams.get("search") // Search query
    // OWASP: Sanitize search input to prevent SQL injection via .ilike()
    const search = rawSearch ? sanitizeSearchQuery(rawSearch) : null

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Determine user college and super-dev
    const email = user.email || ""
    const isSuper = isSuperAdmin(email)
    const { data: up } = await supabase
      .from('user_profiles')
      .select('college_id')
      .eq('id', user.id)
      .maybeSingle()

    let baseSelect = `
        *,
        task_assignees(
          user_id,
          role
        ),
        subtasks(
          id,
          title,
          status,
          priority,
          due_date
        )
      `

    let query = supabase.from("tasks").select(baseSelect)

    // Support single workspaceId or multiple workspaceIds
    if (workspaceId) {
      query = query.eq("workspace_id", workspaceId)
    } else if (workspaceIds) {
      const ids = workspaceIds.split(',').filter(Boolean)
      if (ids.length > 0) {
        query = query.in("workspace_id", ids)
      }
    }

    if (status) {
      query = query.eq("status", status)
    }

    // Search by title or description
    if (search) {
      query = query.or(`title.ilike.%${search}%,description.ilike.%${search}%`)
    }

    if (!isSuper && up?.college_id) {
      query = query.eq('college_id', up.college_id)
    }

    if (!my) {
      const { data, error } = await query.order("created_at", { ascending: false })
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
      // Enrich task_assignees with user profiles
      const enrichedTasks = await enrichTasksWithProfiles(supabase, data || [])
      return NextResponse.json({ tasks: enrichedTasks })
    }

    // my=1: fetch tasks created by me and tasks where I'm an assignee, then merge
    // IMPORTANT: Filter by workspace IDs to ensure org isolation
    
    // Parse workspace IDs filter
    let wsIds = workspaceIds ? workspaceIds.split(',').filter(Boolean) : []
    if (orgId && !workspaceId && wsIds.length === 0) {
      const serviceClient = createServiceRoleClient()
      let canReadOrg = isSuper
      let orgRole = ''

      if (!canReadOrg) {
        const { data: membership, error: memErr } = await serviceClient
          .from('org_members' as any)
          .select('role')
          .eq('user_id' as any, user.id as any)
          .eq('org_id' as any, orgId as any)
          .maybeSingle()
        if (memErr) return NextResponse.json({ error: memErr.message }, { status: 500 })
        orgRole = ((membership as any)?.role || '').toLowerCase()
        canReadOrg = !!membership
      }

      if (!canReadOrg) {
        return NextResponse.json({ tasks: [] })
      }

      if (orgRole === 'owner' || orgRole === 'admin' || isSuper) {
        const { data: orgWorkspaces, error: wsErr } = await serviceClient
          .from('workspaces')
          .select('id')
          .eq('org_id', orgId)
        if (wsErr) return NextResponse.json({ error: wsErr.message }, { status: 500 })
        wsIds = (orgWorkspaces || []).map((ws: any) => ws.id)
      } else {
        const { data: memberWorkspaces, error: wsErr } = await serviceClient
          .from('workspace_members')
          .select('workspace_id, workspaces!inner(org_id)')
          .eq('user_id', user.id)
          .eq('workspaces.org_id', orgId)
        if (wsErr) return NextResponse.json({ error: wsErr.message }, { status: 500 })
        wsIds = (memberWorkspaces || []).map((ws: any) => ws.workspace_id)
      }
    }
    const hasWorkspaceFilter = workspaceId || wsIds.length > 0
    
    // If no workspace filter provided, return empty (prevents cross-org leakage)
    if (!hasWorkspaceFilter && !isSuper) {
      if (isDev) console.log('[TASKS API] my=1 with no workspace filter - returning empty for safety')
      return NextResponse.json({ tasks: [] })
    }
    
    const { data: assRows, error: assErr } = await supabase
      .from('task_assignees')
      .select('task_id')
      .eq('user_id', user.id)

    if (assErr) {
      return NextResponse.json({ error: assErr.message }, { status: 500 })
    }
    const assigneeTaskIds = (assRows || []).map((r: any) => r.task_id)

    // Query A: created_by me
    let qCreated = supabase.from('tasks').select(baseSelect)
    // Apply workspace filter (single or multiple)
    if (workspaceId) {
      qCreated = qCreated.eq('workspace_id', workspaceId)
    } else if (wsIds.length > 0) {
      qCreated = qCreated.in('workspace_id', wsIds)
    }
    if (status) qCreated = qCreated.eq('status', status)
    if (!isSuper && up?.college_id) qCreated = qCreated.eq('college_id', up.college_id)

    const { data: createdTasks, error: createdErr } = await qCreated
      .eq('created_by', user.id)
      .order('created_at', { ascending: false })
    if (createdErr) {
      return NextResponse.json({ error: createdErr.message }, { status: 500 })
    }

    // Query B: assignee tasks (if any)
    let assigneeTasks: any[] = []
    if (assigneeTaskIds.length > 0) {
      let qAss = supabase.from('tasks').select(baseSelect)
      // Apply workspace filter (single or multiple)
      if (workspaceId) {
        qAss = qAss.eq('workspace_id', workspaceId)
      } else if (wsIds.length > 0) {
        qAss = qAss.in('workspace_id', wsIds)
      }
      if (status) qAss = qAss.eq('status', status)
      if (!isSuper && up?.college_id) qAss = qAss.eq('college_id', up.college_id)
      const { data: assTasks, error: assTasksErr } = await qAss.in('id', assigneeTaskIds).order('created_at', { ascending: false })
      if (assTasksErr) {
        return NextResponse.json({ error: assTasksErr.message }, { status: 500 })
      }
      assigneeTasks = assTasks || []
    }

    // Merge and de-dup by id
    const map = new Map<string, any>()
    for (const t of (createdTasks as any[]) || []) map.set(t.id, t)
    for (const t of assigneeTasks) map.set(t.id, t)
    const merged = Array.from(map.values()).sort((a, b) => (a.created_at > b.created_at ? -1 : 1))

    // Enrich task_assignees with user profiles
    const enrichedTasks = await enrichTasksWithProfiles(supabase, merged)
    return NextResponse.json({ tasks: enrichedTasks })
  } catch (error) {
    console.error("Error fetching tasks:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    // OWASP: Rate limit write endpoints
    const rl = rateLimit(request, { name: 'tasks:POST', ...RATE_LIMITS.WRITE })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // OWASP: Validate and sanitize all inputs via Zod schema
    const parsed = await validateBody(request, createTaskSchema)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }
    const taskData = parsed.data

    // Support both camelCase (frontend) and snake_case
    const title = taskData.title
    const description = taskData.description || ''
    const statusIn = taskData.status || 'todo'
    const priority = taskData.priority || 'normal'
    let due_date = taskData.due_date || taskData.dueDate || null
    if (due_date && typeof due_date !== 'string') {
      try { due_date = new Date(due_date).toISOString() } catch { /* ignore */ }
    }
    const workspace_id = taskData.workspace_id || taskData.workspaceId
    const created_by = user.id // enforce creator as auth user
    const is_meeting = typeof taskData.is_meeting !== 'undefined' ? !!taskData.is_meeting : !!taskData.isMeeting
    const meeting_link = taskData.meeting_link || taskData.meetingLink || null
    const isRecurring = typeof taskData.is_recurring !== 'undefined' ? !!taskData.is_recurring : !!taskData.isRecurring
    const recurrenceFrequency = taskData.recurrence_frequency || taskData.recurrenceFrequency || (isRecurring ? 'weekly' : null)
    const recurrenceSeriesId = isRecurring ? randomUUID() : null

    if (!title || !workspace_id) {
      return NextResponse.json({ error: "Title and workspace are required" }, { status: 400 })
    }

    // Enforce same-college using workspace college and JWT email domain (avoid user_profiles to prevent recursion)
    const email = user.email || ""
    const isSuper = isSuperAdmin(email)

    const { data: ws } = await supabase
      .from('workspaces')
      .select('id, college_id, org_id')
      .eq('id', workspace_id)
      .maybeSingle()

    if (!ws) {
      return NextResponse.json({ error: "Workspace not found or not accessible" }, { status: 400 })
    }

    // Check plan limits before creating task
    if ((ws as any).org_id) {
      try {
        const limitCheck = await checkPlanLimit((ws as any).org_id, 'max_tasks_per_workspace')
        if (!limitCheck.allowed) {
          return NextResponse.json({ 
            error: `Task limit reached (${limitCheck.currentValue}/${limitCheck.maxValue}). Please upgrade your plan to create more tasks.`,
            limitExceeded: true
          }, { status: 403 })
        }
      } catch (limitError) {
        console.warn('Could not check plan limits:', limitError)
        // Continue anyway if limit check fails (graceful degradation)
      }
    }

    if (!isSuper) {
      // Compute college by email domain
      let domainCollegeId: string | null = null
      const domain = (email.split('@')[1] || '').toLowerCase()
      if (domain) {
        const { data: col } = await supabase.from('colleges').select('id,email_domain').eq('email_domain', domain).maybeSingle()
        domainCollegeId = col?.id || null
      }
      if (domainCollegeId && ws.college_id && domainCollegeId !== ws.college_id) {
        return NextResponse.json({ error: "Cross-college operation blocked" }, { status: 403 })
      }
    }

    // Get user's college_id for proper RLS
    const { data: userProfile } = await supabase
      .from('user_profiles')
      .select('college_id')
      .eq('id', user.id)
      .maybeSingle()
    
    // Determine college_id: prefer workspace's, then user's
    const taskCollegeId = ws.college_id || userProfile?.college_id || null

    // Insert the task
    const { data: task, error: taskError } = await supabase
      .from("tasks")
      .insert({
        title,
        description,
        status: statusIn,
        priority,
        due_date,
        workspace_id,
        created_by,
        is_meeting,
        meeting_link,
        college_id: taskCollegeId,
        recurrence_series_id: recurrenceSeriesId,
        recurrence_frequency: recurrenceFrequency,
        recurrence_active: isRecurring,
      })
      .select()
      .single()

    if (taskError) {
      return NextResponse.json({
        error: `Task insert failed: ${taskError.message}`,
        debug: {
          workspace_id,
          ws_college_id: ws.college_id,
          email,
          email_domain: (email.split('@')[1] || '').toLowerCase(),
        }
      }, { status: 500 })
    }

    // Add assignees if provided
    const assignees = taskData.assignees || []
    let assigneeData: any[] = []
    if (isDev) console.log('[TASK CREATE] Received assignees:', JSON.stringify(assignees))
    if (assignees.length > 0) {
      // Build assignee data - include college_id for RLS and role for team display
      assigneeData = assignees.map((assignee: any) => {
        // Map frontend roles to database roles
        const frontendRole = typeof assignee === 'string' ? 'member' : (assignee.role || 'member')
        // Database accepts: 'owner', 'assignee', 'reviewer', 'observer'
        // Frontend uses: 'incharge', 'sub-incharge', 'member'
        // We'll store the frontend role directly since the constraint was updated
        let dbRole = 'assignee'
        if (frontendRole === 'incharge') dbRole = 'owner'
        else if (frontendRole === 'sub-incharge') dbRole = 'reviewer'
        else dbRole = 'assignee'
        
        return {
          task_id: task.id,
          user_id: typeof assignee === 'string' ? assignee : (assignee.userId || assignee.user_id || assignee.id),
          role: dbRole,
          college_id: taskCollegeId, // Use same college_id as task
        }
      })
      console.log('[TASK CREATE] Inserting assigneeData:', JSON.stringify(assigneeData))

      try {
        // Use service role client to bypass RLS for assignee insertion
        const serviceClient = createServiceRoleClient()
        const { data: insertedAssignees, error: assigneeError } = await serviceClient.from("task_assignees").insert(assigneeData).select()
        if (isDev) console.log('[TASK CREATE] Insert result:', JSON.stringify(insertedAssignees), 'Error:', assigneeError ? JSON.stringify(assigneeError) : 'none')
        if (assigneeError) console.error('[TASK CREATE] Assignee insert error:', JSON.stringify(assigneeError))

        // Create notifications for assigned users (except the creator)
        // Use correct column names from notifications table schema
        const notificationsToCreate = assigneeData
          .filter((a: any) => a.user_id !== user.id)
          .map((a: any) => ({
            user_id: a.user_id,
            related_task_id: task.id,
            type: 'task_assigned',
            title: `New task assigned: ${title}`,
            message: `You have been assigned to a new task`,
            is_read: false,
          }))

        if (notificationsToCreate.length > 0) {
          const { data: notifData, error: notifError } = await serviceClient.from('notifications').insert(notificationsToCreate).select()
          if (isDev) console.log('[TASK CREATE] Notification insert result:', JSON.stringify(notifData), 'Error:', notifError ? JSON.stringify(notifError) : 'none')
          if (notifError) {
            console.error('[TASK CREATE] Notification insert error:', JSON.stringify(notifError))
          }
        }
      } catch (serviceErr: any) {
        console.error('[TASK CREATE] Service client error:', serviceErr?.message || serviceErr)
      }
    }

    // Add subtasks if provided
    let createdSubtasks: any[] = []
    if (taskData.subtasks && taskData.subtasks.length > 0) {
      const subtaskData = taskData.subtasks.map((subtask: any) => ({
        title: subtask.title,
        description: subtask.description,
        status: subtask.status || "todo",
        priority: subtask.priority,
        due_date: subtask.due_date,
        task_id: task.id,
        created_by: user.id,
      }))

      const { data: insertedSubtasks, error: subtaskError } = await supabase
        .from("subtasks")
        .insert(subtaskData)
        .select()

      if (subtaskError) {
        return NextResponse.json({ error: subtaskError.message }, { status: 500 })
      }
      createdSubtasks = insertedSubtasks || []
    }

    // Generate weekly recurring occurrences for the next 3 months only.
    if (isRecurring && recurrenceSeriesId && due_date) {
      try {
        const serviceClient = createServiceRoleClient()
        const firstDueDate = new Date(due_date)
        const recurrenceEnd = addMonths(firstDueDate, 3)
        const recurringTasksToInsert = []
        for (let due = addWeeks(firstDueDate, 1); due <= recurrenceEnd; due = addWeeks(due, 1)) {
          recurringTasksToInsert.push({
            title,
            description,
            status: 'todo',
            priority,
            due_date: due.toISOString(),
            workspace_id,
            created_by,
            is_meeting,
            meeting_link,
            college_id: taskCollegeId,
            recurrence_series_id: recurrenceSeriesId,
            recurrence_frequency: 'weekly',
            recurrence_active: true,
          })
        }

        if (recurringTasksToInsert.length > 0) {
          const { data: recurringTasks, error: recurringError } = await serviceClient
            .from('tasks')
            .insert(recurringTasksToInsert)
            .select('id')

          if (recurringError) {
            console.error('[TASK CREATE] Recurring task insert error:', recurringError)
          } else if (recurringTasks?.length) {
            if (assigneeData.length > 0) {
              const recurringAssignees = recurringTasks.flatMap((recurringTask: any) =>
                assigneeData.map((assignee: any) => ({
                  ...assignee,
                  task_id: recurringTask.id,
                })),
              )
              const { error: recurringAssigneeError } = await serviceClient
                .from('task_assignees')
                .insert(recurringAssignees)
              if (recurringAssigneeError) console.error('[TASK CREATE] Recurring assignee insert error:', recurringAssigneeError)
            }

            const recurringSubtaskTemplates = taskData.subtasks || []
            if (recurringSubtaskTemplates.length > 0) {
              const recurringSubtasks = recurringTasks.flatMap((recurringTask: any) =>
                recurringSubtaskTemplates.map((subtask: any) => ({
                  title: subtask.title,
                  description: subtask.description,
                  status: subtask.status || 'todo',
                  priority: subtask.priority,
                  due_date: subtask.due_date,
                  task_id: recurringTask.id,
                  created_by: user.id,
                })),
              )
              const { error: recurringSubtaskError } = await serviceClient
                .from('subtasks')
                .insert(recurringSubtasks)
              if (recurringSubtaskError) console.error('[TASK CREATE] Recurring subtask insert error:', recurringSubtaskError)
            }
          }
        }
      } catch (recurrenceError) {
        console.error('[TASK CREATE] Recurrence generation failed:', recurrenceError)
      }
    }

    // Fetch the complete task with assignees and subtasks
    const { data: completeTask, error: fetchError } = await supabase
      .from("tasks")
      .select(`
        *,
        task_assignees(
          user_id,
          role
        ),
        subtasks(
          id,
          title,
          status,
          priority,
          due_date
        )
      `)
      .eq('id', task.id)
      .single()

    if (fetchError) {
      // Return basic task if fetch fails
      return NextResponse.json({ task: { ...task, subtasks: createdSubtasks, task_assignees: [] } })
    }

    // Log activity for task creation
    try {
      const serviceClient = createServiceRoleClient()
      const { data: wsData } = await serviceClient
        .from('workspaces')
        .select('org_id')
        .eq('id', workspace_id)
        .single()
      
      if (wsData?.org_id) {
        await serviceClient.from('activity_log').insert({
          org_id: wsData.org_id,
          workspace_id: workspace_id,
          task_id: task.id,
          user_id: user.id,
          action: 'task_created',
          entity_type: 'task',
          entity_id: task.id,
          metadata: { title: title, priority: priority },
        })
      }
    } catch (activityErr) {
      console.error('[TASK CREATE] Activity log error:', activityErr)
    }

    // Enrich with user profiles
    const enrichedTasks = await enrichTasksWithProfiles(supabase, [completeTask])
    return NextResponse.json({ task: enrichedTasks[0] })
  } catch (error) {
    console.error("Error creating task:", error)
    return NextResponse.json({ error: (error as any)?.message || "Internal Server Error" }, { status: 500 })
  }
}
