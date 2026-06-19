import { NextResponse } from "next/server"
import { createServerSupabaseClientFromHeaders, createServiceRoleClient } from "@/lib/supabase"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"

const isDev = process.env.NODE_ENV !== 'production'

export async function GET(request: Request) {
  try {
    // OWASP: Rate limit read endpoints
    const rl = rateLimit(request, { name: 'org-members:GET', ...RATE_LIMITS.READ })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const orgId = searchParams.get('orgId')

    if (!orgId) {
      return NextResponse.json({ error: "orgId is required" }, { status: 400 })
    }

    // Use service role client to bypass RLS
    const serviceClient = createServiceRoleClient()

    // Verify user is member of this org
    const { data: membership } = await serviceClient
      .from('org_members')
      .select('role')
      .eq('org_id', orgId)
      .eq('user_id', user.id)
      .single()

    if (!membership) {
      return NextResponse.json({ error: "Not a member of this organization" }, { status: 403 })
    }

    // Get all members (note: schema uses created_at, not joined_at)
    const { data: membersRaw, error } = await serviceClient
      .from('org_members')
      .select('user_id, role, created_at')
      .eq('org_id', orgId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error("Get org members error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    if (isDev) console.log('[org-members] Found', membersRaw?.length, 'raw members for org', orgId)

    // Fetch profiles for all member user_ids
    const userIds = (membersRaw || []).map(m => m.user_id)
    let profilesMap: Record<string, any> = {}
    
    if (userIds.length > 0) {
      const { data: profiles, error: profilesError } = await serviceClient
        .from('user_profiles')
        .select('id, username, full_name, email, avatar_url')
        .in('id', userIds)
      
      if (profilesError) {
        console.error("Get profiles error:", profilesError)
      } else {
        for (const p of (profiles || [])) {
          profilesMap[p.id] = p
        }
      }
      console.log('[org-members] Found', profiles?.length, 'profiles')
    }

    // Also try to get user info from auth.users for those without profiles
    // This requires checking if user exists in auth but not in profiles
    const missingProfileIds = userIds.filter(id => !profilesMap[id])
    if (missingProfileIds.length > 0) {
      console.log('[org-members] Missing profiles for:', missingProfileIds.length, 'users')
      // For users without profiles, we'll use their auth email
      // The service role can access auth.users via admin API
      for (const userId of missingProfileIds) {
        try {
          const { data: authUser } = await serviceClient.auth.admin.getUserById(userId)
          if (authUser?.user) {
            profilesMap[userId] = {
              id: userId,
              username: authUser.user.email?.split('@')[0] || 'user',
              full_name: authUser.user.user_metadata?.full_name || authUser.user.email?.split('@')[0] || 'Unknown',
              email: authUser.user.email,
              avatar_url: authUser.user.user_metadata?.avatar_url || null
            }
          }
        } catch (e) {
          console.error('[org-members] Error fetching auth user:', userId, e)
        }
      }
    }

    // Combine members with profiles
    const members = (membersRaw || []).map(m => ({
      user_id: m.user_id,
      role: m.role,
      joined_at: m.created_at,
      user_profiles: profilesMap[m.user_id] || {
        id: m.user_id,
        username: 'Unknown',
        full_name: 'Unknown User',
        email: null,
        avatar_url: null
      }
    }))

    console.log('[org-members] Returning', members.length, 'members with profiles')
    return NextResponse.json({ members })
  } catch (error: any) {
    console.error("Get org members error:", error)
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    // OWASP: Rate limit write endpoints
    const rl = rateLimit(request, { name: 'org-members:PATCH', ...RATE_LIMITS.WRITE })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { orgId, userId, role } = await request.json()

    if (!orgId || !userId || !role) {
      return NextResponse.json({ error: "orgId, userId, and role are required" }, { status: 400 })
    }

    // Verify requester is admin or owner
    const { data: requesterMembership } = await supabase
      .from('org_members')
      .select('role')
      .eq('org_id', orgId)
      .eq('user_id', user.id)
      .single()

    if (!requesterMembership || !['owner', 'admin'].includes(requesterMembership.role.toLowerCase())) {
      return NextResponse.json({ error: "Only owners and admins can update member roles" }, { status: 403 })
    }

    // Prevent changing owner role
    const { data: targetMember } = await supabase
      .from('org_members')
      .select('role')
      .eq('org_id', orgId)
      .eq('user_id', userId)
      .single()

    if (targetMember?.role.toLowerCase() === 'owner') {
      return NextResponse.json({ error: "Cannot change owner role" }, { status: 403 })
    }

    // Update role
    const { error } = await supabase
      .from('org_members')
      .update({ role })
      .eq('org_id', orgId)
      .eq('user_id', userId)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Update member role error:", error)
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    // OWASP: Rate limit write endpoints
    const rl = rateLimit(request, { name: 'org-members:DELETE', ...RATE_LIMITS.WRITE })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const orgId = searchParams.get('orgId')
    const userId = searchParams.get('userId')

    if (!orgId || !userId) {
      return NextResponse.json({ error: "orgId and userId are required" }, { status: 400 })
    }

    // Verify requester is admin or owner
    const { data: requesterMembership } = await supabase
      .from('org_members')
      .select('role')
      .eq('org_id', orgId)
      .eq('user_id', user.id)
      .single()

    if (!requesterMembership || !['owner', 'admin'].includes(requesterMembership.role.toLowerCase())) {
      return NextResponse.json({ error: "Only owners and admins can remove members" }, { status: 403 })
    }

    // Prevent removing owner
    const { data: targetMember } = await supabase
      .from('org_members')
      .select('role')
      .eq('org_id', orgId)
      .eq('user_id', userId)
      .single()

    if (targetMember?.role.toLowerCase() === 'owner') {
      return NextResponse.json({ error: "Cannot remove owner from organization" }, { status: 403 })
    }

    // Remove member
    const { error } = await supabase
      .from('org_members')
      .delete()
      .eq('org_id', orgId)
      .eq('user_id', userId)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Update org usage
    await supabase.rpc('decrement_org_seats', { p_org_id: orgId })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Remove member error:", error)
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 })
  }
}
