"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/components/auth-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { 
  Settings, 
  Palette, 
  Users, 
  Shield, 
  Loader2, 
  UserPlus, 
  Trash2, 
  Crown,
  Check,
  AlertTriangle
} from "lucide-react"
import { toast } from "sonner"
import { getSupabaseClient } from "@/lib/supabase"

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

interface WorkspaceSettingsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspaceId: string
  workspaceName: string
  workspaceColor: string
  orgId: string
  onUpdate?: () => void
}

const WORKSPACE_COLORS = [
  { name: "Blue", value: "bg-blue-500" },
  { name: "Green", value: "bg-green-500" },
  { name: "Purple", value: "bg-purple-500" },
  { name: "Red", value: "bg-red-500" },
  { name: "Orange", value: "bg-orange-500" },
  { name: "Yellow", value: "bg-yellow-500" },
  { name: "Pink", value: "bg-pink-500" },
  { name: "Indigo", value: "bg-indigo-500" },
  { name: "Teal", value: "bg-teal-500" },
  { name: "Cyan", value: "bg-cyan-500" },
]

export function WorkspaceSettingsModal({
  open,
  onOpenChange,
  workspaceId,
  workspaceName,
  workspaceColor,
  orgId,
  onUpdate,
}: WorkspaceSettingsModalProps) {
  const { user } = useAuth()
  const supabase = getSupabaseClient()
  
  // General settings
  const [name, setName] = useState(workspaceName)
  const [color, setColor] = useState(workspaceColor)
  const [saving, setSaving] = useState(false)
  
  // Members
  const [members, setMembers] = useState<WorkspaceMember[]>([])
  const [orgMembers, setOrgMembers] = useState<OrgMember[]>([])
  const [loadingMembers, setLoadingMembers] = useState(true)
  const [addMemberOpen, setAddMemberOpen] = useState(false)
  const [selectedUserId, setSelectedUserId] = useState("")
  const [selectedRole, setSelectedRole] = useState("member")
  const [addingMember, setAddingMember] = useState(false)
  
  // Permission check
  const [canManage, setCanManage] = useState(false)
  const [isOrgAdmin, setIsOrgAdmin] = useState(false)

  useEffect(() => {
    if (open) {
      setName(workspaceName)
      setColor(workspaceColor)
      fetchMembers()
      fetchOrgMembers()
      checkPermissions()
    }
  }, [open, workspaceId, workspaceName, workspaceColor])

  const checkPermissions = async () => {
    if (!user?.id) return
    
    try {
      // Check if user is org admin/owner
      const { data: orgMember } = await supabase
        .from('org_members' as any)
        .select('role')
        .eq('user_id' as any, user.id as any)
        .eq('org_id' as any, orgId as any)
        .single()
      
      const orgRole = (orgMember as any)?.role
      const isAdmin = orgRole === 'owner' || orgRole === 'admin'
      setIsOrgAdmin(isAdmin)
      
      if (isAdmin) {
        setCanManage(true)
        return
      }
      
      // Check if user is workspace admin
      const { data: wsMember } = await supabase
        .from('workspace_members' as any)
        .select('role, can_manage_members')
        .eq('user_id' as any, user.id as any)
        .eq('workspace_id' as any, workspaceId as any)
        .single()
      
      const wsRole = (wsMember as any)?.role
      const canManageMembers = (wsMember as any)?.can_manage_members
      setCanManage(wsRole === 'admin' || canManageMembers)
    } catch (e) {
      console.error('Error checking permissions:', e)
    }
  }

  const fetchMembers = async () => {
    setLoadingMembers(true)
    try {
      const response = await fetch(`/api/workspace-members?workspaceId=${workspaceId}`)
      if (response.ok) {
        const data = await response.json()
        setMembers(data.members || [])
      }
    } catch (error) {
      console.error('Failed to fetch workspace members:', error)
    } finally {
      setLoadingMembers(false)
    }
  }

  const fetchOrgMembers = async () => {
    try {
      const response = await fetch(`/api/org-members?orgId=${orgId}`)
      if (response.ok) {
        const data = await response.json()
        setOrgMembers(data.members || [])
      }
    } catch (error) {
      console.error('Failed to fetch org members:', error)
    }
  }

  const handleSaveGeneral = async () => {
    if (!name.trim()) {
      toast.error("Workspace name is required")
      return
    }
    
    setSaving(true)
    try {
      const { error } = await supabase
        .from('workspaces' as any)
        .update({ name: name.trim(), color } as any)
        .eq('id' as any, workspaceId as any)
      
      if (error) throw error
      
      toast.success("Workspace updated")
      onUpdate?.()
    } catch (e: any) {
      toast.error(e.message || "Failed to update workspace")
    } finally {
      setSaving(false)
    }
  }

  const handleAddMember = async () => {
    if (!selectedUserId) return
    
    setAddingMember(true)
    try {
      const response = await fetch('/api/workspace-members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          userId: selectedUserId,
          role: selectedRole,
        }),
      })

      if (response.ok) {
        toast.success("Member added to workspace")
        fetchMembers()
        setAddMemberOpen(false)
        setSelectedUserId("")
        setSelectedRole("member")
      } else {
        const data = await response.json()
        toast.error(data.error || "Failed to add member")
      }
    } catch (error) {
      toast.error("Failed to add member")
    } finally {
      setAddingMember(false)
    }
  }

  const handleUpdateMemberRole = async (memberId: string, newRole: string) => {
    try {
      const response = await fetch('/api/workspace-members', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId,
          role: newRole,
        }),
      })

      if (response.ok) {
        toast.success("Member role updated")
        fetchMembers()
      } else {
        const data = await response.json()
        toast.error(data.error || "Failed to update role")
      }
    } catch (error) {
      toast.error("Failed to update role")
    }
  }

  const handleRemoveMember = async (memberId: string) => {
    try {
      const response = await fetch(`/api/workspace-members?memberId=${memberId}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        toast.success("Member removed from workspace")
        fetchMembers()
      } else {
        const data = await response.json()
        toast.error(data.error || "Failed to remove member")
      }
    } catch (error) {
      toast.error("Failed to remove member")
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

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200'
      case 'editor': return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
      case 'viewer': return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
      default: return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
    }
  }

  if (!canManage && !loadingMembers) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              Access Denied
            </DialogTitle>
            <DialogDescription>
              You don't have permission to manage this workspace's settings.
              Only workspace admins or organization admins can access these settings.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => onOpenChange(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Workspace Settings
          </DialogTitle>
          <DialogDescription>
            Manage settings for "{workspaceName}"
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="general" className="mt-2">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="general" className="gap-2">
              <Palette className="h-4 w-4" />
              General
            </TabsTrigger>
            <TabsTrigger value="members" className="gap-2">
              <Users className="h-4 w-4" />
              Members
            </TabsTrigger>
          </TabsList>

          <TabsContent value="general" className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="ws-name">Workspace Name</Label>
              <Input
                id="ws-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter workspace name"
              />
            </div>

            <div className="space-y-2">
              <Label>Workspace Color</Label>
              <div className="grid grid-cols-5 gap-2">
                {WORKSPACE_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    className={`h-10 rounded-md ${c.value} flex items-center justify-center transition-all hover:scale-105 ${
                      color === c.value ? 'ring-2 ring-offset-2 ring-primary' : ''
                    }`}
                    onClick={() => setColor(c.value)}
                    title={c.name}
                  >
                    {color === c.value && <Check className="h-5 w-5 text-white" />}
                  </button>
                ))}
              </div>
            </div>

            <Separator />

            <div className="flex justify-end">
              <Button onClick={handleSaveGeneral} disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Changes
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="members" className="mt-4">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-medium">Workspace Members</h3>
                <p className="text-sm text-muted-foreground">
                  {members.length} member(s) in this workspace
                </p>
              </div>
              <Dialog open={addMemberOpen} onOpenChange={setAddMemberOpen}>
                <Button size="sm" onClick={() => setAddMemberOpen(true)}>
                  <UserPlus className="h-4 w-4 mr-2" />
                  Add Member
                </Button>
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
                          {availableOrgMembers.length === 0 ? (
                            <div className="p-2 text-sm text-muted-foreground text-center">
                              All organization members are already in this workspace
                            </div>
                          ) : (
                            availableOrgMembers.map((member) => (
                              <SelectItem key={member.user_id} value={member.user_id}>
                                <div className="flex items-center gap-2">
                                  <Avatar className="h-6 w-6">
                                    <AvatarImage src={member.user_profiles?.avatar_url} />
                                    <AvatarFallback className="text-xs">
                                      {getInitials(member.user_profiles?.full_name || member.user_profiles?.username || 'U')}
                                    </AvatarFallback>
                                  </Avatar>
                                  <span>{member.user_profiles?.full_name || member.user_profiles?.username}</span>
                                </div>
                              </SelectItem>
                            ))
                          )}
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
                          <SelectItem value="admin">Admin - Full access</SelectItem>
                          <SelectItem value="editor">Editor - Can edit tasks</SelectItem>
                          <SelectItem value="member">Member - Standard access</SelectItem>
                          <SelectItem value="viewer">Viewer - Read only</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setAddMemberOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleAddMember} disabled={!selectedUserId || addingMember}>
                      {addingMember && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      Add Member
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>

            <ScrollArea className="h-[300px] pr-4">
              {loadingMembers ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : members.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>No specific workspace members</p>
                  <p className="text-sm">Add members from your organization</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {members.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={member.user_profiles?.avatar_url} />
                          <AvatarFallback>
                            {getInitials(member.user_profiles?.full_name || member.user_profiles?.username || 'U')}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium flex items-center gap-2">
                            {member.user_profiles?.full_name || member.user_profiles?.username}
                            {member.role === 'admin' && (
                              <Crown className="h-3.5 w-3.5 text-yellow-500" />
                            )}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {member.user_profiles?.email}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Select
                          value={member.role}
                          onValueChange={(value) => handleUpdateMemberRole(member.id, value)}
                        >
                          <SelectTrigger className="w-28 h-8">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="admin">Admin</SelectItem>
                            <SelectItem value="editor">Editor</SelectItem>
                            <SelectItem value="member">Member</SelectItem>
                            <SelectItem value="viewer">Viewer</SelectItem>
                          </SelectContent>
                        </Select>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Remove Member</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to remove {member.user_profiles?.full_name || member.user_profiles?.username} from this workspace?
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleRemoveMember(member.id)}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                Remove
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
