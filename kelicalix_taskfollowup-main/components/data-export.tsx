"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Download, FileSpreadsheet, FileText, Loader2, ChevronDown } from "lucide-react"
import { downloadCSV, exportToPDF } from "@/lib/export-utils"
import { toast } from "sonner"
import { getSupabaseClient } from "@/lib/supabase"
import { format as formatDate } from "date-fns"

interface DataExportProps {
  workspaceId: string
  workspaceName: string
  variant?: "button" | "dropdown"
}

export function DataExport({ workspaceId, workspaceName, variant = "dropdown" }: DataExportProps) {
  const [isExporting, setIsExporting] = useState(false)
  const [showOptions, setShowOptions] = useState(false)
  const [exportFormat, setExportFormat] = useState<"csv" | "pdf">("csv")
  const [includeCompleted, setIncludeCompleted] = useState(true)
  const [includeSubtasks, setIncludeSubtasks] = useState(true)

  const fetchTasksForExport = async () => {
    const supabase = getSupabaseClient()
    
    // Fetch tasks
    let query = supabase
      .from('tasks' as any)
      .select(`
        id,
        title,
        description,
        status,
        priority,
        progress,
        start_date,
        due_date,
        created_at,
        task_assignees(
          user_profiles(full_name)
        )
      `)
      .eq('workspace_id' as any, workspaceId as any)
      .order('created_at' as any, { ascending: false })

    if (!includeCompleted) {
      query = query.neq('status' as any, 'completed' as any)
    }

    const { data: tasks, error } = await query

    if (error) {
      throw error
    }

    // Transform data
    return (tasks || []).map((task: any) => ({
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      progress: task.progress,
      start_date: task.start_date,
      due_date: task.due_date,
      created_at: task.created_at,
      assignees: task.task_assignees?.map((a: any) => a.user_profiles?.full_name).filter(Boolean) || []
    }))
  }

  const handleExport = async (format: "csv" | "pdf") => {
    setIsExporting(true)
    try {
      const tasks = await fetchTasksForExport()
      
      const exportData = {
        workspaceName,
        tasks,
        exportDate: format === "pdf" 
          ? new Date().toLocaleDateString('en-US', { 
              weekday: 'long',
              year: 'numeric', 
              month: 'long', 
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })
          : formatDate(new Date(), 'yyyy-MM-dd HH:mm')
      }

      if (format === "csv") {
        downloadCSV(exportData)
        toast.success("CSV file downloaded successfully")
      } else {
        exportToPDF(exportData)
        toast.success("PDF export opened in new window")
      }
    } catch (error) {
      console.error("Export error:", error)
      toast.error("Failed to export data")
    } finally {
      setIsExporting(false)
      setShowOptions(false)
    }
  }

  const handleQuickExport = (format: "csv" | "pdf") => {
    setExportFormat(format)
    handleExport(format)
  }

  if (variant === "button") {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" disabled={isExporting}>
            {isExporting ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Download className="h-4 w-4 mr-2" />
            )}
            Export
            <ChevronDown className="h-4 w-4 ml-2" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => handleQuickExport("csv")}>
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            Export as CSV (Excel)
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => handleQuickExport("pdf")}>
            <FileText className="h-4 w-4 mr-2" />
            Export as PDF
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setShowOptions(true)}>
            <Download className="h-4 w-4 mr-2" />
            Export with options...
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" disabled={isExporting}>
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => handleQuickExport("csv")}>
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            Export as CSV
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => handleQuickExport("pdf")}>
            <FileText className="h-4 w-4 mr-2" />
            Export as PDF
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Export Options Dialog */}
      <Dialog open={showOptions} onOpenChange={setShowOptions}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Export Options</DialogTitle>
            <DialogDescription>
              Customize your export for {workspaceName}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-3">
              <Label>Export Format</Label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="format"
                    checked={exportFormat === "csv"}
                    onChange={() => setExportFormat("csv")}
                    className="w-4 h-4"
                  />
                  <FileSpreadsheet className="h-4 w-4" />
                  CSV (Excel)
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="format"
                    checked={exportFormat === "pdf"}
                    onChange={() => setExportFormat("pdf")}
                    className="w-4 h-4"
                  />
                  <FileText className="h-4 w-4" />
                  PDF
                </label>
              </div>
            </div>

            <div className="space-y-3">
              <Label>Include</Label>
              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={includeCompleted}
                    onCheckedChange={(checked) => setIncludeCompleted(checked as boolean)}
                  />
                  Completed tasks
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={includeSubtasks}
                    onCheckedChange={(checked) => setIncludeSubtasks(checked as boolean)}
                  />
                  Subtasks
                </label>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowOptions(false)}>
              Cancel
            </Button>
            <Button onClick={() => handleExport(exportFormat)} disabled={isExporting}>
              {isExporting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 mr-2" />
                  Export
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

// Standalone export button for admin/settings pages
export function ExportAllDataButton() {
  const [isExporting, setIsExporting] = useState(false)

  const handleExportAll = async () => {
    setIsExporting(true)
    try {
      const supabase = getSupabaseClient()
      const orgId = localStorage.getItem('current_org_id')
      
      if (!orgId) {
        toast.error("No organization selected")
        return
      }

      // Fetch all workspaces
      const { data: workspaces } = await supabase
        .from('workspaces' as any)
        .select('id, name')
        .eq('org_id' as any, orgId as any)

      if (!workspaces || workspaces.length === 0) {
        toast.error("No workspaces found")
        return
      }

      // Fetch all tasks
      const { data: tasks } = await supabase
        .from('tasks' as any)
        .select(`
          id,
          title,
          description,
          status,
          priority,
          progress,
          start_date,
          due_date,
          created_at,
          workspace_id,
          workspaces(name),
          task_assignees(
            user_profiles(full_name)
          )
        `)
        .in('workspace_id' as any, workspaces.map((w: any) => w.id) as any)
        .order('created_at' as any, { ascending: false })

      const exportData = {
        workspaceName: "All Workspaces",
        tasks: (tasks || []).map((task: any) => ({
          id: task.id,
          title: `[${task.workspaces?.name || 'Unknown'}] ${task.title}`,
          description: task.description,
          status: task.status,
          priority: task.priority,
          progress: task.progress,
          start_date: task.start_date,
          due_date: task.due_date,
          created_at: task.created_at,
          assignees: task.task_assignees?.map((a: any) => a.user_profiles?.full_name).filter(Boolean) || []
        })),
        exportDate: formatDate(new Date(), 'yyyy-MM-dd HH:mm')
      }

      downloadCSV(exportData, `taskflow_all_data_${formatDate(new Date(), 'yyyy-MM-dd')}.csv`)
      toast.success("All data exported successfully")
    } catch (error) {
      console.error("Export error:", error)
      toast.error("Failed to export data")
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <Button onClick={handleExportAll} disabled={isExporting} variant="outline">
      {isExporting ? (
        <>
          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          Exporting...
        </>
      ) : (
        <>
          <Download className="h-4 w-4 mr-2" />
          Export All Data
        </>
      )}
    </Button>
  )
}
