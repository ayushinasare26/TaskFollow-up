"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { getSupabaseClient } from "@/lib/supabase"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { 
  Building2, 
  Users, 
  CreditCard, 
  Tag, 
  Plus, 
  Loader2,
  Trash2,
  ToggleLeft,
  ToggleRight
} from "lucide-react"
import { toast } from "sonner"

// Super admin emails - add your email here
const SUPER_ADMIN_EMAILS = [
  "amritanshsingh2085@gmail.com",
  // Add more admin emails as needed
]

interface Organization {
  id: string
  name: string
  plan: string
  created_at: string
  member_count?: number
}

interface Coupon {
  id: string
  code: string
  description: string
  discount_type: string
  discount_value: number
  duration_months: number
  max_uses: number | null
  current_uses: number
  valid_until: string | null
  is_active: boolean
  created_at: string
}

interface Stats {
  totalOrgs: number
  totalUsers: number
  proOrgs: number
  activeCoupons: number
}

export default function DevAdminPage() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const [authorized, setAuthorized] = useState(false)
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<Stats>({ totalOrgs: 0, totalUsers: 0, proOrgs: 0, activeCoupons: 0 })
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [coupons, setCoupons] = useState<Coupon[]>([])
  
  // New coupon form
  const [newCoupon, setNewCoupon] = useState({
    code: "",
    description: "",
    discount_type: "percentage",
    discount_value: 10,
    duration_months: 1,
    max_uses: "",
    valid_until: "",
  })
  const [creatingCoupon, setCreatingCoupon] = useState(false)

  useEffect(() => {
    if (authLoading) return

    if (!user) {
      router.push("/login")
      return
    }

    // Check if user is super admin
    if (!SUPER_ADMIN_EMAILS.includes(user.email || "")) {
      router.push("/home")
      return
    }

    setAuthorized(true)
    loadData()
  }, [user, authLoading, router])

  const loadData = async () => {
    try {
      const supabase = getSupabaseClient()

      // Load organizations
      const { data: orgs } = await supabase
        .from("orgs" as any)
        .select("*")
        .order("created_at", { ascending: false })

      setOrganizations((orgs as Organization[]) || [])

      // Load coupons
      const { data: couponData } = await supabase
        .from("coupons" as any)
        .select("*")
        .order("created_at", { ascending: false })

      setCoupons((couponData as Coupon[]) || [])

      // Calculate stats
      const totalOrgs = (orgs as any[])?.length || 0
      const proOrgs = (orgs as any[])?.filter((o: any) => o.plan === "pro").length || 0
      const activeCoupons = (couponData as any[])?.filter((c: any) => c.is_active).length || 0

      // Get user count
      const { count: userCount } = await supabase
        .from("user_profiles" as any)
        .select("*", { count: "exact", head: true })

      setStats({
        totalOrgs,
        totalUsers: userCount || 0,
        proOrgs,
        activeCoupons,
      })
    } catch (error) {
      console.error("Error loading data:", error)
    } finally {
      setLoading(false)
    }
  }

  const createCoupon = async () => {
    if (!newCoupon.code.trim()) {
      toast.error("Coupon code is required")
      return
    }

    setCreatingCoupon(true)
    try {
      const supabase = getSupabaseClient()

      const { error } = await supabase.from("coupons" as any).insert({
        code: newCoupon.code.toUpperCase().trim(),
        description: newCoupon.description || null,
        discount_type: newCoupon.discount_type,
        discount_value: newCoupon.discount_value,
        duration_months: newCoupon.duration_months,
        max_uses: newCoupon.max_uses ? parseInt(newCoupon.max_uses) : null,
        valid_until: newCoupon.valid_until || null,
        created_by: user?.id,
      } as any)

      if (error) {
        if (error.message.includes("duplicate")) {
          toast.error("Coupon code already exists")
        } else {
          toast.error(error.message)
        }
        return
      }

      toast.success("Coupon created successfully!")
      setNewCoupon({
        code: "",
        description: "",
        discount_type: "percentage",
        discount_value: 10,
        duration_months: 1,
        max_uses: "",
        valid_until: "",
      })
      loadData()
    } catch (error) {
      toast.error("Failed to create coupon")
    } finally {
      setCreatingCoupon(false)
    }
  }

  const toggleCoupon = async (couponId: string, currentState: boolean) => {
    try {
      const supabase = getSupabaseClient()
      await supabase
        .from("coupons" as any)
        .update({ is_active: !currentState } as any)
        .eq("id" as any, couponId)

      toast.success(currentState ? "Coupon deactivated" : "Coupon activated")
      loadData()
    } catch (error) {
      toast.error("Failed to update coupon")
    }
  }

  const deleteCoupon = async (couponId: string) => {
    if (!confirm("Are you sure you want to delete this coupon?")) return

    try {
      const supabase = getSupabaseClient()
      await supabase.from("coupons" as any).delete().eq("id" as any, couponId)

      toast.success("Coupon deleted")
      loadData()
    } catch (error) {
      toast.error("Failed to delete coupon")
    }
  }

  if (authLoading || loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (!authorized) {
    return null
  }

  return (
    <div className="min-h-screen bg-muted/40 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">Developer Admin Panel</h1>
          <p className="text-muted-foreground">Manage organizations, coupons, and platform settings</p>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Organizations</CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalOrgs}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalUsers}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Pro Subscriptions</CardTitle>
              <CreditCard className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.proOrgs}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Active Coupons</CardTitle>
              <Tag className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.activeCoupons}</div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="coupons">
          <TabsList>
            <TabsTrigger value="coupons">Coupons</TabsTrigger>
            <TabsTrigger value="organizations">Organizations</TabsTrigger>
          </TabsList>

          {/* Coupons Tab */}
          <TabsContent value="coupons" className="space-y-6">
            {/* Create Coupon Form */}
            <Card>
              <CardHeader>
                <CardTitle>Create New Coupon</CardTitle>
                <CardDescription>Create discount coupons for your customers</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-2">
                    <Label>Coupon Code *</Label>
                    <Input
                      placeholder="e.g., LAUNCH50"
                      value={newCoupon.code}
                      onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Input
                      placeholder="e.g., Launch discount"
                      value={newCoupon.description}
                      onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Discount Type</Label>
                    <select
                      className="w-full h-10 px-3 rounded-md border bg-background"
                      value={newCoupon.discount_type}
                      onChange={(e) => setNewCoupon({ ...newCoupon, discount_type: e.target.value })}
                    >
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed Amount (₹)</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label>Discount Value</Label>
                    <Input
                      type="number"
                      placeholder={newCoupon.discount_type === "percentage" ? "e.g., 20" : "e.g., 500"}
                      value={newCoupon.discount_value}
                      onChange={(e) => setNewCoupon({ ...newCoupon, discount_value: parseFloat(e.target.value) || 0 })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Duration (months)</Label>
                    <Input
                      type="number"
                      placeholder="0 = forever"
                      value={newCoupon.duration_months}
                      onChange={(e) => setNewCoupon({ ...newCoupon, duration_months: parseInt(e.target.value) || 0 })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Max Uses (optional)</Label>
                    <Input
                      type="number"
                      placeholder="Leave empty for unlimited"
                      value={newCoupon.max_uses}
                      onChange={(e) => setNewCoupon({ ...newCoupon, max_uses: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Expires On (optional)</Label>
                    <Input
                      type="date"
                      value={newCoupon.valid_until}
                      onChange={(e) => setNewCoupon({ ...newCoupon, valid_until: e.target.value })}
                    />
                  </div>
                  <div className="flex items-end">
                    <Button onClick={createCoupon} disabled={creatingCoupon} className="w-full">
                      {creatingCoupon ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
                      Create Coupon
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Coupons List */}
            <Card>
              <CardHeader>
                <CardTitle>All Coupons</CardTitle>
              </CardHeader>
              <CardContent>
                {coupons.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No coupons created yet</p>
                ) : (
                  <div className="space-y-3">
                    {coupons.map((coupon) => (
                      <div
                        key={coupon.id}
                        className="flex items-center justify-between p-4 border rounded-lg"
                      >
                        <div className="flex items-center gap-4">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold">{coupon.code}</span>
                              <Badge variant={coupon.is_active ? "default" : "secondary"}>
                                {coupon.is_active ? "Active" : "Inactive"}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {coupon.discount_type === "percentage" 
                                ? `${coupon.discount_value}% off` 
                                : `₹${coupon.discount_value} off`}
                              {coupon.duration_months > 0 
                                ? ` for ${coupon.duration_months} month(s)` 
                                : " forever"}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right text-sm">
                            <p>{coupon.current_uses}/{coupon.max_uses || "∞"} used</p>
                            {coupon.valid_until && (
                              <p className="text-muted-foreground">
                                Expires: {new Date(coupon.valid_until).toLocaleDateString()}
                              </p>
                            )}
                          </div>
                          <div className="flex gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => toggleCoupon(coupon.id, coupon.is_active)}
                            >
                              {coupon.is_active ? (
                                <ToggleRight className="h-4 w-4 text-green-500" />
                              ) : (
                                <ToggleLeft className="h-4 w-4" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => deleteCoupon(coupon.id)}
                            >
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Organizations Tab */}
          <TabsContent value="organizations">
            <Card>
              <CardHeader>
                <CardTitle>All Organizations</CardTitle>
                <CardDescription>View and manage all organizations on the platform</CardDescription>
              </CardHeader>
              <CardContent>
                {organizations.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No organizations yet</p>
                ) : (
                  <div className="space-y-3">
                    {organizations.map((org) => (
                      <div
                        key={org.id}
                        className="flex items-center justify-between p-4 border rounded-lg"
                      >
                        <div className="flex items-center gap-4">
                          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                            <Building2 className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <p className="font-semibold">{org.name}</p>
                            <p className="text-sm text-muted-foreground">
                              Created: {new Date(org.created_at).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <Badge variant={org.plan === "pro" ? "default" : "secondary"}>
                            {org.plan.toUpperCase()}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
