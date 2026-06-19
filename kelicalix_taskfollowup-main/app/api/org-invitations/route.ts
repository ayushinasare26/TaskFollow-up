import { NextResponse } from "next/server"
import { createServerSupabaseClientFromHeaders, createServiceRoleClient } from "@/lib/supabase"
import { sendInviteEmail } from "@/lib/email"
import { checkPlanLimit } from "@/lib/plan-limits"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"
import { createInvitationSchema, validateBody } from "@/lib/validation"

function getDomain(email: string) {
  const idx = email.indexOf("@");
  return idx > -1 ? email.slice(idx + 1).toLowerCase() : "";
}

export async function GET(request: Request) {
  try {
    // OWASP: Rate limit read endpoints
    const rl = rateLimit(request, { name: 'org-invitations:GET', ...RATE_LIMITS.READ })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const orgIdParam = searchParams.get('orgId')

    let orgId: string
    if (orgIdParam) {
      // Verify user is member of specified org
      const { data: membership } = await supabase
        .from('org_members')
        .select('org_id')
        .eq('user_id', user.id)
        .eq('org_id', orgIdParam)
        .single()
      if (!membership) return NextResponse.json({ error: "Not a member of this organization" }, { status: 403 })
      orgId = orgIdParam
    } else {
      // Use first org membership
      const { data: mems, error: memErr } = await supabase
        .from('org_members')
        .select('org_id, role')
        .eq('user_id', user.id)
        .limit(1)
      if (memErr) return NextResponse.json({ error: memErr.message }, { status: 500 })
      const membership = mems?.[0]
      if (!membership) return NextResponse.json({ invitations: [] })
      orgId = membership.org_id
    }

    const { data: invites, error } = await supabase
      .from('org_invitations')
      .select('id, email, role, status, created_at, expires_at, org_id')
      .eq('org_id', orgId)
      .order('created_at', { ascending: false })

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ invitations: invites })
  } catch (e) {
    console.error('org-invitations GET error', e)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    // OWASP: Rate limit invitation creation (auth-level to prevent spam)
    const rl = rateLimit(request, { name: 'org-invitations:POST', ...RATE_LIMITS.AUTH })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    // OWASP: Validate and sanitize invitation inputs
    const parsed = await validateBody(request, createInvitationSchema)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }
    const email = parsed.data.email
    const role = parsed.data.role || 'member'
    const requestedOrgId = parsed.data.orgId

    // Resolve org membership — orgId is required, strictly scoped
    const { data: mems, error: memErr } = await supabase
      .from('org_members')
      .select('org_id, role')
      .eq('user_id', user.id)
      .eq('org_id', requestedOrgId)
      .limit(1)
    if (memErr) return NextResponse.json({ error: memErr.message }, { status: 500 })
    const membership = mems?.[0]
    if (!membership) return NextResponse.json({ error: 'Not a member of this organization' }, { status: 403 })

    // Check permission: owner, admin, or manager (if managers_can_invite is enabled)
    const memberRole = (membership.role || '').toLowerCase()
    let canInvite = ['owner', 'admin'].includes(memberRole)

    if (!canInvite && memberRole === 'manager') {
      // Check if org setting allows managers to invite
      const { data: orgSettings } = await supabase
        .from('org_settings')
        .select('managers_can_invite')
        .eq('org_id', requestedOrgId)
        .maybeSingle()
      canInvite = !!(orgSettings as any)?.managers_can_invite
    }

    if (!canInvite) return NextResponse.json({ error: 'You do not have permission to invite members' }, { status: 403 })

    // Check plan limits before inviting
    try {
      const limitCheck = await checkPlanLimit(membership.org_id, 'max_members')
      if (!limitCheck.allowed) {
        return NextResponse.json({ 
          error: `Member limit reached (${limitCheck.currentValue}/${limitCheck.maxValue}). Please upgrade your plan to invite more members.`,
          limitExceeded: true
        }, { status: 403 })
      }
    } catch (limitError) {
      console.warn('Could not check plan limits:', limitError)
      // Continue anyway if limit check fails (graceful degradation)
    }

    // Check if domain restriction is enabled for this org
    const { data: orgSettings } = await supabase
      .from('org_settings')
      .select('domain_restriction_enabled')
      .eq('org_id', membership.org_id)
      .single()

    const domainRestrictionEnabled = orgSettings?.domain_restriction_enabled === true

    // Only enforce email domain allowlist if domain restriction is enabled
    if (domainRestrictionEnabled) {
      const domain = getDomain(email)  // e.g. "sitnagpur.siu.edu.in"
      
      // Fetch all domains for this org and check if any match (with or without @ prefix)
      const { data: orgDomains, error: domErr } = await supabase
        .from('org_domains')
        .select('domain')
        .eq('org_id', membership.org_id)
      
      if (domErr) return NextResponse.json({ error: domErr.message }, { status: 500 })
      
      // Normalize stored domains (remove @ prefix if present) and check for match
      const isAllowed = orgDomains?.some((d: any) => {
        const storedDomain = (d.domain || '').toLowerCase().replace(/^@/, '')
        return storedDomain === domain
      })
      
      if (!isAllowed) {
        return NextResponse.json({ error: 'Domain not allowlisted. Add this domain in settings or disable domain restriction.' }, { status: 400 })
      }
    }

    // Use service role client to bypass RLS (permission already verified above)
    const serviceClient = createServiceRoleClient()

    // Check if there's already a pending invitation for this email
    const { data: existingInvite } = await serviceClient
      .from('org_invitations')
      .select('id, status, created_at')
      .eq('org_id', membership.org_id)
      .eq('email', email)
      .eq('status', 'pending')
      .single()

    if (existingInvite) {
      // Update the existing invitation with a new token and reset expiry
      const token = (globalThis as any).crypto?.randomUUID ? (globalThis as any).crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`
      const { data: invite, error } = await serviceClient
        .from('org_invitations')
        .update({ 
          token, 
          role, 
          invited_by: user.id, 
          created_at: new Date().toISOString(),
          expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days from now
        })
        .eq('id', existingInvite.id)
        .select()
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })

      // Get org name and inviter profile for email (use service client to bypass RLS)
      const { data: orgData } = await serviceClient
        .from('orgs')
        .select('name')
        .eq('id', membership.org_id)
        .single()

      const { data: inviterProfile } = await serviceClient
        .from('user_profiles')
        .select('full_name, username')
        .eq('id', user.id)
        .single()

      // Resend invitation email - use NEXT_PUBLIC_APP_URL env var, fallback to production URL
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://task-flow-beta-v0-bc58.vercel.app'
      const inviteUrl = `${baseUrl}/accept-invite?token=${token}`
      
      await sendInviteEmail(email, {
        inviteUrl,
        orgName: orgData?.name || 'the organization',
        inviterName: inviterProfile?.full_name || inviterProfile?.username || 'A team member',
        role,
      })

      return NextResponse.json({ invitation: invite, resent: true })
    }

    // Check if there's a cancelled/expired invitation - we can reuse it
    const { data: oldInvite } = await serviceClient
      .from('org_invitations')
      .select('id, status')
      .eq('org_id', membership.org_id)
      .eq('email', email)
      .in('status', ['cancelled', 'expired'])
      .limit(1)
      .single()

    const token = (globalThis as any).crypto?.randomUUID ? (globalThis as any).crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`

    let invite, error

    if (oldInvite) {
      // Reactivate the old invitation
      const result = await serviceClient
        .from('org_invitations')
        .update({ 
          token, 
          role, 
          status: 'pending',
          invited_by: user.id, 
          created_at: new Date().toISOString(),
          expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
        })
        .eq('id', oldInvite.id)
        .select()
        .single()
      invite = result.data
      error = result.error
    } else {
      // Create new invitation
      const result = await serviceClient
        .from('org_invitations')
        .insert({ 
          org_id: membership.org_id, 
          email, 
          role, 
          invited_by: user.id, 
          token,
          expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days
        })
        .select()
        .single()
      invite = result.data
      error = result.error
    }

    if (error) {
      console.error('[Invite] Error creating invitation:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    
    console.log('[Invite] Created invitation:', { id: invite?.id, token: token.substring(0, 8) + '...', email })

    // Get org name and inviter profile for email (use service client to bypass RLS)
    const { data: orgData } = await serviceClient
      .from('orgs')
      .select('name')
      .eq('id', membership.org_id)
      .single()

    const { data: inviterProfile } = await serviceClient
      .from('user_profiles')
      .select('full_name, username')
      .eq('id', user.id)
      .single()

    // Send invitation email - use NEXT_PUBLIC_APP_URL env var, fallback to production URL
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://task-flow-beta-v0-bc58.vercel.app'
    const inviteUrl = `${baseUrl}/accept-invite?token=${token}`
    
    console.log('[Invite] Sending invite email to:', email)
    console.log('[Invite] Invite URL:', inviteUrl)
    console.log('[Invite] Org name:', orgData?.name)
    console.log('[Invite] Inviter:', inviterProfile?.full_name || inviterProfile?.username)
    
    const emailResult = await sendInviteEmail(email, {
      inviteUrl,
      orgName: orgData?.name || 'the organization',
      inviterName: inviterProfile?.full_name || inviterProfile?.username || 'A team member',
      role,
    })
    
    console.log('[Invite] Email result:', emailResult)
    
    if (!emailResult.success) {
      console.error('[Invite] Failed to send email:', emailResult.error)
      // Still return success for invitation creation, but include email status
      return NextResponse.json({ 
        invitation: invite, 
        emailSent: false, 
        emailError: emailResult.error 
      })
    }

    return NextResponse.json({ invitation: invite, emailSent: true })
  } catch (e) {
    console.error('org-invitations POST error', e)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    // OWASP: Rate limit write endpoints
    const rl = rateLimit(request, { name: 'org-invitations:DELETE', ...RATE_LIMITS.WRITE })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const inviteId = searchParams.get('inviteId')

    if (!inviteId) {
      return NextResponse.json({ error: "inviteId is required" }, { status: 400 })
    }

    // Get invite to verify org membership
    const { data: invite } = await supabase
      .from('org_invitations')
      .select('org_id')
      .eq('id', inviteId)
      .single()

    if (!invite) {
      return NextResponse.json({ error: "Invitation not found" }, { status: 404 })
    }

    // Verify user is admin/owner of the org
    const { data: membership } = await supabase
      .from('org_members')
      .select('role')
      .eq('org_id', invite.org_id)
      .eq('user_id', user.id)
      .single()

    if (!membership || !['owner', 'admin'].includes(membership.role.toLowerCase())) {
      return NextResponse.json({ error: "Only owners and admins can cancel invitations" }, { status: 403 })
    }

    // Use service role client to bypass RLS for update (permission already verified above)
    const serviceClient = createServiceRoleClient()
    const { error } = await serviceClient
      .from('org_invitations')
      .update({ status: 'cancelled' })
      .eq('id', inviteId)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('org-invitations DELETE error', e)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
