"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react"
import { format } from "date-fns"

interface Task {
  id: string
  title: string
  description?: string
  status: string
  priority: string
  due_date?: string
  created_at: string
  task_assignees?: Array<{
    user_profiles: {
      full_name: string
      username: string
    }
  }>
}

interface ExportReportsProps {
  tasks: Task[]
  workspaceName?: string
}

export function ExportReports({ tasks, workspaceName = "Tasks" }: ExportReportsProps) {
  const [exporting, setExporting] = useState(false)

  const exportToCSV = () => {
    setExporting(true)
    try {
      const headers = ["Title", "Description", "Status", "Priority", "Due Date", "Created At", "Assignees"]
      const rows = tasks.map(task => [
        task.title,
        task.description || "",
        task.status,
        task.priority,
        task.due_date ? format(new Date(task.due_date), "yyyy-MM-dd") : "",
        format(new Date(task.created_at), "yyyy-MM-dd HH:mm"),
        task.task_assignees?.map(a => a.user_profiles?.full_name || a.user_profiles?.username).join(", ") || "",
      ])

      const csvContent = [
        headers.join(","),
        ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      ].join("\n")

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
      const link = document.createElement("a")
      link.href = URL.createObjectURL(blob)
      link.download = `${workspaceName.replace(/\s+/g, "_")}_tasks_${format(new Date(), "yyyy-MM-dd")}.csv`
      link.click()
      URL.revokeObjectURL(link.href)
    } finally {
      setExporting(false)
    }
  }

  const exportToJSON = () => {
    setExporting(true)
    try {
      const exportData = tasks.map(task => ({
        title: task.title,
        description: task.description || "",
        status: task.status,
        priority: task.priority,
        dueDate: task.due_date || null,
        createdAt: task.created_at,
        assignees: task.task_assignees?.map(a => a.user_profiles?.full_name || a.user_profiles?.username) || [],
      }))

      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" })
      const link = document.createElement("a")
      link.href = URL.createObjectURL(blob)
      link.download = `${workspaceName.replace(/\s+/g, "_")}_tasks_${format(new Date(), "yyyy-MM-dd")}.json`
      link.click()
      URL.revokeObjectURL(link.href)
    } finally {
      setExporting(false)
    }
  }

  const generatePDFContent = () => {
    // Generate HTML content for PDF
    const statusColors: Record<string, string> = {
      todo: "#6b7280",
      in_progress: "#3b82f6",
      review: "#f59e0b",
      done: "#22c55e",
    }

    const priorityColors: Record<string, string> = {
      low: "#6b7280",
      normal: "#3b82f6",
      high: "#f97316",
      urgent: "#ef4444",
    }

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>${workspaceName} - Task Report</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 40px; color: #333; }
          h1 { color: #1f2937; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px; }
          .meta { color: #6b7280; margin-bottom: 30px; }
          .task { border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; margin-bottom: 16px; }
          .task-title { font-size: 16px; font-weight: 600; margin-bottom: 8px; }
          .task-desc { color: #6b7280; font-size: 14px; margin-bottom: 12px; }
          .badges { display: flex; gap: 8px; flex-wrap: wrap; }
          .badge { padding: 4px 8px; border-radius: 4px; font-size: 12px; color: white; }
          .assignees { margin-top: 8px; font-size: 13px; color: #6b7280; }
          .summary { background: #f9fafb; padding: 20px; border-radius: 8px; margin-bottom: 30px; }
          .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
          .summary-item { text-align: center; }
          .summary-value { font-size: 24px; font-weight: bold; color: #1f2937; }
          .summary-label { font-size: 12px; color: #6b7280; }
        </style>
      </head>
      <body>
        <h1>${workspaceName} - Task Report</h1>
        <p class="meta">Generated on ${format(new Date(), "MMMM d, yyyy 'at' h:mm a")}</p>
        
        <div class="summary">
          <div class="summary-grid">
            <div class="summary-item">
              <div class="summary-value">${tasks.length}</div>
              <div class="summary-label">Total Tasks</div>
            </div>
            <div class="summary-item">
              <div class="summary-value">${tasks.filter(t => t.status === 'done').length}</div>
              <div class="summary-label">Completed</div>
            </div>
            <div class="summary-item">
              <div class="summary-value">${tasks.filter(t => t.status === 'in_progress').length}</div>
              <div class="summary-label">In Progress</div>
            </div>
            <div class="summary-item">
              <div class="summary-value">${tasks.filter(t => t.status === 'todo').length}</div>
              <div class="summary-label">To Do</div>
            </div>
          </div>
        </div>

        ${tasks.map(task => `
          <div class="task">
            <div class="task-title">${task.title}</div>
            ${task.description ? `<div class="task-desc">${task.description}</div>` : ''}
            <div class="badges">
              <span class="badge" style="background: ${statusColors[task.status] || '#6b7280'}">${task.status.replace('_', ' ')}</span>
              <span class="badge" style="background: ${priorityColors[task.priority] || '#6b7280'}">${task.priority}</span>
              ${task.due_date ? `<span class="badge" style="background: #6b7280">Due: ${format(new Date(task.due_date), 'MMM d, yyyy')}</span>` : ''}
            </div>
            ${task.task_assignees?.length ? `
              <div class="assignees">
                Assigned to: ${task.task_assignees.map(a => a.user_profiles?.full_name || a.user_profiles?.username).join(', ')}
              </div>
            ` : ''}
          </div>
        `).join('')}
      </body>
      </html>
    `
    return html
  }

  const exportToPDF = () => {
    setExporting(true)
    try {
      const html = generatePDFContent()
      const printWindow = window.open('', '_blank')
      if (printWindow) {
        printWindow.document.write(html)
        printWindow.document.close()
        printWindow.focus()
        setTimeout(() => {
          printWindow.print()
        }, 250)
      }
    } finally {
      setExporting(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={exporting || tasks.length === 0}>
          {exporting ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Download className="h-4 w-4 mr-2" />
          )}
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={exportToCSV}>
          <FileSpreadsheet className="h-4 w-4 mr-2" />
          Export as CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportToJSON}>
          <FileText className="h-4 w-4 mr-2" />
          Export as JSON
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportToPDF}>
          <FileText className="h-4 w-4 mr-2" />
          Export as PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
