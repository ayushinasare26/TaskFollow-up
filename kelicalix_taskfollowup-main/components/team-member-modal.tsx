"use client"

import { useState } from "react"
import { format } from "date-fns"
import { CalendarDays, Mail, Briefcase, CheckCircle2, Clock, Circle, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from "@/components/ui/dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent } from "@/components/ui/card"
import type { TaskDetail, TaskMember } from "@/components/task-detail-modal"

interface TeamMemberModalProps {
  member: TaskMember
  open: boolean
  onOpenChange: (open: boolean) => void
  assignedTasks: TaskDetail[]
}

export function TeamMemberModal({ member, open, onOpenChange, assignedTasks }: TeamMemberModalProps) {
  // This component displays the details of a team member.
  // Currently, it uses static data.
  //
  // To implement a dynamic team member modal:
  // 1. Fetch the team member's data from a database or API using the team member's ID.
  // 2. Store the team member's data in a state variable using useState.
  // 3. Update the component to display the data from the state variable.
  // 4. Implement a function that fetches the tasks assigned to the team member.
  // 5. Update the component to display the tasks assigned to the team member.
  const [selectedTab, setSelectedTab] = useState("profile")

  // Default member data if not provided
  const defaultBio = "Team member with expertise in project management and collaboration."
  const defaultEmail = `${member.name.toLowerCase().replace(/\s+/g, ".")}@example.com`
  const defaultDepartment =
    member.role === "incharge" ? "Management" : member.role === "sub-incharge" ? "Team Lead" : "Team Member"
  const defaultJoinDate = new Date(2023, 0, 15)
  const defaultSkills = ["Collaboration", "Communication", "Problem Solving"]

  // Count tasks by status
  const todoTasks = assignedTasks.filter((task) => task.status === "todo")
  const inProgressTasks = assignedTasks.filter((task) => task.status === "inProgress")
  const completedTasks = assignedTasks.filter((task) => task.status === "completed")

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl">{member.name}</DialogTitle>
            <DialogClose asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <span className="sr-only">Close</span>
                <X className="h-4 w-4" />
              </Button>
            </DialogClose>
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            <Badge variant="outline" className="capitalize">
              {member.role.replace("-", " ")}
            </Badge>
            <Badge variant="outline">{member.department || defaultDepartment}</Badge>
          </div>
        </DialogHeader>

        <Tabs defaultValue="profile" value={selectedTab} onValueChange={setSelectedTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="tasks">Tasks ({assignedTasks.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="space-y-4 pt-4">
            <div className="flex flex-col md:flex-row gap-6">
              <div className="flex flex-col items-center">
                <Avatar className="h-24 w-24">
                  <AvatarImage src={member.avatar || "/placeholder.svg"} alt={member.name} />
                  <AvatarFallback>{member.name.charAt(0)}</AvatarFallback>
                </Avatar>
                <h3 className="mt-2 text-lg font-semibold">{member.name}</h3>
                <p className="text-sm text-muted-foreground capitalize">{member.role.replace("-", " ")}</p>
              </div>

              <div className="flex-1 space-y-3">
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">Bio</h3>
                  <p className="mt-1">{member.bio || defaultBio}</p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center">
                    <Mail className="mr-2 h-4 w-4 opacity-70" />
                    <span className="text-sm">{member.email || defaultEmail}</span>
                  </div>
                  <div className="flex items-center">
                    <Briefcase className="mr-2 h-4 w-4 opacity-70" />
                    <span className="text-sm">{member.department || defaultDepartment}</span>
                  </div>
                  <div className="flex items-center">
                    <CalendarDays className="mr-2 h-4 w-4 opacity-70" />
                    <span className="text-sm">Joined {format(member.joinDate || defaultJoinDate, "MMMM yyyy")}</span>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">Skills & Expertise</h3>
                  <div className="flex flex-wrap gap-2">
                    {(member.skills || defaultSkills).map((skill, index) => (
                      <Badge key={index} variant="secondary">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <Separator />

            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">Task Summary</h3>
              <div className="grid grid-cols-3 gap-3">
                <Card>
                  <CardContent className="p-3 flex flex-col items-center">
                    <div className="flex items-center justify-center h-8 w-8 rounded-full bg-blue-100 text-blue-800 mb-2">
                      <Circle className="h-4 w-4" />
                    </div>
                    <p className="text-sm font-medium">To Do</p>
                    <p className="text-2xl font-bold">{todoTasks.length}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3 flex flex-col items-center">
                    <div className="flex items-center justify-center h-8 w-8 rounded-full bg-yellow-100 text-yellow-800 mb-2">
                      <Clock className="h-4 w-4" />
                    </div>
                    <p className="text-sm font-medium">In Progress</p>
                    <p className="text-2xl font-bold">{inProgressTasks.length}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3 flex flex-col items-center">
                    <div className="flex items-center justify-center h-8 w-8 rounded-full bg-green-100 text-green-800 mb-2">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <p className="text-sm font-medium">Completed</p>
                    <p className="text-2xl font-bold">{completedTasks.length}</p>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="tasks" className="space-y-4 pt-4">
            <div className="space-y-4">
              {assignedTasks.length > 0 ? (
                <>
                  <div className="space-y-2">
                    <h3 className="text-sm font-medium text-muted-foreground">Assigned Tasks</h3>
                    {assignedTasks.map((task) => (
                      <div key={task.id} className="border rounded-md p-3 hover:bg-muted/50">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="font-medium">{task.title}</h4>
                            <p className="text-sm text-muted-foreground line-clamp-1">{task.description}</p>
                          </div>
                          <Badge
                            className={
                              task.status === "completed"
                                ? "bg-green-100 text-green-800"
                                : task.status === "inProgress"
                                  ? "bg-yellow-100 text-yellow-800"
                                  : "bg-blue-100 text-blue-800"
                            }
                          >
                            {task.status === "todo"
                              ? "To Do"
                              : task.status === "inProgress"
                                ? "In Progress"
                                : "Completed"}
                          </Badge>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2 text-xs">
                          <div className="flex items-center">
                            <CalendarDays className="mr-1 h-3 w-3 opacity-70" />
                            <span>Due: {format(task.dueDate, "MMM d, yyyy")}</span>
                          </div>
                          {task.priority && (
                            <Badge
                              variant="outline"
                              className={
                                task.priority === "high"
                                  ? "text-red-800"
                                  : task.priority === "normal"
                                    ? "text-blue-800"
                                    : "text-green-800"
                              }
                            >
                              {task.priority}
                            </Badge>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p>No tasks assigned.</p>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
