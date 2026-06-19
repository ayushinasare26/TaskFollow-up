import { NextResponse } from "next/server"
import { createServerSupabaseClientFromHeaders, createServiceRoleClient } from "@/lib/supabase"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"
import { updateTaskSchema, validateBody } from "@/lib/validation"

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    // OWASP: Rate limit read endpoints
    const rl = rateLimit(request, { name: 'tasks/id:GET', ...RATE_LIMITS.READ })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const email = user.email || ""
    const isSuper = email === "amritanshsingh2085@gmail.com"
    const { id } = params

    let query = supabase
      .from("tasks")
      .select(`
        *,
        assignees:task_assignees(
          user_profiles(id, username, avatar_url, full_name)
        ),
        subtasks(
          id,
          title,
          status,
          priority,
          due_date
        )
      `)
      .eq("id", id)
    if (!isSuper) {
      const { data: up } = await supabase.from('user_profiles').select('college_id').eq('id', user.id).maybeSingle()
      if (up?.college_id) query = query.eq('college_id', up.college_id)
    }
    const { data, error } = await query.single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ task: data })
  } catch (error) {
    console.error("Error fetching task:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    // OWASP: Rate limit write endpoints
    const rl = rateLimit(request, { name: 'tasks/id:PUT', ...RATE_LIMITS.WRITE })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const { id } = params

    // OWASP: Validate and sanitize update inputs
    const parsed = await validateBody(request, updateTaskSchema)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }
    const updates = parsed.data

    const email = user.email || ""
    const isSuper = email === "amritanshsingh2085@gmail.com"
    const { data: me } = await supabase.from('user_profiles').select('id,college_id').eq('id', user.id).maybeSingle()

    // Load task with workspace and creator for permission checks
    const { data: task, error: taskErr } = await supabase
      .from('tasks')
      .select('id, workspace_id, created_by, college_id, status, progress, priority, title, due_date, recurrence_series_id')
      .eq('id', id)
      .maybeSingle()
    if (taskErr || !task) return NextResponse.json({ error: taskErr?.message || 'Not found' }, { status: 404 })

    // Same-college check
    if (!isSuper && me?.college_id && task.college_id && me.college_id !== task.college_id) {
      return NextResponse.json({ error: 'Forbidden: cross-college' }, { status: 403 })
    }

    // Determine roles: workspace admin or director/deputy in same college
    let isWorkspaceAdmin = false
    if (task.workspace_id) {
      const { data: wm } = await supabase
        .from('workspace_members')
        .select('role')
        .eq('workspace_id', task.workspace_id)
        .eq('user_id', user.id)
        .maybeSingle()
      isWorkspaceAdmin = (wm?.role === 'admin' || wm?.role === 'moderator')
    }
    let isCollegeDirector = false
    if (me?.college_id) {
      const { data: roles } = await supabase
        .from('user_roles')
        .select('roles(name)')
        .eq('user_id', user.id)
        .eq('college_id', me.college_id)
      const names = (roles || []).map((r: any) => r.roles?.name)
      isCollegeDirector = names.includes('director') || names.includes('deputy_director')
    }

    // Is assignee
    const { data: ass } = await supabase
      .from('task_assignees')
      .select('id')
      .eq('task_id', id)
      .eq('user_id', user.id)
      .maybeSingle()
    const isAssignee = !!ass

    // Allowed updates for roles
    const isOwner = task.created_by === user.id
    const canFullEdit = isSuper || isOwner || isWorkspaceAdmin || isCollegeDirector

    if (!canFullEdit) {
      // Assignee can change only status/progress
      const allowed: any = {}
      if (typeof updates.status !== 'undefined') allowed.status = updates.status
      if (typeof updates.progress !== 'undefined') allowed.progress = updates.progress
      const keys = Object.keys(updates)
      const allowedKeys = Object.keys(allowed)
      const requestingOnlyAllowed = keys.every((k) => allowedKeys.includes(k))
      if (!(isAssignee && requestingOnlyAllowed)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
      // Maintain completed_at when status changes
      let finalUpdate = { ...allowed } as any
      if (typeof allowed.status !== 'undefined' && allowed.status !== task.status) {
        if (allowed.status === 'completed') {
          finalUpdate.completed_at = new Date().toISOString()
        } else if (task.status === 'completed') {
          finalUpdate.completed_at = null
        }
      }

      const { data, error } = await supabase
        .from('tasks')
        .update(finalUpdate)
        .eq('id', id)
        .select()
        .single()
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })

      // Emit notification on status/progress change to creator
      try {
        if (task.created_by && task.created_by !== user.id) {
          await supabase.from('notifications').insert({
            title: 'Task updated',
            message: `Status/progress updated`,
            type: 'task_updated',
            user_id: task.created_by,
            related_task_id: id,
            college_id: task.college_id,
          } as any)
        }
      } catch {}
      return NextResponse.json({ task: data })
    }

    // Full edit allowed
    // Maintain completed_at when status changes (full edit)
    let fullUpdate = { ...updates } as any
    if (typeof fullUpdate.recurrenceActive !== 'undefined') {
      fullUpdate.recurrence_active = fullUpdate.recurrenceActive
      delete fullUpdate.recurrenceActive
    }
    if (typeof updates.status !== 'undefined' && updates.status !== task.status) {
      if (updates.status === 'completed') {
        fullUpdate.completed_at = new Date().toISOString()
      } else if (task.status === 'completed') {
        fullUpdate.completed_at = null
      }
    }

    const shouldCancelFutureRecurrences = fullUpdate.recurrence_active === false && task.recurrence_series_id

    const { data, error } = await supabase
      .from('tasks')
      .update(fullUpdate)
      .eq('id', id)
      .select()
      .single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    if (shouldCancelFutureRecurrences) {
      try {
        const serviceClient = createServiceRoleClient()
        const cutoff = task.due_date || new Date().toISOString()
        const { error: deleteFutureError } = await serviceClient
          .from('tasks')
          .delete()
          .eq('recurrence_series_id', task.recurrence_series_id)
          .gt('due_date', cutoff)

        if (deleteFutureError) {
          console.error('[TASK UPDATE] Future recurrence delete error:', deleteFutureError)
          return NextResponse.json({ error: deleteFutureError.message }, { status: 500 })
        }

        await serviceClient
          .from('tasks')
          .update({ recurrence_active: false })
          .eq('recurrence_series_id', task.recurrence_series_id)
          .lte('due_date', cutoff)
      } catch (recurrenceErr: any) {
        console.error('[TASK UPDATE] Recurrence cancellation error:', recurrenceErr)
        return NextResponse.json({ error: recurrenceErr?.message || 'Failed to cancel recurring tasks' }, { status: 500 })
      }
    }

    // Log activity for task update
    try {
      const serviceClient = createServiceRoleClient()
      const { data: wsData } = await serviceClient
        .from('workspaces')
        .select('org_id')
        .eq('id', task.workspace_id)
        .single()
      
      if (wsData?.org_id) {
        // Determine what changed for better activity description
        let action = 'task_updated'
        const metadata: Record<string, any> = {}
        
        if (typeof updates.status !== 'undefined' && updates.status !== task.status) {
          action = updates.status === 'completed' ? 'task_completed' : 'status_changed'
          metadata.from = task.status
          metadata.to = updates.status
        } else if (typeof updates.priority !== 'undefined' && updates.priority !== task.priority) {
          action = 'priority_changed'
          metadata.from = task.priority
          metadata.to = updates.priority
        }
        
        await serviceClient.from('activity_log').insert({
          org_id: wsData.org_id,
          workspace_id: task.workspace_id,
          task_id: id,
          user_id: user.id,
          action: action,
          entity_type: 'task',
          entity_id: id,
          metadata: metadata,
        })
      }
    } catch (activityErr) {
      console.error('[TASK UPDATE] Activity log error:', activityErr)
    }

    return NextResponse.json({ task: data })
  } catch (error) {
    console.error("Error updating task:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    // OWASP: Rate limit write endpoints
    const rl = rateLimit(request, { name: 'tasks/id:DELETE', ...RATE_LIMITS.WRITE })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const { id } = params

    const email = user.email || ""
    const isSuper = email === "amritanshsingh2085@gmail.com"
    const { data: me } = await supabase.from('user_profiles').select('id,college_id').eq('id', user.id).maybeSingle()

    const { data: task, error: taskErr } = await supabase
      .from('tasks')
      .select('id,college_id,workspace_id,created_by')
      .eq('id', id)
      .maybeSingle()
    if (taskErr || !task) return NextResponse.json({ error: taskErr?.message || 'Not found' }, { status: 404 })

    if (!isSuper && me?.college_id && task.college_id && me.college_id !== task.college_id) {
      return NextResponse.json({ error: 'Forbidden: cross-college' }, { status: 403 })
    }

    let isWorkspaceAdmin = false
    if (task.workspace_id) {
      const { data: wm } = await supabase
        .from('workspace_members')
        .select('role')
        .eq('workspace_id', task.workspace_id)
        .eq('user_id', user.id)
        .maybeSingle()
      isWorkspaceAdmin = (wm?.role === 'admin' || wm?.role === 'moderator')
    }
    let isCollegeDirector = false
    if (me?.college_id) {
      const { data: roles } = await supabase
        .from('user_roles')
        .select('roles(name)')
        .eq('user_id', user.id)
        .eq('college_id', me.college_id)
      const names = (roles || []).map((r: any) => r.roles?.name)
      isCollegeDirector = names.includes('director') || names.includes('deputy_director')
    }
    const isOwner = task.created_by === user.id
    const canDelete = isSuper || isOwner || isWorkspaceAdmin || isCollegeDirector
    if (!canDelete) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const { error } = await supabase.from('tasks').delete().eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting task:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
