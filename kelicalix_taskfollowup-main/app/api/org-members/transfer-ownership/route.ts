import { NextResponse } from "next/server"
import { createServiceRoleClient, createServerSupabaseClientFromHeaders } from "@/lib/supabase"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"
import { transferOwnershipSchema, validateBody } from "@/lib/validation"

export async function POST(request: Request) {
  try {
    // OWASP: Rate limit sensitive ownership transfer endpoint
    const rl = rateLimit(request, { name: 'org-members/transfer:POST', ...RATE_LIMITS.SENSITIVE })
    if (rl) return rl

    // Get auth token
    const authHeader = request.headers.get('authorization')
    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const token = authHeader.replace('Bearer ', '')
    const userClient = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    
    const { data: { user }, error: authError } = await userClient.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // OWASP: Validate and sanitize inputs
    const parsed = await validateBody(request, transferOwnershipSchema)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }
    const { orgId, newOwnerId } = parsed.data

    // Use service role to bypass RLS
    const supabase = createServiceRoleClient()

    // Verify current user is the owner
    const { data: currentMembership, error: memberError } = await supabase
      .from("org_members")
      .select("role")
      .eq("org_id", orgId)
      .eq("user_id", user.id)
      .single()

    if (memberError || !currentMembership) {
      return NextResponse.json({ error: "You are not a member of this organization" }, { status: 403 })
    }

    if (currentMembership.role.toLowerCase() !== 'owner') {
      return NextResponse.json({ error: "Only the owner can transfer ownership" }, { status: 403 })
    }

    // Verify new owner is a member
    const { data: newOwnerMembership, error: newOwnerError } = await supabase
      .from("org_members")
      .select("role")
      .eq("org_id", orgId)
      .eq("user_id", newOwnerId)
      .single()

    if (newOwnerError || !newOwnerMembership) {
      return NextResponse.json({ error: "New owner must be a member of the organization" }, { status: 400 })
    }

    // Transfer ownership in a transaction-like manner
    // 1. Set new owner
    const { error: setNewOwnerError } = await supabase
      .from("org_members")
      .update({ role: "owner" })
      .eq("org_id", orgId)
      .eq("user_id", newOwnerId)

    if (setNewOwnerError) {
      return NextResponse.json({ error: "Failed to set new owner: " + setNewOwnerError.message }, { status: 500 })
    }

    // 2. Demote current owner to admin
    const { error: demoteError } = await supabase
      .from("org_members")
      .update({ role: "admin" })
      .eq("org_id", orgId)
      .eq("user_id", user.id)

    if (demoteError) {
      // Try to rollback
      await supabase
        .from("org_members")
        .update({ role: "owner" })
        .eq("org_id", orgId)
        .eq("user_id", user.id)
      
      await supabase
        .from("org_members")
        .update({ role: newOwnerMembership.role })
        .eq("org_id", orgId)
        .eq("user_id", newOwnerId)

      return NextResponse.json({ error: "Failed to transfer ownership: " + demoteError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, message: "Ownership transferred successfully" })
  } catch (e: any) {
    console.error("Transfer ownership error:", e)
    return NextResponse.json({ error: e.message || "Internal Server Error" }, { status: 500 })
  }
}
