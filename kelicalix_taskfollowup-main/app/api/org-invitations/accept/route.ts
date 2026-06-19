import { NextResponse } from "next/server"
import { createServerSupabaseClientFromHeaders, createServiceRoleClient } from "@/lib/supabase"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"

const isDev = process.env.NODE_ENV !== 'production'

export async function POST(request: Request) {
  try {
    // OWASP: Rate limit invite acceptance (auth-level to prevent brute-force token guessing)
    const rl = rateLimit(request, { name: 'org-invitations/accept:POST', ...RATE_LIMITS.AUTH })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const token = (body?.token || '').trim()
    if (!token) return NextResponse.json({ error: 'Token required' }, { status: 400 })

    // Use service role client to bypass RLS for invitation lookup
    const serviceClient = createServiceRoleClient()

    // Find pending invite
    if (isDev) console.log('[Accept Invite] Looking for token:', token.substring(0, 8) + '...')
    const { data: invite, error: invErr } = await serviceClient
      .from('org_invitations')
      .select('*')
      .eq('token', token)
      .eq('status', 'pending')
      .maybeSingle()
    
    if (isDev) console.log('[Accept Invite] Query result:', { invite: !!invite, error: invErr?.message })
    
    if (invErr) return NextResponse.json({ error: invErr.message }, { status: 500 })
    if (!invite) {
      // Check if invite exists but with different status
      const { data: anyInvite } = await serviceClient
        .from('org_invitations')
        .select('status, expires_at, org_id')
        .eq('token', token)
        .maybeSingle()
      
      if (anyInvite) {
        if (isDev) console.log('[Accept Invite] Found invite with status:', anyInvite.status, 'expires:', anyInvite.expires_at)
        if (anyInvite.status === 'accepted') {
          // Check if user is already a member of this org
          const { data: isMember } = await serviceClient
            .from('org_members')
            .select('org_id')
            .eq('org_id', anyInvite.org_id)
            .eq('user_id', user.id)
            .maybeSingle()
          
          if (isMember) {
            return NextResponse.json({ 
              error: 'You have already joined this organization!',
              alreadyMember: true,
              org_id: anyInvite.org_id
            }, { status: 400 })
          }
          return NextResponse.json({ error: 'This invitation has already been accepted by another user' }, { status: 400 })
        }
        if (new Date(anyInvite.expires_at) < new Date()) {
          return NextResponse.json({ error: 'This invitation has expired' }, { status: 400 })
        }
      }
      return NextResponse.json({ error: 'Invalid or expired invite' }, { status: 400 })
    }

    // Check if expired
    if (new Date(invite.expires_at) < new Date()) {
      return NextResponse.json({ error: 'This invitation has expired' }, { status: 400 })
    }

    // Check if user is already a member of this org
    const { data: existing } = await serviceClient
      .from('org_members')
      .select('org_id, user_id')
      .eq('org_id', invite.org_id)
      .eq('user_id', user.id)
      .limit(1)
    
    if (existing && existing.length > 0) {
      // User is already a member - mark invite as accepted and return success
      await serviceClient
        .from('org_invitations')
        .update({ status: 'accepted' })
        .eq('id', invite.id)
      
      return NextResponse.json({ 
        success: true, 
        org_id: invite.org_id,
        message: 'You are already a member of this organization!'
      })
    }

    // Ensure user profile exists (create if not)
    const { data: existingProfile } = await serviceClient
      .from('user_profiles')
      .select('id')
      .eq('id', user.id)
      .maybeSingle()
    
    if (!existingProfile) {
      if (isDev) console.log('[Accept Invite] Creating user profile for:', user.id, user.email)
      const { error: profileError } = await serviceClient
        .from('user_profiles')
        .insert({
          id: user.id,
          email: user.email,
          username: user.email?.split('@')[0] || 'user',
          full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
        })
      
      if (profileError) {
        console.error('[Accept Invite] Error creating user profile:', profileError)
        // Continue anyway - member will still be added
      }
    }

    // Add user as member
    const { error: insErr } = await serviceClient
      .from('org_members')
      .insert({ org_id: invite.org_id, user_id: user.id, role: invite.role })
    if (insErr) {
      // Check if it's a duplicate key error (user already member)
      if (insErr.message?.includes('duplicate key') || insErr.code === '23505') {
        await serviceClient
          .from('org_invitations')
          .update({ status: 'accepted' })
          .eq('id', invite.id)
        
        return NextResponse.json({ 
          success: true, 
          org_id: invite.org_id,
          message: 'You are already a member of this organization!'
        })
      }
      console.error('[Accept Invite] Insert member error:', insErr)
      return NextResponse.json({ error: insErr.message }, { status: 500 })
    }

    // Mark invite as accepted
    const { error: updErr } = await serviceClient
      .from('org_invitations')
      .update({ status: 'accepted' })
      .eq('id', invite.id)
    if (updErr) {
      console.error('[Accept Invite] Update invite error:', updErr)
      // Don't fail if we can't update the invite status - user is already added
    }

    // Create a default personal workspace for the new member
    const userName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'My'
    try {
      const { data: personalWs, error: pwsErr } = await serviceClient
        .from('workspaces')
        .insert({
          name: `${userName}'s Personal`,
          color: 'bg-indigo-500',
          description: 'Your personal workspace for individual tasks',
          created_by: user.id,
          org_id: invite.org_id,
          is_personal: true,
        } as any)
        .select()
        .single()

      if (!pwsErr && personalWs) {
        await serviceClient.from('workspace_members').insert({
          workspace_id: (personalWs as any).id,
          user_id: user.id,
          role: 'admin',
        } as any)
      } else {
        console.warn('[Accept Invite] Could not create personal workspace:', pwsErr?.message)
      }
    } catch (e) {
      console.warn('[Accept Invite] Personal workspace creation failed (non-fatal):', e)
    }

    if (isDev) console.log('[Accept Invite] Success! User', user.id, 'joined org', invite.org_id)
    return NextResponse.json({ success: true, org_id: invite.org_id })
  } catch (e) {
    console.error('org-invitations ACCEPT error', e)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
