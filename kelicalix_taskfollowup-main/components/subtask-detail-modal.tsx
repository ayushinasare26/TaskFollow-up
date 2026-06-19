"use client"

import { useState, useEffect } from "react"
import { CalendarIcon, Edit2, Save, X } from "lucide-react"
import { format } from "date-fns"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from "@/components/ui/dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import { cn } from "@/lib/utils"
import { useAuth } from "@/components/auth-provider"
import type { SubTask, TaskMember } from "@/components/task-detail-modal"

interface SubtaskDetailModalProps {
  subtask: SubTask | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubtaskUpdate: (subtask: SubTask) => void
  availableMembers: TaskMember[]
  parentTaskTitle: string
}

export function SubtaskDetailModal({
  subtask,
  open,
  onOpenChange,
  onSubtaskUpdate,
  availableMembers,
  parentTaskTitle,
}: SubtaskDetailModalProps) {
  const { username } = useAuth()
  const [isEditing, setIsEditing] = useState(false)
  const [editedSubtask, setEditedSubtask] = useState<SubTask | null>(null)
  const [canEdit, setCanEdit] = useState(false)

  useEffect(() => {
    if (subtask) {
      setEditedSubtask({ ...subtask })

      // Check if current user is a member of this subtask
      const currentUserIsMember = subtask.assignedMembers?.some(
        (member) => member.name.toLowerCase() === username?.toLowerCase(),
      )
      setCanEdit(currentUserIsMember || true) // For demo purposes, allow editing
    }
  }, [subtask, username])

  if (!subtask || !editedSubtask) return null

  const handleSaveChanges = () => {
    if (editedSubtask) {
      onSubtaskUpdate(editedSubtask)
    }
    setIsEditing(false)
  }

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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            {isEditing ? (
              <Input
                value={editedSubtask.title}
                onChange={(e) => setEditedSubtask({ ...editedSubtask, title: e.target.value })}
                className="text-xl font-semibold"
              />
            ) : (
              <DialogTitle className="text-xl">{subtask.title}</DialogTitle>
            )}
            <div className="flex items-center gap-2">
              {canEdit && !isEditing && (
                <Button variant="ghost" size="icon" onClick={() => setIsEditing(true)}>
                  <Edit2 className="h-4 w-4" />
                </Button>
              )}
              {isEditing && (
                <Button variant="ghost" size="icon" onClick={handleSaveChanges}>
                  <Save className="h-4 w-4" />
                </Button>
              )}
              <DialogClose asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <X className="h-4 w-4" />
                </Button>
              </DialogClose>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            <Badge variant="outline">Subtask of: {parentTaskTitle}</Badge>
            {isEditing ? (
              <Select
                value={editedSubtask.priority}
                onValueChange={(value: "low" | "normal" | "high") =>
                  setEditedSubtask({ ...editedSubtask, priority: value })
                }
              >
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Select priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low Priority</SelectItem>
                  <SelectItem value="normal">Normal Priority</SelectItem>
                  <SelectItem value="high">High Priority</SelectItem>
                </SelectContent>
              </Select>
            ) : (
              subtask.priority && getPriorityBadge(subtask.priority)
            )}
            <Badge
              className={
                subtask.completed
                  ? "bg-green-500/20 text-green-500 dark:bg-green-500/30 dark:text-green-300"
                  : "bg-blue-500/20 text-blue-500 dark:bg-blue-500/30 dark:text-blue-300"
              }
            >
              {subtask.completed ? "Completed" : "In Progress"}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-4 pt-4">
          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-muted-foreground">Subtask Progress</label>
              <span className="text-sm font-medium">{editedSubtask.progress || 0}%</span>
            </div>
            <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-primary" style={{ width: `${editedSubtask.progress || 0}%` }}></div>
            </div>
            {isEditing && (
              <div className="flex items-center justify-between gap-2 mt-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const newProgress = Math.max(0, (editedSubtask.progress || 0) - 10)
                    setEditedSubtask({ ...editedSubtask, progress: newProgress })
                  }}
                  disabled={(editedSubtask.progress || 0) <= 0}
                >
                  -10%
                </Button>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={editedSubtask.progress || 0}
                  onChange={(e) => {
                    const value = Number.parseInt(e.target.value)
                    if (!isNaN(value)) {
                      setEditedSubtask({
                        ...editedSubtask,
                        progress: Math.min(100, Math.max(0, value)),
                      })
                    }
                  }}
                  className="w-20 text-center"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const newProgress = Math.min(100, (editedSubtask.progress || 0) + 10)
                    setEditedSubtask({ ...editedSubtask, progress: newProgress })
                  }}
                  disabled={(editedSubtask.progress || 0) >= 100}
                >
                  +10%
                </Button>
              </div>
            )}
          </div>

          <div>
            <h3 className="text-sm font-medium text-muted-foreground mb-2">Description</h3>
            {isEditing ? (
              <Textarea
                value={editedSubtask.description || ""}
                onChange={(e) => setEditedSubtask({ ...editedSubtask, description: e.target.value })}
                rows={4}
                placeholder="Add a description for this subtask..."
              />
            ) : (
              <p>{subtask.description || "No description provided."}</p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <h3 className="text-sm font-medium text-muted-foreground mb-2">Start Date</h3>
              {isEditing ? (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !editedSubtask.startDate && "text-muted-foreground",
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {editedSubtask.startDate ? format(editedSubtask.startDate, "PPP") : "Select date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={editedSubtask.startDate}
                      onSelect={(date) => date && setEditedSubtask({ ...editedSubtask, startDate: date })}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              ) : (
                <div className="flex items-center">
                  <CalendarIcon className="mr-2 h-4 w-4 opacity-70" />
                  <span>{subtask.startDate ? format(subtask.startDate, "PPP") : "Not set"}</span>
                </div>
              )}
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-medium text-muted-foreground mb-2">Due Date</h3>
              {isEditing ? (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !editedSubtask.dueDate && "text-muted-foreground",
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {editedSubtask.dueDate ? format(editedSubtask.dueDate, "PPP") : "Select date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={editedSubtask.dueDate}
                      onSelect={(date) => date && setEditedSubtask({ ...editedSubtask, dueDate: date })}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              ) : (
                <div className="flex items-center">
                  <CalendarIcon className="mr-2 h-4 w-4 opacity-70" />
                  <span>{subtask.dueDate ? format(subtask.dueDate, "PPP") : "Not set"}</span>
                </div>
              )}
            </div>
          </div>

          <Separator />

          <div>
            <h3 className="text-sm font-medium text-muted-foreground mb-2">Assigned Members</h3>
            {isEditing ? (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {editedSubtask.assignedMembers?.map((member) => (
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
                          setEditedSubtask({
                            ...editedSubtask,
                            assignedMembers: editedSubtask.assignedMembers?.filter((m) => m.id !== member.id) || [],
                          })
                        }}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </Badge>
                  ))}
                </div>

                <Select
                  onValueChange={(value) => {
                    const selectedMember = availableMembers.find((m) => m.id === value)
                    if (selectedMember && !editedSubtask.assignedMembers?.some((m) => m.id === selectedMember.id)) {
                      setEditedSubtask({
                        ...editedSubtask,
                        assignedMembers: [...(editedSubtask.assignedMembers || []), selectedMember],
                      })
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Add team member" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableMembers
                      .filter((member) => !editedSubtask.assignedMembers?.some((m) => m.id === member.id))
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
            ) : (
              <div className="space-y-3">
                {subtask.assignedMembers && subtask.assignedMembers.length > 0 ? (
                  <div className="space-y-2 mt-4">
                    <h3 className="text-sm font-medium">Assigned Members</h3>
                    <div className="flex flex-wrap gap-2">
                      {subtask.assignedMembers?.map((member) => (
                        <Popover key={member.id}>
                          <PopoverTrigger asChild>
                            <div className="flex items-center gap-2 border rounded-md p-2 cursor-pointer hover:bg-muted/50">
                              <Avatar className="h-6 w-6">
                                <AvatarImage src={member.avatar || "/placeholder.svg"} alt={member.name} />
                                <AvatarFallback>{member.name.charAt(0)}</AvatarFallback>
                              </Avatar>
                              <span className="text-sm">{member.name}</span>
                            </div>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-2">
                            <div className="flex items-center gap-2">
                              <Avatar className="h-10 w-10">
                                <AvatarImage src={member.avatar || "/placeholder.svg"} alt={member.name} />
                                <AvatarFallback>{member.name.charAt(0)}</AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="font-medium">{member.name}</p>
                                <p className="text-xs text-muted-foreground capitalize">
                                  {member.role?.replace("-", " ") || "Member"}
                                </p>
                                {member.email && <p className="text-xs">{member.email}</p>}
                              </div>
                            </div>
                          </PopoverContent>
                        </Popover>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground">No members assigned to this subtask.</p>
                )}
              </div>
            )}
          </div>

          {!isEditing && (
            <>
              {/* Dates */}
              <div className="grid grid-cols-2 gap-4 mt-4">
                {subtask.startDate && (
                  <div>
                    <h3 className="text-sm font-medium mb-1">Start Date</h3>
                    <div className="flex items-center text-sm text-muted-foreground">
                      <CalendarIcon className="h-4 w-4 mr-2" />
                      <span>{format(subtask.startDate, "PPP")}</span>
                    </div>
                  </div>
                )}
                {subtask.dueDate && (
                  <div>
                    <h3 className="text-sm font-medium mb-1">Due Date</h3>
                    <div className="flex items-center text-sm text-muted-foreground">
                      <CalendarIcon className="h-4 w-4 mr-2" />
                      <span>{format(subtask.dueDate, "PPP")}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Tags */}
              {subtask.tags && subtask.tags.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-sm font-medium mb-1">Tags</h3>
                  <div className="flex flex-wrap gap-1">
                    {subtask.tags.map((tag, index) => (
                      <Badge key={index} variant="secondary">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {isEditing && (
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-2">Tags</h3>
              <Input
                value={editedSubtask.tags?.join(", ") || ""}
                onChange={(e) => {
                  const tagsString = e.target.value
                  const tags = tagsString
                    .split(",")
                    .map((tag) => tag.trim())
                    .filter((tag) => tag !== "")
                  setEditedSubtask({ ...editedSubtask, tags })
                }}
                placeholder="Enter tags separated by commas"
              />
            </div>
          )}

          {/* {!isEditing && subtask.tags && subtask.tags.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-2">Tags</h3>
              <div className="flex flex-wrap gap-2">
                {subtask.tags.map((tag, index) => (
                  <Badge key={index} variant="secondary">
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>
          )} */}

          {isEditing && (
            <div className="flex justify-end gap-2 mt-4">
              <Button variant="outline" onClick={() => setIsEditing(false)}>
                Cancel
              </Button>
              <Button onClick={handleSaveChanges}>Save Changes</Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
