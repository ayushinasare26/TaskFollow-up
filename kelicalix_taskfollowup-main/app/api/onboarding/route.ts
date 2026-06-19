import { NextResponse } from "next/server"
import { createServerSupabaseClientFromHeaders, createServiceRoleClient } from "@/lib/supabase"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"
import { onboardingSchema, validateBody } from "@/lib/validation"

export async function POST(request: Request) {
  try {
    // OWASP: Rate limit org creation (auth-level strictness)
    const rl = rateLimit(request, { name: 'onboarding:POST', ...RATE_LIMITS.AUTH })
    if (rl) return rl

    // Get auth token from Authorization header
    const authHeader = request.headers.get('authorization')
    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized - No auth token" }, { status: 401 })
    }

    const token = authHeader.replace('Bearer ', '')
    const userClient = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    
    // Verify the user's token
    const { data: { user }, error: authError } = await userClient.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized - Invalid token" }, { status: 401 })
    }

    // OWASP: Validate and sanitize all inputs via Zod schema
    const parsed = await validateBody(request, onboardingSchema)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }
    const body = parsed.data

    const orgName = body.orgName.trim()
    const domain = (body.primaryDomain || body.domain || "").trim().toLowerCase()
    const domainRestrictionEnabled = body.domainRestrictionEnabled === true

    if (domainRestrictionEnabled && !domain) {
      return NextResponse.json({ error: "Domain is required when domain restriction is enabled" }, { status: 400 })
    }

    // Use service role client to bypass RLS for admin operations
    let supabase
    try {
      supabase = createServiceRoleClient()
    } catch (e: any) {
      console.error("Failed to create service role client:", e)
      return NextResponse.json({ error: "Server configuration error: " + e.message }, { status: 500 })
    }

    // Ensure user profile exists (create if not)
    const { data: existingProfile } = await supabase
      .from('user_profiles')
      .select('id')
      .eq('id', user.id)
      .maybeSingle()
    
    if (!existingProfile) {
      console.log('Creating user profile during onboarding for:', user.id, user.email)
      const { error: profileError } = await supabase
        .from('user_profiles')
        .insert({
          id: user.id,
          email: user.email,
          username: user.email?.split('@')[0] || 'user',
          full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
        })
      
      if (profileError) {
        console.error('Error creating user profile:', profileError)
        return NextResponse.json({ error: 'Failed to create user profile: ' + profileError.message }, { status: 500 })
      }
    }

    // Create org
    console.log("Creating org with name:", orgName)
    const { data: org, error: orgErr } = await supabase
      .from("orgs")
      .insert({ name: orgName, plan: "free" })
      .select()
      .single()

    if (orgErr) {
      console.error("Org creation error:", orgErr)
      return NextResponse.json({ error: orgErr.message }, { status: 500 })
    }
    console.log("Org created:", org.id)

    // Add creator as owner
    const { error: memErr } = await supabase
      .from("org_members")
      .insert({ org_id: org.id, user_id: user.id, role: "owner" })

    if (memErr) return NextResponse.json({ error: memErr.message }, { status: 500 })

    // Initialize settings/limits/usage rows
    const { error: setErr } = await supabase
      .from("org_settings")
      .upsert({ 
        org_id: org.id, 
        teachers_can_create_workspaces: false, 
        open_enrollment: false,
        domain_restriction_enabled: domainRestrictionEnabled,
      }, { onConflict: 'org_id' })
    if (setErr) return NextResponse.json({ error: setErr.message }, { status: 500 })

    const { error: limErr } = await supabase
      .from("org_limits")
      .upsert({ org_id: org.id }, { onConflict: 'org_id' })
    if (limErr) return NextResponse.json({ error: limErr.message }, { status: 500 })

    // Note: org_usage row is automatically created by the trigger on org_members insert
    // (trigger_update_member_count -> update_org_usage function)
    // No need to manually insert here

    // Add first domain to allowlist (only if domain restriction is enabled and domain provided)
    if (domainRestrictionEnabled && domain) {
      const { error: domErr } = await supabase
        .from("org_domains")
        .insert({ org_id: org.id, domain, method: "allowlist" })
      if (domErr) return NextResponse.json({ error: domErr.message }, { status: 500 })
    }

    // Create a default personal workspace for the org creator
    const userName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'My'
    try {
      const { data: personalWs, error: pwsErr } = await supabase
        .from("workspaces")
        .insert({
          name: `${userName}'s Personal`,
          color: "bg-indigo-500",
          description: "Your personal workspace for individual tasks",
          created_by: user.id,
          org_id: org.id,
          is_personal: true,
        } as any)
        .select()
        .single()

      if (!pwsErr && personalWs) {
        // Add the creator as admin of their personal workspace
        await supabase.from("workspace_members").insert({
          workspace_id: (personalWs as any).id,
          user_id: user.id,
          role: "admin",
        } as any)
      } else {
        console.warn("Could not create personal workspace:", pwsErr?.message)
      }
    } catch (e) {
      console.warn("Personal workspace creation failed (non-fatal):", e)
    }

    return NextResponse.json({ org, orgId: org.id })
  } catch (e: any) {
    console.error("onboarding error", e)
    return NextResponse.json({ error: e.message || "Internal Server Error" }, { status: 500 })
  }
}
