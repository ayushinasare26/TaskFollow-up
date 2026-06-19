"use client"

import { useState, useEffect } from "react"
import { getSupabaseClient } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { 
  Users, 
  UserPlus, 
  UserMinus, 
  Shield, 
  Eye, 
  Edit3, 
  Trash2, 
  CheckCircle,
  Loader2,
  Search
} from "lucide-react"
import { toast } from "sonner"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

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

interface WorkspaceMemberManagerProps {
  workspaceId: string
  workspaceName: string
  orgId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onMembersChanged?: () => void
}

export function WorkspaceMemberManager({
  workspaceId,
  workspaceName,
  orgId,
  open,
  onOpenChange,
  onMembersChanged
}: WorkspaceMemberManagerProps) {
  const supabase = getSupabaseClient()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [orgMembers, setOrgMembers] = useState<OrgMember[]>([])
  const [workspaceMembers, setWorkspaceMembers] = useState<WorkspaceMember[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedMember, setSelectedMember] = useState<WorkspaceMember | null>(null)

  useEffect(() => {
    if (open) {
      loadMembers()
    }
  }, [open, workspaceId, orgId])

  const loadMembers = async () => {
    setLoading(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      // Load org members
      const orgRes = await fetch(`/api/org-members?orgId=${orgId}`, {
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      })
      const orgData = await orgRes.json()
      if (orgData.members) {
        setOrgMembers(orgData.members)
      }

      // Load workspace members
      const wsRes = await fetch(`/api/workspace-members?workspaceId=${workspaceId}`, {
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      })
      const wsData = await wsRes.json()
      if (wsData.members) {
        setWorkspaceMembers(wsData.members)
      }
    } catch (e) {
      console.error('Error loading members:', e)
      toast.error('Failed to load members')
    } finally {
      setLoading(false)
    }
  }

  const addMemberToWorkspace = async (userId: string) => {
    setSaving(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const res = await fetch('/api/workspace-members', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          workspaceId,
          userId,
          role: 'member',
          permissions: {
            can_create_tasks: true,
            can_edit_tasks: true,
            can_delete_tasks: false,
            can_assign_tasks: false,
            can_manage_members: false
          }
        })
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      toast.success('Member added to workspace')
      await loadMembers()
      onMembersChanged?.()
    } catch (e: any) {
      toast.error(e.message || 'Failed to add member')
    } finally {
      setSaving(false)
    }
  }

  const removeMemberFromWorkspace = async (memberId: string) => {
    if (!confirm('Remove this member from the workspace?')) return

    setSaving(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const res = await fetch(`/api/workspace-members?memberId=${memberId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      toast.success('Member removed from workspace')
      setSelectedMember(null)
      await loadMembers()
      onMembersChanged?.()
    } catch (e: any) {
      toast.error(e.message || 'Failed to remove member')
    } finally {
      setSaving(false)
    }
  }

  const updateMemberPermissions = async (memberId: string, updates: Partial<WorkspaceMember>) => {
    setSaving(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const res = await fetch('/api/workspace-members', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          memberId,
          role: updates.role,
          permissions: {
            can_create_tasks: updates.can_create_tasks,
            can_edit_tasks: updates.can_edit_tasks,
            can_delete_tasks: updates.can_delete_tasks,
            can_assign_tasks: updates.can_assign_tasks,
            can_manage_members: updates.can_manage_members
          }
        })
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      toast.success('Permissions updated')
      await loadMembers()
      
      // Update selected member
      if (selectedMember && data.member) {
        setSelectedMember(data.member)
      }
    } catch (e: any) {
      toast.error(e.message || 'Failed to update permissions')
    } finally {
      setSaving(false)
    }
  }

  // Get org members not in workspace
  const availableMembers = orgMembers.filter(
    om => !workspaceMembers.some(wm => wm.user_id === om.user_id)
  )

  const filteredAvailable = availableMembers.filter(m => {
    const name = m.user_profiles?.full_name || m.user_profiles?.username || ''
    const email = m.user_profiles?.email || ''
    const query = searchQuery.toLowerCase()
    return name.toLowerCase().includes(query) || email.toLowerCase().includes(query)
  })

  const getInitials = (name: string) => {
    return name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?'
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Manage Workspace Members
          </DialogTitle>
          <DialogDescription>
            Add or remove members from <strong>{workspaceName}</strong> and configure their permissions.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Tabs defaultValue="current" className="flex-1 overflow-hidden flex flex-col">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="current">
                Current Members ({workspaceMembers.length})
              </TabsTrigger>
              <TabsTrigger value="add">
                Add Members ({availableMembers.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="current" className="flex-1 overflow-hidden mt-4">
              <div className="grid grid-cols-2 gap-4 h-full">
                {/* Member List */}
                <Card className="overflow-hidden">
                  <CardHeader className="py-3">
                    <CardTitle className="text-sm">Workspace Members</CardTitle>
                  </CardHeader>
                  <ScrollArea className="h-[400px]">
                    <CardContent className="space-y-2 pt-0">
                      {workspaceMembers.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-8">
                          No members assigned yet
                        </p>
                      ) : (
                        workspaceMembers.map(member => (
                          <div
                            key={member.id}
                            className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${
                              selectedMember?.id === member.id 
                                ? 'bg-primary/10 border border-primary' 
                                : 'hover:bg-muted'
                            }`}
                            onClick={() => setSelectedMember(member)}
                          >
                            <Avatar className="h-9 w-9">
                              <AvatarImage src={member.user_profiles?.avatar_url} />
                              <AvatarFallback>
                                {getInitials(member.user_profiles?.full_name || member.user_profiles?.username)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm truncate">
                                {member.user_profiles?.full_name || member.user_profiles?.username}
                              </p>
                              <p className="text-xs text-muted-foreground truncate">
                                {member.user_profiles?.email}
                              </p>
                            </div>
                            <Badge variant={member.role === 'admin' ? 'default' : 'secondary'} className="text-xs">
                              {member.role}
                            </Badge>
                          </div>
                        ))
                      )}
                    </CardContent>
                  </ScrollArea>
                </Card>

                {/* Permission Editor */}
                <Card>
                  <CardHeader className="py-3">
                    <CardTitle className="text-sm">Permissions</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {selectedMember ? (
                      <div className="space-y-4">
                        <div className="flex items-center gap-3 pb-4 border-b">
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={selectedMember.user_profiles?.avatar_url} />
                            <AvatarFallback>
                              {getInitials(selectedMember.user_profiles?.full_name || selectedMember.user_profiles?.username)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">
                              {selectedMember.user_profiles?.full_name || selectedMember.user_profiles?.username}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {selectedMember.user_profiles?.email}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <Label>Role</Label>
                          <Select
                            value={selectedMember.role}
                            onValueChange={(val) => updateMemberPermissions(selectedMember.id, { ...selectedMember, role: val })}
                            disabled={saving}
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

                        <div className="space-y-3 pt-2">
                          <Label className="text-sm font-medium">Permissions</Label>
                          
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <CheckCircle className="h-4 w-4 text-muted-foreground" />
                              <span className="text-sm">Create Tasks</span>
                            </div>
                            <Switch
                              checked={selectedMember.can_create_tasks}
                              onCheckedChange={(checked) => 
                                updateMemberPermissions(selectedMember.id, { ...selectedMember, can_create_tasks: checked })
                              }
                              disabled={saving}
                            />
                          </div>

                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Edit3 className="h-4 w-4 text-muted-foreground" />
                              <span className="text-sm">Edit Tasks</span>
                            </div>
                            <Switch
                              checked={selectedMember.can_edit_tasks}
                              onCheckedChange={(checked) => 
                                updateMemberPermissions(selectedMember.id, { ...selectedMember, can_edit_tasks: checked })
                              }
                              disabled={saving}
                            />
                          </div>

                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Trash2 className="h-4 w-4 text-muted-foreground" />
                              <span className="text-sm">Delete Tasks</span>
                            </div>
                            <Switch
                              checked={selectedMember.can_delete_tasks}
                              onCheckedChange={(checked) => 
                                updateMemberPermissions(selectedMember.id, { ...selectedMember, can_delete_tasks: checked })
                              }
                              disabled={saving}
                            />
                          </div>

                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <UserPlus className="h-4 w-4 text-muted-foreground" />
                              <span className="text-sm">Assign Tasks</span>
                            </div>
                            <Switch
                              checked={selectedMember.can_assign_tasks}
                              onCheckedChange={(checked) => 
                                updateMemberPermissions(selectedMember.id, { ...selectedMember, can_assign_tasks: checked })
                              }
                              disabled={saving}
                            />
                          </div>

                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Shield className="h-4 w-4 text-muted-foreground" />
                              <span className="text-sm">Manage Members</span>
                            </div>
                            <Switch
                              checked={selectedMember.can_manage_members}
                              onCheckedChange={(checked) => 
                                updateMemberPermissions(selectedMember.id, { ...selectedMember, can_manage_members: checked })
                              }
                              disabled={saving}
                            />
                          </div>
                        </div>

                        <Button
                          variant="destructive"
                          size="sm"
                          className="w-full mt-4"
                          onClick={() => removeMemberFromWorkspace(selectedMember.id)}
                          disabled={saving}
                        >
                          <UserMinus className="h-4 w-4 mr-2" />
                          Remove from Workspace
                        </Button>
                      </div>
                    ) : (
                      <div className="text-center py-12 text-muted-foreground">
                        <Shield className="h-12 w-12 mx-auto mb-3 opacity-50" />
                        <p>Select a member to edit permissions</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="add" className="flex-1 overflow-hidden mt-4">
              <Card className="h-full overflow-hidden flex flex-col">
                <CardHeader className="py-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm">Available Organization Members</CardTitle>
                    <div className="relative w-64">
                      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search members..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-8 h-9"
                      />
                    </div>
                  </div>
                  <CardDescription>
                    Click on a member to add them to this workspace
                  </CardDescription>
                </CardHeader>
                <ScrollArea className="flex-1">
                  <CardContent className="space-y-2 pt-0">
                    {filteredAvailable.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-8">
                        {availableMembers.length === 0 
                          ? 'All organization members are already in this workspace'
                          : 'No members match your search'
                        }
                      </p>
                    ) : (
                      filteredAvailable.map(member => (
                        <div
                          key={member.user_id}
                          className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted cursor-pointer transition-colors"
                          onClick={() => addMemberToWorkspace(member.user_id)}
                        >
                          <Avatar className="h-9 w-9">
                            <AvatarImage src={member.user_profiles?.avatar_url} />
                            <AvatarFallback>
                              {getInitials(member.user_profiles?.full_name || member.user_profiles?.username)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">
                              {member.user_profiles?.full_name || member.user_profiles?.username}
                            </p>
                            <p className="text-xs text-muted-foreground truncate">
                              {member.user_profiles?.email}
                            </p>
                          </div>
                          <Badge variant="outline" className="text-xs">
                            {member.role}
                          </Badge>
                          <Button size="sm" variant="ghost" disabled={saving}>
                            <UserPlus className="h-4 w-4" />
                          </Button>
                        </div>
                      ))
                    )}
                  </CardContent>
                </ScrollArea>
              </Card>
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  )
}
