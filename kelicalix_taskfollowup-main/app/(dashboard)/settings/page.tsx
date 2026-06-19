"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Bell, Moon, Sun, User, FileText, Shield, ExternalLink, Play, GraduationCap, Clock } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useTheme } from "@/components/theme-provider"
import { getSupabaseClient } from "@/lib/supabase"
import { useAuth } from "@/components/auth-provider"
import { PlatformTutorial } from "@/components/platform-tutorial"
import { useClockFormat } from "@/hooks/use-clock-format"

export default function SettingsPage() {
  // This component implements the settings page.
  // Currently, it allows the user to update their profile information, change their password, and configure their notification preferences.
  //
  // To implement a real settings page:
  // 1. Connect to a database or API that stores user settings.
  // 2. Implement functions that allow the user to update their settings in the database or API.
  // 3. Use forms to allow the user to input their new settings.
  // 4. Validate the user's input to ensure that it meets the required criteria (e.g., valid email address, strong password).
  // 5. Hash the user's password before storing it in the database or API.
  // 6. Implement real-time updates using WebSockets or Server-Sent Events (SSE) to display the new settings as they are saved.
  const { theme, setTheme } = useTheme()
  const { user, refreshProfile } = useAuth()
  const supabase = getSupabaseClient()
  const { clockFormat, setClockFormat, formatTime } = useClockFormat()
  const [isDarkMode, setIsDarkMode] = useState(false)
  const [isSystemMode, setIsSystemMode] = useState(false)
  const [loadingSettings, setLoadingSettings] = useState(true)
  const [savingSettings, setSavingSettings] = useState(false)
  const [profileName, setProfileName] = useState("")
  const [profileBio, setProfileBio] = useState("")
  const [profileRole, setProfileRole] = useState("")
  const [profileDepartment, setProfileDepartment] = useState("")
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileMessage, setProfileMessage] = useState<string | null>(null)

  const [notifAssignments, setNotifAssignments] = useState(true)
  const [notifUpdates, setNotifUpdates] = useState(true)
  const [notifComments, setNotifComments] = useState(true)
  const [notifDueReminders, setNotifDueReminders] = useState(true)
  const [notifMeetingReminders, setNotifMeetingReminders] = useState(true)

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [updatingPassword, setUpdatingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [avatarUploading, setAvatarUploading] = useState(false)
  const [avatarMessage, setAvatarMessage] = useState<string | null>(null)
  const [showTutorial, setShowTutorial] = useState(false)

  useEffect(() => {
    setIsDarkMode(theme === "dark")
    setIsSystemMode(theme === "system")
  }, [theme])

  // Load real user profile data
  useEffect(() => {
    const loadProfile = async () => {
      if (!user) return
      try {
        const { data, error } = await supabase
          .from('user_profiles' as any)
          .select('full_name, bio, role, department')
          .eq('id', user.id)
          .maybeSingle()
        if (!error && data) {
          const row: any = data
          setProfileName(row.full_name || '')
          setProfileBio(row.bio || '')
          setProfileRole(row.role || '')
          setProfileDepartment(row.department || '')
        }
      } catch {}
    }
    loadProfile()
  }, [user?.id, supabase])

  const onSaveProfile = async () => {
    if (!user) return
    setSavingProfile(true)
    setProfileMessage(null)
    try {
      const { error } = await (supabase.from('user_profiles' as any) as any)
        .update({ full_name: profileName, bio: profileBio, department: profileDepartment || null } as any)
        .eq('id' as any, user.id as any)
      if (error) throw error
      setProfileMessage('Profile saved successfully!')
      try { await refreshProfile() } catch {}
    } catch (e: any) {
      setProfileMessage(e?.message || 'Failed to save profile')
    } finally {
      setSavingProfile(false)
    }
  }

  useEffect(() => {
    const loadSettings = async () => {
      if (!user) return
      setLoadingSettings(true)
      try {
        const { data, error } = await supabase
          .from('user_settings' as any)
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle()

        if (error) throw error

        if (data) {
          const row: any = data as any
          setNotifAssignments(!!row.task_assignments)
          setNotifUpdates(!!row.task_updates)
          setNotifComments(!!row.task_comments)
          setNotifDueReminders(!!row.due_reminders)
          setNotifMeetingReminders(!!row.meeting_reminders)
        } else {
          // create a default row for the user
          await supabase
            .from('user_settings' as any)
            .upsert({ user_id: user.id } as any, { onConflict: 'user_id' } as any)
        }
      } finally {
        setLoadingSettings(false)
      }
    }

    loadSettings()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const handleThemeChange = (mode: string) => {
    if (mode === "light") {
      setTheme("light")
      setIsDarkMode(false)
      setIsSystemMode(false)
    } else if (mode === "dark") {
      setTheme("dark")
      setIsDarkMode(true)
      setIsSystemMode(false)
    } else if (mode === "system") {
      setTheme("system")
      setIsSystemMode(true)
    }
  }

  const saveSetting = async (patch: Partial<{ task_assignments: boolean; task_updates: boolean; task_comments: boolean; due_reminders: boolean; meeting_reminders: boolean }>) => {
    if (!user) return
    setSavingSettings(true)
    try {
      await supabase
        .from('user_settings' as any)
        .upsert({ user_id: user.id, ...(patch as any) } as any, { onConflict: 'user_id' } as any)
    } finally {
      setSavingSettings(false)
    }
  }

  const onUpdatePassword = async () => {
    setPasswordError(null)
    setPasswordSuccess(null)
    if (!newPassword || newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match')
      return
    }
    setUpdatingPassword(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error
      setPasswordSuccess('Password updated successfully')
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
    } catch (e: any) {
      setPasswordError(e?.message || 'Failed to update password')
    } finally {
      setUpdatingPassword(false)
    }
  }

  const onSelectAvatar = (file?: File | null) => {
    setAvatarMessage(null)
    if (!file) {
      setAvatarFile(null)
      setAvatarPreview(null)
      return
    }
    const allowed = ["image/jpeg", "image/png", "image/webp"]
    const maxSize = 2 * 1024 * 1024
    if (!allowed.includes(file.type)) {
      setAvatarMessage('Only JPG, PNG, or WEBP images are allowed')
      return
    }
    if (file.size > maxSize) {
      setAvatarMessage('File too large (max 2MB)')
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

  const onUploadAvatar = async () => {
    setAvatarMessage(null)
    if (!user || !avatarFile) {
      setAvatarMessage('Please choose an image first')
      return
    }
    setAvatarUploading(true)
    try {
      const ext = (avatarFile.name.split('.').pop() || 'jpg').toLowerCase()
      const path = `${user.id}/${Date.now()}.${ext}`
      const { error: upErr } = await supabase.storage
        .from('avatars')
        .upload(path, avatarFile, { cacheControl: '3600', upsert: true, contentType: avatarFile.type })
      if (upErr) throw upErr

      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(path)
      const publicUrl = pub?.publicUrl
      if (!publicUrl) throw new Error('Failed to get public URL')

      const { error: updErr } = await (supabase.from('user_profiles' as any) as any)
        .update({ avatar_url: publicUrl } as any)
        .eq('id' as any, user.id as any)
      if (updErr) throw updErr
      setAvatarMessage('Profile photo updated')
      setAvatarFile(null)
      try { await refreshProfile() } catch {}
    } catch (e: any) {
      setAvatarMessage(e?.message || 'Upload failed')
    } finally {
      setAvatarUploading(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 p-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your account, appearance, and notification preferences.</p>
      </div>

      <Tabs defaultValue="account" className="w-full">
        <TabsList className="grid w-full grid-cols-3 md:w-[420px] h-11">
          <TabsTrigger value="account" className="gap-2 text-sm">
            <User className="h-4 w-4" />
            Account
          </TabsTrigger>
          <TabsTrigger value="appearance" className="gap-2 text-sm">
            <Sun className="h-4 w-4" />
            Appearance
          </TabsTrigger>
          <TabsTrigger value="notifications" className="gap-2 text-sm">
            <Bell className="h-4 w-4" />
            Notifications
          </TabsTrigger>
        </TabsList>

        <TabsContent value="account" className="space-y-6 mt-8">
          {/* Profile Information */}
          <Card className="shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <User className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-lg">Profile Information</CardTitle>
                  <CardDescription>Update your account information and profile details.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-xs font-medium">Full Name</Label>
                  <Input id="name" placeholder="Enter your name" value={profileName} onChange={(e) => setProfileName(e.target.value)} className="h-10" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-xs font-medium">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="Enter your email"
                    defaultValue={user?.email || ""}
                    disabled
                    className="h-10 bg-muted/50"
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <Label htmlFor="avatar-upload" className="text-xs font-medium">Profile Photo</Label>
                <div className="flex items-center gap-4">
                  {avatarPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatarPreview} alt="preview" className="h-16 w-16 rounded-full object-cover border-2 border-primary/20 shadow-sm" />
                  ) : (
                    <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center border-2 border-dashed border-primary/20">
                      <User className="h-6 w-6 text-primary/40" />
                    </div>
                  )}
                  <div className="flex-1 space-y-2">
                    <Input id="avatar-upload" type="file" accept="image/*" onChange={(e) => onSelectAvatar(e.target.files?.[0] || null)} className="h-10" />
                    <Button type="button" size="sm" variant="outline" onClick={onUploadAvatar} disabled={avatarUploading || !avatarFile}>
                      {avatarUploading ? 'Uploading...' : 'Upload Photo'}
                    </Button>
                  </div>
                </div>
                {avatarMessage ? <p className="text-xs text-muted-foreground">{avatarMessage}</p> : null}
              </div>

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="bio" className="text-xs font-medium">Bio</Label>
                <Textarea
                  id="bio"
                  placeholder="Write a short bio about yourself"
                  value={profileBio}
                  onChange={(e) => setProfileBio(e.target.value)}
                  rows={3}
                  className="resize-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <Label htmlFor="role" className="text-xs font-medium">Role</Label>
                  <Input id="role" placeholder="Your role" value={profileRole} disabled className="h-10 bg-muted/50" />
                  <p className="text-[10px] text-muted-foreground">Role is set by your organization admin</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="department" className="text-xs font-medium">Department</Label>
                  <Input id="department" placeholder="e.g. Engineering" value={profileDepartment} onChange={(e) => setProfileDepartment(e.target.value)} className="h-10" />
                </div>
              </div>

              {profileMessage && <p className="text-sm text-muted-foreground bg-muted/50 px-3 py-2 rounded-lg">{profileMessage}</p>}
              <div className="flex justify-end pt-2">
                <Button className="px-6" onClick={onSaveProfile} disabled={savingProfile}>{savingProfile ? 'Saving...' : 'Save Changes'}</Button>
              </div>
            </CardContent>
          </Card>

          {/* Password */}
          <Card className="shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-orange-500/10">
                  <Shield className="h-5 w-5 text-orange-500" />
                </div>
                <div>
                  <CardTitle className="text-lg">Password</CardTitle>
                  <CardDescription>Change your password to keep your account secure.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="current-password" className="text-xs font-medium">Current Password</Label>
                <Input id="current-password" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="h-10 max-w-md" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <Label htmlFor="new-password" className="text-xs font-medium">New Password</Label>
                  <Input id="new-password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="h-10" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm-password" className="text-xs font-medium">Confirm Password</Label>
                  <Input id="confirm-password" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="h-10" />
                </div>
              </div>
              {passwordError ? <p className="text-sm text-red-500 bg-red-500/10 px-3 py-2 rounded-lg">{passwordError}</p> : null}
              {passwordSuccess ? <p className="text-sm text-green-500 bg-green-500/10 px-3 py-2 rounded-lg">{passwordSuccess}</p> : null}
              <div className="flex justify-end pt-2">
                <Button variant="outline" onClick={onUpdatePassword} disabled={updatingPassword}>{updatingPassword ? 'Updating...' : 'Update Password'}</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="appearance" className="space-y-6 mt-8">
          <Card className="shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-violet-500/10">
                  <Sun className="h-5 w-5 text-violet-500" />
                </div>
                <div>
                  <CardTitle className="text-lg">Theme</CardTitle>
                  <CardDescription>Customize the appearance of the application.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { mode: "light", icon: <Sun className="h-5 w-5" />, label: "Light", desc: "Clean & bright" },
                  { mode: "dark", icon: <Moon className="h-5 w-5" />, label: "Dark", desc: "Easy on the eyes" },
                  { mode: "system", icon: <Sun className="h-4 w-4" />, label: "System", desc: "Match your OS" },
                ].map((t) => (
                  <button
                    key={t.mode}
                    onClick={() => handleThemeChange(t.mode)}
                    className={`relative rounded-xl border-2 p-5 text-left transition-all hover:shadow-md ${
                      theme === t.mode
                        ? "border-primary bg-primary/5 shadow-sm"
                        : "border-transparent bg-muted/30 hover:bg-muted/50"
                    }`}
                  >
                    {theme === t.mode && (
                      <div className="absolute top-3 right-3 w-2 h-2 rounded-full bg-primary" />
                    )}
                    <div className="mb-3 text-muted-foreground">{t.icon}</div>
                    <div className="font-semibold text-sm">{t.label}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{t.desc}</div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Clock Format */}
          <Card className="shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-blue-500/10">
                  <Clock className="h-5 w-5 text-blue-500" />
                </div>
                <div>
                  <CardTitle className="text-lg">Time Format</CardTitle>
                  <CardDescription>Choose how times are displayed across the dashboard.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { mode: "12h" as const, label: "12-Hour", desc: "e.g. 3:30 PM", example: formatTime(new Date(2025, 0, 1, 15, 30)) },
                  { mode: "24h" as const, label: "24-Hour", desc: "e.g. 15:30", example: formatTime(new Date(2025, 0, 1, 15, 30)) },
                ].map((t) => (
                  <button
                    key={t.mode}
                    onClick={() => setClockFormat(t.mode)}
                    className={`relative rounded-xl border-2 p-5 text-left transition-all hover:shadow-md ${
                      clockFormat === t.mode
                        ? "border-primary bg-primary/5 shadow-sm"
                        : "border-transparent bg-muted/30 hover:bg-muted/50"
                    }`}
                  >
                    {clockFormat === t.mode && (
                      <div className="absolute top-3 right-3 w-2 h-2 rounded-full bg-primary" />
                    )}
                    <div className="mb-2 text-muted-foreground"><Clock className="h-5 w-5" /></div>
                    <div className="font-semibold text-sm">{t.label}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{t.desc}</div>
                    <div className="text-xs font-mono mt-2 text-primary">{t.example}</div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6 mt-8">
          <Card className="shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-blue-500/10">
                  <Bell className="h-5 w-5 text-blue-500" />
                </div>
                <div>
                  <CardTitle className="text-lg">Notification Preferences</CardTitle>
                  <CardDescription>Configure how you receive notifications.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="divide-y">
                {[
                  { label: "Task Assignments", desc: "Receive notifications when you are assigned to a task", checked: notifAssignments, onChange: (v: boolean) => { setNotifAssignments(v); saveSetting({ task_assignments: v }) } },
                  { label: "Task Updates", desc: "Receive notifications when tasks you're involved with are updated", checked: notifUpdates, onChange: (v: boolean) => { setNotifUpdates(v); saveSetting({ task_updates: v }) } },
                  { label: "Task Comments", desc: "Receive notifications when someone comments on your tasks", checked: notifComments, onChange: (v: boolean) => { setNotifComments(v); saveSetting({ task_comments: v }) } },
                  { label: "Due Date Reminders", desc: "Receive reminders before task due dates", checked: notifDueReminders, onChange: (v: boolean) => { setNotifDueReminders(v); saveSetting({ due_reminders: v }) } },
                  { label: "Meeting Reminders", desc: "Receive email and WhatsApp reminders before meetings", checked: notifMeetingReminders, onChange: (v: boolean) => { setNotifMeetingReminders(v); saveSetting({ meeting_reminders: v }) } },
                ].map((item, i) => (
                  <div key={i} className="flex items-center justify-between py-4 first:pt-0 last:pb-0">
                    <div className="pr-4">
                      <p className="font-medium text-sm">{item.label}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                    </div>
                    <Switch checked={item.checked} disabled={loadingSettings || savingSettings} onCheckedChange={item.onChange} />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="text-center">
            <Link href="/settings/notifications" className="text-xs text-primary hover:underline">
              Advanced notification settings →
            </Link>
          </div>
        </TabsContent>
      </Tabs>

      {/* Rewatch Tutorial */}
      <Card className="shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/10">
              <GraduationCap className="h-5 w-5 text-emerald-500" />
            </div>
            <div>
              <CardTitle className="text-lg">Platform Tutorial</CardTitle>
              <CardDescription>Revisit the interactive walkthrough of TaskFollowUp features</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl bg-muted/30 border">
            <div>
              <p className="text-sm font-medium">Want to see the tutorial again?</p>
              <p className="text-xs text-muted-foreground mt-0.5">A quick interactive tour of workspaces, tasks, team collaboration, analytics, and the admin console.</p>
            </div>
            <Button
              variant="outline"
              className="shrink-0 gap-2"
              onClick={() => setShowTutorial(true)}
            >
              <Play className="h-4 w-4" />
              Rewatch Tutorial
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Legal Section */}
      <Card className="shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-muted">
              <FileText className="h-5 w-5 text-muted-foreground" />
            </div>
            <div>
              <CardTitle className="text-lg">Legal</CardTitle>
              <CardDescription>View our terms of service and privacy policy</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-3">
            <Link href="/terms" target="_blank" className="flex-1">
              <Button variant="outline" className="w-full justify-between h-11">
                <span className="flex items-center gap-2"><FileText className="h-4 w-4" /> Terms of Service</span>
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
              </Button>
            </Link>
            <Link href="/privacy-policy" target="_blank" className="flex-1">
              <Button variant="outline" className="w-full justify-between h-11">
                <span className="flex items-center gap-2"><Shield className="h-4 w-4" /> Privacy Policy</span>
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
      {/* Tutorial Overlay */}
      {showTutorial && (
        <PlatformTutorial
          onComplete={() => setShowTutorial(false)}
          onSkip={() => setShowTutorial(false)}
        />
      )}
    </div>
  )
}
