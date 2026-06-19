/**
 * Analytics API — top-level entry point.
 *
 * Sub-routes:
 *   GET /api/analytics/user      — KPIs, series, distributions for the authenticated user
 *   GET /api/analytics/workspace — KPIs, series, distributions for a specific workspace
 *
 * This top-level route is intentionally a stub; all analytics are served by the sub-routes above.
 */
import { NextResponse } from 'next/server'

export async function GET() {
  return NextResponse.json(
    {
      message: 'Use /api/analytics/user or /api/analytics/workspace',
      endpoints: {
        user: '/api/analytics/user?from=<iso>&to=<iso>&workspaceId=<uuid>',
        workspace: '/api/analytics/workspace?id=<uuid>&from=<iso>&to=<iso>',
      },
    },
    { status: 200 },
  )
}
