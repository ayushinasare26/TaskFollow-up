"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { getSupabaseClient } from "@/lib/supabase"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Trash2, Mail, UserCog, X, Crown, AlertTriangle } from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

interface Member {
  user_id: string
  role: string
  joined_at: string
  user_profiles: {
    id: string
    username: string
    full_name: string
    email: string
    avatar_url?: string
  }
}

interface Invitation {
  id: string
  email: string
  role: string
  status: string
  created_at: string
  expires_at: string
}

export default function MembersPage() {
  const router = useRouter()
  const { user, loading } = useAuth()
  const supabase = getSupabaseClient()
  
  const [orgId, setOrgId] = useState<string | null>(null)
  const [orgName, setOrgName] = useState<string>("")
  const [members, setMembers] = useState<Member[]>([])
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  // Invite form
  const [inviteEmail, setInviteEmail] = useState("")
  const [inviteRole, setInviteRole] = useState<"member" | "manager">("member")
  const [isInviting, setIsInviting] = useState(false)
  
  // Permissions
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null)
  const [canInvite, setCanInvite] = useState(false)
  
  // Owner transfer
  const [transferTarget, setTransferTarget] = useState<Member | null>(null)
  const [showTransferDialog, setShowTransferDialog] = useState(false)

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login")
    }
  }, [loading, user, router])

  useEffect(() => {
    if (user) {
      loadData()
    }
  }, [user])

  const loadData = async () => {
    if (!user) return
    setIsLoading(true)
    setError(null)

    try {
      // Get selected org from localStorage (use current_org_id for consistency)
      const currentOrgId = localStorage.getItem('current_org_id')
      
      if (currentOrgId) {
        setOrgId(currentOrgId)
        await loadOrgData(currentOrgId)
      } else {
        // Get first org
        const { data: memberRows } = await supabase
          .from("org_members")
          .select("org_id, orgs(id, name)")
          .eq("user_id", user.id)
          .limit(1)

        if (memberRows && memberRows.length > 0) {
          const org = (memberRows[0] as any).orgs
          setOrgId(org.id)
          setOrgName(org.name)
          localStorage.setItem('current_org_id', org.id)
          await loadOrgData(org.id)
        } else {
          setError("No organization found. Please complete onboarding.")
          router.replace("/onboarding")
        }
      }
    } catch (e: any) {
      setError(e.message)
    } finally {
      setIsLoading(false)
    }
  }

  const loadOrgData = async (orgId: string) => {
    // Get auth session for API calls
    const { data: { session } } = await supabase.auth.getSession()
    const headers: HeadersInit = session?.access_token 
      ? { 'Authorization': `Bearer ${session.access_token}` }
      : {}

    // Load org details
    const { data: orgData } = await supabase
      .from("orgs" as any)
      .select("name")
      .eq("id" as any, orgId)
      .single()
    
    if (orgData) {
      setOrgName((orgData as any).name)
    }

    // Load members
    const membersRes = await fetch(`/api/org-members?orgId=${orgId}`, { headers })
    const membersData = await membersRes.json()
    console.log('[Members Page] API response:', membersData)
    if (membersData.members) {
      setMembers(membersData.members)
      
      // Find current user's role and determine invite permission
      if (user) {
        const currentMember = membersData.members.find((m: Member) => m.user_id === user.id)
        if (currentMember) {
          const role = currentMember.role.toLowerCase()
          setCurrentUserRole(role)
          
          // owner/admin can always invite; managers can invite if setting is enabled
          if (['owner', 'admin'].includes(role)) {
            setCanInvite(true)
          } else if (role === 'manager') {
            const { data: orgSettings } = await supabase
              .from('org_settings' as any)
              .select('managers_can_invite')
              .eq('org_id' as any, orgId)
              .maybeSingle()
            setCanInvite(!!(orgSettings as any)?.managers_can_invite)
          } else {
            setCanInvite(false)
          }
        }
      }
    } else if (membersData.error) {
      console.error('[Members Page] Error:', membersData.error)
      setError(membersData.error)
    }

    // Load invitations
    const invitesRes = await fetch(`/api/org-invitations?orgId=${orgId}`, { headers })
    const invitesData = await invitesRes.json()
    if (invitesData.invitations) {
      setInvitations(invitesData.invitations)
    }
  }

  const handleInvite = async () => {
    console.log('[Invite] Starting invite process...', { orgId, inviteEmail, inviteRole })
    if (!orgId || !inviteEmail.trim()) {
      console.log('[Invite] Missing orgId or email')
      return
    }

    setIsInviting(true)
    try {
      // Get auth token
      const { data: { session } } = await supabase.auth.getSession()
      console.log('[Invite] Session:', session ? 'present' : 'missing')
      if (!session) {
        toast.error("Please log in again")
        setIsInviting(false)
        return
      }

      console.log('[Invite] Sending POST to /api/org-invitations...')
      const res = await fetch('/api/org-invitations', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          role: inviteRole,
          orgId: orgId,  // Include current org ID
        }),
      })

      const data = await res.json()
      console.log('[Invite] Response:', { status: res.status, data })
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send invitation')
      }

      // Check if email was actually sent
      if (data.emailSent === false) {
        console.warn('[Invite] Invitation created but email failed:', data.emailError)
        toast.warning(`Invitation created but email failed to send: ${data.emailError || 'Unknown error'}`)
      } else {
        toast.success(`Invitation sent to ${inviteEmail}`)
      }
      setInviteEmail("")
      setInviteRole("member")
      
      // Reload invitations
      await loadOrgData(orgId)
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setIsInviting(false)
    }
  }

  const handleUpdateRole = async (userId: string, newRole: string) => {
    if (!orgId) return

    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        toast.error("Please log in again")
        return
      }

      const res = await fetch('/api/org-members', {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          orgId,
          userId,
          role: newRole,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update role')
      }

      toast.success('Member role updated')
      await loadOrgData(orgId)
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  const handleRemoveMember = async (userId: string, memberName: string) => {
    if (!orgId) return
    if (!confirm(`Remove ${memberName} from the organization?`)) return

    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        toast.error("Please log in again")
        return
      }

      const res = await fetch(`/api/org-members?orgId=${orgId}&userId=${userId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Failed to remove member')
      }

      toast.success(`${memberName} removed from organization`)
      await loadOrgData(orgId)
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  const handleCancelInvite = async (inviteId: string, email: string) => {
    if (!confirm(`Cancel invitation for ${email}?`)) return

    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        toast.error("Please log in again")
        return
      }

      const res = await fetch(`/api/org-invitations?inviteId=${inviteId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Failed to cancel invitation')
      }

      toast.success('Invitation cancelled')
      if (orgId) await loadOrgData(orgId)
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  const handleTransferOwnership = async () => {
    if (!orgId || !transferTarget) return

    try {
      // Get auth token
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        toast.error("Please log in again")
        return
      }

      const res = await fetch('/api/org-members/transfer-ownership', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          orgId,
          newOwnerId: transferTarget.user_id,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Failed to transfer ownership')
      }

      toast.success(`Ownership transferred to ${transferTarget.user_profiles?.full_name || transferTarget.user_profiles?.email}`)
      setShowTransferDialog(false)
      setTransferTarget(null)
      await loadOrgData(orgId)
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  const isOwner = currentUserRole === 'owner'

  if (loading || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    )
  }

  if (!user || !orgId) return null

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Member Management</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{orgName}</p>
        {error && <p className="text-xs text-red-500 bg-red-500/10 px-3 py-2 rounded-lg mt-3">{error}</p>}
      </div>

      <div className="grid gap-6">
        {/* Invite Member - only shown to users with invite permission */}
        {canInvite && (<Card className="shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <Mail className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <CardTitle className="text-lg">Invite New Member</CardTitle>
                <CardDescription>Send an invitation to add a new member to your organization</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row gap-3">
              <div className="flex-1">
                <Label htmlFor="inviteEmail" className="text-xs font-medium">Email Address</Label>
                <Input
                  id="inviteEmail"
                  type="email"
                  placeholder="user@example.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleInvite()
                    }
                  }}
                  className="h-10 mt-1.5"
                />
              </div>
              <div className="w-full md:w-36">
                <Label htmlFor="inviteRole" className="text-xs font-medium">Role</Label>
                <Select value={inviteRole} onValueChange={(val) => setInviteRole(val as "member" | "manager")}>
                  <SelectTrigger id="inviteRole" className="h-10 mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="member">Member</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button 
                  onClick={handleInvite} 
                  disabled={isInviting || !inviteEmail.trim()}
                  className="h-10 px-5"
                >
                  {isInviting ? "Sending..." : "Send Invite"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>)}

        {/* Current Members */}
        <Card className="shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-violet-500/10">
                <UserCog className="h-5 w-5 text-violet-500" />
              </div>
              <div className="flex-1">
                <CardTitle className="text-lg">Organization Members ({members.length})</CardTitle>
                {isOwner && (
                  <CardDescription className="flex items-center gap-1.5 text-amber-600 text-xs mt-0.5">
                    <Crown className="h-3 w-3" />
                    You are the owner. You can transfer ownership to another member.
                  </CardDescription>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {members.map((member) => {
                const memberIsOwner = member.role.toLowerCase() === 'owner'
                const isCurrentUser = member.user_id === user?.id
                
                return (
                  <div
                    key={member.user_id}
                    className={`flex items-center justify-between p-4 rounded-xl border transition-colors hover:bg-muted/30 ${memberIsOwner ? 'border-amber-500/30 bg-amber-500/5' : ''}`}
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${memberIsOwner ? 'bg-amber-500/15 text-amber-600' : 'bg-primary/10 text-primary'}`}>
                        {(member.user_profiles?.full_name || member.user_profiles?.username || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-medium text-sm flex items-center gap-2 flex-wrap">
                          <span className="truncate">{member.user_profiles?.full_name || member.user_profiles?.username || 'Unknown'}</span>
                          {memberIsOwner && (
                            <Badge className="bg-amber-500/15 text-amber-600 border-amber-500/20 text-[10px] px-1.5 py-0">
                              <Crown className="h-2.5 w-2.5 mr-0.5" />
                              Owner
                            </Badge>
                          )}
                          {isCurrentUser && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">You</Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground truncate">
                          {member.user_profiles?.email}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-3">
                      <Select
                        value={member.role.toLowerCase()}
                        onValueChange={(val) => handleUpdateRole(member.user_id, val)}
                        disabled={memberIsOwner || !isOwner}
                      >
                        <SelectTrigger className="w-28 h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="owner" disabled>Owner</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="manager">Manager</SelectItem>
                          <SelectItem value="member">Member</SelectItem>
                        </SelectContent>
                      </Select>
                      
                      {isOwner && !memberIsOwner && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-amber-600 border-amber-500/30 hover:bg-amber-500/10 text-xs h-8"
                          onClick={() => {
                            setTransferTarget(member)
                            setShowTransferDialog(true)
                          }}
                        >
                          <Crown className="h-3 w-3 mr-1" />
                          Make Owner
                        </Button>
                      )}
                      
                      {!memberIsOwner && isOwner && !isCurrentUser && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleRemoveMember(
                            member.user_id,
                            member.user_profiles?.full_name || member.user_profiles?.email
                          )}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
              {members.length === 0 && (
                <div className="text-center text-muted-foreground py-12">
                  <UserCog className="h-10 w-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">No members found</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Pending Invitations */}
        {invitations.filter(inv => inv.status === 'pending').length > 0 && (
          <Card className="shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-orange-500/10">
                  <Mail className="h-5 w-5 text-orange-500" />
                </div>
                <CardTitle className="text-lg">Pending Invitations</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {invitations
                  .filter(inv => inv.status === 'pending')
                  .map((invite) => (
                    <div
                      key={invite.id}
                      className="flex items-center justify-between p-4 rounded-xl border hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-orange-500/10 flex items-center justify-center shrink-0">
                          <Mail className="h-4 w-4 text-orange-500" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-sm truncate">{invite.email}</div>
                          <div className="text-xs text-muted-foreground">
                            Invited {new Date(invite.created_at).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-3">
                        <Badge variant="secondary" className="text-[10px]">{invite.role}</Badge>
                        <Badge variant="outline" className="text-[10px] text-orange-500 border-orange-500/30">Pending</Badge>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleCancelInvite(invite.id, invite.email)}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Transfer Ownership Dialog */}
      <AlertDialog open={showTransferDialog} onOpenChange={setShowTransferDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Transfer Ownership
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>
                You are about to transfer ownership of <strong>{orgName}</strong> to{" "}
                <strong>{transferTarget?.user_profiles?.full_name || transferTarget?.user_profiles?.email}</strong>.
              </p>
              <p className="text-amber-600 font-medium">
                This action cannot be undone. You will become an Admin and lose owner privileges.
              </p>
              <p>
                The new owner will have full control over the organization, including:
              </p>
              <ul className="list-disc list-inside text-sm">
                <li>Managing all members and their roles</li>
                <li>Billing and subscription management</li>
                <li>Organization settings</li>
                <li>Deleting the organization</li>
              </ul>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setTransferTarget(null)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleTransferOwnership}
              className="bg-amber-500 hover:bg-amber-600"
            >
              <Crown className="h-4 w-4 mr-2" />
              Transfer Ownership
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
