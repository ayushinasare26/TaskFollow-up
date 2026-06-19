/**
 * In-memory rate limiter for Next.js API routes.
 * Supports both IP-based and user-based rate limiting.
 *
 * OWASP: Protects against brute-force, credential stuffing, and DoS attacks.
 * Uses a sliding window approach with automatic cleanup of expired entries.
 *
 * NOTE: In-memory store resets on server restart and is per-instance.
 * For multi-instance deployments, replace with Redis or similar.
 */

import { NextResponse } from 'next/server'

interface RateLimitEntry {
  count: number
  resetAt: number // Unix ms
}

// Global stores keyed by "limiterName:identifier"
const ipStore = new Map<string, RateLimitEntry>()
const userStore = new Map<string, RateLimitEntry>()

// Periodic cleanup every 60s to prevent memory leaks
let cleanupScheduled = false
function scheduleCleanup() {
  if (cleanupScheduled) return
  cleanupScheduled = true
  setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of ipStore) {
      if (now > entry.resetAt) ipStore.delete(key)
    }
    for (const [key, entry] of userStore) {
      if (now > entry.resetAt) userStore.delete(key)
    }
  }, 60_000)
}

export interface RateLimitConfig {
  /** Unique name for this limiter (e.g. "api/tasks:POST") */
  name: string
  /** Max requests per window for IP-based limiting */
  maxRequestsPerIp?: number
  /** Max requests per window for user-based limiting */
  maxRequestsPerUser?: number
  /** Window duration in seconds (default: 60) */
  windowSeconds?: number
}

/** Default rate limit presets per endpoint type */
export const RATE_LIMITS = {
  /** Auth endpoints: strict (login, signup, password reset) */
  AUTH: { maxRequestsPerIp: 10, maxRequestsPerUser: 10, windowSeconds: 60 },
  /** Write endpoints: moderate (POST, PUT, DELETE) */
  WRITE: { maxRequestsPerIp: 30, maxRequestsPerUser: 60, windowSeconds: 60 },
  /** Read endpoints: generous (GET) */
  READ: { maxRequestsPerIp: 60, maxRequestsPerUser: 120, windowSeconds: 60 },
  /** Webhook endpoints: generous (external services) */
  WEBHOOK: { maxRequestsPerIp: 100, windowSeconds: 60 },
  /** Sensitive endpoints: very strict (debug, admin) */
  SENSITIVE: { maxRequestsPerIp: 5, maxRequestsPerUser: 5, windowSeconds: 60 },
} as const

/**
 * Extract client IP from request headers.
 * Checks x-forwarded-for (Vercel, proxies), x-real-ip, then falls back to 'unknown'.
 */
function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    // x-forwarded-for can contain multiple IPs; first is the client
    return forwarded.split(',')[0].trim()
  }
  return request.headers.get('x-real-ip') || 'unknown'
}

/**
 * Check rate limit for a given store and identifier.
 * Returns { allowed, remaining, resetAt } or null if no limit configured.
 */
function checkLimit(
  store: Map<string, RateLimitEntry>,
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now()
  const entry = store.get(key)

  if (!entry || now > entry.resetAt) {
    // New window
    store.set(key, { count: 1, resetAt: now + windowMs })
    return { allowed: true, remaining: maxRequests - 1, resetAt: now + windowMs }
  }

  entry.count += 1
  if (entry.count > maxRequests) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt }
  }

  return { allowed: true, remaining: maxRequests - entry.count, resetAt: entry.resetAt }
}

/**
 * Apply rate limiting to an API request.
 * Returns null if allowed, or a 429 NextResponse if rate limited.
 *
 * @param request - The incoming Request object
 * @param config - Rate limit configuration
 * @param userId - Optional authenticated user ID for user-based limiting
 */
export function rateLimit(
  request: Request,
  config: RateLimitConfig,
  userId?: string | null,
): NextResponse | null {
  scheduleCleanup()

  const windowMs = (config.windowSeconds ?? 60) * 1000

  // IP-based rate limiting
  if (config.maxRequestsPerIp) {
    const ip = getClientIp(request)
    const ipKey = `${config.name}:ip:${ip}`
    const ipResult = checkLimit(ipStore, ipKey, config.maxRequestsPerIp, windowMs)

    if (!ipResult.allowed) {
      const retryAfter = Math.ceil((ipResult.resetAt - Date.now()) / 1000)
      return NextResponse.json(
        {
          error: 'Too many requests. Please try again later.',
          retryAfter,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(retryAfter),
            'X-RateLimit-Limit': String(config.maxRequestsPerIp),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': String(Math.ceil(ipResult.resetAt / 1000)),
          },
        },
      )
    }
  }

  // User-based rate limiting (only if user is authenticated)
  if (config.maxRequestsPerUser && userId) {
    const userKey = `${config.name}:user:${userId}`
    const userResult = checkLimit(userStore, userKey, config.maxRequestsPerUser, windowMs)

    if (!userResult.allowed) {
      const retryAfter = Math.ceil((userResult.resetAt - Date.now()) / 1000)
      return NextResponse.json(
        {
          error: 'Too many requests. Please try again later.',
          retryAfter,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(retryAfter),
            'X-RateLimit-Limit': String(config.maxRequestsPerUser),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': String(Math.ceil(userResult.resetAt / 1000)),
          },
        },
      )
    }
  }

  return null // Allowed
}
