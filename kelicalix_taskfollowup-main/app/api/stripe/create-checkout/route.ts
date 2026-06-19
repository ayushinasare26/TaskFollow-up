import { NextResponse } from "next/server"
import { createServerSupabaseClientFromHeaders } from "@/lib/supabase"
// import Stripe from "stripe"

// TODO: Install stripe package: npm install stripe
// const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
//   apiVersion: "2024-11-20.acacia",
// })

export async function POST(request: Request) {
  // TODO: Install Stripe package and configure
  return NextResponse.json(
    { error: "Stripe not configured yet. Please install: npm install stripe" },
    { status: 501 }
  )
}
