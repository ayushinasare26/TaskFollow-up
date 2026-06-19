import { NextResponse } from "next/server"
// import { createServerSupabaseClientFromHeaders } from "@/lib/supabase"
// import Stripe from "stripe"

// TODO: Install Stripe package and configure

export async function POST(request: Request) {
  return NextResponse.json(
    { error: "Stripe portal not configured yet" },
    { status: 501 }
  )
}
