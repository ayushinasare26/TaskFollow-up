import { NextResponse } from 'next/server'
import { createServerSupabaseClientFromHeaders } from '@/lib/supabase'
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit'

// PATCH /api/notifications/[id] -> mark a single notification as read
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    // OWASP: Rate limit write endpoints
    const rl = rateLimit(request, { name: 'notifications/id:PATCH', ...RATE_LIMITS.WRITE })
    if (rl) return rl

    const { id } = params
    const supabase = createServerSupabaseClientFromHeaders(request.headers)
    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser()
    if (userErr) return NextResponse.json({ error: userErr.message }, { status: 401 })
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { error } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('id', id)
      .eq('user_id', user.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Failed to mark as read' }, { status: 500 })
  }
}
