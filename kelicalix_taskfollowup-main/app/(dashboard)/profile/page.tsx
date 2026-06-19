"use client"

import { useState, useEffect } from "react"
import { Mail, CheckCircle, Building2, Briefcase, Camera, Shield, Key, User2, Pencil, Save, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { format } from "date-fns"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAuth } from "@/components/auth-provider"
import { getSupabaseClient } from "@/lib/supabase"
import { useClockFormat } from "@/hooks/use-clock-format"

export default function ProfilePage() {
  const { user, userProfile, refreshProfile } = useAuth()
  const supabase = getSupabaseClient()
  const { formatDateTime } = useClockFormat()
  const [fullName, setFullName] = useState("")
  const [role, setRole] = useState("")
  const [department, setDepartment] = useState("")
  const [avatarUrl, setAvatarUrl] = useState("")
  const [saving, setSaving] = useState(false)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [avatarUploading, setAvatarUploading] = useState(false)
  const [avatarMessage, setAvatarMessage] = useState<string | null>(null)
  const [stats, setStats] = useState({ workspaces: 0, tasks: 0, completed: 0 })
  const [statsLoading, setStatsLoading] = useState(true)
  const [orgName, setOrgName] = useState("")

  useEffect(() => {
    if (userProfile) {
      setFullName(userProfile.full_name || "")
      setRole(userProfile.role || "")
      setDepartment(userProfile.department || "")
      setAvatarUrl(userProfile.avatar_url || "")
    }
  }, [userProfile])

  // Load user stats
  useEffect(() => {
    const loadStats = async () => {
      if (!user?.id) return
      setStatsLoading(true)
      try {
        const currentOrgId = localStorage.getItem('current_org_id')
        
        const orgPromise = currentOrgId
          ? supabase
              .from('orgs' as any)
              .select('name')
              .eq('id' as any, currentOrgId as any)
              .single()
          : Promise.resolve({ data: null })

        const workspaceMembersPromise = supabase
          .from('workspace_members' as any)
          .select('workspace_id')
          .eq('user_id' as any, user.id as any)
        
        const ownedWorkspacesPromise = supabase
          .from('workspaces' as any)
          .select('id')
          .eq('created_by' as any, user.id as any)

        const assignedTasksPromise = supabase
          .from('task_assignees' as any)
          .select('task_id, tasks!inner(status)')
          .eq('user_id' as any, user.id as any)

        const [{ data: orgData }, { data: workspaceMembers }, { data: ownedWorkspaces }, { data: assignedTasks }] =
          await Promise.all([orgPromise, workspaceMembersPromise, ownedWorkspacesPromise, assignedTasksPromise])

        if (orgData) setOrgName((orgData as any).name)

        const workspaceCount = new Set([
          ...(workspaceMembers || []).map((m: any) => m.workspace_id),
          ...(ownedWorkspaces || []).map((w: any) => w.id),
        ]).size

        const totalTasks = assignedTasks?.length || 0
        const completedTasks = (assignedTasks || []).filter((t: any) => t.tasks?.status === 'completed').length

        setStats({
          workspaces: workspaceCount,
          tasks: totalTasks,
          completed: completedTasks,
        })
      } catch (e) {
        console.error('Error loading stats:', e)
      } finally {
        setStatsLoading(false)
      }
    }
    loadStats()
  }, [user?.id, supabase])

  const onSave = async () => {
    if (!user) return
    setSaving(true)
    try {
      const updates: any = {
        full_name: fullName,
        department: department || null,
        avatar_url: avatarUrl || null,
      }
      const { error } = await (supabase.from('user_profiles' as any) as any)
        .update(updates as any)
        .eq('id' as any, user.id as any)
      
      if (error) {
        console.error('Profile update error:', error)
        toast.error('Failed to save profile: ' + error.message)
        return
      }

      await refreshProfile()
      toast.success('Profile saved successfully!')
    } catch (e: any) {
      console.error('Profile save error:', e)
      toast.error('Failed to save profile')
    } finally {
      setSaving(false)
    }
  }

  const onSelectAvatar = (file?: File | null) => {
    setAvatarMessage(null)
    if (!file) {
      setAvatarFile(null)
      setAvatarPreview(null)
      return
    }
    setAvatarFile(file)
    try {
      const url = URL.createObjectURL(file)
      setAvatarPreview(url)
    } catch {
      setAvatarPreview(null)
    }
  }

  const onUploadAvatar = async (fileOverride?: File | null) => {
    setAvatarMessage(null)
    const fileToUpload = fileOverride || avatarFile
    if (!user || !fileToUpload) {
      setAvatarMessage('Please choose an image first')
      return
    }
    setAvatarUploading(true)
    try {
      const ext = (fileToUpload.name.split('.').pop() || 'jpg').toLowerCase()
      const path = `${user.id}/${Date.now()}.${ext}`
      const { error: upErr } = await supabase.storage
        .from('avatars')
        .upload(path, fileToUpload, { cacheControl: '3600', upsert: true, contentType: fileToUpload.type })
      if (upErr) throw upErr

      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(path)
      const publicUrl = pub?.publicUrl
      if (!publicUrl) throw new Error('Failed to get public URL')
      const versionedUrl = `${publicUrl}${publicUrl.includes("?") ? "&" : "?"}t=${Date.now()}`

      const { error: updErr } = await (supabase.from('user_profiles' as any) as any)
        .update({ avatar_url: versionedUrl } as any)
        .eq('id' as any, user.id as any)
      if (updErr) throw updErr
      setAvatarUrl(versionedUrl)
      setAvatarMessage('Profile photo updated')
      setAvatarFile(null)
      setAvatarPreview(null)
      await refreshProfile()
    } catch (e: any) {
      setAvatarMessage(e?.message || 'Upload failed')
    } finally {
      setAvatarUploading(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 p-6">
      {/* Header Section */}
      <div className="relative rounded-2xl overflow-hidden shadow-sm border">
        {/* Cover/Banner */}
        <div className="h-36 bg-gradient-to-br from-primary/30 via-primary/15 to-violet-500/10 relative">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(var(--primary-rgb,59,130,246),0.15),transparent_70%)]" />
        </div>
        
        {/* Profile Info Overlay */}
        <div className="px-6 pb-6 bg-card">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 -mt-14">
            {/* Avatar */}
            <div className="relative group">
              <Avatar className="h-28 w-28 border-4 border-card shadow-xl ring-2 ring-primary/10">
                <AvatarImage src={avatarUrl || "/placeholder.svg"} alt={fullName || userProfile?.username || "User"} />
                <AvatarFallback className="text-3xl bg-gradient-to-br from-primary to-primary/70 text-primary-foreground">
                  {(fullName || userProfile?.username || "U").charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <label 
                htmlFor="avatar-upload-quick" 
                className="absolute bottom-1 right-1 p-2 bg-primary text-primary-foreground rounded-full cursor-pointer hover:bg-primary/90 transition-all shadow-lg hover:scale-105"
              >
                <Camera className="h-3.5 w-3.5" />
                <input 
                  id="avatar-upload-quick" 
                  type="file" 
                  accept="image/*" 
                  className="hidden" 
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) {
                      onSelectAvatar(file)
                      onUploadAvatar(file)
                    }
                  }} 
                />
              </label>
            </div>
            
            {/* Name and Info */}
            <div className="flex-1 sm:pb-1">
              <h1 className="text-2xl font-bold tracking-tight">{fullName || userProfile?.username || "User"}</h1>
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                {role && (
                  <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Briefcase className="h-3.5 w-3.5" />
                    {role}
                  </span>
                )}
                {department && (
                  <>
                    <span className="text-muted-foreground/30">•</span>
                    <Badge variant="secondary" className="font-normal text-xs">{department}</Badge>
                  </>
                )}
                {orgName && (
                  <>
                    <span className="text-muted-foreground/30">•</span>
                    <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Building2 className="h-3.5 w-3.5" />
                      {orgName}
                    </span>
                  </>
                )}
              </div>
            </div>
            
            {/* Save Button */}
            <Button onClick={onSave} disabled={saving} className="sm:self-center shadow-sm">
              {saving ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</>
              ) : (
                <><Save className="mr-2 h-4 w-4" /> Save Changes</>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { value: stats.workspaces, label: "Workspaces", color: "text-primary", bg: "bg-primary/10", icon: <Building2 className="h-4 w-4" /> },
          { value: stats.tasks, label: "Tasks Assigned", color: "text-blue-500", bg: "bg-blue-500/10", icon: <CheckCircle className="h-4 w-4" /> },
          { value: stats.completed, label: "Completed", color: "text-emerald-500", bg: "bg-emerald-500/10", icon: <CheckCircle className="h-4 w-4" /> },
        ].map((stat) => (
          <Card key={stat.label} className="shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className={`p-2 rounded-lg ${stat.bg} ${stat.color}`}>{stat.icon}</div>
              </div>
              <div className={`text-3xl font-bold tracking-tight ${stat.color}`}>
                {statsLoading ? <span className="inline-block h-8 w-12 animate-pulse rounded bg-muted" /> : stat.value}
              </div>
              <div className="text-xs text-muted-foreground mt-1">{stat.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabs for Profile Sections */}
      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 h-11">
          <TabsTrigger value="profile" className="gap-2 text-sm">
            <User2 className="h-4 w-4" />
            Profile Details
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-2 text-sm">
            <Shield className="h-4 w-4" />
            Security
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <Card className="shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Pencil className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-lg">Profile Information</CardTitle>
                  <CardDescription>Update your personal details and how others see you</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="fullName" className="text-xs font-medium">Full Name</Label>
                  <Input 
                    id="fullName" 
                    value={fullName} 
                    onChange={(e) => setFullName(e.target.value)} 
                    placeholder="Enter your full name"
                    className="h-10"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-xs font-medium">Email Address</Label>
                  <Input 
                    id="email" 
                    value={userProfile?.email || user?.email || ''} 
                    disabled 
                    className="h-10 bg-muted/50"
                  />
                  <p className="text-[10px] text-muted-foreground">Email cannot be changed</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role" className="text-xs font-medium">Role</Label>
                  <Input 
                    id="role" 
                    value={role} 
                    disabled
                    className="h-10 bg-muted/50"
                  />
                  <p className="text-[10px] text-muted-foreground">Role is set by your organization admin</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="department" className="text-xs font-medium">Department</Label>
                  <Input 
                    id="department" 
                    value={department} 
                    onChange={(e) => setDepartment(e.target.value)} 
                    placeholder="e.g. Engineering"
                    className="h-10"
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <Label className="text-xs font-medium">Profile Photo</Label>
                <div className="flex items-center gap-4">
                  <Avatar className="h-16 w-16 shadow-sm">
                    <AvatarImage src={avatarPreview || avatarUrl || "/placeholder.svg"} />
                    <AvatarFallback className="bg-primary/10 text-primary">{(fullName || "U").charAt(0).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 space-y-2">
                    <Input 
                      id="avatar-upload" 
                      type="file" 
                      accept="image/*" 
                      onChange={(e) => onSelectAvatar(e.target.files?.[0] || null)}
                      className="h-10"
                    />
                    <div className="flex items-center gap-2">
                      <Button 
                        type="button" 
                        variant="outline"
                        size="sm"
                        onClick={onUploadAvatar} 
                        disabled={avatarUploading || !avatarFile}
                      >
                        {avatarUploading ? (
                          <><Loader2 className="mr-2 h-3 w-3 animate-spin" /> Uploading...</>
                        ) : (
                          'Upload Photo'
                        )}
                      </Button>
                      {avatarMessage && (
                        <span className="text-xs text-muted-foreground">{avatarMessage}</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security">
          <Card className="shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-orange-500/10">
                  <Shield className="h-5 w-5 text-orange-500" />
                </div>
                <div>
                  <CardTitle className="text-lg">Security Settings</CardTitle>
                  <CardDescription>Manage your account security and authentication</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-xl border bg-muted/20 hover:bg-muted/40 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-primary/10 rounded-xl">
                    <Key className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h4 className="font-medium text-sm">Password</h4>
                    <p className="text-xs text-muted-foreground">Change your account password</p>
                  </div>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <a href="/settings#security">Change</a>
                </Button>
              </div>

              <div className="flex items-center justify-between p-4 rounded-xl border bg-muted/20 hover:bg-muted/40 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-blue-500/10 rounded-xl">
                    <Mail className="h-5 w-5 text-blue-500" />
                  </div>
                  <div>
                    <h4 className="font-medium text-sm">Email Notifications</h4>
                    <p className="text-xs text-muted-foreground">Manage your email preferences</p>
                  </div>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <a href="/settings/notifications">Manage</a>
                </Button>
              </div>

              <Separator className="my-2" />

              <div className="space-y-3">
                <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Account Information</h4>
                <div className="rounded-xl border overflow-hidden">
                  {[
                    { label: "User ID", value: <span className="font-mono text-[10px]">{user?.id}</span> },
                    { label: "Account Created", value: user?.created_at ? format(new Date(user.created_at), 'MMM d, yyyy') : '—' },
                    { label: "Last Sign In", value: user?.last_sign_in_at ? formatDateTime(new Date(user.last_sign_in_at)) : '—' },
                  ].map((item, i) => (
                    <div key={i} className={`flex justify-between items-center px-4 py-3 text-sm ${i < 2 ? "border-b" : ""} bg-muted/10`}>
                      <span className="text-xs text-muted-foreground">{item.label}</span>
                      <span className="text-xs">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
