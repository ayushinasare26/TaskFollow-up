"use client"

import { useEffect, useState, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { getSupabaseClient } from "@/lib/supabase"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"

function AcceptInviteContent() {
  const router = useRouter()
  const params = useSearchParams()
  const { user, loading } = useAuth()
  const [status, setStatus] = useState<'idle'|'submitting'|'success'|'error'>("idle")
  const [message, setMessage] = useState<string>("")

  useEffect(() => {
    const run = async () => {
      if (loading) return
      if (!user) {
        // Store the invite token so we can use it after login
        const inviteToken = params.get('token')
        if (inviteToken) {
          localStorage.setItem('pending_invite_token', inviteToken)
        }
        router.replace("/login")
        return
      }
      const token = params.get('token') || localStorage.getItem('pending_invite_token') || ''
      if (!token) {
        setStatus('error')
        setMessage('Invalid invite link')
        return
      }
      // Clear stored token
      localStorage.removeItem('pending_invite_token')
      
      setStatus('submitting')
      try {
        // Get the current session token for authentication
        const supabase = getSupabaseClient()
        const { data: { session } } = await supabase.auth.getSession()
        
        if (!session?.access_token) {
          setStatus('error')
          setMessage('Please log in to accept the invitation')
          return
        }
        
        const res = await fetch('/api/org-invitations/accept', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`
          },
          body: JSON.stringify({ token })
        })
        const data = await res.json()
        
        // Handle "already a member" as success
        if (data.alreadyMember || data.success) {
          if (data.org_id) {
            localStorage.setItem('current_org_id', data.org_id)
          }
          setStatus('success')
          setMessage(data.message || 'You have joined the organization! Redirecting...')
          setTimeout(() => router.replace('/home'), 800)
          return
        }
        
        if (!res.ok) throw new Error(data?.error || 'Failed to accept invite')
        
        // Store the new org ID and redirect
        if (data.org_id) {
          localStorage.setItem('current_org_id', data.org_id)
        }
        
        setStatus('success')
        setMessage('Invite accepted. Redirecting...')
        setTimeout(() => router.replace('/home'), 800)
      } catch (e: any) {
        setStatus('error')
        setMessage(e.message)
      }
    }
    run()
  }, [loading, user, params, router])

  return (
    <div className="mx-auto max-w-md p-6">
      <Card>
        <CardHeader>
          <CardTitle>Accept Invitation</CardTitle>
        </CardHeader>
        <CardContent>
          {status === 'submitting' && <p>Accepting invitation...</p>}
          {status === 'success' && <p className="text-green-600">{message}</p>}
          {status === 'error' && <p className="text-red-600">{message}</p>}
          {status === 'idle' && <p>Preparing...</p>}
        </CardContent>
        <CardFooter className="justify-end">
          <Button variant="outline" onClick={() => router.replace('/home')}>Go to Dashboard</Button>
        </CardFooter>
      </Card>
    </div>
  )
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    }>
      <AcceptInviteContent />
    </Suspense>
  )
}
