"use client"

import { useEffect, useState, useMemo } from "react"
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
  addDays,
  isToday,
  isBefore,
  isAfter,
  startOfDay,
  differenceInDays,
} from "date-fns"
import { ChevronLeft, ChevronRight, Plus, CalendarDays, Clock, CheckCircle2, Circle, AlertCircle, Calendar as CalendarIcon, ListTodo, Filter } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { type TaskDetail, TaskDetailModal } from "@/components/task-detail-modal"
import { CreateTaskModal } from "@/components/create-task-modal"
import { useTasksApi } from "@/hooks/use-tasks-api"
import { useWorkspacesApi } from "@/hooks/use-workspaces-api"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { mapTaskAssigneesToMembers } from "@/lib/utils"

export default function CalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [selectedDay, setSelectedDay] = useState<Date | null>(null)
  const [selectedTask, setSelectedTask] = useState<TaskDetail | null>(null)
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | "all">("all")
  const [viewMode, setViewMode] = useState<"month" | "agenda">("month")
  
  // Real data from APIs
  const { tasks, updateTaskStatus, updateTaskProgress, refetch } = useTasksApi({ my: true, workspaceId: selectedWorkspaceId === "all" ? undefined : selectedWorkspaceId })
  const { workspaces } = useWorkspacesApi()

  // Local UI-ready tasks converted from API
  const [localTasks, setLocalTasks] = useState<TaskDetail[]>([])

  useEffect(() => {
    if (tasks) {
      const converted = tasks.map((task): TaskDetail => ({
        id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        startDate: task.createdAt,
        dueDate: task.dueDate,
        members: mapTaskAssigneesToMembers(task.task_assignees),
        priority: task.priority,
        groupId: task.workspaceId,
        progress: task.progress,
        subtasks:
          task.subtasks?.map((subtask: any) => ({
            id: subtask.id,
            title: subtask.title,
            completed: subtask.status === "completed",
          })) || [],
        isMeeting: task.isMeeting,
        meetingLink: task.meetingLink,
      }))
      setLocalTasks(converted)
    }
  }, [tasks])

  const filteredLocalTasks = selectedWorkspaceId === "all" ? localTasks : localTasks.filter(t => t.groupId === selectedWorkspaceId)

  // Computed task categories
  const today = startOfDay(new Date())
  
  const upcomingTasks = useMemo(() => {
    return filteredLocalTasks
      .filter(t => t.dueDate && isAfter(startOfDay(t.dueDate), today) && t.status !== 'completed')
      .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime())
      .slice(0, 10)
  }, [filteredLocalTasks, today])

  const overdueTasks = useMemo(() => {
    return filteredLocalTasks
      .filter(t => t.dueDate && isBefore(startOfDay(t.dueDate), today) && t.status !== 'completed')
      .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime())
  }, [filteredLocalTasks, today])

  const todayTasks = useMemo(() => {
    return filteredLocalTasks.filter(t => 
      (t.dueDate && isSameDay(t.dueDate, today)) || 
      (t.startDate && isSameDay(t.startDate, today))
    )
  }, [filteredLocalTasks, today])

  const selectedDayTasks = useMemo(() => {
    if (!selectedDay) return []
    return filteredLocalTasks.filter(t => 
      (t.dueDate && isSameDay(t.dueDate, selectedDay)) || 
      (t.startDate && isSameDay(t.startDate, selectedDay))
    )
  }, [filteredLocalTasks, selectedDay])

  const nextMonth = () => {
    setCurrentDate(addMonths(currentDate, 1))
  }

  const prevMonth = () => {
    setCurrentDate(subMonths(currentDate, 1))
  }

  const goToToday = () => {
    setCurrentDate(new Date())
    setSelectedDay(new Date())
  }

  const monthStart = startOfMonth(currentDate)
  const monthEnd = endOfMonth(currentDate)
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd })

  // Add days from previous and next month to fill the calendar grid
  const startDay = monthStart.getDay()
  const endDay = 6 - monthEnd.getDay()

  const prevMonthDays =
    startDay > 0
      ? eachDayOfInterval({
          start: addDays(monthStart, -startDay),
          end: addDays(monthStart, -1),
        })
      : []

  const nextMonthDays =
    endDay > 0
      ? eachDayOfInterval({
          start: addDays(monthEnd, 1),
          end: addDays(monthEnd, endDay),
        })
      : []

  const allDays = [...prevMonthDays, ...daysInMonth, ...nextMonthDays]

  // Create weeks array for the calendar grid
  const weeks = []
  for (let i = 0; i < allDays.length; i += 7) {
    weeks.push(allDays.slice(i, i + 7))
  }

  const handleTaskClick = (task: TaskDetail) => {
    setSelectedTask(task)
    setIsTaskModalOpen(true)
  }

  const handleCreateTask = (_task: TaskDetail) => {
    // API hook handles creation inside modal; just refetch calendar data
    refetch()
  }

  // Use API methods for updates
  const onUpdateTaskStatus = async (id: string, status: "todo" | "inProgress" | "completed") => {
    // Optimistic update for smoother transitions
    setLocalTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)))
    const ok = await updateTaskStatus(id, status)
    if (!ok) {
      // revert on failure
      setLocalTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status: t.status } : t)))
    }
  }

  const onUpdateTaskProgress = async (id: string, progress: number) => {
    setLocalTasks((prev) => prev.map((t) => (t.id === id ? { ...t, progress } : t)))
    const ok = await updateTaskProgress(id, progress)
    if (!ok) {
      // fallback refetch if update failed
      refetch()
    }
  }

  const getGroupName = (groupId?: string): string | undefined => {
    if (!groupId) return undefined
    const group = workspaces.find((g) => g.id === groupId)
    return group?.name
  }

  const getPriorityColor = (priority?: string) => {
    if (!priority) return ""

    switch (priority) {
      case "high":
        return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
      case "normal":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
      case "low":
        return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
      default:
        return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
    }
  }

  const getDueDateInfo = (dueDate: Date) => {
    const days = differenceInDays(startOfDay(dueDate), today)
    if (days < 0) return { text: `${Math.abs(days)}d overdue`, color: 'text-red-600' }
    if (days === 0) return { text: 'Due today', color: 'text-orange-600' }
    if (days === 1) return { text: 'Due tomorrow', color: 'text-yellow-600' }
    if (days <= 7) return { text: `${days}d left`, color: 'text-blue-600' }
    return { text: format(dueDate, 'MMM d'), color: 'text-muted-foreground' }
  }

  const handleDayClick = (day: Date) => {
    setSelectedDay(day)
  }

  const getTaskCountForDay = (day: Date) => {
    return filteredLocalTasks.filter(t => 
      (t.dueDate && isSameDay(t.dueDate, day)) || 
      (t.startDate && isSameDay(t.startDate, day))
    ).length
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <CalendarDays className="h-6 w-6 text-primary" />
            Calendar
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage your tasks and deadlines
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={selectedWorkspaceId} onValueChange={(v) => setSelectedWorkspaceId(v)}>
            <SelectTrigger className="w-[180px]">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue placeholder="Filter workspace" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Workspaces</SelectItem>
              {workspaces.map(ws => (
                <SelectItem key={ws.id} value={ws.id}>{ws.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={() => setIsCreateModalOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Task
          </Button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="bg-gradient-to-br from-blue-50 to-blue-100/50 dark:from-blue-950/50 dark:to-blue-900/30 border-blue-200/50">
          <CardContent className="p-3">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-blue-500/20 flex items-center justify-center">
                <ListTodo className="h-4 w-4 text-blue-600" />
              </div>
              <div>
                <p className="text-xs text-blue-600 dark:text-blue-400">Today</p>
                <p className="text-lg font-bold text-blue-700 dark:text-blue-300">{todayTasks.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-orange-50 to-orange-100/50 dark:from-orange-950/50 dark:to-orange-900/30 border-orange-200/50">
          <CardContent className="p-3">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-orange-500/20 flex items-center justify-center">
                <Clock className="h-4 w-4 text-orange-600" />
              </div>
              <div>
                <p className="text-xs text-orange-600 dark:text-orange-400">Upcoming</p>
                <p className="text-lg font-bold text-orange-700 dark:text-orange-300">{upcomingTasks.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-950/50 dark:to-red-900/30 border-red-200/50">
          <CardContent className="p-3">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-red-500/20 flex items-center justify-center">
                <AlertCircle className="h-4 w-4 text-red-600" />
              </div>
              <div>
                <p className="text-xs text-red-600 dark:text-red-400">Overdue</p>
                <p className="text-lg font-bold text-red-700 dark:text-red-300">{overdueTasks.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-green-50 to-green-100/50 dark:from-green-950/50 dark:to-green-900/30 border-green-200/50">
          <CardContent className="p-3">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-green-500/20 flex items-center justify-center">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
              </div>
              <div>
                <p className="text-xs text-green-600 dark:text-green-400">Total</p>
                <p className="text-lg font-bold text-green-700 dark:text-green-300">{filteredLocalTasks.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Calendar */}
        <div className="lg:col-span-3">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">{format(currentDate, "MMMM yyyy")}</CardTitle>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="sm" onClick={prevMonth}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="sm" onClick={goToToday}>
                    Today
                  </Button>
                  <Button variant="outline" size="sm" onClick={nextMonth}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-3">
              {/* Calendar header - days of week */}
              <div className="grid grid-cols-7 gap-1 mb-2">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, i) => (
                  <div key={i} className="text-center text-xs font-medium text-muted-foreground py-2">
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar grid */}
              <div className="grid grid-cols-7 gap-1">
                {weeks.flat().map((day, i) => {
                  const taskCount = getTaskCountForDay(day)
                  const isSelected = selectedDay && isSameDay(day, selectedDay)
                  const isTodayDate = isToday(day)
                  const hasOverdue = filteredLocalTasks.some(t => 
                    t.dueDate && isSameDay(t.dueDate, day) && 
                    isBefore(startOfDay(t.dueDate), today) && 
                    t.status !== 'completed'
                  )
                  
                  return (
                    <div
                      key={i}
                      onClick={() => handleDayClick(day)}
                      className={cn(
                        "min-h-[80px] border rounded-lg p-1 cursor-pointer transition-all hover:bg-accent/50",
                        !isSameMonth(day, currentDate) && "bg-muted/30 text-muted-foreground",
                        isTodayDate && "border-primary border-2 bg-primary/5",
                        isSelected && "ring-2 ring-primary ring-offset-1",
                        hasOverdue && "border-red-300 dark:border-red-800"
                      )}
                    >
                      <div className={cn(
                        "text-right text-sm p-1 font-medium",
                        isTodayDate && "text-primary"
                      )}>
                        {format(day, "d")}
                        {taskCount > 0 && (
                          <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 text-xs justify-center">
                            {taskCount}
                          </Badge>
                        )}
                      </div>
                      <div className="space-y-0.5">
                        {filteredLocalTasks
                          .filter((task) => isSameDay(task.startDate, day) || isSameDay(task.dueDate, day))
                          .slice(0, 2)
                          .map((task) => (
                            <div
                              key={task.id}
                              className={cn(
                                "text-xs px-1 py-0.5 rounded truncate cursor-pointer transition-colors",
                                task.status === "completed"
                                  ? "bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300 line-through opacity-70"
                                  : task.priority === "high"
                                    ? "bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300"
                                    : task.status === "inProgress"
                                      ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/50 dark:text-yellow-300"
                                      : "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300"
                              )}
                              onClick={(e) => {
                                e.stopPropagation()
                                handleTaskClick(task)
                              }}
                            >
                              {task.title}
                            </div>
                          ))}
                        {taskCount > 2 && (
                          <div className="text-xs text-muted-foreground text-center">
                            +{taskCount - 2} more
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Selected Day Tasks */}
          {selectedDay && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <CalendarIcon className="h-4 w-4" />
                  {format(selectedDay, "EEEE, MMM d")}
                </CardTitle>
                <CardDescription>
                  {selectedDayTasks.length} task{selectedDayTasks.length !== 1 ? 's' : ''}
                </CardDescription>
              </CardHeader>
              <CardContent className="p-3">
                {selectedDayTasks.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No tasks for this day
                  </p>
                ) : (
                  <ScrollArea className="h-[200px]">
                    <div className="space-y-2">
                      {selectedDayTasks.map((task) => (
                        <div
                          key={task.id}
                          onClick={() => handleTaskClick(task)}
                          className="p-2 rounded-lg border cursor-pointer hover:bg-accent/50 transition-colors"
                        >
                          <div className="flex items-start gap-2">
                            {task.status === 'completed' ? (
                              <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5" />
                            ) : task.status === 'inProgress' ? (
                              <Clock className="h-4 w-4 text-yellow-500 mt-0.5" />
                            ) : (
                              <Circle className="h-4 w-4 text-blue-500 mt-0.5" />
                            )}
                            <div className="flex-1 min-w-0">
                              <p className={cn(
                                "text-sm font-medium truncate",
                                task.status === 'completed' && "line-through text-muted-foreground"
                              )}>
                                {task.title}
                              </p>
                              {task.priority && (
                                <Badge variant="outline" className={cn(
                                  "text-xs mt-1",
                                  task.priority === 'high' && "border-red-300 text-red-600",
                                  task.priority === 'normal' && "border-blue-300 text-blue-600",
                                  task.priority === 'low' && "border-green-300 text-green-600"
                                )}>
                                  {task.priority}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          )}

          {/* Overdue Tasks */}
          {overdueTasks.length > 0 && (
            <Card className="border-red-200 dark:border-red-900">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2 text-red-600">
                  <AlertCircle className="h-4 w-4" />
                  Overdue
                </CardTitle>
              </CardHeader>
              <CardContent className="p-3">
                <ScrollArea className="h-[150px]">
                  <div className="space-y-2">
                    {overdueTasks.slice(0, 5).map((task) => (
                      <div
                        key={task.id}
                        onClick={() => handleTaskClick(task)}
                        className="p-2 rounded-lg bg-red-50 dark:bg-red-950/30 cursor-pointer hover:bg-red-100 dark:hover:bg-red-950/50 transition-colors"
                      >
                        <p className="text-sm font-medium truncate">{task.title}</p>
                        <p className="text-xs text-red-600">
                          {task.dueDate && getDueDateInfo(task.dueDate).text}
                        </p>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          )}

          {/* Upcoming Tasks */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Clock className="h-4 w-4 text-orange-500" />
                Upcoming
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3">
              {upcomingTasks.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No upcoming tasks
                </p>
              ) : (
                <ScrollArea className="h-[200px]">
                  <div className="space-y-2">
                    {upcomingTasks.map((task) => (
                      <div
                        key={task.id}
                        onClick={() => handleTaskClick(task)}
                        className="p-2 rounded-lg border cursor-pointer hover:bg-accent/50 transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium truncate flex-1">{task.title}</p>
                          {task.priority === 'high' && (
                            <Badge variant="destructive" className="text-xs ml-1">!</Badge>
                          )}
                        </div>
                        <p className={cn(
                          "text-xs mt-1",
                          task.dueDate && getDueDateInfo(task.dueDate).color
                        )}>
                          {task.dueDate && getDueDateInfo(task.dueDate).text}
                        </p>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <TaskDetailModal
        task={selectedTask}
        open={isTaskModalOpen}
        onOpenChange={setIsTaskModalOpen}
        onStatusChange={onUpdateTaskStatus}
        onProgressChange={onUpdateTaskProgress}
        groupName={selectedTask?.groupId ? getGroupName(selectedTask.groupId) : undefined}
      />

      <CreateTaskModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreateTask={handleCreateTask}
      />
    </div>
  )
}
