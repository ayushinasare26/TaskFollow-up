"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { 
  X, 
  ChevronRight, 
  ChevronLeft, 
  CheckCircle2,
  Home,
  FolderKanban,
  ListTodo,
  Calendar,
  Users,
  Settings,
  Sparkles
} from "lucide-react"

interface TourStep {
  id: string
  title: string
  description: string
  icon: React.ReactNode
  target?: string // CSS selector for highlighting
  position?: "center" | "top" | "bottom" | "left" | "right"
}

const tourSteps: TourStep[] = [
  {
    id: "welcome",
    title: "Welcome to TaskFlow! 🎉",
    description: "Let's take a quick tour to help you get started. You'll learn how to create workspaces, manage tasks, and collaborate with your team.",
    icon: <Sparkles className="h-8 w-8 text-primary" />,
    position: "center"
  },
  {
    id: "dashboard",
    title: "Your Dashboard",
    description: "This is your home base. Here you'll see an overview of your tasks, recent activity, and quick stats about your workspaces.",
    icon: <Home className="h-8 w-8 text-blue-500" />,
    target: "[data-tour='dashboard']",
    position: "bottom"
  },
  {
    id: "workspaces",
    title: "Workspaces",
    description: "Workspaces help you organize different projects or departments. Each workspace has its own tasks, members, and settings.",
    icon: <FolderKanban className="h-8 w-8 text-purple-500" />,
    target: "[data-tour='workspaces']",
    position: "right"
  },
  {
    id: "tasks",
    title: "Task Management",
    description: "Create tasks, set due dates, assign team members, and track progress. You can add subtasks, comments, and attachments too!",
    icon: <ListTodo className="h-8 w-8 text-green-500" />,
    target: "[data-tour='tasks']",
    position: "right"
  },
  {
    id: "calendar",
    title: "Calendar View",
    description: "See all your tasks and meetings in a calendar format. Never miss a deadline with our visual scheduling.",
    icon: <Calendar className="h-8 w-8 text-orange-500" />,
    target: "[data-tour='calendar']",
    position: "right"
  },
  {
    id: "team",
    title: "Team Collaboration",
    description: "Invite team members, assign roles, and collaborate in real-time. Everyone stays in sync with notifications and activity feeds.",
    icon: <Users className="h-8 w-8 text-cyan-500" />,
    target: "[data-tour='team']",
    position: "right"
  },
  {
    id: "settings",
    title: "Settings & Customization",
    description: "Customize your experience, manage notifications, and configure your workspace settings to match your workflow.",
    icon: <Settings className="h-8 w-8 text-gray-500" />,
    target: "[data-tour='settings']",
    position: "right"
  },
  {
    id: "complete",
    title: "You're All Set! 🚀",
    description: "You now know the basics of TaskFlow. Start by creating your first workspace and adding some tasks. Need help? Check out our FAQ or contact support.",
    icon: <CheckCircle2 className="h-8 w-8 text-green-500" />,
    position: "center"
  }
]

interface OnboardingTourProps {
  onComplete?: () => void
  forceShow?: boolean
}

export function OnboardingTour({ onComplete, forceShow = false }: OnboardingTourProps) {
  const [isVisible, setIsVisible] = useState(false)
  const [currentStep, setCurrentStep] = useState(0)
  const [hasSeenTour, setHasSeenTour] = useState(true)

  useEffect(() => {
    // Check if user has seen the tour
    const seen = localStorage.getItem("taskflow_tour_completed")
    if (!seen || forceShow) {
      setHasSeenTour(false)
      setIsVisible(true)
    }
  }, [forceShow])

  const handleNext = () => {
    if (currentStep < tourSteps.length - 1) {
      setCurrentStep(currentStep + 1)
    } else {
      completeTour()
    }
  }

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handleSkip = () => {
    completeTour()
  }

  const completeTour = () => {
    localStorage.setItem("taskflow_tour_completed", "true")
    setIsVisible(false)
    setHasSeenTour(true)
    onComplete?.()
  }

  if (!isVisible || hasSeenTour) {
    return null
  }

  const step = tourSteps[currentStep]
  const isFirstStep = currentStep === 0
  const isLastStep = currentStep === tourSteps.length - 1
  const progress = ((currentStep + 1) / tourSteps.length) * 100

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/60 z-50 backdrop-blur-sm" />

      {/* Tour Card */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md shadow-2xl animate-in fade-in zoom-in duration-300">
          <CardContent className="p-0">
            {/* Progress Bar */}
            <div className="h-1 bg-muted rounded-t-lg overflow-hidden">
              <div 
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>

            {/* Content */}
            <div className="p-6">
              {/* Close Button */}
              <button
                onClick={handleSkip}
                className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-5 w-5" />
              </button>

              {/* Icon */}
              <div className="flex justify-center mb-4">
                <div className="p-4 bg-muted rounded-full">
                  {step.icon}
                </div>
              </div>

              {/* Title & Description */}
              <div className="text-center mb-6">
                <h3 className="text-xl font-semibold mb-2">{step.title}</h3>
                <p className="text-muted-foreground">{step.description}</p>
              </div>

              {/* Step Indicators */}
              <div className="flex justify-center gap-1.5 mb-6">
                {tourSteps.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => setCurrentStep(index)}
                    className={`h-2 rounded-full transition-all ${
                      index === currentStep 
                        ? "w-6 bg-primary" 
                        : index < currentStep 
                          ? "w-2 bg-primary/50" 
                          : "w-2 bg-muted-foreground/30"
                    }`}
                  />
                ))}
              </div>

              {/* Navigation Buttons */}
              <div className="flex items-center justify-between">
                <Button
                  variant="ghost"
                  onClick={handlePrev}
                  disabled={isFirstStep}
                  className={isFirstStep ? "invisible" : ""}
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Back
                </Button>

                <Button
                  variant="ghost"
                  onClick={handleSkip}
                  className="text-muted-foreground"
                >
                  Skip tour
                </Button>

                <Button onClick={handleNext}>
                  {isLastStep ? (
                    <>
                      Get Started
                      <CheckCircle2 className="h-4 w-4 ml-1" />
                    </>
                  ) : (
                    <>
                      Next
                      <ChevronRight className="h-4 w-4 ml-1" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  )
}

// Hook to control tour visibility
export function useOnboardingTour() {
  const [showTour, setShowTour] = useState(false)

  const startTour = () => {
    localStorage.removeItem("taskflow_tour_completed")
    setShowTour(true)
  }

  const resetTour = () => {
    localStorage.removeItem("taskflow_tour_completed")
  }

  return { showTour, startTour, resetTour, setShowTour }
}
