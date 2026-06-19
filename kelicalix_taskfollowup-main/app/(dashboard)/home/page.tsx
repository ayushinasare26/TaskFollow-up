"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { addDays, addWeeks, endOfMonth, endOfWeek, endOfYear, format, isSameDay, isToday, isWithinInterval, startOfMonth, startOfWeek, startOfYear, subMonths } from "date-fns"
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Circle, Clock, Download, LayoutGrid, Maximize2, Minimize2, Plus, Repeat2, Trash2 } from "lucide-react"
import * as XLSX from "xlsx"
import { toast } from "sonner"

import { mapTaskAssigneesToMembers } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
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
import { TaskDetailModal } from "@/components/task-detail-modal"
import { CreateTaskModal } from "@/components/create-task-modal"
import { useAuth } from "@/components/auth-provider"
import { useTasksApi } from "@/hooks/use-tasks-api"
import { useWorkspacesApi } from "@/hooks/use-workspaces-api"
import { useClockFormat } from "@/hooks/use-clock-format"
import {
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
  useDroppable,
} from "@dnd-kit/core"
import { useSortable, SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { useMobile } from "@/contexts/mobile-context"
import { OnboardingTour } from "@/components/onboarding-tour"

interface SortableTaskItemProps {
  task: TaskDetail
  onClick: () => void
  onStatusChange: (id: string, status: "todo" | "inProgress" | "completed") => void
  onDelete: (id: string) => void
  getGroupName: (groupId?: string) => string | null
  currentUserId?: string
}

interface SubTask {
  id: string
  title: string
  completed: boolean
}

interface TaskMember {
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

interface TaskDetail {
  id: string
  title: string
  description: string
  status: "todo" | "inProgress" | "completed"
  startDate: Date
  dueDate: Date
  members: TaskMember[]
  priority?: "high" | "normal" | "low"
  groupId?: string
  progress?: number
  subtasks?: SubTask[]
  isMeeting?: boolean
  meetingLink?: string
  isRecurring?: boolean
  recurrenceSeriesId?: string
  recurrenceFrequency?: "weekly"
  recurrenceActive?: boolean
}

type DateFilter = "all" | "week" | "month" | "past3Months" | "year"
type ViewMode = "board" | "week"

function SortableTaskItem({ task, onClick, onStatusChange, onDelete, getGroupName, currentUserId }: SortableTaskItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id })
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  // Check if current user can delete (incharge or sub-incharge)
  const canDelete = task.members.some(
    (m) => m.id === currentUserId && (m.role === 'incharge' || m.role === 'sub-incharge')
  )

  const style = {
    transform: CSS.Transform.toString(transform),
    transition: transition || 'transform 150ms cubic-bezier(0.25, 1, 0.5, 1)',
    opacity: isDragging ? 0.8 : 1,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`relative flex items-center justify-between rounded-lg border p-3 cursor-grab hover:bg-muted/50 mb-2 transition-all active:cursor-grabbing hover:shadow-md ${
        isDragging ? 'shadow-lg ring-2 ring-primary/50 scale-[1.02] rotate-1' : ''
      }`}
      onClick={(e) => {
        // Only trigger click if not dragging
        if (!isDragging) {
          onClick()
        }
      }}
    >
      {/* Priority indicator bar */}
      {task.priority && (
        <div className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-lg ${
          task.priority === 'high' ? 'bg-red-500' : task.priority === 'normal' ? 'bg-blue-500' : 'bg-green-500'
        }`} />
      )}
      <div className="flex items-center gap-2">
        <div className={task.priority ? 'pl-2' : ''}>
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-sm font-medium ${task.status === "completed" ? "line-through text-muted-foreground" : ""}`}
            >
              {task.title}
            </span>
            {task.priority && (
              <Badge
                className={
                  task.priority === "high"
                    ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100"
                    : task.priority === "normal"
                      ? "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100"
                      : "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100"
                }
              >
                {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
              </Badge>
            )}
            {task.groupId && (
              <Badge variant="outline" className="text-xs">
                {getGroupName(task.groupId)}
              </Badge>
            )}
            {task.isMeeting && (
              <Badge variant="secondary" className="text-xs">
                Meeting
              </Badge>
            )}
            {task.recurrenceActive && (
              <Badge variant="outline" className="text-xs">
                <Repeat2 className="mr-1 h-3 w-3" />
                Weekly
              </Badge>
            )}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            Due: {task.dueDate.toLocaleDateString()}
            {task.members.length > 0 && ` • ${task.members.length} member${task.members.length > 1 ? "s" : ""}`}
            {(task.subtasks?.length ?? 0) > 0 && (
              <span>
                {" "}
                • {(task.subtasks?.filter((st) => st.completed).length ?? 0)}/{task.subtasks?.length ?? 0} subtasks
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={(e) => {
            e.stopPropagation()
            const nextStatus =
              task.status === "todo" ? "inProgress" : task.status === "inProgress" ? "completed" : "todo"
            onStatusChange(task.id, nextStatus)
          }}
        >
          {task.status === "completed" ? (
            <CheckCircle2 className="h-4 w-4 text-green-600" />
          ) : task.status === "inProgress" ? (
            <Clock className="h-4 w-4 text-yellow-600" />
          ) : (
            <Circle className="h-4 w-4" />
          )}
        </Button>
        {canDelete && (
          <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation()
                  setShowDeleteConfirm(true)
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent onClick={(e) => e.stopPropagation()}>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete Task</AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to delete "{task.title}"? This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel onClick={(e) => e.stopPropagation()}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(e) => {
                    e.stopPropagation()
                    onDelete(task.id)
                    setShowDeleteConfirm(false)
                  }}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </div>
  )
}

function DroppableColumn({
  id,
  title,
  children,
  count,
}: {
  id: string
  title: string
  children: React.ReactNode
  count: number
}) {
  const { isOver, setNodeRef } = useDroppable({
    id,
  })

  return (
    <Card className="flex-1 rounded-xl overflow-hidden border-border/60">
      <div className={`px-4 py-3 text-white font-semibold text-base flex items-center justify-between ${
        id === 'todo' ? 'bg-[#1d2a59]' : id === 'inProgress' ? 'bg-[#4d2d12]' : 'bg-[#0f3b22]'
      }`}>
        <div className="flex items-center gap-2">
          <span className="text-lg">◯</span>
          {title}
        </div>
        <span className="inline-flex items-center justify-center h-6 min-w-6 px-2 rounded-full bg-white/90 text-black text-xs font-medium">
          {count}
        </span>
      </div>
      <CardContent
        ref={setNodeRef}
        className={`min-h-[220px] space-y-2 bg-muted/20 transition-all duration-200 ${
          isOver ? 'ring-2 ring-inset ring-primary/50 bg-primary/5' : ''
        }`}
      >
        {count === 0 ? (
          <div className="h-[180px] flex flex-col items-center justify-center text-muted-foreground text-sm">
            <Circle className="h-8 w-8 mb-2 opacity-50" />
            <p>No tasks</p>
          </div>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  )
}

export default function HomePage() {
  const { userProfile, user } = useAuth()
  const { isMobile } = useMobile()
  const { formatTime } = useClockFormat()
  const [activeId, setActiveId] = useState<string | null>(null)
  const weekScrollRef = useRef<HTMLDivElement | null>(null)
  const currentHourRef = useRef<HTMLDivElement | null>(null)
  
  // Use real API for tasks
  const { tasks, loading, error, updateTask, updateTaskStatus, deleteTask, cancelRecurringTasks, refetch } = useTasksApi({ my: true })
  const { workspaces } = useWorkspacesApi()
  
  // Convert API tasks to local format
  const [localTasks, setLocalTasks] = useState<TaskDetail[]>([])
  
  // Convert API tasks to local format
  useEffect(() => {
    if (tasks) {
      const converted = tasks.map((task): TaskDetail => ({
        id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        startDate: task.createdAt,
        dueDate: task.dueDate,
        members: mapTaskAssigneesToMembers(task.task_assignees, userProfile || undefined),
        priority: task.priority,
        groupId: task.workspaceId,
        progress: task.progress,
        isRecurring: task.isRecurring,
        recurrenceSeriesId: task.recurrenceSeriesId,
        recurrenceFrequency: task.recurrenceFrequency,
        recurrenceActive: task.recurrenceActive,
        subtasks: task.subtasks?.map((st: any) => ({
          id: st.id,
          title: st.title,
          completed: st.status === 'completed',
        })) || [],
        isMeeting: task.isMeeting,
        meetingLink: task.meetingLink,
      }))
      setLocalTasks(converted)
    }
  }, [tasks, userProfile])

  const [selectedTask, setSelectedTask] = useState<TaskDetail | null>(null)
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [dateFilter, setDateFilter] = useState<DateFilter>("all")
  const [viewMode, setViewMode] = useState<ViewMode>("board")
  const [weekStartDate, setWeekStartDate] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }))
  const [isWeekFullscreen, setIsWeekFullscreen] = useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
  )

  const handleDragStart = (event: any) => {
    setActiveId(event.active.id)
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    setActiveId(null)

    if (!over) {
      return
    }

    const taskId = active.id as string
    const targetStatus = over.id as string

    // Map the droppable IDs to task statuses
    let newStatus: "todo" | "inProgress" | "completed"

    if (targetStatus === "todo") {
      newStatus = "todo"
    } else if (targetStatus === "inProgress") {
      newStatus = "inProgress"
    } else if (targetStatus === "completed") {
      newStatus = "completed"
    } else {
      return
    }

    // Update task status via API
    await updateTaskStatus(taskId, newStatus)
  }

  const handleStatusChange = async (taskId: string, newStatus: "todo" | "inProgress" | "completed") => {
    await updateTaskStatus(taskId, newStatus)
  }

  const handleDeleteTask = async (taskId: string) => {
    await deleteTask(taskId)
  }

  const handleCreateTask = (newTask: TaskDetail) => {
    // The API hook will handle the creation and refresh
    refetch()
  }

  const handleTaskUpdate = async (updatedTask: TaskDetail) => {
    await updateTask(updatedTask.id, {
      title: updatedTask.title,
      description: updatedTask.description,
      status: updatedTask.status,
      priority: updatedTask.priority,
      dueDate: updatedTask.dueDate,
      isMeeting: updatedTask.isMeeting,
      meetingLink: updatedTask.meetingLink,
    })
    await refetch()
    setIsTaskModalOpen(false)
  }

  const handleCancelRecurring = async (task: TaskDetail) => {
    await cancelRecurringTasks(task.id)
    await refetch()
    setSelectedTask((current) => current ? { ...current, recurrenceActive: false, isRecurring: false } : current)
    setIsTaskModalOpen(false)
  }

  const getGroupName = (groupId?: string): string | null => {
    const ws = workspaces.find((w) => w.id === groupId)
    return ws ? ws.name : null
  }

  const getDateFilterInterval = (filter: DateFilter) => {
    const now = new Date()
    switch (filter) {
      case "week":
        return { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) }
      case "month":
        return { start: startOfMonth(now), end: endOfMonth(now) }
      case "past3Months":
        return { start: subMonths(now, 3), end: now }
      case "year":
        return { start: startOfYear(now), end: endOfYear(now) }
      default:
        return null
    }
  }

  const filteredTasks = localTasks.filter((task) => {
    const interval = getDateFilterInterval(dateFilter)
    if (!interval) return true
    return isWithinInterval(task.dueDate, interval)
  })

  const todoTasks = filteredTasks.filter((task) => task.status === "todo")
  const inProgressTasks = filteredTasks.filter((task) => task.status === "inProgress")
  const completedTasks = filteredTasks.filter((task) => task.status === "completed")

  const weekDays = Array.from({ length: 7 }, (_, index) => addDays(weekStartDate, index))
  const timeSlots = Array.from({ length: 24 }, (_, hour) => hour)
  const activeTask = activeId ? filteredTasks.find((task) => task.id === activeId) : null
  const weekTasks = localTasks
    .filter((task) => isWithinInterval(task.dueDate, { start: weekStartDate, end: endOfWeek(weekStartDate, { weekStartsOn: 1 }) }))
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
  const dateFilters: Array<{ value: DateFilter; label: string }> = [
    { value: "all", label: "All" },
    { value: "week", label: "This Week" },
    { value: "month", label: "This Month" },
    { value: "past3Months", label: "Past 3 Months" },
    { value: "year", label: "This Year" },
  ]

  const openTask = (task: TaskDetail) => {
    setSelectedTask(task)
    setIsTaskModalOpen(true)
  }

  const formatHourLabel = (hour: number) => {
    const date = new Date(weekStartDate)
    date.setHours(hour, 0, 0, 0)
    return formatTime(date)
  }

  const getStatusClasses = (status: TaskDetail["status"]) => {
    if (status === "completed") return "border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-100"
    if (status === "inProgress") return "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100"
    return "border-blue-200 bg-blue-50 text-blue-950 dark:border-blue-800 dark:bg-blue-950/30 dark:text-blue-100"
  }

  const getStatusDotClasses = (status: TaskDetail["status"]) => {
    if (status === "completed") return "bg-emerald-500"
    if (status === "inProgress") return "bg-amber-500"
    return "bg-blue-500"
  }

  const exportWeekToExcel = () => {
    try {
      const statusFillColors: Record<TaskDetail["status"], string> = {
        todo: "DBEAFE",
        inProgress: "FEF3C7",
        completed: "D1FAE5",
      }
      const statusTextColors: Record<TaskDetail["status"], string> = {
        todo: "1E3A8A",
        inProgress: "92400E",
        completed: "065F46",
      }
      const dayHeaderColors = ["E0F2FE", "ECFCCB", "FEF3C7", "FCE7F3", "EDE9FE", "FFE4E6", "DCFCE7"]
      const now = new Date()
      const exportRangeLabel = `${format(weekStartDate, "MMM d")} - ${format(addDays(weekStartDate, 6), "MMM d, yyyy")}`
      const sheetData: string[][] = [
        ["TaskFlow Weekly Planner"],
        [`Week of ${exportRangeLabel}`],
        [""],
        ["Time", ...weekDays.map((day) => `${format(day, "EEE")} ${format(day, "d")}`)],
      ]

      timeSlots.forEach((hour) => {
        const row = [formatHourLabel(hour)]

        weekDays.forEach((day) => {
          const cellTasks = localTasks
            .filter((task) => (
              format(task.dueDate, "yyyy-MM-dd") === format(day, "yyyy-MM-dd") &&
              task.dueDate.getHours() === hour
            ))
            .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())

          const cellValue = cellTasks.length
            ? cellTasks
                .map((task) => {
                  const statusLabel = task.status === "inProgress"
                    ? "In Progress"
                    : task.status.charAt(0).toUpperCase() + task.status.slice(1)
                  const tags = [
                    formatTime(task.dueDate),
                    statusLabel,
                    task.isMeeting ? "Meeting" : "Task",
                    task.recurrenceActive ? "Weekly" : "",
                    task.priority ? task.priority.charAt(0).toUpperCase() + task.priority.slice(1) : "",
                  ].filter(Boolean)

                  return [
                    task.title,
                    tags.join(" | "),
                    getGroupName(task.groupId) ? `Workspace: ${getGroupName(task.groupId)}` : "",
                    task.members.length ? `Members: ${task.members.map((member) => member.name).join(", ")}` : "",
                  ].filter(Boolean).join("\n")
                })
                .join("\n\n")
            : ""

          row.push(cellValue)
        })

        sheetData.push(row)
      })

      const worksheet = XLSX.utils.aoa_to_sheet(sheetData)
      worksheet["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 7 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 7 } },
      ]
      worksheet["!cols"] = [
        { wch: 14 },
        ...weekDays.map(() => ({ wch: 30 })),
      ]
      worksheet["!rows"] = [
        { hpt: 28 },
        { hpt: 20 },
        { hpt: 8 },
        { hpt: 26 },
        ...timeSlots.map(() => ({ hpt: 66 })),
      ]

      const setCellStyle = (row: number, col: number, style: Record<string, unknown>) => {
        const address = XLSX.utils.encode_cell({ r: row, c: col })
        if (!worksheet[address]) return
        worksheet[address].s = style
      }

      setCellStyle(0, 0, {
        font: { bold: true, sz: 16, color: { rgb: "FFFFFF" } },
        alignment: { horizontal: "center", vertical: "center" },
        fill: { fgColor: { rgb: "1D4ED8" } },
      })
      setCellStyle(1, 0, {
        font: { italic: true, color: { rgb: "334155" } },
        alignment: { horizontal: "center", vertical: "center" },
        fill: { fgColor: { rgb: "EFF6FF" } },
      })

      for (let col = 0; col <= 7; col += 1) {
        setCellStyle(3, col, {
          font: { bold: true, color: { rgb: col === 0 ? "FFFFFF" : "0F172A" } },
          alignment: { horizontal: "center", vertical: "center", wrapText: true },
          fill: { fgColor: { rgb: col === 0 ? "0F172A" : dayHeaderColors[col - 1] } },
        })
      }

      timeSlots.forEach((hour, hourIndex) => {
        const rowIndex = hourIndex + 4

        setCellStyle(rowIndex, 0, {
          font: { bold: true, color: { rgb: "334155" } },
          alignment: { horizontal: "right", vertical: "top" },
          fill: { fgColor: { rgb: "F8FAFC" } },
        })

        weekDays.forEach((day, dayIndex) => {
          const colIndex = dayIndex + 1
          const matchingTasks = localTasks
            .filter((task) => (
              format(task.dueDate, "yyyy-MM-dd") === format(day, "yyyy-MM-dd") &&
              task.dueDate.getHours() === hour
            ))
            .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())

          const dominantStatus = matchingTasks[0]?.status
          const isCurrentSlot = isToday(day) && hour === now.getHours()

          setCellStyle(rowIndex, colIndex, {
            font: {
              bold: matchingTasks.length > 0,
              color: { rgb: dominantStatus ? statusTextColors[dominantStatus] : "334155" },
            },
            alignment: { vertical: "top", wrapText: true },
            fill: {
              fgColor: {
                rgb: isCurrentSlot
                  ? "FDE68A"
                  : dominantStatus
                    ? statusFillColors[dominantStatus]
                    : isToday(day)
                      ? "F8FAFC"
                      : "FFFFFF",
              },
            },
          })
        })
      })

      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, worksheet, "Week View")
      XLSX.writeFile(
        workbook,
        `taskflow_week_${format(weekStartDate, "yyyy-MM-dd")}_to_${format(addDays(weekStartDate, 6), "yyyy-MM-dd")}.xlsx`,
      )
      toast.success("Week data exported to Excel")
    } catch {
      toast.error("Failed to export week data")
    }
  }

  useEffect(() => {
    if (viewMode !== "week") return

    const now = new Date()
    const weekEndDate = addDays(weekStartDate, 6)
    if (now < weekStartDate || now > weekEndDate) return

    const frame = window.requestAnimationFrame(() => {
      currentHourRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })
    })

    return () => window.cancelAnimationFrame(frame)
  }, [viewMode, weekStartDate, isWeekFullscreen])

  useEffect(() => {
    if (!isWeekFullscreen) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [isWeekFullscreen])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-sm text-muted-foreground">Loading tasks...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-red-600">Error loading tasks: {error}</p>
          <Button onClick={refetch} className="mt-2">
            Try Again
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Home</h1>
          <p className="text-muted-foreground">Greetings, {userProfile?.full_name || userProfile?.username || (user?.email ? user.email.split('@')[0] : "User")}!</p>
        </div>
        <Button onClick={() => setIsCreateModalOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Task
        </Button>
      </div>

      <div className="flex flex-col gap-3 rounded-lg border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={viewMode === "board" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("board")}
          >
            <LayoutGrid className="mr-2 h-4 w-4" />
            Board
          </Button>
          <Button
            variant={viewMode === "week" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("week")}
          >
            <CalendarDays className="mr-2 h-4 w-4" />
            Week
          </Button>
        </div>

        {viewMode === "board" && (
          <div className="flex flex-wrap items-center gap-2">
            {dateFilters.map((filter) => (
              <Button
                key={filter.value}
                variant={dateFilter === filter.value ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setDateFilter(filter.value)}
              >
                {filter.label}
              </Button>
            ))}
          </div>
        )}
      </div>

      {viewMode === "board" ? (
      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className={`grid gap-4 ${isMobile ? "grid-cols-1" : "grid-cols-3"}`}>
          <DroppableColumn id="todo" title="To Do" count={todoTasks.length}>
            <SortableContext items={todoTasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
              {todoTasks.map((task) => (
                <SortableTaskItem
                  key={task.id}
                  task={task}
                  onClick={() => openTask(task)}
                  onStatusChange={handleStatusChange}
                  onDelete={handleDeleteTask}
                  getGroupName={getGroupName}
                  currentUserId={userProfile?.id}
                />
              ))}
            </SortableContext>
          </DroppableColumn>

          <DroppableColumn id="inProgress" title="In Progress" count={inProgressTasks.length}>
            <SortableContext items={inProgressTasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
              {inProgressTasks.map((task) => (
                <SortableTaskItem
                  key={task.id}
                  task={task}
                  onClick={() => openTask(task)}
                  onStatusChange={handleStatusChange}
                  onDelete={handleDeleteTask}
                  getGroupName={getGroupName}
                  currentUserId={userProfile?.id}
                />
              ))}
            </SortableContext>
          </DroppableColumn>

          <DroppableColumn id="completed" title="Completed" count={completedTasks.length}>
            <SortableContext items={completedTasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
              {completedTasks.map((task) => (
                <SortableTaskItem
                  key={task.id}
                  task={task}
                  onClick={() => openTask(task)}
                  onStatusChange={handleStatusChange}
                  onDelete={handleDeleteTask}
                  getGroupName={getGroupName}
                  currentUserId={userProfile?.id}
                />
              ))}
            </SortableContext>
          </DroppableColumn>
        </div>

        <DragOverlay>
          {activeTask ? (
            <div className="bg-background border-2 border-primary/50 rounded-lg p-3 shadow-xl rotate-2 scale-105">
              <span className="text-sm font-medium">{activeTask.title}</span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
      ) : (
        <div
          className={
            isWeekFullscreen
              ? "fixed inset-4 z-50 flex flex-col rounded-2xl border bg-background p-4 shadow-2xl"
              : "space-y-3"
          }
        >
          <div className="flex flex-col gap-3 rounded-lg border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold">
                {format(weekStartDate, "MMM d")} - {format(addDays(weekStartDate, 6), "MMM d, yyyy")}
              </h2>
              <p className="text-sm text-muted-foreground">Scheduled tasks and meetings for this week</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={exportWeekToExcel}>
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
              <Button variant="outline" size="sm" onClick={() => setIsWeekFullscreen((current) => !current)}>
                {isWeekFullscreen ? (
                  <>
                    <Minimize2 className="mr-2 h-4 w-4" />
                    Minimize
                  </>
                ) : (
                  <>
                    <Maximize2 className="mr-2 h-4 w-4" />
                    Full Screen
                  </>
                )}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setWeekStartDate(addWeeks(weekStartDate, -1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={() => setWeekStartDate(startOfWeek(new Date(), { weekStartsOn: 1 }))}>
                Today
              </Button>
              <Button variant="outline" size="sm" onClick={() => setWeekStartDate(addWeeks(weekStartDate, 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
            <p>Use the scrollbars to move through the hours. The view jumps to the current time for the current week.</p>
            {isWeekFullscreen && <p>Expanded view keeps the whole weekly planner in focus.</p>}
          </div>

          <div
            ref={weekScrollRef}
            className={`overflow-auto rounded-lg border bg-card shadow-sm ${isWeekFullscreen ? "flex-1" : "max-h-[75vh]"}`}
          >
            <div className="grid min-w-[1120px] grid-cols-[72px_repeat(7,minmax(136px,1fr))]">
              <div className="sticky left-0 top-0 z-30 border-b border-r bg-card" />
              {weekDays.map((day) => (
                <div
                  key={day.toISOString()}
                  className={`sticky top-0 z-20 border-b border-r bg-card/95 px-3 py-3 backdrop-blur last:border-r-0 ${
                    isToday(day) ? "bg-primary/5" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-medium uppercase text-muted-foreground">{format(day, "EEE")}</div>
                      <div className="text-lg font-semibold">{format(day, "d")}</div>
                    </div>
                    {isToday(day) && (
                      <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">
                        Today
                      </span>
                    )}
                  </div>
                </div>
              ))}

              {timeSlots.map((hour) => (
                <div key={hour} className="contents">
                  <div
                    ref={isSameDay(weekStartDate, startOfWeek(new Date(), { weekStartsOn: 1 })) && hour === new Date().getHours() ? currentHourRef : null}
                    className="sticky left-0 z-10 border-r bg-card px-2 py-2 text-right text-[11px] font-medium text-muted-foreground"
                  >
                    {formatHourLabel(hour)}
                  </div>
                  {weekDays.map((day) => {
                    const cellTasks = localTasks
                      .filter((task) => {
                        return (
                          format(task.dueDate, "yyyy-MM-dd") === format(day, "yyyy-MM-dd") &&
                          task.dueDate.getHours() === hour
                        )
                      })
                      .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())

                    return (
                      <div
                        key={`${day.toISOString()}-${hour}`}
                        className={`relative min-h-[88px] border-b border-r p-1.5 last:border-r-0 ${
                          isToday(day) ? "bg-primary/[0.025]" : "bg-background"
                        }`}
                      >
                        {isToday(day) && hour === new Date().getHours() && (
                          <div
                            className="pointer-events-none absolute left-0 right-0 z-10 border-t-2 border-red-500/70"
                            style={{ top: `${(new Date().getMinutes() / 60) * 100}%` }}
                          >
                            <span className="absolute -top-2 left-2 rounded-full bg-red-500 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                              Now
                            </span>
                          </div>
                        )}
                        <div className="space-y-1.5">
                          {cellTasks.map((task) => (
                            <button
                              key={task.id}
                              type="button"
                              onClick={() => openTask(task)}
                              className={`w-full rounded-md border px-2.5 py-2 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${getStatusClasses(task.status)}`}
                            >
                              <div className="flex items-start gap-2">
                                <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${getStatusDotClasses(task.status)}`} />
                                <span className="min-w-0 flex-1 text-xs font-semibold leading-snug line-clamp-2">
                                  {task.title}
                                </span>
                              </div>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1 pl-4">
                                <span className="rounded bg-background/70 px-1.5 py-0.5 text-[10px] font-medium">
                                  {formatTime(task.dueDate)}
                                </span>
                                {task.isMeeting && (
                                  <span className="rounded bg-background/70 px-1.5 py-0.5 text-[10px] font-medium">
                                    Meeting
                                  </span>
                                )}
                                {task.recurrenceActive && (
                                  <span className="rounded bg-background/70 px-1.5 py-0.5 text-[10px] font-medium">
                                    Weekly
                                  </span>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <TaskDetailModal
        task={selectedTask}
        open={isTaskModalOpen}
        onOpenChange={setIsTaskModalOpen}
        onTaskUpdate={handleTaskUpdate}
        onCancelRecurring={handleCancelRecurring}
        onStatusChange={handleStatusChange}
      />

      <CreateTaskModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreateTask={handleCreateTask}
      />

      {/* Onboarding Tour for new users */}
      <OnboardingTour />
    </div>
  )
}
