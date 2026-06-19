import { NextResponse } from "next/server"
import { createServerSupabaseClientFromHeaders, createServiceRoleClient } from "@/lib/supabase"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"
import { createCommentSchema, validateBody } from "@/lib/validation"

// GET - Fetch comments for a task
export async function GET(request: Request) {
  try {
    // OWASP: Rate limit read endpoints
    const rl = rateLimit(request, { name: 'comments:GET', ...RATE_LIMITS.READ })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const url = new URL(request.url)
    const taskId = url.searchParams.get('taskId')

    if (!taskId) {
      return NextResponse.json({ error: "taskId is required" }, { status: 400 })
    }

    const serviceClient = createServiceRoleClient()

    const { data: comments, error } = await serviceClient
      .from('task_comments')
      .select(`
        id,
        task_id,
        user_id,
        content,
        parent_id,
        created_at,
        updated_at,
        user_profiles!task_comments_user_id_fkey(
          id,
          username,
          full_name,
          avatar_url
        )
      `)
      .eq('task_id', taskId)
      .order('created_at', { ascending: true })

    if (error) {
      console.error('Error fetching comments:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ comments })
  } catch (error) {
    console.error("Error fetching comments:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

// POST - Create a new comment
export async function POST(request: Request) {
  try {
    // OWASP: Rate limit write endpoints
    const rl = rateLimit(request, { name: 'comments:POST', ...RATE_LIMITS.WRITE })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    // OWASP: Validate and sanitize comment input
    const parsed = await validateBody(request, createCommentSchema)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }
    const { taskId, content, parentId } = parsed.data

    const serviceClient = createServiceRoleClient()

    // Insert comment
    const { data: comment, error } = await serviceClient
      .from('task_comments')
      .insert({
        task_id: taskId,
        user_id: user.id,
        content: content.trim(),
        parent_id: parentId || null,
      })
      .select(`
        id,
        task_id,
        user_id,
        content,
        parent_id,
        created_at,
        updated_at,
        user_profiles!task_comments_user_id_fkey(
          id,
          username,
          full_name,
          avatar_url
        )
      `)
      .single()

    if (error) {
      console.error('Error creating comment:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Log activity
    const { data: task } = await serviceClient
      .from('tasks')
      .select('workspace_id, workspaces(org_id)')
      .eq('id', taskId)
      .single()

    if (task) {
      await serviceClient.from('activity_log').insert({
        org_id: (task as any).workspaces?.org_id,
        workspace_id: task.workspace_id,
        task_id: taskId,
        user_id: user.id,
        action: 'comment_added',
        entity_type: 'comment',
        entity_id: comment.id,
        metadata: { content: content.substring(0, 100) },
      })
    }

    return NextResponse.json({ comment })
  } catch (error) {
    console.error("Error creating comment:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

// DELETE - Delete a comment
export async function DELETE(request: Request) {
  try {
    // OWASP: Rate limit write endpoints
    const rl = rateLimit(request, { name: 'comments:DELETE', ...RATE_LIMITS.WRITE })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const url = new URL(request.url)
    const commentId = url.searchParams.get('id')

    if (!commentId) {
      return NextResponse.json({ error: "Comment ID is required" }, { status: 400 })
    }

    const serviceClient = createServiceRoleClient()

    // Check ownership
    const { data: comment } = await serviceClient
      .from('task_comments')
      .select('user_id')
      .eq('id', commentId)
      .single()

    if (!comment || comment.user_id !== user.id) {
      return NextResponse.json({ error: "Not authorized to delete this comment" }, { status: 403 })
    }

    const { error } = await serviceClient
      .from('task_comments')
      .delete()
      .eq('id', commentId)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting comment:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
