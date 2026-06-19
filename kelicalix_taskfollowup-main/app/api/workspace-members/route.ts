import { NextResponse } from "next/server"
import { createServerSupabaseClientFromHeaders, createServiceRoleClient } from "@/lib/supabase"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"

// GET /api/workspace-members - Get members of a workspace
export async function GET(request: Request) {
  try {
    // OWASP: Rate limit read endpoints
    const rl = rateLimit(request, { name: 'workspace-members:GET', ...RATE_LIMITS.READ })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const workspaceId = searchParams.get('workspaceId')

    if (!workspaceId) {
      return NextResponse.json({ error: "workspaceId is required" }, { status: 400 })
    }

    // Verify user has access to this workspace's org
    const { data: workspace } = await supabase
      .from('workspaces')
      .select('org_id')
      .eq('id', workspaceId)
      .single()

    if (!workspace) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 })
    }

    const { data: orgMembership } = await supabase
      .from('org_members')
      .select('role')
      .eq('org_id', workspace.org_id)
      .eq('user_id', user.id)
      .single()

    if (!orgMembership) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 })
    }

    // Get workspace members - use explicit column list to avoid schema cache issues
    const { data: members, error } = await supabase
      .from('workspace_members')
      .select(`
        id,
        workspace_id,
        user_id,
        role,
        user_profiles(id, username, full_name, email, avatar_url)
      `)
      .eq('workspace_id', workspaceId)

    if (error) {
      console.error('workspace-members GET error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Add default permission values for compatibility
    const membersWithDefaults = (members || []).map((m: any) => ({
      ...m,
      can_create_tasks: m.can_create_tasks ?? true,
      can_edit_tasks: m.can_edit_tasks ?? true,
      can_delete_tasks: m.can_delete_tasks ?? false,
      can_assign_tasks: m.can_assign_tasks ?? true,
      can_manage_members: m.can_manage_members ?? false,
    }))

    return NextResponse.json({ members: membersWithDefaults })
  } catch (e: any) {
    console.error('workspace-members GET error:', e)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

// POST /api/workspace-members - Add a member to a workspace
export async function POST(request: Request) {
  try {
    const serviceClient = createServiceRoleClient()
    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { workspaceId, userId, role = 'member', permissions } = body

    if (!workspaceId || !userId) {
      return NextResponse.json({ error: "workspaceId and userId are required" }, { status: 400 })
    }

    // Verify user has permission to add members
    const { data: workspace } = await supabase
      .from('workspaces')
      .select('org_id')
      .eq('id', workspaceId)
      .single()

    if (!workspace) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 })
    }

    const { data: orgMembership } = await supabase
      .from('org_members')
      .select('role')
      .eq('org_id', workspace.org_id)
      .eq('user_id', user.id)
      .single()

    // Check if user is org admin or workspace admin
    const isOrgAdmin = orgMembership && ['owner', 'admin'].includes(orgMembership.role.toLowerCase())
    
    const { data: workspaceMembership } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', user.id)
      .single()

    // Org admins can always manage, workspace admins can manage
    const canManage = isOrgAdmin || (workspaceMembership?.role === 'admin')

    if (!canManage) {
      return NextResponse.json({ error: "Not authorized to manage workspace members" }, { status: 403 })
    }

    // Verify target user is in the org
    const { data: targetOrgMembership } = await serviceClient
      .from('org_members')
      .select('user_id')
      .eq('org_id', workspace.org_id)
      .eq('user_id', userId)
      .single()

    if (!targetOrgMembership) {
      return NextResponse.json({ error: "User is not a member of this organization" }, { status: 400 })
    }

    // Add workspace member
    const memberData: any = {
      workspace_id: workspaceId,
      user_id: userId,
      role,
    }

    // Note: Permission columns may not exist in older schemas, so we skip them
    // The defaults will be applied by the database or the GET endpoint

    const { data: member, error } = await serviceClient
      .from('workspace_members')
      .upsert(memberData, { onConflict: 'workspace_id,user_id' })
      .select(`
        id,
        workspace_id,
        user_id,
        role,
        user_profiles(id, username, full_name, email, avatar_url)
      `)
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ member })
  } catch (e: any) {
    console.error('workspace-members POST error:', e)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

// PATCH /api/workspace-members - Update member permissions
export async function PATCH(request: Request) {
  try {
    const serviceClient = createServiceRoleClient()
    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { memberId, role, permissions } = body

    if (!memberId) {
      return NextResponse.json({ error: "memberId is required" }, { status: 400 })
    }

    // Get the member to find workspace
    const { data: existingMember } = await supabase
      .from('workspace_members')
      .select('workspace_id, user_id')
      .eq('id', memberId)
      .single()

    if (!existingMember) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 })
    }

    // Verify user has permission
    const { data: workspace } = await supabase
      .from('workspaces')
      .select('org_id')
      .eq('id', existingMember.workspace_id)
      .single()

    const { data: orgMembership } = await supabase
      .from('org_members')
      .select('role')
      .eq('org_id', workspace?.org_id)
      .eq('user_id', user.id)
      .single()

    const isOrgAdmin = orgMembership && ['owner', 'admin'].includes(orgMembership.role.toLowerCase())
    
    const { data: workspaceMembership } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', existingMember.workspace_id)
      .eq('user_id', user.id)
      .single()

    // Org admins can always manage, workspace admins can manage
    const canManage = isOrgAdmin || (workspaceMembership?.role === 'admin')

    if (!canManage) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 })
    }

    // Update member - only update role to avoid schema issues with permission columns
    const updateData: any = {}
    if (role) updateData.role = role

    const { data: member, error } = await serviceClient
      .from('workspace_members')
      .update(updateData)
      .eq('id', memberId)
      .select(`
        id,
        workspace_id,
        user_id,
        role,
        user_profiles(id, username, full_name, email, avatar_url)
      `)
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ member })
  } catch (e: any) {
    console.error('workspace-members PATCH error:', e)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

// DELETE /api/workspace-members - Remove a member from workspace
export async function DELETE(request: Request) {
  try {
    const serviceClient = createServiceRoleClient()
    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const memberId = searchParams.get('memberId')

    if (!memberId) {
      return NextResponse.json({ error: "memberId is required" }, { status: 400 })
    }

    // Get the member
    const { data: existingMember } = await supabase
      .from('workspace_members')
      .select('workspace_id, user_id')
      .eq('id', memberId)
      .single()

    if (!existingMember) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 })
    }

    // Verify user has permission
    const { data: workspace } = await supabase
      .from('workspaces')
      .select('org_id')
      .eq('id', existingMember.workspace_id)
      .single()

    const { data: orgMembership } = await supabase
      .from('org_members')
      .select('role')
      .eq('org_id', workspace?.org_id)
      .eq('user_id', user.id)
      .single()

    const isOrgAdmin = orgMembership && ['owner', 'admin'].includes(orgMembership.role.toLowerCase())
    
    const { data: workspaceMembership } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', existingMember.workspace_id)
      .eq('user_id', user.id)
      .single()

    // Org admins can always manage, workspace admins can manage
    const canManage = isOrgAdmin || (workspaceMembership?.role === 'admin')

    if (!canManage) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 })
    }

    // Delete member
    const { error } = await serviceClient
      .from('workspace_members')
      .delete()
      .eq('id', memberId)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (e: any) {
    console.error('workspace-members DELETE error:', e)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
