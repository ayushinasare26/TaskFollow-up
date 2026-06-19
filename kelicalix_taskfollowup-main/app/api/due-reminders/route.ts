import { NextResponse } from "next/server"
import { createServiceRoleClient } from "@/lib/supabase"
import { sendDueReminderEmail } from "@/lib/email"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"

// POST /api/due-reminders - Trigger due date reminder check (called by cron job)
// This endpoint should be called periodically (e.g., every hour) to check for tasks due soon
export async function POST(request: Request) {
  try {
    // OWASP: Rate limit cron/webhook endpoints
    const rl = rateLimit(request, { name: 'due-reminders:POST', ...RATE_LIMITS.WEBHOOK })
    if (rl) return rl

    // Verify this is an authorized cron request
    const authHeader = request.headers.get('authorization')
    const cronSecret = process.env.CRON_SECRET
    
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const serviceClient = createServiceRoleClient()
    const now = new Date()
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://task-flow-beta-v0-bc58.vercel.app'

    // Get all users with their notification preferences
    const { data: users } = await serviceClient
      .from('notification_preferences')
      .select('user_id, email_task_due_soon, due_reminder_hours')
      .eq('email_task_due_soon', true)

    if (!users || users.length === 0) {
      return NextResponse.json({ message: "No users with due reminders enabled", sent: 0 })
    }

    let remindersSent = 0

    for (const userPref of users) {
      const reminderHours = userPref.due_reminder_hours || 24
      const reminderTime = new Date(now.getTime() + reminderHours * 60 * 60 * 1000)

      // Get tasks assigned to this user that are due within the reminder window
      // and haven't had a reminder sent yet
      const { data: tasks } = await serviceClient
        .from('tasks')
        .select(`
          id,
          title,
          due_date,
          workspace_id,
          workspaces(name),
          task_assignees!inner(user_id)
        `)
        .eq('task_assignees.user_id', userPref.user_id)
        .neq('status', 'done')
        .not('due_date', 'is', null)
        .gte('due_date', now.toISOString())
        .lte('due_date', reminderTime.toISOString())

      if (!tasks || tasks.length === 0) continue

      // Get user's email
      const { data: profile } = await serviceClient
        .from('user_profiles')
        .select('email')
        .eq('id', userPref.user_id)
        .single()

      if (!profile?.email) continue

      for (const task of tasks) {
        // Check if we already sent a reminder for this task
        const { data: existingNotification } = await serviceClient
          .from('task_notifications')
          .select('id')
          .eq('user_id', userPref.user_id)
          .eq('task_id', task.id)
          .eq('type', 'due_reminder')
          .gte('created_at', new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString())
          .limit(1)

        if (existingNotification && existingNotification.length > 0) {
          continue // Already sent reminder in last 24 hours
        }

        const taskUrl = `${baseUrl}/workspace/${task.workspace_id}?task=${task.id}`
        const workspaceName = (task.workspaces as any)?.name || 'Workspace'
        const dueDate = new Date(task.due_date!).toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        })

        // Send email
        await sendDueReminderEmail(profile.email, {
          taskTitle: task.title,
          taskUrl,
          dueDate,
          workspaceName,
        })

        // Create notification record
        await serviceClient
          .from('task_notifications')
          .insert({
            user_id: userPref.user_id,
            task_id: task.id,
            type: 'due_reminder',
            title: `Task due soon: ${task.title}`,
            message: `Due ${dueDate}`,
            email_sent: true,
          })

        remindersSent++
      }
    }

    return NextResponse.json({ 
      message: "Due reminders processed",
      sent: remindersSent 
    })
  } catch (e: any) {
    console.error('due-reminders POST error:', e)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

// GET /api/due-reminders - Get upcoming due tasks for current user
export async function GET(request: Request) {
  try {
    // OWASP: Rate limit read endpoints
    const rl = rateLimit(request, { name: 'due-reminders:GET', ...RATE_LIMITS.READ })
    if (rl) return rl

    const serviceClient = createServiceRoleClient()
    
    // Get user from auth header
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { data: { user } } = await serviceClient.auth.getUser(authHeader.replace('Bearer ', ''))
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const days = parseInt(searchParams.get('days') || '7')

    const now = new Date()
    const futureDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000)

    // Get tasks due within the specified days
    const { data: tasks, error } = await serviceClient
      .from('tasks')
      .select(`
        id,
        title,
        due_date,
        status,
        priority,
        workspace_id,
        workspaces(name),
        task_assignees!inner(user_id)
      `)
      .eq('task_assignees.user_id', user.id)
      .neq('status', 'done')
      .not('due_date', 'is', null)
      .gte('due_date', now.toISOString())
      .lte('due_date', futureDate.toISOString())
      .order('due_date', { ascending: true })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ tasks: tasks || [] })
  } catch (e: any) {
    console.error('due-reminders GET error:', e)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
