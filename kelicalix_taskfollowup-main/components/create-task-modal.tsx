"use client"

import { useState, useEffect } from "react"
import { format } from "date-fns"
import { CalendarIcon, Plus, X, ListTodo, Trash2, Clock, Repeat2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn, mapTaskAssigneesToMembers } from "@/lib/utils"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import type { TaskDetail, TaskMember, SubTask } from "@/components/task-detail-modal"
import { useAuth } from "@/components/auth-provider"
import { Checkbox } from "@/components/ui/checkbox"
import { useTasksApi } from "@/hooks/use-tasks-api"
import { useWorkspacesApi } from "@/hooks/use-workspaces-api"
import { getSupabaseClient } from "@/lib/supabase"

interface WorkspaceMemberOption {
  id: string
  name: string
  avatar: string
  email?: string
}

interface CreateTaskModalProps {
  isOpen: boolean
  onClose: () => void
  onCreateTask: (task: TaskDetail) => void
  isPersonalWorkspace?: boolean
  personalWorkspaceId?: string
}

export function CreateTaskModal({ isOpen, onClose, onCreateTask, isPersonalWorkspace, personalWorkspaceId }: CreateTaskModalProps) {
  const { userProfile } = useAuth()
  const { createTask, loading, error: tasksError } = useTasksApi()
  const { workspaces } = useWorkspacesApi()
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [startDate, setStartDate] = useState<Date>(new Date())
  const [dueDate, setDueDate] = useState<Date>(new Date())
  const [dueTime, setDueTime] = useState<string>("")
  const [priority, setPriority] = useState<"low" | "normal" | "high">("normal")
  const [members, setMembers] = useState<TaskMember[]>([])
  const [newMemberName, setNewMemberName] = useState("")
  const [newMemberRole, setNewMemberRole] = useState<"incharge" | "sub-incharge" | "member">("member")
  const [selectedGroup, setSelectedGroup] = useState<string>("")
  const [isMeeting, setIsMeeting] = useState(false)
  const [meetingLink, setMeetingLink] = useState("")
  const [isRecurring, setIsRecurring] = useState(false)
  const [subtasks, setSubtasks] = useState<Partial<SubTask>[]>([])
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("")
  const [availableUsers, setAvailableUsers] = useState<WorkspaceMemberOption[]>([])
  const [selectedWorkspaces, setSelectedWorkspaces] = useState<string[]>([])
  const [loadingMembers, setLoadingMembers] = useState(false)
  const supabase = getSupabaseClient()

  // Add current user as a member by default
  useEffect(() => {
    if (userProfile && members.length === 0) {
      setMembers([
        {
          id: userProfile.id,
          name: userProfile.full_name || userProfile.username,
          role: "incharge",
          avatar: userProfile.avatar_url || "/placeholder.svg",
        },
      ])
    }
  }, [userProfile, members.length])

  // Auto-select personal workspace when in personal mode
  useEffect(() => {
    if (isPersonalWorkspace && personalWorkspaceId && isOpen) {
      setSelectedWorkspaces([personalWorkspaceId])
    }
  }, [isPersonalWorkspace, personalWorkspaceId, isOpen])

  // Fetch workspace members when workspace selection changes
  useEffect(() => {
    const fetchWorkspaceMembers = async () => {
      if (selectedWorkspaces.length === 0) {
        setAvailableUsers([])
        return
      }
      
      setLoadingMembers(true)
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) return
        
        const memberSet = new Map<string, WorkspaceMemberOption>()
        
        // Get members from all selected workspaces via API
        for (const wsId of selectedWorkspaces) {
          const res = await fetch(`/api/workspace-members?workspaceId=${wsId}`, {
            headers: { 'Authorization': `Bearer ${session.access_token}` }
          })
          const data = await res.json()
          
          for (const m of (data.members || []) as any[]) {
            const profile = m.user_profiles
            if (profile && !memberSet.has(profile.id)) {
              memberSet.set(profile.id, {
                id: profile.id,
                name: profile.full_name || profile.username || 'Unknown',
                avatar: profile.avatar_url || '/placeholder.svg',
                email: profile.email,
              })
            }
          }
        }
        
        // Also add org members (for admins to assign anyone in org)
        const orgId = localStorage.getItem('current_org_id')
        if (orgId) {
          const res = await fetch(`/api/org-members?orgId=${orgId}`, {
            headers: { 'Authorization': `Bearer ${session.access_token}` }
          })
          const data = await res.json()
          
          for (const m of (data.members || []) as any[]) {
            const profile = m.user_profiles
            if (profile && !memberSet.has(profile.id)) {
              memberSet.set(profile.id, {
                id: profile.id,
                name: profile.full_name || profile.username || 'Unknown',
                avatar: profile.avatar_url || '/placeholder.svg',
                email: profile.email,
              })
            }
          }
        }
        
        setAvailableUsers(Array.from(memberSet.values()))
      } catch (e) {
        console.error('Error fetching workspace members:', e)
      } finally {
        setLoadingMembers(false)
      }
    }
    
    fetchWorkspaceMembers()
  }, [selectedWorkspaces, supabase])

  const resetForm = () => {
    setTitle("")
    setDescription("")
    setStartDate(new Date())
    setDueDate(new Date())
    setDueTime("")
    setPriority("normal")
    setMembers([])
    setNewMemberName("")
    setNewMemberRole("member")
    setIsMeeting(false)
    setMeetingLink("")
    setIsRecurring(false)
    setSelectedGroup("")
    setSelectedWorkspaces([])
    setSubtasks([])
    setNewSubtaskTitle("")
  }

  const handleAddSubtask = () => {
    if (!newSubtaskTitle.trim()) return
    setSubtasks([
      ...subtasks,
      {
        id: `temp-${Date.now()}`,
        title: newSubtaskTitle.trim(),
        completed: false,
        priority: "normal",
      },
    ])
    setNewSubtaskTitle("")
  }

  const handleRemoveSubtask = (index: number) => {
    setSubtasks(subtasks.filter((_, i) => i !== index))
  }

  const handleSubtaskPriorityChange = (index: number, priority: "low" | "normal" | "high") => {
    setSubtasks(subtasks.map((st, i) => (i === index ? { ...st, priority } : st)))
  }

  const handleAddMember = () => {
    if (newMemberName) {
      // newMemberName now stores the user ID
      const selectedUser = availableUsers.find((user) => user.id === newMemberName)

      if (selectedUser) {
        // Check if already added
        if (members.some((m) => m.id === selectedUser.id)) {
          alert("This member is already added")
          return
        }

        // Check if this role is already taken (only one incharge allowed)
        if (newMemberRole === "incharge" && members.some((m) => m.role === "incharge")) {
          alert("There can only be one incharge per task")
          return
        }

        setMembers([
          ...members,
          {
            id: selectedUser.id,
            name: selectedUser.name,
            role: newMemberRole,
            avatar: selectedUser.avatar,
          },
        ])

        setNewMemberName("")
      }
    }
  }

  const handleRemoveMember = (id: string) => {
    setMembers(members.filter((member) => member.id !== id))
  }

  const handleCreateTask = async () => {
    if (!title.trim()) {
      alert("Task title is required")
      return
    }

    if (members.length === 0) {
      alert("At least one team member is required")
      return
    }

    if (selectedWorkspaces.length === 0) {
      alert("Please select at least one workspace for this task")
      return
    }

    try {
      // Create task for each selected workspace
      const primaryWorkspace = selectedWorkspaces[0]
      
      // Combine date and time if time is provided
      let finalDueDate = dueDate
      if (dueTime) {
        const [hours, minutes] = dueTime.split(':').map(Number)
        finalDueDate = new Date(dueDate)
        finalDueDate.setHours(hours, minutes, 0, 0)
      }
      
      const taskData = {
        title,
        description,
        status: "todo" as const,
        priority,
        dueDate: finalDueDate,
        workspaceId: primaryWorkspace,
        createdBy: userProfile?.id,
        assignees: members.map(m => ({ id: m.id, role: m.role })),
        progress: 0,
        isMeeting,
        meetingLink: isMeeting ? meetingLink : undefined,
        isRecurring,
        recurrenceFrequency: isRecurring ? "weekly" as const : undefined,
        subtasks: subtasks.map((st) => ({
          title: st.title,
          status: "todo",
          priority: st.priority || "normal",
        })),
      }

      console.log('[CREATE TASK] Members state:', members)
      console.log('[CREATE TASK] Task data being sent:', JSON.stringify(taskData, null, 2))

      const apiTask = await createTask(taskData)
      
      if (apiTask) {
        // Convert API task to TaskDetail format
        const newTask: TaskDetail = {
          id: apiTask.id,
          title: apiTask.title,
          description: apiTask.description,
          status: apiTask.status,
          startDate: apiTask.createdAt,
          dueDate: apiTask.dueDate,
          members: mapTaskAssigneesToMembers(apiTask.task_assignees) || members,
          priority: apiTask.priority,
          groupId: apiTask.workspaceId,
          progress: apiTask.progress,
          subtasks: apiTask.subtasks?.map((st: any) => ({
            id: st.id,
            title: st.title,
            completed: st.status === 'completed',
          })) || [],
          isMeeting: apiTask.isMeeting,
          meetingLink: apiTask.meetingLink,
          isRecurring: apiTask.isRecurring,
          recurrenceSeriesId: apiTask.recurrenceSeriesId,
          recurrenceFrequency: apiTask.recurrenceFrequency,
          recurrenceActive: apiTask.recurrenceActive,
        }
        
        onCreateTask(newTask)
        resetForm()
        onClose()
      }
    } catch (error) {
      console.error("Error creating task:", error)
      alert(tasksError || "Failed to create task. Please ensure you selected a workspace and try again.")
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "bg-red-100 text-red-800 hover:bg-red-100"
      case "normal":
        return "bg-blue-100 text-blue-800 hover:bg-blue-100"
      case "low":
        return "bg-green-100 text-green-800 hover:bg-green-100"
      default:
        return "bg-blue-100 text-blue-800 hover:bg-blue-100"
    }
  }

  // Create mock groups for now - in real app this would come from workspace API
  const availableGroups = workspaces.map((w) => ({ id: w.id, name: w.name, color: w.color }))

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl">Add Task</DialogTitle>
            <DialogClose asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <X className="h-4 w-4" />
              </Button>
            </DialogClose>
          </div>
          <DialogDescription>Fill in the details to create a new task.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="title">Task Title</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enter task title" />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter task description"
              rows={3}
            />
          </div>

          {/* Workspace selection — hidden for personal workspaces (auto-selected) */}
          {!isPersonalWorkspace && (
          <div className="grid gap-2">
            <Label>Workspaces</Label>
            <div className="border rounded-md p-3 space-y-2 max-h-40 overflow-y-auto">
              {availableGroups.length === 0 ? (
                <p className="text-sm text-muted-foreground">No workspaces available</p>
              ) : (
                availableGroups.map((group) => (
                  <div key={group.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`ws-${group.id}`}
                      checked={selectedWorkspaces.includes(group.id)}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setSelectedWorkspaces([...selectedWorkspaces, group.id])
                        } else {
                          setSelectedWorkspaces(selectedWorkspaces.filter(id => id !== group.id))
                        }
                      }}
                    />
                    <label
                      htmlFor={`ws-${group.id}`}
                      className="flex items-center gap-2 text-sm font-medium leading-none cursor-pointer"
                    >
                      <span className={`h-3 w-3 rounded-full ${group.color}`}></span>
                      {group.name}
                    </label>
                  </div>
                ))
              )}
            </div>
            {selectedWorkspaces.length > 0 && (
              <p className="text-xs text-muted-foreground">{selectedWorkspaces.length} workspace(s) selected</p>
            )}
          </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Start Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("justify-start text-left font-normal", !startDate && "text-muted-foreground")}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, "PPP") : "Select date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={startDate}
                    onSelect={(date) => {
                      if (date) {
                        setStartDate(date)
                        // If start date is after due date, push due date forward
                        if (date > dueDate) setDueDate(date)
                      }
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="grid gap-2">
              <Label>Due Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("justify-start text-left font-normal", !dueDate && "text-muted-foreground")}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dueDate ? format(dueDate, "PPP") : "Select date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={dueDate}
                    onSelect={(date) => {
                      if (date) {
                        setDueDate(date)
                        // If due date is before start date, push start date back
                        if (date < startDate) setStartDate(date)
                      }
                    }}
                    disabled={(date) => date < startDate}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="grid gap-2">
            <Label>Due Time (Optional)</Label>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <Input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-auto"
                placeholder="Select time"
              />
              {dueTime && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDueTime("")}
                  className="h-8 px-2"
                >
                  <X className="h-3 w-3" />
                </Button>
              )}
            </div>
          </div>

          <div className="grid gap-2">
            <button
              type="button"
              onClick={() => setIsRecurring(!isRecurring)}
              className={`flex items-start gap-3 rounded-md border p-3 text-left transition-colors ${
                isRecurring ? "border-primary bg-primary/5" : "hover:bg-muted/50"
              }`}
            >
              <Checkbox
                id="repeat-weekly"
                checked={isRecurring}
                onCheckedChange={(checked) => setIsRecurring(!!checked)}
                onClick={(e) => e.stopPropagation()}
              />
              <div className="space-y-1">
                <Label htmlFor="repeat-weekly" className="flex items-center gap-2 cursor-pointer">
                  <Repeat2 className="h-4 w-4" />
                  Repeat weekly
                </Label>
                <p className="text-xs text-muted-foreground">
                  Creates weekly copies for the next 3 months.
                </p>
              </div>
            </button>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="priority">Priority</Label>
            <Select value={priority} onValueChange={(value: "low" | "normal" | "high") => setPriority(value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">
                  <div className="flex items-center">
                    <Badge className={getPriorityColor("low")}>Low</Badge>
                  </div>
                </SelectItem>
                <SelectItem value="normal">
                  <div className="flex items-center">
                    <Badge className={getPriorityColor("normal")}>Normal</Badge>
                  </div>
                </SelectItem>
                <SelectItem value="high">
                  <div className="flex items-center">
                    <Badge className={getPriorityColor("high")}>High</Badge>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <div className="flex items-center space-x-2">
              <Checkbox id="is-meeting" checked={isMeeting} onCheckedChange={(checked) => setIsMeeting(!!checked)} />
              <Label htmlFor="is-meeting">This is a meeting</Label>
            </div>
          </div>

          {isMeeting && (
            <div className="grid gap-2">
              <Label htmlFor="meeting-link">Meeting Link</Label>
              <Input
                id="meeting-link"
                value={meetingLink}
                onChange={(e) => setMeetingLink(e.target.value)}
                placeholder="Enter meeting link"
              />
            </div>
          )}

          {/* Subtasks Section */}
          <div className="grid gap-2">
            <Label className="flex items-center gap-2">
              <ListTodo className="h-4 w-4" />
              Subtasks
            </Label>
            
            {subtasks.length > 0 && (
              <div className="space-y-2 mb-2">
                {subtasks.map((subtask, index) => (
                  <div key={subtask.id || index} className="flex items-center gap-2 p-2 border rounded-md bg-muted/30">
                    <span className="flex-1 text-sm">{subtask.title}</span>
                    <Select
                      value={subtask.priority || "normal"}
                      onValueChange={(value: "low" | "normal" | "high") => handleSubtaskPriorityChange(index, value)}
                    >
                      <SelectTrigger className="w-24 h-7 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">
                          <Badge className="bg-green-100 text-green-800 text-xs">Low</Badge>
                        </SelectItem>
                        <SelectItem value="normal">
                          <Badge className="bg-blue-100 text-blue-800 text-xs">Normal</Badge>
                        </SelectItem>
                        <SelectItem value="high">
                          <Badge className="bg-red-100 text-red-800 text-xs">High</Badge>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => handleRemoveSubtask(index)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
            
            <div className="flex gap-2">
              <Input
                placeholder="Add a subtask..."
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    handleAddSubtask()
                  }
                }}
              />
              <Button variant="outline" size="icon" onClick={handleAddSubtask} disabled={!newSubtaskTitle.trim()}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {subtasks.length > 0 && (
              <p className="text-xs text-muted-foreground">{subtasks.length} subtask(s) will be created with this task</p>
            )}
          </div>

          {/* Team Members — hidden for personal workspaces (only self assigned) */}
          {isPersonalWorkspace ? (
            <div className="grid gap-2">
              <Label>Assigned To</Label>
              <p className="text-sm text-muted-foreground">Personal workspace tasks are assigned only to you.</p>
            </div>
          ) : (
          <div className="grid gap-2">
            <Label>Team Members</Label>
            {selectedWorkspaces.length === 0 && (
              <p className="text-sm text-muted-foreground">Select workspace(s) first to see available members</p>
            )}
            <div className="flex flex-wrap gap-2 mb-2">
              {members.map((member) => (
                <Badge key={member.id} variant="outline" className="flex items-center gap-1 p-1">
                  <Avatar className="h-5 w-5">
                    <AvatarImage src={member.avatar || "/placeholder.svg"} alt={member.name} />
                    <AvatarFallback>{member.name.charAt(0)}</AvatarFallback>
                  </Avatar>
                  <span>{member.name}</span>
                  <span className="text-xs text-muted-foreground">({member.role})</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-4 w-4 ml-1"
                    onClick={() => handleRemoveMember(member.id)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </Badge>
              ))}
            </div>

            <div className="flex gap-2">
              <Select value={newMemberName} onValueChange={setNewMemberName} disabled={loadingMembers || selectedWorkspaces.length === 0}>
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder={loadingMembers ? "Loading members..." : "Select member"} />
                </SelectTrigger>
                <SelectContent>
                  {availableUsers.length === 0 ? (
                    <div className="p-2 text-sm text-muted-foreground text-center">
                      {selectedWorkspaces.length === 0 ? "Select a workspace first" : "No members found"}
                    </div>
                  ) : (
                    availableUsers
                      .filter((user) => !members.some((m) => m.id === user.id))
                      .map((user) => (
                        <SelectItem key={user.id} value={user.id}>
                          <div className="flex items-center gap-2">
                            <Avatar className="h-5 w-5">
                              <AvatarImage src={user.avatar || "/placeholder.svg"} alt={user.name} />
                              <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
                            </Avatar>
                            {user.name}
                          </div>
                        </SelectItem>
                      ))
                  )}
                </SelectContent>
              </Select>

              <Select
                value={newMemberRole}
                onValueChange={(value: "incharge" | "sub-incharge" | "member") => setNewMemberRole(value)}
              >
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="incharge">Incharge</SelectItem>
                  <SelectItem value="sub-incharge">Sub-incharge</SelectItem>
                  <SelectItem value="member">Member</SelectItem>
                </SelectContent>
              </Select>

              <Button variant="outline" size="icon" onClick={handleAddMember}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
          )}
        </div>

        <DialogFooter>
          <Button onClick={handleCreateTask}>Add Task</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
