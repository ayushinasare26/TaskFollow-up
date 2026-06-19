"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Loader2, Save, AlertTriangle, Trash2, Globe, Shield, Settings } from "lucide-react"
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
import { getSupabaseClient } from "@/lib/supabase"
import { useToast } from "@/hooks/use-toast"

export default function SettingsPage() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { toast } = useToast()
  const [org, setOrg] = useState<any>(null)
  const [settings, setSettings] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [orgName, setOrgName] = useState("")
  const [teachersCanCreateWorkspaces, setTeachersCanCreateWorkspaces] = useState(false)
  const [managersCanInvite, setManagersCanInvite] = useState(false)
  const [openEnrollment, setOpenEnrollment] = useState(false)
  const [domainRestrictionEnabled, setDomainRestrictionEnabled] = useState(false)
  const [allowedDomains, setAllowedDomains] = useState<string[]>([])
  const [newDomain, setNewDomain] = useState("")
  
  // Org deletion state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleteStep, setDeleteStep] = useState(1) // 1: confirm, 2: password, 3: email
  const [deletePassword, setDeletePassword] = useState("")
  const [deleteEmail, setDeleteEmail] = useState("")
  const [deleting, setDeleting] = useState(false)
  const [isOwner, setIsOwner] = useState(false)

  useEffect(() => {
    if (authLoading) return

    if (!user) {
      router.push('/login')
      return
    }

    loadData()
  }, [user, authLoading, router])

  const loadData = async () => {
    try {
      const supabase = getSupabaseClient()
      const currentOrgId = localStorage.getItem('current_org_id')

      if (!currentOrgId) {
        router.push('/org-select')
        return
      }

      // Check if user is owner or admin
      const { data: membership } = await supabase
        .from('org_members' as any)
        .select('org_id, role')
        .eq('user_id' as any, user?.id)
        .eq('org_id' as any, currentOrgId)
        .single()

      if (!membership || !['owner', 'admin'].includes((membership as any).role)) {
        router.push('/home')
        return
      }
      
      // Check if user is owner (for delete permission)
      setIsOwner((membership as any).role === 'owner')

      // Get org details
      const { data: orgData } = await supabase
        .from('orgs' as any)
        .select('*')
        .eq('id' as any, currentOrgId)
        .single()

      // Get org settings
      const { data: settingsData } = await supabase
        .from('org_settings' as any)
        .select('*')
        .eq('org_id' as any, currentOrgId)
        .single()

      // Get allowed domains
      const { data: domainsData } = await supabase
        .from('org_domains' as any)
        .select('domain')
        .eq('org_id' as any, currentOrgId)

      setOrg(orgData)
      setSettings(settingsData)
      setOrgName((orgData as any)?.name || '')
      setTeachersCanCreateWorkspaces((settingsData as any)?.teachers_can_create_workspaces || false)
      setManagersCanInvite((settingsData as any)?.managers_can_invite || false)
      setOpenEnrollment((settingsData as any)?.open_enrollment || false)
      setDomainRestrictionEnabled((settingsData as any)?.domain_restriction_enabled || false)
      setAllowedDomains((domainsData || []).map((d: any) => d.domain))
    } catch (error) {
      console.error('Error loading data:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteOrg = async () => {
    if (deleteStep === 1) {
      setDeleteStep(2)
      return
    }
    
    if (deleteStep === 2) {
      if (!deletePassword) {
        toast({
          title: "Error",
          description: "Please enter your password",
          variant: "destructive",
        })
        return
      }
      setDeleteStep(3)
      return
    }
    
    if (deleteStep === 3) {
      if (!deleteEmail) {
        toast({
          title: "Error",
          description: "Please enter your email to confirm",
          variant: "destructive",
        })
        return
      }
      
      setDeleting(true)
      try {
        const currentOrgId = localStorage.getItem('current_org_id')
        
        // Get auth token for API request
        const supabase = getSupabaseClient()
        const { data: { session } } = await supabase.auth.getSession()
        if (!session?.access_token) {
          throw new Error('Not authenticated')
        }
        
        const response = await fetch(`/api/orgs/${currentOrgId}`, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            password: deletePassword,
            confirmEmail: deleteEmail,
          }),
        })
        
        const data = await response.json()
        
        if (!response.ok) {
          throw new Error(data.error || 'Failed to delete organization')
        }
        
        toast({
          title: "Organization deleted",
          description: "Your organization has been permanently deleted.",
        })
        
        // Clear current org and redirect
        localStorage.removeItem('current_org_id')
        router.push('/org-select')
      } catch (error: any) {
        console.error('Error deleting org:', error)
        toast({
          title: "Error",
          description: error.message || "Failed to delete organization",
          variant: "destructive",
        })
      } finally {
        setDeleting(false)
        setDeleteDialogOpen(false)
        setDeleteStep(1)
        setDeletePassword("")
        setDeleteEmail("")
      }
    }
  }

  const resetDeleteDialog = () => {
    setDeleteStep(1)
    setDeletePassword("")
    setDeleteEmail("")
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const supabase = getSupabaseClient()
      const currentOrgId = localStorage.getItem('current_org_id')

      // Update org name
      const { error: orgError } = await supabase
        .from('orgs' as any)
        .update({ name: orgName } as any)
        .eq('id' as any, currentOrgId as any)

      if (orgError) throw orgError

      // Update settings
      const { error: settingsError } = await supabase
        .from('org_settings' as any)
        .update({
          teachers_can_create_workspaces: teachersCanCreateWorkspaces,
          managers_can_invite: managersCanInvite,
          open_enrollment: openEnrollment,
          domain_restriction_enabled: domainRestrictionEnabled,
        } as any)
        .eq('org_id' as any, currentOrgId as any)

      if (settingsError) throw settingsError

      toast({
        title: "Settings saved",
        description: "Your organization settings have been updated.",
      })
    } catch (error: any) {
      console.error('Error saving settings:', error)
      toast({
        title: "Error",
        description: error.message || "Failed to save settings",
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

  if (!org) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Organization not found</p>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Organization Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Configure your organization&apos;s settings and preferences
        </p>
      </div>

      <div className="space-y-6">
        {/* General Settings */}
        <Card className="shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Settings className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg">General</CardTitle>
                <CardDescription>Basic organization information</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Label htmlFor="orgName" className="text-xs font-medium">Organization Name</Label>
              <Input
                id="orgName"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="Enter organization name"
                className="h-10 max-w-md"
              />
            </div>
          </CardContent>
        </Card>

        {/* Permissions */}
        <Card className="shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-violet-500/10">
                <Shield className="h-5 w-5 text-violet-500" />
              </div>
              <div>
                <CardTitle className="text-lg">Permissions</CardTitle>
                <CardDescription>Control what members can do</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="divide-y">
              <div className="flex items-center justify-between py-4 first:pt-0">
                <div className="pr-4">
                  <Label className="text-sm font-medium">Managers can create workspaces</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Allow managers to create new workspaces in this organization
                  </p>
                </div>
                <Switch
                  checked={teachersCanCreateWorkspaces}
                  onCheckedChange={setTeachersCanCreateWorkspaces}
                />
              </div>
              <div className="flex items-center justify-between py-4">
                <div className="pr-4">
                  <Label className="text-sm font-medium">Managers can invite members</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Allow managers to send email invitations to add new members to the organization
                  </p>
                </div>
                <Switch
                  checked={managersCanInvite}
                  onCheckedChange={setManagersCanInvite}
                />
              </div>
              <div className="flex items-center justify-between py-4 last:pb-0">
                <div className="pr-4">
                  <Label className="text-sm font-medium">Open enrollment</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Allow anyone with a matching email domain to join automatically
                  </p>
                </div>
                <Switch
                  checked={openEnrollment}
                  onCheckedChange={setOpenEnrollment}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Domain Restriction */}
        <Card className="shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-cyan-500/10">
                <Globe className="h-5 w-5 text-cyan-500" />
              </div>
              <div>
                <CardTitle className="text-lg">Email Domain Restriction</CardTitle>
                <CardDescription>Control which email domains can be invited to your organization</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex items-center justify-between">
              <div className="pr-4">
                <Label className="text-sm font-medium">Enable domain restriction</Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  When enabled, only users with allowed email domains can be invited
                </p>
              </div>
              <Switch
                checked={domainRestrictionEnabled}
                onCheckedChange={setDomainRestrictionEnabled}
              />
            </div>
            
            {domainRestrictionEnabled && (
              <div className="space-y-4 pt-4 border-t">
                <div className="space-y-2">
                  <Label className="text-xs font-medium">Allowed Domains</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="e.g. company.com"
                      value={newDomain}
                      onChange={(e) => setNewDomain(e.target.value)}
                      className="h-10"
                      onKeyDown={async (e) => {
                        if (e.key === 'Enter' && newDomain.trim()) {
                          e.preventDefault()
                          const domain = newDomain.trim().toLowerCase().replace(/^@/, '')
                          if (!allowedDomains.includes(domain)) {
                            const supabase = getSupabaseClient()
                            const currentOrgId = localStorage.getItem('current_org_id')
                            await supabase.from('org_domains' as any).insert({ org_id: currentOrgId, domain, method: 'allowlist' } as any)
                            setAllowedDomains([...allowedDomains, domain])
                          }
                          setNewDomain('')
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10"
                      onClick={async () => {
                        if (newDomain.trim()) {
                          const domain = newDomain.trim().toLowerCase().replace(/^@/, '')
                          if (!allowedDomains.includes(domain)) {
                            const supabase = getSupabaseClient()
                            const currentOrgId = localStorage.getItem('current_org_id')
                            await supabase.from('org_domains' as any).insert({ org_id: currentOrgId, domain, method: 'allowlist' } as any)
                            setAllowedDomains([...allowedDomains, domain])
                          }
                          setNewDomain('')
                        }
                      }}
                    >
                      Add
                    </Button>
                  </div>
                </div>
                
                {allowedDomains.length > 0 ? (
                  <div className="space-y-1.5">
                    {allowedDomains.map((domain) => (
                      <div key={domain} className="flex items-center justify-between px-3 py-2 bg-muted/50 rounded-lg border">
                        <span className="text-xs font-mono">{domain}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 text-xs text-destructive hover:text-destructive"
                          onClick={async () => {
                            const supabase = getSupabaseClient()
                            const currentOrgId = localStorage.getItem('current_org_id')
                            await supabase.from('org_domains' as any).delete().eq('org_id' as any, currentOrgId as any).eq('domain' as any, domain as any)
                            setAllowedDomains(allowedDomains.filter(d => d !== domain))
                          }}
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No domains added yet. Add a domain to restrict invitations.</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving} className="px-6">
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save Changes
              </>
            )}
          </Button>
        </div>

        {/* Danger Zone - Only visible to owners */}
        {isOwner && (
          <Card className="border-red-500/20 shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-red-500/10">
                  <AlertTriangle className="h-5 w-5 text-red-500" />
                </div>
                <div>
                  <CardTitle className="text-lg text-red-600 dark:text-red-400">Danger Zone</CardTitle>
                  <CardDescription>Irreversible and destructive actions</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between p-4 rounded-xl border border-red-500/20 bg-red-500/5">
                <div className="space-y-1 pr-4">
                  <h4 className="font-medium text-sm text-red-700 dark:text-red-300">Delete this organization</h4>
                  <p className="text-xs text-red-600/70 dark:text-red-400/70">
                    Once you delete an organization, there is no going back. All workspaces, tasks, and data will be permanently deleted.
                  </p>
                </div>
                <AlertDialog open={deleteDialogOpen} onOpenChange={(open) => {
                  setDeleteDialogOpen(open)
                  if (!open) resetDeleteDialog()
                }}>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" className="ml-4 shrink-0">
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete Organization
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle className="flex items-center gap-2 text-red-600">
                        <AlertTriangle className="h-5 w-5" />
                        {deleteStep === 1 && "Delete Organization?"}
                        {deleteStep === 2 && "Verify Your Password"}
                        {deleteStep === 3 && "Confirm Your Email"}
                      </AlertDialogTitle>
                      <AlertDialogDescription className="space-y-4">
                        {deleteStep === 1 && (
                          <div className="space-y-3">
                            <p>
                              You are about to permanently delete <strong>{orgName}</strong>. This action cannot be undone.
                            </p>
                            <p>This will delete:</p>
                            <ul className="list-disc list-inside text-sm space-y-1 ml-2">
                              <li>All workspaces and their settings</li>
                              <li>All tasks, subtasks, and attachments</li>
                              <li>All member associations and invitations</li>
                              <li>All organization settings and data</li>
                            </ul>
                          </div>
                        )}
                        {deleteStep === 2 && (
                          <div className="space-y-3">
                            <p>Please enter your password to continue.</p>
                            <Input
                              type="password"
                              placeholder="Enter your password"
                              value={deletePassword}
                              onChange={(e) => setDeletePassword(e.target.value)}
                              className="mt-2"
                            />
                          </div>
                        )}
                        {deleteStep === 3 && (
                          <div className="space-y-3">
                            <p>
                              Please type your email address <strong>{user?.email}</strong> to confirm deletion.
                            </p>
                            <Input
                              type="email"
                              placeholder="Enter your email"
                              value={deleteEmail}
                              onChange={(e) => setDeleteEmail(e.target.value)}
                              className="mt-2"
                            />
                          </div>
                        )}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel onClick={resetDeleteDialog}>Cancel</AlertDialogCancel>
                      <Button
                        variant="destructive"
                        onClick={handleDeleteOrg}
                        disabled={deleting}
                      >
                        {deleting ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Deleting...
                          </>
                        ) : deleteStep === 3 ? (
                          "Delete Forever"
                        ) : (
                          "Continue"
                        )}
                      </Button>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
