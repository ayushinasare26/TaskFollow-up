"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/components/auth-provider"
import { getSupabaseClient } from "@/lib/supabase"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Loader2, UserPlus, Trash2, Shield, Settings } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useToast } from "@/hooks/use-toast"

interface WorkspaceMember {
  id: string
  user_id: string
  role: string
  can_create_tasks: boolean
  can_edit_tasks: boolean
  can_delete_tasks: boolean
  can_assign_tasks: boolean
  can_manage_members: boolean
  user_profiles: {
    id: string
    username: string
    full_name: string
    email: string
    avatar_url?: string
  }
}

interface OrgMember {
  user_id: string
  role: string
  user_profiles: {
    id: string
    username: string
    full_name: string
    email: string
    avatar_url?: string
  }
}

interface WorkspacePermissionsProps {
  workspaceId: string
  workspaceName: string
  orgId: string
}

export function WorkspacePermissions({ workspaceId, workspaceName, orgId }: WorkspacePermissionsProps) {
  const { user } = useAuth()
  const { toast } = useToast()
  const supabase = getSupabaseClient()
  const [members, setMembers] = useState<WorkspaceMember[]>([])
  const [orgMembers, setOrgMembers] = useState<OrgMember[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [selectedUserId, setSelectedUserId] = useState<string>("")
  const [selectedRole, setSelectedRole] = useState<string>("member")
  const [editingMember, setEditingMember] = useState<WorkspaceMember | null>(null)

  const getAuthHeaders = async (): Promise<Record<string, string>> => {
    const { data: { session } } = await supabase.auth.getSession()
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (session?.access_token) {
      headers['Authorization'] = `Bearer ${session.access_token}`
    }
    return headers
  }

  useEffect(() => {
    fetchMembers()
    fetchOrgMembers()
  }, [workspaceId, orgId])

  const fetchMembers = async () => {
    try {
      const headers = await getAuthHeaders()
      const response = await fetch(`/api/workspace-members?workspaceId=${workspaceId}`, { headers })
      if (response.ok) {
        const data = await response.json()
        setMembers(data.members || [])
      } else {
        console.error('Failed to fetch workspace members:', await response.text())
      }
    } catch (error) {
      console.error('Failed to fetch workspace members:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchOrgMembers = async () => {
    try {
      const headers = await getAuthHeaders()
      const response = await fetch(`/api/org-members?orgId=${orgId}`, { headers })
      if (response.ok) {
        const data = await response.json()
        setOrgMembers(data.members || [])
      } else {
        console.error('Failed to fetch org members:', await response.text())
      }
    } catch (error) {
      console.error('Failed to fetch org members:', error)
    }
  }

  const addMember = async () => {
    if (!selectedUserId) return
    setSaving(true)
    try {
      const headers = await getAuthHeaders()
      const response = await fetch('/api/workspace-members', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          workspaceId,
          userId: selectedUserId,
          role: selectedRole,
        }),
      })

      if (response.ok) {
        toast({ title: "Member added", description: "Workspace member added successfully" })
        fetchMembers()
        setAddDialogOpen(false)
        setSelectedUserId("")
        setSelectedRole("member")
      } else {
        const data = await response.json()
        toast({ title: "Error", description: data.error, variant: "destructive" })
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to add member", variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  const updateMember = async (memberId: string, updates: Partial<WorkspaceMember>) => {
    setSaving(true)
    try {
      const headers = await getAuthHeaders()
      const response = await fetch('/api/workspace-members', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          memberId,
          role: updates.role,
        }),
      })

      if (response.ok) {
        toast({ title: "Updated", description: "Member permissions updated" })
        fetchMembers()
        setEditingMember(null)
      } else {
        const data = await response.json()
        toast({ title: "Error", description: data.error, variant: "destructive" })
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to update member", variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  const removeMember = async (memberId: string) => {
    if (!confirm("Remove this member from the workspace?")) return
    try {
      const headers = await getAuthHeaders()
      const response = await fetch(`/api/workspace-members?memberId=${memberId}`, {
        method: 'DELETE',
        headers,
      })

      if (response.ok) {
        toast({ title: "Removed", description: "Member removed from workspace" })
        fetchMembers()
      } else {
        const data = await response.json()
        toast({ title: "Error", description: data.error, variant: "destructive" })
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to remove member", variant: "destructive" })
    }
  }

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  const availableOrgMembers = orgMembers.filter(
    om => !members.some(m => m.user_id === om.user_id)
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Workspace Permissions
            </CardTitle>
            <CardDescription>
              Manage who can access {workspaceName} and what they can do
            </CardDescription>
          </div>
          <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <UserPlus className="h-4 w-4 mr-2" />
                Add Member
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Workspace Member</DialogTitle>
                <DialogDescription>
                  Add an organization member to this workspace
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Select Member</Label>
                  <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a member" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableOrgMembers.map((member) => (
                        <SelectItem key={member.user_id} value={member.user_id}>
                          {member.user_profiles?.full_name || member.user_profiles?.username}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Select value={selectedRole} onValueChange={setSelectedRole}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="editor">Editor</SelectItem>
                      <SelectItem value="member">Member</SelectItem>
                      <SelectItem value="viewer">Viewer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setAddDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={addMember} disabled={!selectedUserId || saving}>
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Add Member
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {members.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No specific workspace members. All org members have default access.
          </p>
        ) : (
          <div className="space-y-4">
            {members.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between p-3 border rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={member.user_profiles?.avatar_url} />
                    <AvatarFallback>
                      {getInitials(member.user_profiles?.full_name || member.user_profiles?.username || 'U')}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium">
                      {member.user_profiles?.full_name || member.user_profiles?.username}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {member.user_profiles?.email}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{member.role}</Badge>
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setEditingMember(member)}
                      >
                        <Settings className="h-4 w-4" />
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Edit Permissions</DialogTitle>
                        <DialogDescription>
                          Configure permissions for {member.user_profiles?.full_name}
                        </DialogDescription>
                      </DialogHeader>
                      {editingMember && (
                        <div className="space-y-4 py-4">
                          <div className="space-y-2">
                            <Label>Role</Label>
                            <Select
                              value={editingMember.role}
                              onValueChange={(value) =>
                                setEditingMember({ ...editingMember, role: value })
                              }
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="admin">Admin</SelectItem>
                                <SelectItem value="editor">Editor</SelectItem>
                                <SelectItem value="member">Member</SelectItem>
                                <SelectItem value="viewer">Viewer</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-3">
                            <Label>Permissions</Label>
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <Label className="font-normal">Create tasks</Label>
                                <Switch
                                  checked={editingMember.can_create_tasks}
                                  onCheckedChange={(checked) =>
                                    setEditingMember({ ...editingMember, can_create_tasks: checked })
                                  }
                                />
                              </div>
                              <div className="flex items-center justify-between">
                                <Label className="font-normal">Edit tasks</Label>
                                <Switch
                                  checked={editingMember.can_edit_tasks}
                                  onCheckedChange={(checked) =>
                                    setEditingMember({ ...editingMember, can_edit_tasks: checked })
                                  }
                                />
                              </div>
                              <div className="flex items-center justify-between">
                                <Label className="font-normal">Delete tasks</Label>
                                <Switch
                                  checked={editingMember.can_delete_tasks}
                                  onCheckedChange={(checked) =>
                                    setEditingMember({ ...editingMember, can_delete_tasks: checked })
                                  }
                                />
                              </div>
                              <div className="flex items-center justify-between">
                                <Label className="font-normal">Assign tasks</Label>
                                <Switch
                                  checked={editingMember.can_assign_tasks}
                                  onCheckedChange={(checked) =>
                                    setEditingMember({ ...editingMember, can_assign_tasks: checked })
                                  }
                                />
                              </div>
                              <div className="flex items-center justify-between">
                                <Label className="font-normal">Manage members</Label>
                                <Switch
                                  checked={editingMember.can_manage_members}
                                  onCheckedChange={(checked) =>
                                    setEditingMember({ ...editingMember, can_manage_members: checked })
                                  }
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                      <DialogFooter>
                        <Button
                          variant="outline"
                          onClick={() => setEditingMember(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          onClick={() => editingMember && updateMember(editingMember.id, editingMember)}
                          disabled={saving}
                        >
                          {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                          Save Changes
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive"
                    onClick={() => removeMember(member.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
