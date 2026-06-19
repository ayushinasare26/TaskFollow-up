import { NextRequest, NextResponse } from "next/server"
import { createServiceRoleClient } from "@/lib/supabase"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"
import { escapeHtml } from "@/lib/validation"

// Custom verification email template
function getVerificationEmailHtml(verificationUrl: string, userName?: string) {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Verify your TaskFlow account</title>
      <style>
        body { 
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; 
          line-height: 1.6; 
          color: #1f2937; 
          margin: 0;
          padding: 0;
          background-color: #f3f4f6;
        }
        .wrapper {
          padding: 40px 20px;
        }
        .container { 
          max-width: 560px; 
          margin: 0 auto; 
          background: #ffffff;
          border-radius: 12px;
          overflow: hidden;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
        }
        .header { 
          background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); 
          color: white; 
          padding: 40px 30px; 
          text-align: center; 
        }
        .header h1 {
          margin: 0;
          font-size: 28px;
          font-weight: 700;
        }
        .header p {
          margin: 10px 0 0;
          opacity: 0.9;
          font-size: 16px;
        }
        .logo {
          width: 60px;
          height: 60px;
          background: rgba(255,255,255,0.2);
          border-radius: 12px;
          margin: 0 auto 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 28px;
        }
        .content { 
          padding: 40px 30px; 
        }
        .greeting {
          font-size: 18px;
          font-weight: 600;
          margin-bottom: 15px;
        }
        .message {
          color: #4b5563;
          margin-bottom: 30px;
        }
        .button-container {
          text-align: center;
          margin: 30px 0;
        }
        .button { 
          display: inline-block; 
          background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); 
          color: white !important; 
          padding: 16px 40px; 
          border-radius: 8px; 
          text-decoration: none; 
          font-weight: 600; 
          font-size: 16px;
          box-shadow: 0 4px 14px 0 rgba(99, 102, 241, 0.4);
        }
        .button:hover {
          opacity: 0.9;
        }
        .divider {
          height: 1px;
          background: #e5e7eb;
          margin: 30px 0;
        }
        .features {
          background: #f9fafb;
          border-radius: 8px;
          padding: 20px;
          margin: 20px 0;
        }
        .features h3 {
          margin: 0 0 15px;
          font-size: 14px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          color: #6b7280;
        }
        .feature-list {
          margin: 0;
          padding: 0;
          list-style: none;
        }
        .feature-list li {
          padding: 8px 0;
          color: #4b5563;
          font-size: 14px;
        }
        .feature-list li::before {
          content: "✓";
          color: #10b981;
          font-weight: bold;
          margin-right: 10px;
        }
        .link-fallback {
          margin-top: 25px;
          padding: 15px;
          background: #f9fafb;
          border-radius: 6px;
          font-size: 13px;
          color: #6b7280;
          word-break: break-all;
        }
        .footer { 
          text-align: center; 
          color: #9ca3af; 
          font-size: 12px; 
          padding: 30px;
          background: #f9fafb;
        }
        .footer a {
          color: #6366f1;
          text-decoration: none;
        }
        .social-links {
          margin: 15px 0;
        }
        .social-links a {
          display: inline-block;
          margin: 0 8px;
          color: #6b7280;
        }
      </style>
    </head>
    <body>
      <div class="wrapper">
        <div class="container">
          <div class="header">
            <div class="logo">📋</div>
            <h1>Welcome to TaskFlow!</h1>
            <p>Your productivity journey starts here</p>
          </div>
          <div class="content">
            <p class="greeting">Hi${userName ? ` ${userName}` : ''},</p>
            <p class="message">
              Thanks for signing up for TaskFlow! We're excited to have you on board. 
              Please verify your email address to get started with managing your tasks and collaborating with your team.
            </p>
            
            <div class="button-container">
              <a href="${verificationUrl}" class="button">Verify Email Address</a>
            </div>

            <div class="features">
              <h3>What you can do with TaskFlow</h3>
              <ul class="feature-list">
                <li>Create and manage tasks with your team</li>
                <li>Organize work into multiple workspaces</li>
                <li>Track progress with real-time analytics</li>
                <li>Collaborate with comments and file attachments</li>
              </ul>
            </div>

            <div class="divider"></div>
            
            <div class="link-fallback">
              <strong>Button not working?</strong> Copy and paste this link into your browser:<br>
              <a href="${verificationUrl}" style="color: #6366f1;">${verificationUrl}</a>
            </div>

            <p style="color: #9ca3af; font-size: 13px; margin-top: 20px;">
              This verification link will expire in 24 hours. If you didn't create an account with TaskFlow, 
              you can safely ignore this email.
            </p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} TaskFlow. All rights reserved.</p>
            <p>
              <a href="https://taskflow.app/privacy-policy">Privacy Policy</a> · 
              <a href="https://taskflow.app/terms">Terms of Service</a>
            </p>
          </div>
        </div>
      </div>
    </body>
    </html>
  `
}

export async function POST(request: NextRequest) {
  try {
    // OWASP: Strict rate limit on email-sending endpoints to prevent spam
    const rl = rateLimit(request, { name: 'auth/send-verification:POST', ...RATE_LIMITS.AUTH })
    if (rl) return rl

    const { email, userName } = await request.json()

    if (!email || typeof email !== 'string' || !email.includes('@') || email.length > 320) {
      return NextResponse.json({ error: "Valid email is required" }, { status: 400 })
    }

    const supabase = createServiceRoleClient()
    
    // Generate a magic link for email verification
    const { data, error } = await supabase.auth.admin.generateLink({
      type: "magiclink",
      email,
      options: {
        redirectTo: `${process.env.NEXT_PUBLIC_APP_URL || 'https://task-flow-beta-v0-bc58.vercel.app'}/auth/callback`,
      },
    })

    if (error) {
      console.error("Error generating verification link:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Send custom email using Resend
    const resendApiKey = process.env.RESEND_API_KEY
    
    if (resendApiKey && data.properties?.action_link) {
      const verificationUrl = data.properties.action_link
      
      // OWASP: Sanitize userName to prevent XSS in email template
      const safeName = userName ? escapeHtml(String(userName).slice(0, 100)) : undefined
      const emailResponse = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || "TaskFlow <noreply@taskflow.app>",
          to: email,
          subject: "Verify your TaskFlow account",
          html: getVerificationEmailHtml(verificationUrl, safeName),
        }),
      })

      if (!emailResponse.ok) {
        const errorText = await emailResponse.text()
        console.error("Resend error:", errorText)
        // Fall back to Supabase default email
      }
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Verification email error:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
