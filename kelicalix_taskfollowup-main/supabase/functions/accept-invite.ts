// Supabase Edge Function: accept-invite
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

    const body = await req.json()
    const { token } = body || {}
    if (!token) return new Response(JSON.stringify({ error: "token is required" }), { status: 400 })

    // Find invite
    const { data: invite, error: iErr } = await supabase
      .from("invitations")
      .select("id, email, college_id, role_id, status, expires_at")
      .eq("token", token)
      .maybeSingle()
    if (iErr || !invite) return new Response(JSON.stringify({ error: "Invalid token" }), { status: 400 })

    if (invite.status !== "pending") {
      return new Response(JSON.stringify({ error: "Invite not pending" }), { status: 400 })
    }

    if (new Date(invite.expires_at).getTime() < Date.now()) {
      return new Response(JSON.stringify({ error: "Invite expired" }), { status: 400 })
    }

    // Email must match
    if ((user.email || "").toLowerCase() !== String(invite.email).toLowerCase()) {
      return new Response(JSON.stringify({ error: "Email mismatch" }), { status: 400 })
    }

    // Ensure profile exists, assign college
    const { data: profile } = await supabase.from("user_profiles").select("id").eq("id", user.id).maybeSingle()
    if (!profile) {
      await supabase.from("user_profiles").insert({
        id: user.id,
        email: user.email,
        username: (user.email || "").split("@")[0],
        full_name: "",
        role: "staff",
        college_id: invite.college_id,
      } as any)
    } else {
      // Ensure same college
      await supabase.from("user_profiles").update({ college_id: invite.college_id } as any).eq("id", user.id)
    }

    // Add role
    await supabase.from("user_roles").insert({
      user_id: user.id,
      role_id: invite.role_id,
      college_id: invite.college_id,
    } as any)

    // Mark invite accepted
    await supabase.from("invitations").update({ status: "accepted" }).eq("id", invite.id)

    return new Response(JSON.stringify({ success: true }), { status: 200 })
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500 })
  }
})
