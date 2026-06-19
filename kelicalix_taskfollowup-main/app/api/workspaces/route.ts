import { NextResponse } from "next/server"
import { createServerSupabaseClientFromHeaders, createServiceRoleClient } from "@/lib/supabase"
import { checkPlanLimit } from "@/lib/plan-limits"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"
import { createWorkspaceSchema, validateBody } from "@/lib/validation"

const isDev = process.env.NODE_ENV !== 'production'

export async function GET(request: Request) {
  try {
    // OWASP: Rate limit read endpoints
    const rl = rateLimit(request, { name: 'workspaces:GET', ...RATE_LIMITS.READ })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const url = new URL(request.url)
    const orgIdParam = url.searchParams.get('orgId')
    
    if (isDev) console.log('GET /api/workspaces - user:', user.id, 'orgId:', orgIdParam)

    // Use service role client to bypass RLS for reads
    const serviceClient = createServiceRoleClient()

    const email = user.email || ""
    const isSuper = email === "amritanshsingh2085@gmail.com"
    const { data: me } = await serviceClient
      .from('user_profiles')
      .select('id,college_id')
      .eq('id', user.id)
      .maybeSingle()

    // Directors/deputy in same college can see all college workspaces; others only memberships
    let isCollegeDirector = false
    if (me?.college_id) {
      const { data: roles } = await serviceClient
        .from('user_roles')
        .select('roles(name)')
        .eq('user_id', user.id)
        .eq('college_id', me.college_id)
      const names = (roles || []).map((r: any) => r.roles?.name)
      isCollegeDirector = names.includes('director') || names.includes('deputy_director')
    }

    let query = serviceClient.from('workspaces').select(`
      id,
      name,
      description,
      color,
      created_at,
      created_by,
      college_id,
      org_id,
      is_personal,
      workspace_members(
        user_id,
        role,
        user_profiles!workspace_members_user_id_fkey(
          id,
          username,
          full_name,
          avatar_url
        )
      )
    `)
    let data: any[] | null = null
    let error: any = null
    if (orgIdParam) {
      // When orgId is provided, enforce membership to that org unless super
      if (!isSuper) {
        const { data: membershipRows, error: memErr } = await serviceClient
          .from('org_members' as any)
          .select('org_id, role')
          .eq('user_id' as any, user.id as any)
          .eq('org_id' as any, orgIdParam as any)
          .limit(1)
        if (memErr) return NextResponse.json({ error: memErr.message }, { status: 500 })
        const membership = (membershipRows as any[])?.[0]
        if (!membership) {
          if (isDev) console.log('User not member of org:', orgIdParam)
          return NextResponse.json({ workspaces: [] })
        }
        
        // Check if user is owner/admin - they can see all workspaces
        const orgRole = (membership.role || '').toLowerCase()
        const isOrgAdmin = orgRole === 'owner' || orgRole === 'admin'
        
        if (!isOrgAdmin) {
          // Regular members only see workspaces they're assigned to
          const { data: workspaceMemberships, error: wmErr } = await serviceClient
            .from('workspace_members')
            .select('workspace_id')
            .eq('user_id', user.id)
          
          if (wmErr) return NextResponse.json({ error: wmErr.message }, { status: 500 })
          
          const workspaceIds = (workspaceMemberships || []).map((wm: any) => wm.workspace_id)
          if (isDev) console.log('Member workspace access:', workspaceIds.length, 'workspaces')
          
          if (workspaceIds.length === 0) {
            return NextResponse.json({ workspaces: [] })
          }
          
          // Filter by both org and workspace membership
          const res = await query
            .eq('org_id', orgIdParam)
            .in('id', workspaceIds)
            .order('created_at', { ascending: false })
          data = res.data as any[]
          error = res.error
          if (isDev) console.log('Member workspaces found:', data?.length)
        } else {
          // Owner/Admin can see all workspaces in org
          if (isDev) console.log('Admin fetching all workspaces for org:', orgIdParam)
          const res = await query.eq('org_id', orgIdParam).order('created_at', { ascending: false })
          data = res.data as any[]
          error = res.error
          if (isDev) console.log('Workspaces found:', data?.length, 'error:', error?.message)
        }
      } else {
        // Super user can see all
        if (isDev) console.log('Super user fetching workspaces for org:', orgIdParam)
        const res = await query.eq('org_id', orgIdParam).order('created_at', { ascending: false })
        data = res.data as any[]
        error = res.error
      }
    } else if (!isSuper && !(isCollegeDirector && me?.college_id)) {
      // Regular user: list only memberships
      const { data: mems, error: memErr } = await serviceClient
        .from('workspace_members')
        .select('workspace_id')
        .eq('user_id', user.id)
      if (memErr) return NextResponse.json({ error: memErr.message }, { status: 500 })
      const ids = (mems || []).map((m: any) => m.workspace_id)
      if (isDev) console.log('User workspace memberships:', ids)
      if (ids.length === 0) return NextResponse.json({ workspaces: [] })
      const res = await query.in('id', ids).order('created_at', { ascending: false })
      data = res.data as any[]
      error = res.error
    } else {
      // Super or director/deputy: list all in college (or all when super)
      if (!isSuper && me?.college_id) {
        query = query.eq('college_id', me.college_id)
      }
      const res = await query.order('created_at', { ascending: false })
      data = res.data as any[]
      error = res.error
    }

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    // Filter out other users' personal workspaces — each user should only see their own
    const filtered = (data || []).filter((ws: any) => {
      if (!ws.is_personal) return true          // non-personal → always visible
      return ws.created_by === user.id           // personal → only visible to creator
    })

    // Auto-create personal workspace if the user doesn't have one yet.
    // Works regardless of whether ?orgId= was passed — resolves from membership if needed.
    const hasPersonal = filtered.some((ws: any) => ws.is_personal && ws.created_by === user.id)
    if (!hasPersonal) {
      // Resolve the org to create the personal workspace in
      let personalOrgId: string | null = orgIdParam
      if (!personalOrgId) {
        try {
          const { data: firstOrg } = await serviceClient
            .from('org_members' as any)
            .select('org_id')
            .eq('user_id' as any, user.id as any)
            .limit(1)
            .maybeSingle()
          personalOrgId = (firstOrg as any)?.org_id ?? null
        } catch {
          personalOrgId = null
        }
      }

      if (personalOrgId) {
        try {
          // Get the user's display name for the workspace title
          const displayName = me?.id
            ? (await serviceClient.from('user_profiles').select('full_name, username').eq('id', user.id).maybeSingle()).data
            : null
          const userName = (displayName as any)?.full_name || (displayName as any)?.username || user.email?.split('@')[0] || 'My'

          const { data: newPws, error: pwsErr } = await serviceClient
            .from('workspaces')
            .insert({
              name: `${userName}'s Space`,
              color: 'bg-indigo-500',
              description: 'Your personal workspace for individual tasks',
              created_by: user.id,
              org_id: personalOrgId,
              is_personal: true,
            } as any)
            .select(`
              id, name, description, color, created_at, created_by, college_id, org_id, is_personal,
              workspace_members(
                user_id, role,
                user_profiles!workspace_members_user_id_fkey(id, username, full_name, avatar_url)
              )
            `)
            .single()

          if (!pwsErr && newPws) {
            // Add user as admin of their personal workspace
            await serviceClient.from('workspace_members').insert({
              workspace_id: (newPws as any).id,
              user_id: user.id,
              role: 'admin',
            } as any)
            filtered.unshift(newPws as any)
            if (isDev) console.log('Auto-created personal workspace for user:', user.id, 'in org:', personalOrgId)
          } else {
            console.warn('Auto-create personal workspace failed:', pwsErr?.message)
          }
        } catch (e) {
          console.warn('Personal workspace auto-creation error (non-fatal):', e)
        }
      }
    }

    return NextResponse.json({ workspaces: filtered })
  } catch (error) {
    console.error("Error fetching workspaces:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    // OWASP: Rate limit write endpoints
    const rl = rateLimit(request, { name: 'workspaces:POST', ...RATE_LIMITS.WRITE })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    // OWASP: Validate and sanitize inputs
    const parsed = await validateBody(request, createWorkspaceSchema)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }
    const { name, color, description, orgId: requestOrgId } = parsed.data

    const email = user.email || ""
    const isSuper = email === "amritanshsingh2085@gmail.com"
    
    // Use service role client to get profile (bypasses RLS)
    const serviceClient = createServiceRoleClient()
    const { data: me } = await serviceClient
      .from('user_profiles')
      .select('id,college_id')
      .eq('id', user.id)
      .maybeSingle()
    
    if (!me) {
      return NextResponse.json({ 
        error: 'Please complete your profile setup first',
        redirect: '/profile'
      }, { status: 400 })
    }

    // Org-based creation policy (MVP):
    // - Owner/Admin can create
    // - Manager can create if org_settings.teachers_can_create_workspaces = true
    // - Super-dev email bypass
    let isAllowed = isSuper
    let membership: any = null
    let targetOrgId = requestOrgId
    
    if (!isAllowed) {
      // Find user's membership - use provided orgId or first membership
      let memQuery = supabase
        .from('org_members')
        .select('org_id, role')
        .eq('user_id', user.id)
      
      if (requestOrgId) {
        memQuery = memQuery.eq('org_id', requestOrgId)
      }
      
      const { data: mems, error: memErr } = await memQuery.limit(1)
      if (memErr) return NextResponse.json({ error: memErr.message }, { status: 500 })
      membership = mems?.[0]
      
      if (membership) {
        targetOrgId = membership.org_id
        const role = (membership.role || '').toLowerCase()
        if (role === 'owner' || role === 'admin') {
          isAllowed = true
        } else if (role === 'manager') {
          const { data: settingsRow, error: sErr } = await supabase
            .from('org_settings')
            .select('teachers_can_create_workspaces')
            .eq('org_id', membership.org_id)
            .maybeSingle()
          if (sErr) return NextResponse.json({ error: sErr.message }, { status: 500 })
          isAllowed = !!settingsRow?.teachers_can_create_workspaces
        }
      }
    }
    if (!isAllowed) return NextResponse.json({ error: 'You are not allowed to create workspaces' }, { status: 403 })
    if (!targetOrgId) return NextResponse.json({ error: 'No organization found' }, { status: 400 })

    // Check plan limits before creating workspace
    try {
      const limitCheck = await checkPlanLimit(targetOrgId, 'max_workspaces')
      if (!limitCheck.allowed) {
        return NextResponse.json({ 
          error: `Workspace limit reached (${limitCheck.currentValue}/${limitCheck.maxValue}). Please upgrade your plan to create more workspaces.`,
          limitExceeded: true
        }, { status: 403 })
      }
    } catch (limitError) {
      console.warn('Could not check plan limits:', limitError)
      // Continue anyway if limit check fails (graceful degradation)
    }

    // Insert the workspace (set org_id explicitly; keep college_id for compatibility)
    if (isDev) console.log('Creating workspace:', { name, color, description, org_id: targetOrgId })
    const { data: workspace, error: workspaceError } = await serviceClient
      .from('workspaces')
      .insert({ name, color, description, created_by: user.id, college_id: me?.college_id || null, org_id: targetOrgId } as any)
      .select()
      .single()
    if (workspaceError) {
      console.error('Workspace insert error:', workspaceError)
      return NextResponse.json({ error: workspaceError.message }, { status: 500 })
    }

    // Add the creator as a member with 'admin' role
    const { error: memberError } = await serviceClient.from('workspace_members').insert({
      workspace_id: workspace.id,
      user_id: user.id,
      role: 'admin',
      college_id: me?.college_id || null,
    } as any)
    if (memberError) {
      console.error('Workspace member insert error:', memberError)
      return NextResponse.json({ error: memberError.message }, { status: 500 })
    }

    return NextResponse.json({ workspace })
  } catch (error) {
    console.error("Error creating workspace:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
