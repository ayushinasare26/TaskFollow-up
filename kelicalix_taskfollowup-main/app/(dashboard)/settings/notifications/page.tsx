"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2, Save, Bell, Mail } from "lucide-react"
import { getSupabaseClient } from "@/lib/supabase"
import { useToast } from "@/hooks/use-toast"

interface NotificationPreferences {
  email_task_assigned: boolean
  email_task_due_soon: boolean
  email_task_overdue: boolean
  email_comment_reply: boolean
  email_weekly_digest: boolean
  push_enabled: boolean
  due_reminder_hours: number
}

export default function NotificationSettingsPage() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [preferences, setPreferences] = useState<NotificationPreferences>({
    email_task_assigned: true,
    email_task_due_soon: true,
    email_task_overdue: true,
    email_comment_reply: true,
    email_weekly_digest: false,
    push_enabled: true,
    due_reminder_hours: 24,
  })

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.push('/login')
      return
    }
    loadPreferences()
  }, [user, authLoading, router])

  const loadPreferences = async () => {
    try {
      const supabase = getSupabaseClient()
      const { data, error } = await supabase
        .from('notification_preferences')
        .select('*')
        .eq('user_id', user?.id)
        .single()

      if (data) {
        setPreferences({
          email_task_assigned: data.email_task_assigned ?? true,
          email_task_due_soon: data.email_task_due_soon ?? true,
          email_task_overdue: data.email_task_overdue ?? true,
          email_comment_reply: data.email_comment_reply ?? true,
          email_weekly_digest: data.email_weekly_digest ?? false,
          push_enabled: data.push_enabled ?? true,
          due_reminder_hours: data.due_reminder_hours ?? 24,
        })
      }
    } catch (error) {
      console.error('Error loading preferences:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const supabase = getSupabaseClient()
      
      const { error } = await supabase
        .from('notification_preferences')
        .upsert({
          user_id: user?.id,
          ...preferences,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: 'user_id',
        })

      if (error) throw error

      toast({
        title: "Preferences saved",
        description: "Your notification preferences have been updated.",
      })
    } catch (error: any) {
      console.error('Error saving preferences:', error)
      toast({
        title: "Error",
        description: error.message || "Failed to save preferences",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  return (
    <div className="container max-w-2xl py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Notification Settings</h1>
        <p className="text-muted-foreground mt-2">
          Manage how and when you receive notifications
        </p>
      </div>

      <div className="space-y-6">
        {/* Email Notifications */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Email Notifications
            </CardTitle>
            <CardDescription>Choose which emails you want to receive</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Task assigned to me</Label>
                <p className="text-sm text-muted-foreground">
                  Get notified when someone assigns a task to you
                </p>
              </div>
              <Switch
                checked={preferences.email_task_assigned}
                onCheckedChange={(checked) => 
                  setPreferences(p => ({ ...p, email_task_assigned: checked }))
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Task due soon</Label>
                <p className="text-sm text-muted-foreground">
                  Reminder before a task is due
                </p>
              </div>
              <Switch
                checked={preferences.email_task_due_soon}
                onCheckedChange={(checked) => 
                  setPreferences(p => ({ ...p, email_task_due_soon: checked }))
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Task overdue</Label>
                <p className="text-sm text-muted-foreground">
                  Get notified when a task becomes overdue
                </p>
              </div>
              <Switch
                checked={preferences.email_task_overdue}
                onCheckedChange={(checked) => 
                  setPreferences(p => ({ ...p, email_task_overdue: checked }))
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Comment replies</Label>
                <p className="text-sm text-muted-foreground">
                  Get notified when someone replies to your comment
                </p>
              </div>
              <Switch
                checked={preferences.email_comment_reply}
                onCheckedChange={(checked) => 
                  setPreferences(p => ({ ...p, email_comment_reply: checked }))
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Weekly digest</Label>
                <p className="text-sm text-muted-foreground">
                  Receive a weekly summary of your tasks
                </p>
              </div>
              <Switch
                checked={preferences.email_weekly_digest}
                onCheckedChange={(checked) => 
                  setPreferences(p => ({ ...p, email_weekly_digest: checked }))
                }
              />
            </div>
          </CardContent>
        </Card>

        {/* Reminder Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Reminder Settings
            </CardTitle>
            <CardDescription>Configure when you receive due date reminders</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Push notifications</Label>
                <p className="text-sm text-muted-foreground">
                  Enable browser push notifications
                </p>
              </div>
              <Switch
                checked={preferences.push_enabled}
                onCheckedChange={(checked) => 
                  setPreferences(p => ({ ...p, push_enabled: checked }))
                }
              />
            </div>

            <div className="space-y-2">
              <Label>Remind me before due date</Label>
              <Select
                value={preferences.due_reminder_hours.toString()}
                onValueChange={(value) => 
                  setPreferences(p => ({ ...p, due_reminder_hours: parseInt(value) }))
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 hour before</SelectItem>
                  <SelectItem value="3">3 hours before</SelectItem>
                  <SelectItem value="6">6 hours before</SelectItem>
                  <SelectItem value="12">12 hours before</SelectItem>
                  <SelectItem value="24">1 day before</SelectItem>
                  <SelectItem value="48">2 days before</SelectItem>
                  <SelectItem value="72">3 days before</SelectItem>
                  <SelectItem value="168">1 week before</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground">
                You'll receive a reminder this long before a task is due
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save Preferences
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}
