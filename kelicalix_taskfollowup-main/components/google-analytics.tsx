"use client"

import Script from "next/script"
import { usePathname, useSearchParams } from "next/navigation"
import { useEffect, Suspense } from "react"

// Get your GA Measurement ID from environment variable
const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID

// Helper function to track page views
export const pageview = (url: string) => {
  if (typeof window !== "undefined" && (window as any).gtag) {
    ;(window as any).gtag("config", GA_MEASUREMENT_ID, {
      page_path: url,
    })
  }
}

// Helper function to track events
export const event = ({
  action,
  category,
  label,
  value,
}: {
  action: string
  category: string
  label?: string
  value?: number
}) => {
  if (typeof window !== "undefined" && (window as any).gtag) {
    ;(window as any).gtag("event", action, {
      event_category: category,
      event_label: label,
      value: value,
    })
  }
}

// Track specific events
export const trackEvent = {
  // User events
  signup: () => event({ action: "sign_up", category: "engagement" }),
  login: () => event({ action: "login", category: "engagement" }),
  
  // Subscription events
  viewPricing: () => event({ action: "view_pricing", category: "conversion" }),
  startCheckout: (plan: string) => event({ action: "begin_checkout", category: "conversion", label: plan }),
  completePurchase: (value: number) => event({ action: "purchase", category: "conversion", value }),
  applyCoupon: (code: string) => event({ action: "apply_coupon", category: "conversion", label: code }),
  
  // Feature usage
  createWorkspace: () => event({ action: "create_workspace", category: "feature_usage" }),
  createTask: () => event({ action: "create_task", category: "feature_usage" }),
  inviteMember: () => event({ action: "invite_member", category: "feature_usage" }),
  exportData: (format: string) => event({ action: "export_data", category: "feature_usage", label: format }),
  
  // Engagement
  viewFAQ: () => event({ action: "view_faq", category: "engagement" }),
  contactSupport: () => event({ action: "contact_support", category: "engagement" }),
}

// Component to track route changes
function GoogleAnalyticsTracker() {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  useEffect(() => {
    if (pathname) {
      const url = pathname + (searchParams?.toString() ? `?${searchParams.toString()}` : "")
      pageview(url)
    }
  }, [pathname, searchParams])

  return null
}

// Main Google Analytics component
export function GoogleAnalytics() {
  // Don't render in development or if no measurement ID
  if (!GA_MEASUREMENT_ID) {
    return null
  }

  return (
    <>
      {/* Global Site Tag (gtag.js) - Google Analytics */}
      <Script
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
      />
      <Script
        id="google-analytics"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}', {
              page_path: window.location.pathname,
            });
          `,
        }}
      />
      {/* Track route changes */}
      <Suspense fallback={null}>
        <GoogleAnalyticsTracker />
      </Suspense>
    </>
  )
}
