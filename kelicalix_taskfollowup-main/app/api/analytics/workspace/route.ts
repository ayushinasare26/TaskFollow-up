import { NextResponse } from 'next/server'
import { createServerSupabaseClientFromHeaders } from '@/lib/supabase'
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit'

function parseRange(url: string) {
  const { searchParams } = new URL(url)
  const from = searchParams.get('from')
  const to = searchParams.get('to')
  const id = searchParams.get('id')
  const fromDate = from ? new Date(from) : null
  const toDate = to ? new Date(to) : null
  return { id, fromDate, toDate }
}

function withinRange(d: string | null | undefined, fromDate: Date | null, toDate: Date | null) {
  if (!d) return false
  const t = new Date(d).getTime()
  if (Number.isNaN(t)) return false
  if (fromDate && t < fromDate.getTime()) return false
  if (toDate && t > toDate.getTime()) return false
  return true
}

export async function GET(request: Request) {
  try {
    // OWASP: Rate limit read endpoints
    const rl = rateLimit(request, { name: 'analytics/workspace:GET', ...RATE_LIMITS.READ })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(request.headers)
    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser()
    if (userErr) return NextResponse.json({ error: userErr.message }, { status: 401 })
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { id, fromDate, toDate } = parseRange(request.url)
    if (!id) return NextResponse.json({ error: 'workspace id is required' }, { status: 400 })

    // Fetch tasks for workspace
    const baseSelect = 'id,title,status,priority,progress,created_at,due_date,completed_at,workspace_id'
    let q = supabase.from('tasks').select(baseSelect).eq('workspace_id', id)
    const { data: tasksRaw, error: tErr } = await q
    if (tErr) return NextResponse.json({ error: tErr.message }, { status: 500 })
    let tasks = tasksRaw || []

    if (fromDate || toDate) {
      tasks = tasks.filter((t) => withinRange(t.created_at, fromDate, toDate))
    }

    const now = Date.now()
    const kpi = {
      total: tasks.length,
      completed: tasks.filter((t) => t.status === 'completed').length,
      inProgress: tasks.filter((t) => t.status === 'inProgress').length,
      todo: tasks.filter((t) => t.status === 'todo').length,
      overdue: tasks.filter((t) => t.due_date && new Date(t.due_date).getTime() < now && t.status !== 'completed').length,
      onTimeRate: null as number | null,
      avgCompletionHours: null as number | null,
      avgProgress: tasks.length ? Math.round(tasks.reduce((s, t) => s + (t.progress || 0), 0) / tasks.length) : 0,
    }

    const createdSeriesMap = new Map<string, number>()
    const completedSeriesMap = new Map<string, number>()
    let completedCount = 0
    let onTimeCount = 0
    let totalCompletionHours = 0
    for (const t of tasks) {
      if (!t.created_at) continue
      const d = new Date(t.created_at)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      createdSeriesMap.set(key, (createdSeriesMap.get(key) || 0) + 1)
      if (t.completed_at) {
        const cd = new Date(t.completed_at)
        const ckey = `${cd.getFullYear()}-${String(cd.getMonth() + 1).padStart(2, '0')}-${String(cd.getDate()).padStart(2, '0')}`
        completedSeriesMap.set(ckey, (completedSeriesMap.get(ckey) || 0) + 1)
        completedCount += 1
        if (t.due_date) {
          if (cd.getTime() <= new Date(t.due_date).getTime()) onTimeCount += 1
        }
        const chours = Math.max(0, (cd.getTime() - d.getTime()) / (1000 * 60 * 60))
        totalCompletionHours += chours
      }
    }
    if (completedCount > 0) {
      kpi.onTimeRate = Math.round((onTimeCount / completedCount) * 100)
      kpi.avgCompletionHours = Math.round(totalCompletionHours / completedCount)
    }

    // contributors (by assignee) counts
    const { data: assRows, error: aErr } = await supabase
      .from('task_assignees')
      .select('user_id, task_id, user_profiles!task_assignees_user_id_fkey(id,username,full_name,avatar_url)')
      .in('task_id', tasks.map((t) => t.id))
    if (aErr) return NextResponse.json({ error: aErr.message }, { status: 500 })

    const completedSet = new Set<string>(tasks.filter((t) => t.status === 'completed').map((t) => t.id))
    const contrib = new Map<string, { userId: string; name: string; avatar?: string | null; totalCount: number; completedCount: number }>()
    for (const row of assRows || []) {
      const uid = row.user_id as string
      const up = (row as any).user_profiles || {}
      if (!contrib.has(uid)) {
        contrib.set(uid, {
          userId: uid,
          name: up.username || up.full_name || 'Unknown',
          avatar: up.avatar_url || null,
          totalCount: 0,
          completedCount: 0,
        })
      }
      const c = contrib.get(uid)!
      c.totalCount += 1
      if (completedSet.has(row.task_id as string)) c.completedCount += 1
    }

    const series = {
      created: Array.from(createdSeriesMap.entries()).sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, count]) => ({ date, count })),
      completed: Array.from(completedSeriesMap.entries()).sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, count]) => ({ date, count })),
      burndown: [] as { date: string; open: number }[], // skipped for now
    }

    const statusDist = [
      { name: 'todo', value: kpi.todo },
      { name: 'inProgress', value: kpi.inProgress },
      { name: 'completed', value: kpi.completed },
    ]
    const priorities = ['high', 'normal', 'low']
    const priorityDist = priorities.map((p) => ({ name: p, value: tasks.filter((t) => t.priority === p).length }))

    return NextResponse.json({
      kpis: kpi,
      series,
      distributions: { status: statusDist, priority: priorityDist },
      contributors: Array.from(contrib.values()).sort((a, b) => b.completedCount - a.completedCount).slice(0, 10),
    })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Failed to compute workspace analytics' }, { status: 500 })
  }
}
