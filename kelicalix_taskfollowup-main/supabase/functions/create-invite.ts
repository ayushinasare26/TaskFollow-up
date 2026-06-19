// Supabase Edge Function: create-invite
// Deno runtime
import { serve } from "https://deno.land/std@0.224.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

serve(async (req) => {
  try {
    const url = Deno.env.get("SUPABASE_URL") as string
    const anon = Deno.env.get("SUPABASE_ANON_KEY") as string
    const supabase = createClient(url, anon, {
      global: { headers: { Authorization: req.headers.get("Authorization") || "" } },
    })

    const { data: auth } = await supabase.auth.getUser()
    const user = auth?.user
    if (!user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 })

    const isSuper = (user.email || "") === "amritanshsingh2085@gmail.com"

    const body = await req.json()
    const { email, college_id, role_name, department, expires_at } = body || {}
    if (!email || !college_id || !role_name) {
      return new Response(JSON.stringify({ error: "email, college_id, and role_name are required" }), { status: 400 })
    }

    // Validate college and role
    const { data: college, error: cErr } = await supabase.from("colleges").select("id,name,email_domain").eq("id", college_id).maybeSingle()
    if (cErr || !college) return new Response(JSON.stringify({ error: "Invalid college" }), { status: 400 })

    const { data: role, error: rErr } = await supabase.from("roles").select("id,name").eq("name", role_name).maybeSingle()
    if (rErr || !role) return new Response(JSON.stringify({ error: "Invalid role" }), { status: 400 })

    // Caller must be director/deputy_director in same college unless super-dev
    if (!isSuper) {
      const { data: callerProfile } = await supabase.from("user_profiles").select("id,college_id").eq("id", user.id).maybeSingle()
      if (!callerProfile || callerProfile.college_id !== college_id) {
        return new Response(JSON.stringify({ error: "Forbidden: cross-college" }), { status: 403 })
      }
      const { data: callerRoles } = await supabase
        .from("user_roles")
        .select("roles(name)")
        .eq("user_id", user.id)
        .eq("college_id", college_id)
      const names = (callerRoles || []).map((r: any) => r.roles?.name)
      if (!names.includes("director") && !names.includes("deputy_director")) {
        return new Response(JSON.stringify({ error: "Forbidden: insufficient role" }), { status: 403 })
      }
    }

    // Validate invited email domain matches college
    const domain = String(email).split("@")[1] || ""
    if (!isSuper && domain !== college.email_domain) {
      return new Response(JSON.stringify({ error: "Email domain does not match college" }), { status: 400 })
    }

    // Generate token
    const token = crypto.randomUUID() + "-" + crypto.getRandomValues(new Uint32Array(1))[0].toString(16)

    // Insert invitation
    const { error: iErr, data: invite } = await supabase
      .from("invitations")
      .insert({
        token,
        email,
        college_id,
        role_id: role.id,
        department: department || null,
        invited_by: user.id,
        status: "pending",
        expires_at: expires_at ? new Date(expires_at).toISOString() : new Date(Date.now() + 7 * 864e5).toISOString(),
      })
      .select()
      .single()
    if (iErr) return new Response(JSON.stringify({ error: iErr.message }), { status: 500 })

    return new Response(JSON.stringify({ success: true, invite }), { status: 200 })
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500 })
  }
})
