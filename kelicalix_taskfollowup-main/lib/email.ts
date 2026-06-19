// Email utility functions using Resend or similar service
// For now, we'll use a simple implementation that can be swapped out
import { escapeHtml } from '@/lib/validation'

interface EmailOptions {
  to: string
  subject: string
  html: string
  text?: string
}

interface InviteEmailData {
  inviteUrl: string
  orgName: string
  inviterName: string
  role: string
}

interface TaskAssignedEmailData {
  taskTitle: string
  taskUrl: string
  assignerName: string
  workspaceName: string
  dueDate?: string
}

interface DueReminderEmailData {
  taskTitle: string
  taskUrl: string
  dueDate: string
  workspaceName: string
}

interface CommentNotificationData {
  taskTitle: string
  taskUrl: string
  commenterName: string
  commentText: string
}

// Base email sending function
export async function sendEmail(options: EmailOptions): Promise<{ success: boolean; error?: string }> {
  const resendApiKey = process.env.RESEND_API_KEY
  const fromEmail = process.env.EMAIL_FROM || 'TaskFollowUp <noreply@taskfollowup.kelicalix.com>'
  
  console.log('[Email] Attempting to send email...')
  console.log('[Email] API Key present:', !!resendApiKey)
  console.log('[Email] From:', fromEmail)
  console.log('[Email] To:', options.to)
  
  if (!resendApiKey) {
    console.log('[Email] No RESEND_API_KEY configured, logging email instead:')
    console.log(`To: ${options.to}`)
    console.log(`Subject: ${options.subject}`)
    console.log(`Body: ${options.text || options.html}`)
    return { success: true }
  }

  try {
    const payload = {
      from: fromEmail,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    }
    
    console.log('[Email] Sending with payload:', JSON.stringify({ ...payload, html: '[HTML content]' }))
    
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    const responseText = await response.text()
    console.log('[Email] Response status:', response.status)
    console.log('[Email] Response body:', responseText)

    if (!response.ok) {
      console.error('[Email] Failed to send:', responseText)
      return { success: false, error: responseText }
    }

    console.log('[Email] Successfully sent!')
    return { success: true }
  } catch (error: any) {
    console.error('[Email] Error:', error)
    return { success: false, error: error.message }
  }
}

// Send organization invite email
export async function sendInviteEmail(to: string, data: InviteEmailData) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 8px 8px 0 0; text-align: center; }
        .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
        .button { display: inline-block; background: #667eea; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600; margin: 20px 0; }
        .footer { text-align: center; color: #6b7280; font-size: 12px; margin-top: 20px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>You're Invited!</h1>
        </div>
        <div class="content">
          <p>Hi there,</p>
          <p><strong>${escapeHtml(data.inviterName)}</strong> has invited you to join <strong>${escapeHtml(data.orgName)}</strong> on TaskFollowUp as a <strong>${escapeHtml(data.role)}</strong>.</p>
          <p>Click the button below to accept the invitation and get started:</p>
          <p style="text-align: center;">
            <a href="${data.inviteUrl}" class="button">Accept Invitation</a>
          </p>
          <p>This invitation will expire in 7 days.</p>
          <p>If you didn't expect this invitation, you can safely ignore this email.</p>
        </div>
        <div class="footer">
          <p>© ${new Date().getFullYear()} TaskFollowUp. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `

  const text = `
You're Invited to ${escapeHtml(data.orgName)}!

${escapeHtml(data.inviterName)} has invited you to join ${escapeHtml(data.orgName)} on TaskFollowUp as a ${escapeHtml(data.role)}.

Accept the invitation: ${data.inviteUrl}

This invitation will expire in 7 days.

If you didn't expect this invitation, you can safely ignore this email.
  `

  return sendEmail({
    to,
    subject: `You're invited to join ${escapeHtml(data.orgName)} on TaskFollowUp`,
    html,
    text,
  })
}

// Send task assigned notification email
export async function sendTaskAssignedEmail(to: string, data: TaskAssignedEmailData) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #3b82f6; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
        .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
        .task-card { background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 20px 0; }
        .button { display: inline-block; background: #3b82f6; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600; }
        .footer { text-align: center; color: #6b7280; font-size: 12px; margin-top: 20px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h2 style="margin: 0;">New Task Assigned</h2>
        </div>
        <div class="content">
          <p><strong>${escapeHtml(data.assignerName)}</strong> assigned you a task in <strong>${escapeHtml(data.workspaceName)}</strong>:</p>
          <div class="task-card">
            <h3 style="margin: 0 0 10px 0;">${escapeHtml(data.taskTitle)}</h3>
            ${data.dueDate ? `<p style="color: #6b7280; margin: 0;">Due: ${escapeHtml(data.dueDate)}</p>` : ''}
          </div>
          <p style="text-align: center;">
            <a href="${data.taskUrl}" class="button">View Task</a>
          </p>
        </div>
        <div class="footer">
          <p>© ${new Date().getFullYear()} TaskFollowUp</p>
        </div>
      </div>
    </body>
    </html>
  `

  return sendEmail({
    to,
    subject: `New task assigned: ${escapeHtml(data.taskTitle)}`,
    html,
  })
}

// Send due date reminder email
export async function sendDueReminderEmail(to: string, data: DueReminderEmailData) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #f59e0b; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
        .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
        .task-card { background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 20px 0; }
        .button { display: inline-block; background: #f59e0b; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600; }
        .footer { text-align: center; color: #6b7280; font-size: 12px; margin-top: 20px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h2 style="margin: 0;">⏰ Task Due Soon</h2>
        </div>
        <div class="content">
          <p>This is a reminder that you have a task due soon:</p>
          <div class="task-card">
            <h3 style="margin: 0 0 10px 0;">${escapeHtml(data.taskTitle)}</h3>
            <p style="color: #f59e0b; font-weight: 600; margin: 0;">Due: ${escapeHtml(data.dueDate)}</p>
            <p style="color: #6b7280; margin: 5px 0 0 0;">Workspace: ${escapeHtml(data.workspaceName)}</p>
          </div>
          <p style="text-align: center;">
            <a href="${data.taskUrl}" class="button">View Task</a>
          </p>
        </div>
        <div class="footer">
          <p>© ${new Date().getFullYear()} TaskFollowUp</p>
        </div>
      </div>
    </body>
    </html>
  `

  return sendEmail({
    to,
    subject: `Reminder: "${escapeHtml(data.taskTitle)}" is due ${escapeHtml(data.dueDate)}`,
    html,
  })
}

// Send comment notification email
export async function sendCommentNotificationEmail(to: string, data: CommentNotificationData) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #8b5cf6; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
        .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
        .comment-card { background: white; border-left: 4px solid #8b5cf6; padding: 15px; margin: 20px 0; }
        .button { display: inline-block; background: #8b5cf6; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600; }
        .footer { text-align: center; color: #6b7280; font-size: 12px; margin-top: 20px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h2 style="margin: 0;">💬 New Comment</h2>
        </div>
        <div class="content">
          <p><strong>${escapeHtml(data.commenterName)}</strong> commented on <strong>${escapeHtml(data.taskTitle)}</strong>:</p>
          <div class="comment-card">
            <p style="margin: 0;">${escapeHtml(data.commentText)}</p>
          </div>
          <p style="text-align: center;">
            <a href="${data.taskUrl}" class="button">View Comment</a>
          </p>
        </div>
        <div class="footer">
          <p>© ${new Date().getFullYear()} TaskFollowUp</p>
        </div>
      </div>
    </body>
    </html>
  `

  return sendEmail({
    to,
    subject: `New comment on "${escapeHtml(data.taskTitle)}"`,
    html,
  })
}
