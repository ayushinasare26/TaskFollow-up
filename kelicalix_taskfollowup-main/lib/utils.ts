import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Map task_assignees from API to frontend members format
export function mapTaskAssigneesToMembers(
  taskAssignees: any[] | undefined,
  fallbackUser?: { id: string; full_name?: string; username?: string; avatar_url?: string }
) {
  if (taskAssignees?.length) {
    return taskAssignees.map((a: any) => {
      const profile = a.user_profiles || {}
      // Map database roles back to frontend roles
      // Database: 'owner', 'assignee', 'reviewer', 'observer'
      // Frontend: 'incharge', 'sub-incharge', 'member'
      let frontendRole: 'incharge' | 'sub-incharge' | 'member' = 'member'
      if (a.role === 'owner') frontendRole = 'incharge'
      else if (a.role === 'reviewer') frontendRole = 'sub-incharge'
      else frontendRole = 'member'
      
      return {
        id: profile.id || a.user_id,
        name: profile.full_name || profile.username || 'Unknown',
        role: frontendRole,
        avatar: profile.avatar_url,
      }
    })
  }
  // Fallback: use current user as incharge if no assignees
  if (fallbackUser) {
    return [{
      id: fallbackUser.id,
      name: fallbackUser.full_name || fallbackUser.username || 'Unknown',
      role: 'incharge' as const,
      avatar: fallbackUser.avatar_url,
    }]
  }
  return []
}
