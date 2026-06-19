// Data Export Utilities for Excel and PDF

interface Task {
  id: string
  title: string
  description?: string
  status: string
  priority?: string
  progress?: number
  start_date?: string
  due_date?: string
  created_at?: string
  assignees?: string[]
}

interface ExportData {
  workspaceName: string
  tasks: Task[]
  exportDate: string
}

// Convert tasks to CSV format
export function tasksToCSV(data: ExportData): string {
  const headers = [
    "Title",
    "Description",
    "Status",
    "Priority",
    "Progress",
    "Start Date",
    "Due Date",
    "Created At",
    "Assignees"
  ]

  const rows = data.tasks.map(task => [
    escapeCSV(task.title),
    escapeCSV(task.description || ""),
    escapeCSV(formatStatus(task.status)),
    escapeCSV(task.priority || "normal"),
    task.progress?.toString() || "0",
    task.start_date ? formatDate(task.start_date) : "",
    task.due_date ? formatDate(task.due_date) : "",
    task.created_at ? formatDate(task.created_at) : "",
    escapeCSV((task.assignees || []).join(", "))
  ])

  const csvContent = [
    `# TaskFlow Export - ${data.workspaceName}`,
    `# Exported on: ${data.exportDate}`,
    `# Total Tasks: ${data.tasks.length}`,
    "",
    headers.join(","),
    ...rows.map(row => row.join(","))
  ].join("\n")

  return csvContent
}

// Download CSV file
export function downloadCSV(data: ExportData, filename?: string) {
  const csv = tasksToCSV(data)
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  
  const link = document.createElement("a")
  link.href = url
  link.download = filename || `${sanitizeFilename(data.workspaceName)}_tasks_${formatDateForFilename(new Date())}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

// Generate HTML for PDF export
export function generatePDFHTML(data: ExportData): string {
  const statusColors: Record<string, string> = {
    todo: "#3b82f6",
    in_progress: "#f59e0b",
    completed: "#22c55e",
    cancelled: "#ef4444"
  }

  const priorityColors: Record<string, string> = {
    low: "#22c55e",
    normal: "#3b82f6",
    high: "#f59e0b",
    urgent: "#ef4444"
  }

  const taskRows = data.tasks.map(task => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
        <strong>${escapeHTML(task.title)}</strong>
        ${task.description ? `<br><small style="color: #6b7280;">${escapeHTML(task.description.substring(0, 100))}${task.description.length > 100 ? '...' : ''}</small>` : ''}
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">
        <span style="background: ${statusColors[task.status] || '#6b7280'}20; color: ${statusColors[task.status] || '#6b7280'}; padding: 4px 8px; border-radius: 4px; font-size: 12px;">
          ${formatStatus(task.status)}
        </span>
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">
        <span style="color: ${priorityColors[task.priority || 'normal']}; font-weight: 500;">
          ${(task.priority || 'normal').charAt(0).toUpperCase() + (task.priority || 'normal').slice(1)}
        </span>
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">
        <div style="background: #e5e7eb; border-radius: 4px; height: 8px; width: 60px; display: inline-block;">
          <div style="background: #6366f1; border-radius: 4px; height: 100%; width: ${task.progress || 0}%;"></div>
        </div>
        <br><small>${task.progress || 0}%</small>
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center; font-size: 13px;">
        ${task.due_date ? formatDate(task.due_date) : '-'}
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; font-size: 13px;">
        ${(task.assignees || []).join(', ') || '-'}
      </td>
    </tr>
  `).join('')

  const stats = {
    total: data.tasks.length,
    completed: data.tasks.filter(t => t.status === 'completed').length,
    inProgress: data.tasks.filter(t => t.status === 'in_progress').length,
    todo: data.tasks.filter(t => t.status === 'todo').length
  }

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>TaskFlow Export - ${escapeHTML(data.workspaceName)}</title>
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          line-height: 1.5;
          color: #1f2937;
          max-width: 1000px;
          margin: 0 auto;
          padding: 40px 20px;
        }
        .header {
          text-align: center;
          margin-bottom: 40px;
          padding-bottom: 20px;
          border-bottom: 2px solid #e5e7eb;
        }
        .logo {
          font-size: 28px;
          font-weight: bold;
          color: #6366f1;
          margin-bottom: 10px;
        }
        .workspace-name {
          font-size: 24px;
          color: #374151;
          margin: 10px 0;
        }
        .export-date {
          color: #6b7280;
          font-size: 14px;
        }
        .stats {
          display: flex;
          justify-content: center;
          gap: 30px;
          margin: 30px 0;
        }
        .stat-item {
          text-align: center;
          padding: 15px 25px;
          background: #f9fafb;
          border-radius: 8px;
        }
        .stat-value {
          font-size: 28px;
          font-weight: bold;
          color: #6366f1;
        }
        .stat-label {
          font-size: 12px;
          color: #6b7280;
          text-transform: uppercase;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 20px;
        }
        th {
          background: #f9fafb;
          padding: 12px;
          text-align: left;
          font-weight: 600;
          font-size: 13px;
          text-transform: uppercase;
          color: #6b7280;
          border-bottom: 2px solid #e5e7eb;
        }
        .footer {
          margin-top: 40px;
          padding-top: 20px;
          border-top: 1px solid #e5e7eb;
          text-align: center;
          color: #9ca3af;
          font-size: 12px;
        }
        @media print {
          body { padding: 20px; }
          .stats { gap: 15px; }
          .stat-item { padding: 10px 15px; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="logo">📋 TaskFlow</div>
        <div class="workspace-name">${escapeHTML(data.workspaceName)}</div>
        <div class="export-date">Exported on ${data.exportDate}</div>
      </div>

      <div class="stats">
        <div class="stat-item">
          <div class="stat-value">${stats.total}</div>
          <div class="stat-label">Total Tasks</div>
        </div>
        <div class="stat-item">
          <div class="stat-value" style="color: #22c55e;">${stats.completed}</div>
          <div class="stat-label">Completed</div>
        </div>
        <div class="stat-item">
          <div class="stat-value" style="color: #f59e0b;">${stats.inProgress}</div>
          <div class="stat-label">In Progress</div>
        </div>
        <div class="stat-item">
          <div class="stat-value" style="color: #3b82f6;">${stats.todo}</div>
          <div class="stat-label">To Do</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th style="width: 30%;">Task</th>
            <th style="width: 12%; text-align: center;">Status</th>
            <th style="width: 10%; text-align: center;">Priority</th>
            <th style="width: 12%; text-align: center;">Progress</th>
            <th style="width: 12%; text-align: center;">Due Date</th>
            <th style="width: 24%;">Assignees</th>
          </tr>
        </thead>
        <tbody>
          ${taskRows || '<tr><td colspan="6" style="text-align: center; padding: 40px; color: #6b7280;">No tasks found</td></tr>'}
        </tbody>
      </table>

      <div class="footer">
        <p>Generated by TaskFlow • ${data.exportDate}</p>
      </div>
    </body>
    </html>
  `
}

// Open print dialog for PDF export
export function exportToPDF(data: ExportData) {
  const html = generatePDFHTML(data)
  const printWindow = window.open('', '_blank')
  
  if (printWindow) {
    printWindow.document.write(html)
    printWindow.document.close()
    
    // Wait for content to load then trigger print
    printWindow.onload = () => {
      setTimeout(() => {
        printWindow.print()
      }, 250)
    }
  }
}

// Helper functions
function escapeCSV(str: string): string {
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function escapeHTML(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function formatStatus(status: string): string {
  const statusMap: Record<string, string> = {
    todo: "To Do",
    in_progress: "In Progress",
    completed: "Completed",
    cancelled: "Cancelled"
  }
  return statusMap[status] || status
}

function formatDate(dateStr: string): string {
  try {
    const date = new Date(dateStr)
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    })
  } catch {
    return dateStr
  }
}

function formatDateForFilename(date: Date): string {
  return date.toISOString().split('T')[0]
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-z0-9]/gi, '_').toLowerCase()
}
