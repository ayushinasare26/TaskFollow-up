import { NextResponse } from "next/server"
// import { createClient } from "@supabase/supabase-js"
// import Stripe from "stripe"

// TODO: Install Stripe package and configure webhooks

export async function POST(request: Request) {
  return NextResponse.json(
    { error: "Stripe webhooks not configured yet" },
    { status: 501 }
  )
}
