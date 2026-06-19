import { NextResponse } from "next/server"
import { createServerSupabaseClient } from "@/lib/supabase"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"

export async function GET(request: Request) {
  try {
    // OWASP: Rate limit read endpoints
    const rl = rateLimit(request, { name: 'meetings:GET', ...RATE_LIMITS.READ })
    if (rl) return rl

    const { searchParams } = new URL(request.url)
    const workspaceId = searchParams.get("workspaceId")
    const upcoming = searchParams.get("upcoming") === "true"

    const supabase = createServerSupabaseClient()

    let query = supabase.from("meetings").select(`
        *,
        attendees:meeting_attendees(
          users(id, username, avatar_url)
        )
      `)

    if (workspaceId) {
      query = query.eq("workspace_id", workspaceId)
    }

    if (upcoming) {
      // Get meetings that are happening now or in the future
      const now = new Date().toISOString()
      query = query.gte("end_time", now)
    }

    const { data, error } = await query.order("start_time", { ascending: true })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ meetings: data })
  } catch (error) {
    console.error("Error fetching meetings:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    // OWASP: Rate limit write endpoints
    const rl = rateLimit(request, { name: 'meetings:POST', ...RATE_LIMITS.WRITE })
    if (rl) return rl

    const supabase = createServerSupabaseClient()
    const meetingData = await request.json()

    if (!meetingData.title || !meetingData.start_time || !meetingData.end_time || !meetingData.workspace_id) {
      return NextResponse.json({ error: "Title, start_time, end_time, and workspace_id are required" }, { status: 400 })
    }

    // Insert the meeting
    const { data: meeting, error: meetingError } = await supabase
      .from("meetings")
      .insert({
        title: meetingData.title,
        start_time: meetingData.start_time,
        end_time: meetingData.end_time,
        is_live: meetingData.is_live || false,
        zoom_link: meetingData.zoom_link,
        workspace_id: meetingData.workspace_id,
        created_by: meetingData.created_by,
      })
      .select()
      .single()

    if (meetingError) {
      return NextResponse.json({ error: meetingError.message }, { status: 500 })
    }

    // Add attendees if provided
    if (meetingData.attendees && meetingData.attendees.length > 0) {
      const attendeeData = meetingData.attendees.map((userId: string) => ({
        meeting_id: meeting.id,
        user_id: userId,
      }))

      const { error: attendeeError } = await supabase.from("meeting_attendees").insert(attendeeData)

      if (attendeeError) {
        return NextResponse.json({ error: attendeeError.message }, { status: 500 })
      }
    }

    return NextResponse.json({ meeting })
  } catch (error) {
    console.error("Error creating meeting:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
