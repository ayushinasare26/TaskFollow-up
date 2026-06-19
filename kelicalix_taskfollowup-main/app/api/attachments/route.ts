import { NextResponse } from "next/server"
import { createServerSupabaseClientFromHeaders } from "@/lib/supabase"
import { checkPlanLimit } from "@/lib/plan-limits"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"

// Default file size limits (will be overridden by plan limits)
const DEFAULT_MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB for free plan
const ALLOWED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
]

export async function POST(request: Request) {
  try {
    // OWASP: Rate limit file uploads
    const rl = rateLimit(request, { name: 'attachments:POST', ...RATE_LIMITS.WRITE })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const formData = await request.formData()
    const file = formData.get('file') as File
    const taskId = formData.get('taskId') as string

    if (!file || !taskId) {
      return NextResponse.json({ error: "File and taskId are required" }, { status: 400 })
    }

    // Validate file type first (doesn't need org context)
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json({ error: "File type not allowed" }, { status: 400 })
    }

    // Verify user has access to this task
    const { data: task, error: taskError } = await supabase
      .from('tasks')
      .select(`
        id,
        workspace:workspaces!inner(
          id,
          org_id,
          org_members!inner(user_id)
        )
      `)
      .eq('id', taskId)
      .eq('workspace.org_members.user_id', user.id)
      .single()

    if (taskError || !task) {
      return NextResponse.json({ error: "Task not found or access denied" }, { status: 403 })
    }

    // Get org for storage tracking
    const orgId = (task.workspace as any).org_id

    // Check file size limit based on plan
    try {
      const fileSizeLimit = await checkPlanLimit(orgId, 'max_file_size_mb')
      const maxFileSizeBytes = fileSizeLimit.maxValue === -1 
        ? 100 * 1024 * 1024 // 100MB for unlimited plans
        : fileSizeLimit.maxValue * 1024 * 1024
      
      if (file.size > maxFileSizeBytes) {
        return NextResponse.json({ 
          error: `File size exceeds ${fileSizeLimit.maxValue}MB limit. Upgrade your plan for larger file uploads.`,
          limitExceeded: true
        }, { status: 400 })
      }
    } catch (limitError) {
      // Fallback to default limit
      if (file.size > DEFAULT_MAX_FILE_SIZE) {
        return NextResponse.json({ error: "File size exceeds 5MB limit" }, { status: 400 })
      }
    }

    // Check storage limits based on plan
    try {
      const storageLimit = await checkPlanLimit(orgId, 'max_storage_mb')
      if (!storageLimit.allowed) {
        return NextResponse.json({ 
          error: `Storage limit reached (${storageLimit.currentValue}/${storageLimit.maxValue} MB). Upgrade your plan for more storage.`,
          limitExceeded: true
        }, { status: 403 })
      }
    } catch (limitError) {
      console.warn('Could not check storage limits:', limitError)
      // Continue anyway if limit check fails (graceful degradation)
    }

    // Generate unique file path: userId/taskId/timestamp-filename
    const timestamp = Date.now()
    const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_')
    const storagePath = `${user.id}/${taskId}/${timestamp}-${sanitizedFileName}`

    // Upload to Supabase Storage
    const fileBuffer = await file.arrayBuffer()
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('task-attachments')
      .upload(storagePath, fileBuffer, {
        contentType: file.type,
        upsert: false,
      })

    if (uploadError) {
      console.error('Storage upload error:', uploadError)
      return NextResponse.json({ error: "Failed to upload file" }, { status: 500 })
    }

    // Create attachment record
    const { data: attachment, error: attachmentError } = await supabase
      .from('task_attachments')
      .insert({
        task_id: taskId,
        uploaded_by: user.id,
        file_name: file.name,
        file_size: file.size,
        file_type: file.type,
        storage_path: storagePath,
      })
      .select(`
        *,
        uploader:user_profiles!task_attachments_uploaded_by_fkey(
          id,
          username,
          full_name,
          avatar_url
        )
      `)
      .single()

    if (attachmentError) {
      // Rollback storage upload
      await supabase.storage.from('task-attachments').remove([storagePath])
      return NextResponse.json({ error: attachmentError.message }, { status: 500 })
    }

    // Update org storage usage
    await supabase.rpc('increment_org_storage', {
      p_org_id: orgId,
      p_bytes: file.size,
    })

    return NextResponse.json({ attachment })
  } catch (error: any) {
    console.error("Upload attachment error:", error)
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 })
  }
}

export async function GET(request: Request) {
  try {
    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const taskId = searchParams.get('taskId')

    if (!taskId) {
      return NextResponse.json({ error: "taskId is required" }, { status: 400 })
    }

    // Fetch attachments with uploader info
    const { data: attachments, error } = await supabase
      .from('task_attachments')
      .select(`
        *,
        uploader:user_profiles!task_attachments_uploaded_by_fkey(
          id,
          username,
          full_name,
          avatar_url
        )
      `)
      .eq('task_id', taskId)
      .order('created_at', { ascending: false })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Generate signed URLs for each attachment
    const attachmentsWithUrls = await Promise.all(
      (attachments || []).map(async (att) => {
        const { data: urlData } = await supabase.storage
          .from('task-attachments')
          .createSignedUrl(att.storage_path, 3600) // 1 hour expiry

        return {
          ...att,
          url: urlData?.signedUrl || null,
        }
      })
    )

    return NextResponse.json({ attachments: attachmentsWithUrls })
  } catch (error: any) {
    console.error("Get attachments error:", error)
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const attachmentId = searchParams.get('attachmentId')

    if (!attachmentId) {
      return NextResponse.json({ error: "attachmentId is required" }, { status: 400 })
    }

    // Get attachment details
    const { data: attachment, error: fetchError } = await supabase
      .from('task_attachments')
      .select(`
        *,
        task:tasks!inner(
          workspace:workspaces!inner(
            org_id
          )
        )
      `)
      .eq('id', attachmentId)
      .single()

    if (fetchError || !attachment) {
      return NextResponse.json({ error: "Attachment not found" }, { status: 404 })
    }

    const orgId = (attachment.task as any).workspace.org_id

    // Delete from storage
    const { error: storageError } = await supabase.storage
      .from('task-attachments')
      .remove([attachment.storage_path])

    if (storageError) {
      console.error('Storage delete error:', storageError)
    }

    // Delete record
    const { error: deleteError } = await supabase
      .from('task_attachments')
      .delete()
      .eq('id', attachmentId)

    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 500 })
    }

    // Update org storage usage
    await supabase.rpc('decrement_org_storage', {
      p_org_id: orgId,
      p_bytes: attachment.file_size,
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Delete attachment error:", error)
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 })
  }
}
