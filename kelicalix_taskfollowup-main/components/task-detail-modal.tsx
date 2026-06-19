"use client"
import { useState, useEffect, useCallback } from "react"
import { CalendarIcon, Edit2, Plus, Save, Clock, CheckCircle2, Circle, AlertCircle, X, Loader2, MessageSquare, Paperclip, Users, History, Repeat2 } from "lucide-react"
import { format, formatDistanceToNow, isPast, isToday, isTomorrow } from "date-fns"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import { cn } from "@/lib/utils"
import { useAuth } from "@/components/auth-provider"
import { useClockFormat } from "@/hooks/use-clock-format"
import { SubtaskDetailModal } from "@/components/subtask-detail-modal"
import { TeamMemberModal } from "@/components/team-member-modal"
import { TaskAttachments } from "@/components/task-attachments"
import { TaskActivityFeed } from "@/components/task-activity-feed"

export interface TaskMember {
  id: string
  name: string
  role: "incharge" | "sub-incharge" | "member"
  avatar?: string
  bio?: string
  email?: string
  department?: string
  joinDate?: Date
  skills?: string[]
}

export interface SubTask {
  id: string
  title: string
  completed: boolean
  assignedTo?: string
  assignedMembers?: TaskMember[]
  description?: string
  startDate?: Date
  dueDate?: Date
  priority?: "low" | "normal" | "high"
  progress?: number
  tags?: string[]
}

export interface TaskDetail {
  id: string
  title: string
  description: string
  status: "todo" | "inProgress" | "completed"
  startDate: Date
  dueDate: Date
  members: TaskMember[]
  priority?: "low" | "normal" | "high"
  groupId?: string
  progress?: number
  isMeeting?: boolean
  meetingLink?: string
  isRecurring?: boolean
  recurrenceSeriesId?: string
  recurrenceFrequency?: "weekly"
  recurrenceActive?: boolean
  subtasks?: SubTask[]
}

interface TaskDetailModalProps {
  task: TaskDetail | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onStatusChange?: (id: string, status: "todo" | "inProgress" | "completed") => void
  onProgressChange?: (id: string, progress: number) => void
  onTaskUpdate?: (task: TaskDetail) => void
  onCancelRecurring?: (task: TaskDetail) => Promise<void> | void
  groupName?: string
  allTasks?: TaskDetail[]
  updateSubtask?: (taskId: string, subtaskId: string, updatedSubtask: SubTask) => void
  isPersonalWorkspace?: boolean
}

export function TaskDetailModal({
  task,
  open,
  onOpenChange,
  onStatusChange,
  onProgressChange,
  onTaskUpdate,
  onCancelRecurring,
  groupName,
  allTasks = [],
  updateSubtask,
  isPersonalWorkspace,
}: TaskDetailModalProps) {
  const { userProfile } = useAuth()
  const { clockFormat, formatTime } = useClockFormat()
  const [isEditing, setIsEditing] = useState(false)
  const [editedTask, setEditedTask] = useState<TaskDetail | null>(null)
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("")
  const [canEdit, setCanEdit] = useState(false)
  const [editingSubtask, setEditingSubtask] = useState<SubTask | null>(null)
  const [availableMembers, setAvailableMembers] = useState<TaskMember[]>([])
  const [selectedSubtask, setSelectedSubtask] = useState<SubTask | null>(null)
  const [isSubtaskModalOpen, setIsSubtaskModalOpen] = useState(false)
  const [selectedMember, setSelectedMember] = useState<TaskMember | null>(null)
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false)
  const [attachments, setAttachments] = useState<any[]>([])
  const [loadingAttachments, setLoadingAttachments] = useState(false)
  const [isCancellingRecurring, setIsCancellingRecurring] = useState(false)

  useEffect(() => {
    if (task) {
      setEditedTask({ ...task })

      // Check if current user can edit this task
      const currentUserId = userProfile?.id
      const currentUserMember = currentUserId
        ? task.members.find((member) => member.id === currentUserId)
        : null
      
      // Allow editing if:
      // 1. User is incharge or sub-incharge
      // 2. User is a member and no roles are set (fallback for old data)
      // 3. User is the first member (likely creator) when roles aren't set
      let canEditTask = false
      if (currentUserMember) {
        const role = currentUserMember.role
        if (role === 'incharge' || role === 'sub-incharge') {
          canEditTask = true
        } else if (!role || role === 'member') {
          // If no proper roles set, allow first member (likely creator) to edit
          // Or if user is any member and there's no incharge defined
          const hasIncharge = task.members.some(m => m.role === 'incharge')
          if (!hasIncharge) {
            canEditTask = true // Allow any member to edit if no incharge is set
          }
        }
      }
      setCanEdit(canEditTask)

      // Set available members for subtask assignment
      setAvailableMembers(task.members)
      
      // Load attachments
      loadAttachments(task.id)
    }
  }, [task, userProfile])

  const loadAttachments = async (taskId: string) => {
    setLoadingAttachments(true)
    try {
      const res = await fetch(`/api/attachments?taskId=${taskId}`)
      const data = await res.json()
      if (res.ok && data.attachments) {
        setAttachments(data.attachments)
      }
    } catch (error) {
      console.error('Failed to load attachments:', error)
    } finally {
      setLoadingAttachments(false)
    }
  }

  if (!task || !editedTask) return null

  const incharges = task.members.filter((member) => member.role === "incharge")
  const subIncharges = task.members.filter((member) => member.role === "sub-incharge")
  const members = task.members.filter((member) => member.role === "member")

  const getPriorityBadge = (priority?: string) => {
    if (!priority) return null

    const classes = {
      high: "bg-red-500/20 text-red-500 dark:bg-red-500/30 dark:text-red-300",
      normal: "bg-blue-500/20 text-blue-500 dark:bg-blue-500/30 dark:text-blue-300",
      low: "bg-green-500/20 text-green-500 dark:bg-green-500/30 dark:text-green-300",
    }

    return (
      <Badge className={classes[priority as keyof typeof classes]}>
        {priority.charAt(0).toUpperCase() + priority.slice(1)} Priority
      </Badge>
    )
  }

  const handleStatusChange = (newStatus: "todo" | "inProgress" | "completed") => {
    if (onStatusChange) {
      onStatusChange(task.id, newStatus)
    }
  }

  const handleSaveChanges = () => {
    if (editedTask && onTaskUpdate) {
      onTaskUpdate(editedTask)
    }
    setIsEditing(false)
  }

  const handleCancelRecurring = async () => {
    if (!task || !onCancelRecurring) return
    if (!confirm("Stop this weekly recurrence and remove all future scheduled copies?")) return

    setIsCancellingRecurring(true)
    try {
      await onCancelRecurring(task)
    } finally {
      setIsCancellingRecurring(false)
    }
  }

  const handleAddSubtask = () => {
    if (newSubtaskTitle.trim() && editedTask) {
      const newSubtask: SubTask = {
        id: Date.now().toString(),
        title: newSubtaskTitle,
        completed: false,
        assignedMembers: [],
        progress: 0,
      }

      setEditedTask({
        ...editedTask,
        subtasks: [...(editedTask.subtasks || []), newSubtask],
      })

      setNewSubtaskTitle("")
    }
  }

  const handleToggleSubtask = (subtaskId: string) => {
    if (editedTask && editedTask.subtasks) {
      const updatedSubtasks = editedTask.subtasks.map((subtask) =>
        subtask.id === subtaskId ? { ...subtask, completed: !subtask.completed } : subtask,
      )

      setEditedTask({
        ...editedTask,
        subtasks: updatedSubtasks,
      })
    }
  }

  const handleEditSubtask = (subtask: SubTask) => {
    setEditingSubtask(subtask)
  }

  const handleSaveSubtask = () => {
    if (editingSubtask && editedTask && editedTask.subtasks) {
      const updatedSubtasks = editedTask.subtasks.map((subtask) =>
        subtask.id === editingSubtask.id ? editingSubtask : subtask,
      )

      setEditedTask({
        ...editedTask,
        subtasks: updatedSubtasks,
      })

      setEditingSubtask(null)
    }
  }

  const handleCancelEditSubtask = () => {
    setEditingSubtask(null)
  }

  const handleDeleteSubtask = (subtaskId: string) => {
    if (editedTask && editedTask.subtasks) {
      const updatedSubtasks = editedTask.subtasks.filter((subtask) => subtask.id !== subtaskId)

      setEditedTask({
        ...editedTask,
        subtasks: updatedSubtasks,
      })
    }
  }

  const handleSubtaskUpdate = (updatedSubtask: SubTask) => {
    if (editedTask && editedTask.subtasks) {
      const updatedSubtasks = editedTask.subtasks.map((subtask) =>
        subtask.id === updatedSubtask.id ? updatedSubtask : subtask,
      )

      setEditedTask({
        ...editedTask,
        subtasks: updatedSubtasks,
      })
    }
  }

  const handleSubtaskClick = (subtask: SubTask) => {
    setSelectedSubtask(subtask)
    setIsSubtaskModalOpen(true)
  }

  const handleMemberClick = (member: TaskMember) => {
    setSelectedMember(member)
    setIsMemberModalOpen(true)
  }

  // Find tasks assigned to a specific member
  const getMemberTasks = (memberId: string) => {
    return allTasks.filter(
      (t) =>
        t.members.some((m) => m.id === memberId) ||
        t.subtasks?.some((st) => st.assignedMembers?.some((m) => m.id === memberId)),
    )
  }

  // Helper to get due date display
  const getDueDateDisplay = () => {
    if (!task.dueDate) return null
    const dueDate = new Date(task.dueDate)
    const isOverdue = isPast(dueDate) && task.status !== 'completed'
    const isDueToday = isToday(dueDate)
    const isDueTomorrow = isTomorrow(dueDate)
    
    let text = format(dueDate, 'MMM d, yyyy')
    let className = 'text-muted-foreground'
    
    if (isOverdue) {
      text = `Overdue by ${formatDistanceToNow(dueDate)}`
      className = 'text-red-500 font-medium'
    } else if (isDueToday) {
      text = 'Due today'
      className = 'text-orange-500 font-medium'
    } else if (isDueTomorrow) {
      text = 'Due tomorrow'
      className = 'text-yellow-600 font-medium'
    }
    
    return { text, className, isOverdue }
  }

  const dueDateInfo = getDueDateDisplay()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[750px] max-h-[90vh] overflow-hidden flex flex-col p-0 gap-0">
        {/* Enhanced Header with gradient background */}
        <div className={cn(
          "px-6 pt-6 pb-5 border-b relative overflow-hidden",
          task.status === 'completed' && "bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30",
          task.status === 'inProgress' && "bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-950/30 dark:to-yellow-950/30",
          task.status === 'todo' && "bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30"
        )}>
          {/* Status badge - top right corner */}
          <div className="absolute top-4 right-4">
            <Badge
              className={cn(
                "px-3 py-1 text-xs font-medium shadow-sm",
                task.status === 'completed' && 'bg-green-500 hover:bg-green-600 text-white',
                task.status === 'inProgress' && 'bg-amber-500 hover:bg-amber-600 text-white',
                task.status === 'todo' && 'bg-blue-500 hover:bg-blue-600 text-white'
              )}
            >
              {task.status === 'completed' ? (
                <><CheckCircle2 className="h-3 w-3 mr-1" /> Completed</>
              ) : task.status === 'inProgress' ? (
                <><Clock className="h-3 w-3 mr-1" /> In Progress</>
              ) : (
                <><Circle className="h-3 w-3 mr-1" /> To Do</>
              )}
            </Badge>
          </div>

          <div className="flex items-start gap-4 pr-28">
            <div className="flex-1 min-w-0">
              {isEditing ? (
                <Input
                  value={editedTask.title}
                  onChange={(e) => setEditedTask({ ...editedTask, title: e.target.value })}
                  className="text-xl font-bold border-0 px-0 focus-visible:ring-0 bg-transparent h-auto"
                  autoFocus
                />
              ) : (
                <h2 className="text-xl font-bold text-foreground leading-tight">{task.title}</h2>
              )}
              
              {/* Enhanced info chips */}
              <div className="flex flex-wrap items-center gap-2 mt-3">
                {/* Priority chip */}
                {task.priority && (
                  <div className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium",
                    task.priority === 'high' && 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300',
                    task.priority === 'normal' && 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300',
                    task.priority === 'low' && 'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300'
                  )}>
                    <AlertCircle className="h-3 w-3" />
                    {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} Priority
                  </div>
                )}
                
                {/* Due date chip */}
                {dueDateInfo && (
                  <div className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium",
                    dueDateInfo.isOverdue 
                      ? 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300' 
                      : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                  )}>
                    <CalendarIcon className="h-3 w-3" />
                    {dueDateInfo.text}
                  </div>
                )}

                {/* Meeting badge */}
                {task.isMeeting && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300">
                    <MessageSquare className="h-3 w-3" />
                    Meeting
                  </div>
                )}

                {task.recurrenceActive && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-cyan-100 text-cyan-700 dark:bg-cyan-900/50 dark:text-cyan-300">
                    <Repeat2 className="h-3 w-3" />
                    Weekly
                  </div>
                )}

                {/* Team size indicator — hidden for personal workspaces */}
                {!isPersonalWorkspace && task.members.length > 0 && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300">
                    <Users className="h-3 w-3" />
                    {task.members.length} {task.members.length === 1 ? 'member' : 'members'}
                  </div>
                )}
              </div>
            </div>
          </div>
          
          {/* Action buttons - bottom right */}
          <div className="absolute bottom-4 right-4 flex items-center gap-1">
            {canEdit && !isEditing && (
              <Button variant="secondary" size="sm" onClick={() => setIsEditing(true)} className="h-8 gap-1.5 shadow-sm">
                <Edit2 className="h-3.5 w-3.5" />
                Edit
              </Button>
            )}
            {isEditing && (
              <Button variant="default" size="sm" onClick={handleSaveChanges} className="h-8 gap-1.5 bg-green-600 hover:bg-green-700 shadow-sm">
                <Save className="h-3.5 w-3.5" />
                Save
              </Button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="details" className="flex-1 flex flex-col overflow-hidden">
          <div className="px-6 pt-4">
            <TabsList className={cn("grid w-full h-10", isPersonalWorkspace ? "grid-cols-4" : "grid-cols-5")}>
              <TabsTrigger value="details" className="gap-1.5 text-xs sm:text-sm">
                <Circle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Details</span>
              </TabsTrigger>
              <TabsTrigger value="subtasks" className="gap-1.5 text-xs sm:text-sm">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Subtasks</span>
                {editedTask.subtasks && editedTask.subtasks.length > 0 && (
                  <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
                    {editedTask.subtasks.length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="attachments" className="gap-1.5 text-xs sm:text-sm">
                <Paperclip className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Files</span>
                {attachments.length > 0 && (
                  <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
                    {attachments.length}
                  </Badge>
                )}
              </TabsTrigger>
              {!isPersonalWorkspace && (
              <TabsTrigger value="hierarchy" className="gap-1.5 text-xs sm:text-sm">
                <Users className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Team</span>
                {task.members.length > 0 && (
                  <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
                    {task.members.length}
                  </Badge>
                )}
              </TabsTrigger>
              )}
              <TabsTrigger value="activity" className="gap-1.5 text-xs sm:text-sm">
                <History className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Activity</span>
              </TabsTrigger>
            </TabsList>
          </div>

          <div className="flex-1 overflow-y-auto px-6 pb-6">
          <TabsContent value="details" className="space-y-5 pt-4 mt-0">
            {/* Quick Status Change */}
            {onStatusChange && !isEditing && (
              <div className="bg-muted/50 rounded-lg p-4">
                <label className="text-sm font-semibold text-foreground mb-3 block">Quick Actions</label>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant={task.status === 'todo' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => handleStatusChange('todo')}
                    className={cn(
                      "gap-1.5",
                      task.status === 'todo' && 'bg-blue-500 hover:bg-blue-600'
                    )}
                  >
                    <Circle className="h-3.5 w-3.5" />
                    To Do
                  </Button>
                  <Button
                    variant={task.status === 'inProgress' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => handleStatusChange('inProgress')}
                    className={cn(
                      "gap-1.5",
                      task.status === 'inProgress' && 'bg-amber-500 hover:bg-amber-600'
                    )}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    In Progress
                  </Button>
                  <Button
                    variant={task.status === 'completed' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => handleStatusChange('completed')}
                    className={cn(
                      "gap-1.5",
                      task.status === 'completed' && 'bg-green-500 hover:bg-green-600'
                    )}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Completed
                  </Button>
                </div>
              </div>
            )}

            {/* Description Card */}
            <div className="bg-card border rounded-lg p-4">
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-muted-foreground" />
                Description
              </h3>
              {isEditing ? (
                <Textarea
                  value={editedTask.description}
                  onChange={(e) => setEditedTask({ ...editedTask, description: e.target.value })}
                  rows={4}
                  className="resize-none"
                  placeholder="Add a description..."
                />
              ) : (
                <p className={cn(
                  "text-sm leading-relaxed",
                  !task.description && "text-muted-foreground italic"
                )}>
                  {task.description || "No description provided"}
                </p>
              )}
            </div>

            {/* Dates Card */}
            <div className="bg-card border rounded-lg p-4">
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                Timeline
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Start Date</label>
                  {isEditing ? (
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className={cn(
                            "w-full justify-start text-left font-normal",
                            !editedTask.startDate && "text-muted-foreground",
                          )}
                        >
                          <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                          {editedTask.startDate ? format(editedTask.startDate, "MMM d, yyyy") : "Select"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={editedTask.startDate}
                          onSelect={(date) => {
                            if (date) {
                              const updates: any = { startDate: date }
                              // If start date is after due date, push due date forward
                              if (date > editedTask.dueDate) updates.dueDate = date
                              setEditedTask({ ...editedTask, ...updates })
                            }
                          }}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  ) : (
                    <div className="flex items-center text-sm font-medium">
                      <span>{format(task.startDate, "MMM d, yyyy")}</span>
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Due Date</label>
                  {isEditing ? (
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className={cn(
                            "w-full justify-start text-left font-normal",
                            !editedTask.dueDate && "text-muted-foreground",
                          )}
                        >
                          <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                          {editedTask.dueDate ? format(editedTask.dueDate, "MMM d, yyyy") : "Select"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={editedTask.dueDate}
                          onSelect={(date) => {
                            if (date) {
                              const updates: any = { dueDate: date }
                              // If due date is before start date, push start date back
                              if (date < editedTask.startDate) updates.startDate = date
                              setEditedTask({ ...editedTask, ...updates })
                            }
                          }}
                          disabled={(date) => date < editedTask.startDate}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  ) : (
                    <div className={cn(
                      "flex items-center text-sm font-medium",
                      dueDateInfo?.isOverdue && "text-red-600"
                    )}>
                      <span>{format(task.dueDate, "MMM d, yyyy")}</span>
                      {task.dueDate.getHours() !== 0 && (
                        <span className="ml-2 text-muted-foreground">
                          at {formatTime(task.dueDate)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {task.recurrenceActive && (
              <div className="bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Repeat2 className="h-4 w-4 text-cyan-600" />
                  Weekly Recurrence
                </h3>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-muted-foreground">
                    This task repeats weekly. Future copies are scheduled for up to 3 months.
                  </p>
                  {canEdit && onCancelRecurring && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCancelRecurring}
                      disabled={isCancellingRecurring}
                      className="shrink-0"
                    >
                      {isCancellingRecurring ? (
                        <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <X className="mr-2 h-3.5 w-3.5" />
                      )}
                      Stop Recurring
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Priority Card - editable in edit mode */}
            <div className="bg-card border rounded-lg p-4">
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-muted-foreground" />
                Priority
              </h3>
              {isEditing ? (
                <Select
                  value={editedTask.priority || "normal"}
                  onValueChange={(value: "low" | "normal" | "high") =>
                    setEditedTask({ ...editedTask, priority: value })
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-green-500" />
                        Low Priority
                      </div>
                    </SelectItem>
                    <SelectItem value="normal">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-blue-500" />
                        Normal Priority
                      </div>
                    </SelectItem>
                    <SelectItem value="high">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-red-500" />
                        High Priority
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <div className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium",
                  task.priority === 'high' && 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300',
                  task.priority === 'normal' && 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300',
                  task.priority === 'low' && 'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300'
                )}>
                  <AlertCircle className="h-3 w-3" />
                  {(task.priority || 'normal').charAt(0).toUpperCase() + (task.priority || 'normal').slice(1)} Priority
                </div>
              )}
            </div>

            {/* Meeting Link Card */}
            {task.isMeeting && (
              <div className="bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-purple-500" />
                  Meeting Link
                </h3>
                {isEditing ? (
                  <Input
                    value={editedTask.meetingLink}
                    onChange={(e) => setEditedTask({ ...editedTask, meetingLink: e.target.value })}
                    placeholder="https://meet.google.com/..."
                  />
                ) : (
                  <a
                    href={task.meetingLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-purple-600 hover:text-purple-700 dark:text-purple-400 font-medium text-sm hover:underline"
                  >
                    Join Meeting
                    <span className="text-xs bg-purple-100 dark:bg-purple-900 px-2 py-0.5 rounded">↗</span>
                  </a>
                )}
              </div>
            )}

            {/* Team Members Preview — hidden for personal workspaces */}
            {!isPersonalWorkspace && (
            <div className="bg-card border rounded-lg p-4">
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                Team Members
              </h3>
              <div className="space-y-2">
                {task.members.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between cursor-pointer hover:bg-muted/50 p-2.5 rounded-lg transition-colors border border-transparent hover:border-border"
                    onClick={() => handleMemberClick(member)}
                  >
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9 ring-2 ring-background shadow-sm">
                        <AvatarImage src={member.avatar || "/placeholder.svg"} alt={member.name} />
                        <AvatarFallback className="bg-primary/10 text-primary font-medium">
                          {member.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium">{member.name}</p>
                        <Badge 
                          variant="secondary" 
                          className={cn(
                            "text-[10px] px-1.5 py-0 h-4 capitalize",
                            member.role === 'incharge' && 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300',
                            member.role === 'sub-incharge' && 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300',
                            member.role === 'member' && 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                          )}
                        >
                          {member.role.replace("-", " ")}
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
                {task.members.length === 0 && (
                  <p className="text-sm text-muted-foreground italic py-2">No team members assigned</p>
                )}
              </div>
            </div>
            )}
          </TabsContent>

          <TabsContent value="subtasks" className="space-y-4 pt-4">
            {canEdit && (
              <div className="flex items-center gap-2">
                <Input
                  placeholder="Add a subtask..."
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      handleAddSubtask()
                    }
                  }}
                />
                <Button variant="outline" size="icon" onClick={handleAddSubtask}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            )}

            <div className="space-y-2">
              {editingSubtask ? (
                <div className="border rounded-md p-4 space-y-3">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Title</label>
                    <Input
                      value={editingSubtask.title}
                      onChange={(e) => setEditingSubtask({ ...editingSubtask, title: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Description</label>
                    <Textarea
                      value={editingSubtask.description || ""}
                      onChange={(e) => setEditingSubtask({ ...editingSubtask, description: e.target.value })}
                      placeholder="Add a description..."
                      rows={2}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Start Date</label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !editingSubtask.startDate && "text-muted-foreground",
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {editingSubtask.startDate ? format(editingSubtask.startDate, "PPP") : "Select date"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                          <Calendar
                            mode="single"
                            selected={editingSubtask.startDate}
                            onSelect={(date) => date && setEditingSubtask({ ...editingSubtask, startDate: date })}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">Due Date</label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !editingSubtask.dueDate && "text-muted-foreground",
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {editingSubtask.dueDate ? format(editingSubtask.dueDate, "PPP") : "Select date"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                          <Calendar
                            mode="single"
                            selected={editingSubtask.dueDate}
                            onSelect={(date) => date && setEditingSubtask({ ...editingSubtask, dueDate: date })}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Priority</label>
                    <Select
                      value={editingSubtask.priority}
                      onValueChange={(value: "low" | "normal" | "high") =>
                        setEditingSubtask({ ...editingSubtask, priority: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select priority" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">
                          <div className="flex items-center">
                            <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Low</Badge>
                          </div>
                        </SelectItem>
                        <SelectItem value="normal">
                          <div className="flex items-center">
                            <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">Normal</Badge>
                          </div>
                        </SelectItem>
                        <SelectItem value="high">
                          <div className="flex items-center">
                            <Badge className="bg-red-100 text-red-800 hover:bg-red-100">High</Badge>
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Progress</label>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        value={editingSubtask.progress || 0}
                        onChange={(e) =>
                          setEditingSubtask({
                            ...editingSubtask,
                            progress: Math.min(100, Math.max(0, Number.parseInt(e.target.value) || 0)),
                          })
                        }
                      />
                      <span>%</span>
                    </div>
                    <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary" style={{ width: `${editingSubtask.progress || 0}%` }}></div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Assigned Members</label>
                    <div className="flex flex-wrap gap-2 mb-2">
                      {editingSubtask.assignedMembers?.map((member) => (
                        <Badge key={member.id} variant="outline" className="flex items-center gap-1 p-1">
                          <Avatar className="h-5 w-5">
                            <AvatarImage src={member.avatar || "/placeholder.svg"} alt={member.name} />
                            <AvatarFallback>{member.name.charAt(0)}</AvatarFallback>
                          </Avatar>
                          <span>{member.name}</span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-4 w-4 ml-1"
                            onClick={() => {
                              setEditingSubtask({
                                ...editingSubtask,
                                assignedMembers: editingSubtask.assignedMembers?.filter((m) => m.id !== member.id),
                              })
                            }}
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-3 w-3"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth={2}
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </Button>
                        </Badge>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <Select
                        onValueChange={(value) => {
                          const selectedMember = availableMembers.find((m) => m.id === value)
                          if (selectedMember && !editingSubtask.assignedMembers?.some((m) => m.id === value)) {
                            setEditingSubtask({
                              ...editingSubtask,
                              assignedMembers: [...(editingSubtask.assignedMembers || []), selectedMember],
                            })
                          }
                        }}
                      >
                        <SelectTrigger className="flex-1">
                          <SelectValue placeholder="Assign members" />
                        </SelectTrigger>
                        <SelectContent>
                          {availableMembers
                            .filter((member) => !editingSubtask.assignedMembers?.some((m) => m.id === member.id))
                            .map((member) => (
                              <SelectItem key={member.id} value={member.id}>
                                <div className="flex items-center gap-2">
                                  <Avatar className="h-5 w-5">
                                    <AvatarImage src={member.avatar || "/placeholder.svg"} alt={member.name} />
                                    <AvatarFallback>{member.name.charAt(0)}</AvatarFallback>
                                  </Avatar>
                                  {member.name}
                                </div>
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Tags</label>
                    <Input
                      value={editingSubtask.tags?.join(", ") || ""}
                      onChange={(e) => {
                        const tagsString = e.target.value
                        const tags = tagsString
                          .split(",")
                          .map((tag) => tag.trim())
                          .filter((tag) => tag !== "")
                        setEditingSubtask({ ...editingSubtask, tags })
                      }}
                      placeholder="Enter tags separated by commas"
                    />
                  </div>

                  <div className="flex justify-end gap-2 mt-2">
                    <Button variant="outline" onClick={handleCancelEditSubtask}>
                      Cancel
                    </Button>
                    <Button onClick={handleSaveSubtask}>Save</Button>
                  </div>
                </div>
              ) : (
                <>
                  {editedTask.subtasks && editedTask.subtasks.length > 0 ? (
                    editedTask.subtasks.map((subtask) => (
                      <div
                        key={subtask.id}
                        className="border rounded-md p-3 cursor-pointer hover:bg-muted/50"
                        onClick={() => handleSubtaskClick(subtask)}
                      >
                        <div className="flex items-start gap-3">
                          {/* Enhanced checkbox area with visual indicators */}
                          <div className="flex-shrink-0 pt-1">
                            <div className="relative">
                              <input
                                type="checkbox"
                                checked={subtask.completed}
                                onChange={() => handleToggleSubtask(subtask.id)}
                                className="h-5 w-5 rounded border-gray-300 text-primary focus:ring-primary"
                                onClick={(e) => e.stopPropagation()}
                              />
                              {subtask.priority && (
                                <div
                                  className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full ${
                                    subtask.priority === "high"
                                      ? "bg-red-500"
                                      : subtask.priority === "normal"
                                        ? "bg-blue-500"
                                        : "bg-green-500"
                                  }`}
                                />
                              )}
                            </div>
                          </div>

                          {/* Main content */}
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <span
                                className={`font-medium ${subtask.completed ? "line-through text-muted-foreground" : ""}`}
                              >
                                {subtask.title}
                              </span>

                              {canEdit && (
                                <div className="flex items-center gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      handleEditSubtask(subtask)
                                    }}
                                  >
                                    <Edit2 className="h-3 w-3" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      handleDeleteSubtask(subtask.id)
                                    }}
                                  >
                                    <svg
                                      xmlns="http://www.w3.org/2000/svg"
                                      className="h-3 w-3"
                                      fill="none"
                                      viewBox="0 0 24 24"
                                      stroke="currentColor"
                                      strokeWidth={2}
                                    >
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                  </Button>
                                </div>
                              )}
                            </div>

                            {/* Subtask details */}
                            <div className="mt-2 text-sm">
                              <div className="flex flex-wrap items-center gap-2">
                                {/* Assignees with tooltips */}
                                {subtask.assignedMembers && subtask.assignedMembers.length > 0 && (
                                  <div className="flex items-center">
                                    <div className="flex -space-x-2 mr-2">
                                      {subtask.assignedMembers.slice(0, 3).map((member) => (
                                        <Popover key={member.id}>
                                          <PopoverTrigger asChild>
                                            <Avatar className="h-6 w-6 border-2 border-background cursor-pointer">
                                              <AvatarImage
                                                src={member.avatar || "/placeholder.svg"}
                                                alt={member.name}
                                              />
                                              <AvatarFallback>{member.name.charAt(0)}</AvatarFallback>
                                            </Avatar>
                                          </PopoverTrigger>
                                          <PopoverContent className="w-auto p-2">
                                            <div className="flex items-center gap-2">
                                              <Avatar className="h-8 w-8">
                                                <AvatarImage
                                                  src={member.avatar || "/placeholder.svg"}
                                                  alt={member.name}
                                                />
                                                <AvatarFallback>{member.name.charAt(0)}</AvatarFallback>
                                              </Avatar>
                                              <div>
                                                <p className="font-medium">{member.name}</p>
                                                <p className="text-xs text-muted-foreground capitalize">
                                                  {member.role.replace("-", " ")}
                                                </p>
                                              </div>
                                            </div>
                                          </PopoverContent>
                                        </Popover>
                                      ))}
                                      {subtask.assignedMembers.length > 3 && (
                                        <div className="h-6 w-6 rounded-full bg-muted flex items-center justify-center text-xs border-2 border-background">
                                          +{subtask.assignedMembers.length - 3}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}

                                {/* Dates with calendar icon */}
                                {subtask.dueDate && (
                                  <div className="flex items-center text-xs text-muted-foreground">
                                    <CalendarIcon className="h-3 w-3 mr-1" />
                                    <span>{format(subtask.dueDate, "MMM d")}</span>
                                  </div>
                                )}

                                {/* Progress percentage */}
                                {subtask.progress !== undefined && subtask.progress > 0 && (
                                  <div className="text-xs font-medium">{subtask.progress}%</div>
                                )}

                                {/* Tags */}
                                {subtask.tags && subtask.tags.length > 0 && (
                                  <div className="flex gap-1">
                                    {subtask.tags.slice(0, 2).map((tag, index) => (
                                      <Badge key={index} variant="secondary" className="text-xs px-1.5 py-0">
                                        {tag}
                                      </Badge>
                                    ))}
                                    {subtask.tags.length > 2 && (
                                      <Badge variant="outline" className="text-xs px-1.5 py-0">
                                        +{subtask.tags.length - 2}
                                      </Badge>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Progress bar */}
                              {subtask.progress !== undefined && (
                                <div className="mt-2">
                                  <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                                    <div
                                      className={`h-full ${subtask.completed ? "bg-green-500" : "bg-primary"}`}
                                      style={{ width: `${subtask.progress}%` }}
                                    ></div>
                                  </div>
                                </div>
                              )}

                              {/* Description preview if available */}
                              {subtask.description && (
                                <div className="mt-1 text-xs text-muted-foreground line-clamp-1">
                                  {subtask.description}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-center text-muted-foreground py-4">No subtasks yet</p>
                  )}
                </>
              )}
            </div>
          </TabsContent>

          <TabsContent value="attachments" className="pt-4">
            {loadingAttachments ? (
              <div className="text-center py-8 text-muted-foreground">Loading attachments...</div>
            ) : (
              <TaskAttachments
                taskId={task.id}
                attachments={attachments}
                onAttachmentsChange={() => loadAttachments(task.id)}
              />
            )}
          </TabsContent>

          <TabsContent value="hierarchy" className="pt-4 mt-0">
            <div className="flex flex-col items-center">
              {/* Hierarchy visualization */}
              <div className="w-full max-w-md">
                {/* Incharges */}
                {incharges.length > 0 && (
                  <div className="mb-8">
                    <div className="flex justify-center mb-2">
                      {incharges.map((incharge) => (
                        <div
                          key={incharge.id}
                          className="flex flex-col items-center mx-2 cursor-pointer hover:opacity-80"
                          onClick={() => handleMemberClick(incharge)}
                        >
                          <Avatar className="h-12 w-12 border-2 border-primary">
                            <AvatarImage src={incharge.avatar || "/placeholder.svg"} alt={incharge.name} />
                            <AvatarFallback>{incharge.name.charAt(0)}</AvatarFallback>
                          </Avatar>
                          <p className="mt-1 text-sm font-medium">{incharge.name}</p>
                          <p className="text-xs text-muted-foreground">Incharge</p>
                        </div>
                      ))}
                    </div>
                    <div className="h-8 w-0.5 bg-border mx-auto"></div>
                  </div>
                )}

                {/* Sub-incharges */}
                {subIncharges.length > 0 && (
                  <div className="mb-8">
                    <div className="flex justify-center flex-wrap gap-4 mb-2">
                      {subIncharges.map((subIncharge) => (
                        <div
                          key={subIncharge.id}
                          className="flex flex-col items-center cursor-pointer hover:opacity-80"
                          onClick={() => handleMemberClick(subIncharge)}
                        >
                          <Avatar className="h-10 w-10 border-2 border-secondary">
                            <AvatarImage src={subIncharge.avatar || "/placeholder.svg"} alt={subIncharge.name} />
                            <AvatarFallback>{subIncharge.name.charAt(0)}</AvatarFallback>
                          </Avatar>
                          <p className="mt-1 text-sm font-medium">{subIncharge.name}</p>
                          <p className="text-xs text-muted-foreground">Sub-incharge</p>
                        </div>
                      ))}
                    </div>
                    <div className="h-8 w-0.5 bg-border mx-auto"></div>
                  </div>
                )}

                {/* Members */}
                {members.length > 0 && (
                  <div className="flex justify-center flex-wrap gap-4">
                    {members.map((member) => (
                      <div
                        key={member.id}
                        className="flex flex-col items-center cursor-pointer hover:opacity-80"
                        onClick={() => handleMemberClick(member)}
                      >
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={member.avatar || "/placeholder.svg"} alt={member.name} />
                          <AvatarFallback>{member.name.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <p className="mt-1 text-sm font-medium">{member.name}</p>
                        <p className="text-xs text-muted-foreground">Member</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="activity" className="pt-4 mt-0">
            <TaskActivityFeed taskId={task.id} maxHeight="400px" />
          </TabsContent>
          </div>
        </Tabs>
      </DialogContent>

      {selectedSubtask && (
        <SubtaskDetailModal
          subtask={selectedSubtask}
          open={isSubtaskModalOpen}
          onOpenChange={setIsSubtaskModalOpen}
          onSubtaskUpdate={handleSubtaskUpdate}
          availableMembers={task.members}
          parentTaskTitle={task.title}
        />
      )}

      {selectedMember && (
        <TeamMemberModal
          member={selectedMember}
          open={isMemberModalOpen}
          onOpenChange={setIsMemberModalOpen}
          assignedTasks={getMemberTasks(selectedMember.id)}
        />
      )}
    </Dialog>
  )
}
