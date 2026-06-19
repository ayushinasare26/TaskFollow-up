import { NextResponse } from 'next/server'
import { createServerSupabaseClientFromHeaders } from '@/lib/supabase'
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit'

function parseRange(url: string) {
  const { searchParams } = new URL(url)
  const from = searchParams.get('from')
  const to = searchParams.get('to')
  const fromDate = from ? new Date(from) : null
  const toDate = to ? new Date(to) : null
  const workspaceId = searchParams.get('workspaceId')
  return { fromDate, toDate, workspaceId }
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
    const rl = rateLimit(request, { name: 'analytics/user:GET', ...RATE_LIMITS.READ })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(request.headers)
    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser()
    if (userErr) return NextResponse.json({ error: userErr.message }, { status: 401 })
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { fromDate, toDate, workspaceId } = parseRange(request.url)

    // get tasks created by the user
    const baseSelect = `id,title,status,priority,progress,created_at,due_date,completed_at,workspace_id`
    let qCreated = supabase.from('tasks').select(baseSelect).eq('created_by', user.id)
    const { data: created, error: cErr } = await qCreated
    if (cErr) return NextResponse.json({ error: cErr.message }, { status: 500 })

    // get tasks where user is an assignee
    const { data: assRows, error: aErr } = await supabase
      .from('task_assignees')
      .select('task_id')
      .eq('user_id', user.id)
    if (aErr) return NextResponse.json({ error: aErr.message }, { status: 500 })
    const assIds = (assRows || []).map((r: any) => r.task_id)

    let assigned: any[] = []
    if (assIds.length > 0) {
      const { data: aTasks, error: atErr } = await supabase
        .from('tasks')
        .select(baseSelect)
        .in('id', assIds)
      if (atErr) return NextResponse.json({ error: atErr.message }, { status: 500 })
      assigned = aTasks || []
    }

    // merge and de-dup
    const map = new Map<string, any>()
    for (const t of created || []) map.set(t.id, t)
    for (const t of assigned) map.set(t.id, t)
    let tasks = Array.from(map.values())

    // filter by created_at range if provided
    if (fromDate || toDate) {
      tasks = tasks.filter((t) => withinRange(t.created_at, fromDate, toDate))
    }

    // optional filter by workspace
    if (workspaceId) {
      tasks = tasks.filter((t) => String(t.workspace_id) === String(workspaceId))
    }

    // compute metrics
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

    // series: created per day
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

    const series = {
      created: Array.from(createdSeriesMap.entries()).sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, count]) => ({ date, count })),
      completed: Array.from(completedSeriesMap.entries()).sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, count]) => ({ date, count })),
      burndown: [] as { date: string; open: number }[], // skip for now
    }

    // distributions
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
    })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Failed to compute user analytics' }, { status: 500 })
  }
}
