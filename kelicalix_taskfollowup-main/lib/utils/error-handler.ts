// Centralized error handling utilities

export class AppError extends Error {
  constructor(
    message: string,
    public code?: string,
    public statusCode?: number,
  ) {
    super(message)
    this.name = "AppError"
  }
}

export function handleApiError(error: any): string {
  if (error instanceof AppError) {
    return error.message
  }

  if (error?.message) {
    return error.message
  }

  if (typeof error === "string") {
    return error
  }

  // Handle Supabase errors
  if (error?.error_description) {
    return error.error_description
  }

  if (error?.details) {
    return error.details
  }

  return "An unexpected error occurred"
}

export function logError(error: any, context?: string) {
  console.error(`[${context || "Error"}]:`, error)

  // In production, you might want to send this to an error tracking service
  // like Sentry, LogRocket, etc.
}
