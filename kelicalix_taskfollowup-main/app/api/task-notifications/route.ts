import { NextResponse } from "next/server"
import { createServerSupabaseClientFromHeaders, createServiceRoleClient } from "@/lib/supabase"
import { sendTaskAssignedEmail, sendDueReminderEmail, sendCommentNotificationEmail } from "@/lib/email"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"

// GET /api/task-notifications - Get user's task notifications
export async function GET(request: Request) {
  try {
    // OWASP: Rate limit read endpoints
    const rl = rateLimit(request, { name: 'task-notifications:GET', ...RATE_LIMITS.READ })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const unreadOnly = searchParams.get('unread') === 'true'
    const limit = parseInt(searchParams.get('limit') || '50')

    let query = supabase
      .from('task_notifications')
      .select(`
        *,
        tasks(id, title, workspace_id)
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(limit)

    if (unreadOnly) {
      query = query.eq('read', false)
    }

    const { data, error } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Get unread count
    const { count } = await supabase
      .from('task_notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('read', false)

    return NextResponse.json({ 
      notifications: data,
      unreadCount: count || 0
    })
  } catch (e: any) {
    console.error('task-notifications GET error:', e)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

// PATCH /api/task-notifications - Mark notifications as read
export async function PATCH(request: Request) {
  try {
    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { notificationIds, markAllRead } = body

    if (markAllRead) {
      const { error } = await supabase
        .from('task_notifications')
        .update({ read: true })
        .eq('user_id', user.id)
        .eq('read', false)

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
    } else if (notificationIds && Array.isArray(notificationIds)) {
      const { error } = await supabase
        .from('task_notifications')
        .update({ read: true })
        .eq('user_id', user.id)
        .in('id', notificationIds)

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
    }

    return NextResponse.json({ success: true })
  } catch (e: any) {
    console.error('task-notifications PATCH error:', e)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

// POST /api/task-notifications - Create a notification (internal use)
export async function POST(request: Request) {
  try {
    const serviceClient = createServiceRoleClient()
    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { userId, taskId, type, title, message, sendEmail = true } = body

    if (!userId || !taskId || !type || !title) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Create notification
    const { data: notification, error } = await serviceClient
      .from('task_notifications')
      .insert({
        user_id: userId,
        task_id: taskId,
        type,
        title,
        message,
        email_sent: false,
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Send email if enabled
    if (sendEmail) {
      // Get user's notification preferences
      const { data: prefs } = await serviceClient
        .from('notification_preferences')
        .select('*')
        .eq('user_id', userId)
        .single()

      // Get user's email
      const { data: profile } = await serviceClient
        .from('user_profiles')
        .select('email, full_name')
        .eq('id', userId)
        .single()

      // Get task details
      const { data: task } = await serviceClient
        .from('tasks')
        .select(`
          title,
          due_date,
          workspace_id,
          workspaces(name)
        `)
        .eq('id', taskId)
        .single()

      if (profile?.email && task) {
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://task-flow-beta-v0-bc58.vercel.app'
        const taskUrl = `${baseUrl}/workspace/${task.workspace_id}?task=${taskId}`
        const workspaceName = (task.workspaces as any)?.name || 'Workspace'

        // Check preferences and send appropriate email
        if (type === 'assigned' && (prefs?.email_task_assigned !== false)) {
          // Get assigner name
          const { data: assigner } = await serviceClient
            .from('user_profiles')
            .select('full_name, username')
            .eq('id', user.id)
            .single()

          await sendTaskAssignedEmail(profile.email, {
            taskTitle: task.title,
            taskUrl,
            assignerName: assigner?.full_name || assigner?.username || 'Someone',
            workspaceName,
            dueDate: task.due_date ? new Date(task.due_date).toLocaleDateString() : undefined,
          })

          // Mark email as sent
          await serviceClient
            .from('task_notifications')
            .update({ email_sent: true })
            .eq('id', notification.id)
        }

        if (type === 'due_reminder' && (prefs?.email_task_due_soon !== false)) {
          await sendDueReminderEmail(profile.email, {
            taskTitle: task.title,
            taskUrl,
            dueDate: task.due_date ? new Date(task.due_date).toLocaleDateString() : 'Soon',
            workspaceName,
          })

          await serviceClient
            .from('task_notifications')
            .update({ email_sent: true })
            .eq('id', notification.id)
        }
      }
    }

    return NextResponse.json({ notification })
  } catch (e: any) {
    console.error('task-notifications POST error:', e)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

// Helper function to create assignment notification
export async function createAssignmentNotification(
  taskId: string,
  assigneeId: string,
  assignerId: string
) {
  const serviceClient = createServiceRoleClient()

  // Get task details
  const { data: task } = await serviceClient
    .from('tasks')
    .select('title')
    .eq('id', taskId)
    .single()

  // Get assigner name
  const { data: assigner } = await serviceClient
    .from('user_profiles')
    .select('full_name, username')
    .eq('id', assignerId)
    .single()

  const assignerName = assigner?.full_name || assigner?.username || 'Someone'

  // Create notification
  await serviceClient
    .from('task_notifications')
    .insert({
      user_id: assigneeId,
      task_id: taskId,
      type: 'assigned',
      title: `New task assigned: ${task?.title || 'Untitled'}`,
      message: `${assignerName} assigned you a task`,
    })

  return { success: true }
}
