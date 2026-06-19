import { NextResponse } from "next/server"
import { createServerSupabaseClientFromHeaders, createServiceRoleClient } from "@/lib/supabase"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    // OWASP: Rate limit read endpoints
    const rl = rateLimit(request, { name: 'workspaces/id:GET', ...RATE_LIMITS.READ })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(request.headers)
    const { id } = params

    // Fetch the workspace as a single row (no joins to avoid coercion errors)
    const { data: ws, error: wsErr } = await supabase
      .from('workspaces')
      .select('id,name,description,color,created_at,created_by,org_id')
      .eq('id', id)
      .single()
    if (wsErr) return NextResponse.json({ error: wsErr.message }, { status: 500 })

    // Fetch members separately
    const { data: members, error: memErr } = await supabase
      .from('workspace_members')
      .select(`user_id,role,user_profiles!workspace_members_user_id_fkey(id,username,full_name,avatar_url)`) 
      .eq('workspace_id', id)
    if (memErr) return NextResponse.json({ error: memErr.message }, { status: 500 })

    return NextResponse.json({ workspace: { ...ws, workspace_members: members } })
  } catch (error) {
    console.error("Error fetching workspace:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const supabase = createServerSupabaseClientFromHeaders(request.headers)
    const { id } = params
    const updates = await request.json()

    // Verify user is authenticated
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Verify user has permission (is workspace creator or org admin)
    const { data: workspace } = await supabase
      .from("workspaces")
      .select("created_by, org_id")
      .eq("id", id)
      .single()

    if (!workspace) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 })
    }

    // Check if user is workspace creator
    const isCreator = workspace.created_by === user.id

    // Check if user is org admin/owner
    let isOrgAdmin = false
    if (workspace.org_id) {
      const { data: membership } = await supabase
        .from("org_members")
        .select("role")
        .eq("org_id", workspace.org_id)
        .eq("user_id", user.id)
        .single()
      
      isOrgAdmin = membership?.role === 'owner' || membership?.role === 'admin'
    }

    if (!isCreator && !isOrgAdmin) {
      return NextResponse.json({ error: "You don't have permission to update this workspace" }, { status: 403 })
    }

    // Use service role client to bypass RLS for the update
    const serviceClient = createServiceRoleClient()
    const { data, error } = await serviceClient
      .from("workspaces")
      .update(updates)
      .eq("id", id)
      .select()
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({ workspace: data })
  } catch (error) {
    console.error("Error updating workspace:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const supabase = createServerSupabaseClientFromHeaders(request.headers)
    const { id } = params

    const { error } = await supabase
      .from("workspaces")
      .delete()
      .eq("id", id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting workspace:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
