import { NextRequest, NextResponse } from "next/server"
import { createServerSupabaseClientFromHeaders, createServiceRoleClient } from "@/lib/supabase"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"

// DELETE /api/orgs/[orgId] - Delete an organization (owner only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: { orgId: string } }
) {
  try {
    // OWASP: Rate limit destructive org deletion endpoint very strictly
    const rl = rateLimit(request, { name: 'orgs/delete:DELETE', ...RATE_LIMITS.SENSITIVE })
    if (rl) return rl

    const { orgId } = params
    
    if (!orgId) {
      return NextResponse.json({ error: "Organization ID is required" }, { status: 400 })
    }

    // Get the request body for password verification
    const body = await request.json()
    const { password, confirmEmail } = body

    if (!password) {
      return NextResponse.json({ error: "Password is required for verification" }, { status: 400 })
    }

    if (!confirmEmail) {
      return NextResponse.json({ error: "Email confirmation is required" }, { status: 400 })
    }

    // Create Supabase client with user context
    const supabase = await createServerSupabaseClientFromHeaders(request.headers)
    
    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Verify email matches
    if (user.email?.toLowerCase() !== confirmEmail.toLowerCase()) {
      return NextResponse.json({ error: "Email does not match your account" }, { status: 400 })
    }

    // Verify password by attempting to sign in
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email!,
      password: password,
    })

    if (signInError) {
      return NextResponse.json({ error: "Invalid password" }, { status: 400 })
    }

    // Check if user is the owner of this org
    const { data: membership, error: membershipError } = await supabase
      .from("org_members")
      .select("role")
      .eq("user_id", user.id)
      .eq("org_id", orgId)
      .single()

    if (membershipError || !membership) {
      return NextResponse.json({ error: "You are not a member of this organization" }, { status: 403 })
    }

    if (membership.role !== "owner") {
      return NextResponse.json({ error: "Only the organization owner can delete the organization" }, { status: 403 })
    }

    // Use service role client to delete org and related data
    const serviceClient = createServiceRoleClient()

    // Delete in order to respect foreign key constraints:
    // 1. Delete task_assignees for tasks in workspaces of this org
    const { data: workspaces } = await serviceClient
      .from("workspaces")
      .select("id")
      .eq("org_id", orgId)

    const workspaceIds = workspaces?.map(w => w.id) || []

    if (workspaceIds.length > 0) {
      // Get all tasks in these workspaces
      const { data: tasks } = await serviceClient
        .from("tasks")
        .select("id")
        .in("workspace_id", workspaceIds)

      const taskIds = tasks?.map(t => t.id) || []

      if (taskIds.length > 0) {
        // Delete task_assignees
        await serviceClient
          .from("task_assignees")
          .delete()
          .in("task_id", taskIds)

        // Delete subtasks
        await serviceClient
          .from("subtasks")
          .delete()
          .in("task_id", taskIds)

        // Delete task attachments
        await serviceClient
          .from("task_attachments")
          .delete()
          .in("task_id", taskIds)

        // Delete notifications related to tasks
        await serviceClient
          .from("notifications")
          .delete()
          .in("related_task_id", taskIds)

        // Delete tasks
        await serviceClient
          .from("tasks")
          .delete()
          .in("workspace_id", workspaceIds)
      }

      // Delete workspace_members
      await serviceClient
        .from("workspace_members")
        .delete()
        .in("workspace_id", workspaceIds)

      // Delete workspaces
      await serviceClient
        .from("workspaces")
        .delete()
        .eq("org_id", orgId)
    }

    // Delete org_invitations
    await serviceClient
      .from("org_invitations")
      .delete()
      .eq("org_id", orgId)

    // Delete org_domains
    await serviceClient
      .from("org_domains")
      .delete()
      .eq("org_id", orgId)

    // Delete org_usage
    await serviceClient
      .from("org_usage")
      .delete()
      .eq("org_id", orgId)

    // Delete org_limits
    await serviceClient
      .from("org_limits")
      .delete()
      .eq("org_id", orgId)

    // Delete org_settings
    await serviceClient
      .from("org_settings")
      .delete()
      .eq("org_id", orgId)

    // Delete org_members
    await serviceClient
      .from("org_members")
      .delete()
      .eq("org_id", orgId)

    // Finally, delete the org itself
    const { error: deleteError } = await serviceClient
      .from("orgs")
      .delete()
      .eq("id", orgId)

    if (deleteError) {
      console.error("Error deleting org:", deleteError)
      return NextResponse.json({ error: "Failed to delete organization" }, { status: 500 })
    }

    return NextResponse.json({ 
      success: true, 
      message: "Organization deleted successfully" 
    })

  } catch (error: any) {
    console.error("Error in DELETE /api/orgs/[orgId]:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
