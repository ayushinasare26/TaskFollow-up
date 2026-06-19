"use client"

import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import { format } from "date-fns"
import {
  Plus,
  Trash2,
  Download,
  FileSpreadsheet,
  ChevronDown,
  ArrowUp,
  ArrowDown,
  Filter,
  Eye,
  EyeOff,
  Edit,
  Shield,
  Columns,
  Rows,
  Copy,
  ClipboardPaste,
  Undo2,
  Redo2,
  Search,
  Pencil,
  SortAsc,
  SortDesc,
  MoreHorizontal,
  CheckSquare,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { type TaskDetail } from "@/components/task-detail-modal"
import * as XLSX from "xlsx"

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type SheetRole = "admin" | "editor" | "viewer"

export interface SheetColumn {
  id: string
  key: string
  label: string
  type: "text" | "number" | "date" | "select" | "status" | "priority" | "progress" | "members" | "checkbox"
  width: number
  isCustom: boolean
  hidden?: boolean
  options?: string[]
  frozen?: boolean
}

export interface SheetRow {
  id: string
  taskId?: string
  isCustom: boolean
  cells: Record<string, string>
  checked?: boolean
}

interface SortConfig {
  column: string
  direction: "asc" | "desc"
}

interface FilterConfig {
  column: string
  value: string
}

interface UndoAction {
  type: "cell_edit" | "add_row" | "delete_row" | "add_column" | "delete_column" | "toggle_check"
  data: any
}

// ─────────────────────────────────────────────────────────────────────────────
// Role defaults
// ─────────────────────────────────────────────────────────────────────────────

export const DEFAULT_ROLE_LABELS: Record<SheetRole, string> = {
  admin: "Incharge",
  editor: "Sub Incharge",
  viewer: "Member",
}

// ─────────────────────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────────────────────

interface WorkspaceSheetProps {
  tasks: TaskDetail[]
  workspaceId: string
  workspaceName: string
  userRole: SheetRole
  roleLabels?: Record<SheetRole, string>
  onTaskUpdate?: (taskId: string, updates: Partial<TaskDetail>) => void
}

// ─────────────────────────────────────────────────────────────────────────────
// Default columns
// ─────────────────────────────────────────────────────────────────────────────

const DEFAULT_COLUMNS: SheetColumn[] = [
  { id: "col-done",      key: "done",      label: "Done",       type: "checkbox", width: 64,  isCustom: false, frozen: true },
  { id: "col-title",     key: "title",     label: "Title",      type: "text",     width: 220, isCustom: false, frozen: true },
  { id: "col-status",    key: "status",    label: "Status",     type: "status",   width: 130, isCustom: false },
  { id: "col-priority",  key: "priority",  label: "Priority",   type: "priority", width: 110, isCustom: false },
  { id: "col-progress",  key: "progress",  label: "Progress",   type: "progress", width: 120, isCustom: false },
  { id: "col-dueDate",   key: "dueDate",   label: "Due Date",   type: "date",     width: 130, isCustom: false },
  { id: "col-startDate", key: "startDate", label: "Start Date", type: "date",     width: 130, isCustom: false },
  { id: "col-members",   key: "members",   label: "Assignees",  type: "members",  width: 180, isCustom: false },
  { id: "col-subtasks",  key: "subtasks",  label: "Subtasks",   type: "text",     width: 110, isCustom: false },
]

// ─────────────────────────────────────────────────────────────────────────────
// Task -> row
// ─────────────────────────────────────────────────────────────────────────────

function taskToRow(task: TaskDetail): SheetRow {
  return {
    id: `row-${task.id}`,
    taskId: task.id,
    isCustom: false,
    checked: task.status === "completed",
    cells: {
      done: task.status === "completed" ? "true" : "false",
      title: task.title || "",
      status: task.status || "todo",
      priority: task.priority || "normal",
      progress: String(task.progress ?? 0),
      dueDate: task.dueDate ? format(new Date(task.dueDate), "yyyy-MM-dd") : "",
      startDate: task.startDate ? format(new Date(task.startDate), "yyyy-MM-dd") : "",
      members: task.members?.map((m) => m.name).join(", ") || "",
      subtasks: task.subtasks
        ? `${task.subtasks.filter((s) => s.completed).length}/${task.subtasks.length}`
        : "0/0",
    },
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Status / priority helpers
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_LABELS: Record<string, string> = {
  todo: "To Do",
  inProgress: "In Progress",
  completed: "Completed",
}

const STATUS_COLORS: Record<string, string> = {
  todo:       "bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-900/40 dark:text-sky-300 dark:border-sky-800",
  inProgress: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-800",
  completed:  "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-300 dark:border-emerald-800",
}

const PRIORITY_COLORS: Record<string, string> = {
  high:   "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/40 dark:text-red-300 dark:border-red-800",
  normal: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-800",
  low:    "bg-green-100 text-green-700 border-green-200 dark:bg-green-900/40 dark:text-green-300 dark:border-green-800",
}

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────

export function WorkspaceSheet({
  tasks,
  workspaceId,
  workspaceName,
  userRole,
  roleLabels = DEFAULT_ROLE_LABELS,
  onTaskUpdate,
}: WorkspaceSheetProps) {
  // core state
  const [columns, setColumns]           = useState<SheetColumn[]>(DEFAULT_COLUMNS)
  const [rows, setRows]                 = useState<SheetRow[]>([])
  const [editingCell, setEditingCell]   = useState<{ rowId: string; colKey: string } | null>(null)
  const [editValue, setEditValue]       = useState("")
  const [sortConfig, setSortConfig]     = useState<SortConfig | null>(null)
  const [filterConfig, setFilterConfig] = useState<FilterConfig | null>(null)
  const [searchQuery, setSearchQuery]   = useState("")
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set())
  const [undoStack, setUndoStack]       = useState<UndoAction[]>([])
  const [redoStack, setRedoStack]       = useState<UndoAction[]>([])
  const [clipboard, setClipboard]       = useState<{ value: string } | null>(null)
  const [columnResizing, setColumnResizing] = useState<{ colId: string; startX: number; startWidth: number } | null>(null)

  // dialog state
  const [showAddColumnDialog,  setShowAddColumnDialog]  = useState(false)
  const [showEditColumnDialog, setShowEditColumnDialog] = useState(false)
  const [editingColumn, setEditingColumn]               = useState<SheetColumn | null>(null)
  const [newColumnName, setNewColumnName]               = useState("")
  const [newColumnType, setNewColumnType]               = useState<SheetColumn["type"]>("text")
  const [deleteConfirmOpen, setDeleteConfirmOpen]       = useState(false)
  const [deleteTarget, setDeleteTarget]                 = useState<{ type: "row" | "column"; id: string } | null>(null)
  const [editColLabel, setEditColLabel]                 = useState("")
  const [editColType,  setEditColType]                  = useState<SheetColumn["type"]>("text")

  const tableRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const canEdit   = userRole === "admin" || userRole === "editor"
  const canManage = userRole === "admin"

  const visibleColumns = useMemo(() => columns.filter((c) => !c.hidden), [columns])

  // Sync tasks -> rows
  useEffect(() => {
    const taskRows = tasks.map(taskToRow)
    setRows((prev) => {
      const customRows = prev.filter((r) => r.isCustom)
      return [...taskRows, ...customRows]
    })
  }, [tasks])

  // Focus input when editing
  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [editingCell])

  // Column resize mouse handler
  useEffect(() => {
    if (!columnResizing) return
    const handleMouseMove = (e: MouseEvent) => {
      const diff = e.clientX - columnResizing.startX
      const newWidth = Math.max(56, columnResizing.startWidth + diff)
      setColumns((prev) =>
        prev.map((col) => (col.id === columnResizing.colId ? { ...col, width: newWidth } : col))
      )
    }
    const handleMouseUp = () => setColumnResizing(null)
    document.addEventListener("mousemove", handleMouseMove)
    document.addEventListener("mouseup", handleMouseUp)
    return () => {
      document.removeEventListener("mousemove", handleMouseMove)
      document.removeEventListener("mouseup", handleMouseUp)
    }
  }, [columnResizing])

  // ─── Undo / Redo ────────────────────────────────────────────

  const pushUndo = useCallback((action: UndoAction) => {
    setUndoStack((prev) => [...prev.slice(-49), action])
    setRedoStack([])
  }, [])

  const applyAction = (action: UndoAction, direction: "undo" | "redo") => {
    switch (action.type) {
      case "cell_edit":
        setRows((prev) =>
          prev.map((r) =>
            r.id === action.data.rowId
              ? { ...r, cells: { ...r.cells, [action.data.colKey]: direction === "undo" ? action.data.oldValue : action.data.newValue } }
              : r,
          ),
        )
        break
      case "toggle_check":
        setRows((prev) =>
          prev.map((r) =>
            r.id === action.data.rowId
              ? { ...r, checked: direction === "undo" ? action.data.oldValue : action.data.newValue }
              : r,
          ),
        )
        break
      case "add_row":
        if (direction === "undo") setRows((prev) => prev.filter((r) => r.id !== action.data.row.id))
        else setRows((prev) => [...prev, action.data.row])
        break
      case "delete_row":
        if (direction === "undo") {
          setRows((prev) => { const n = [...prev]; n.splice(action.data.index, 0, action.data.row); return n })
        } else {
          setRows((prev) => prev.filter((r) => r.id !== action.data.row.id))
        }
        break
      case "add_column":
        if (direction === "undo") setColumns((prev) => prev.filter((c) => c.id !== action.data.column.id))
        else setColumns((prev) => [...prev, action.data.column])
        break
      case "delete_column":
        if (direction === "undo") {
          setColumns((prev) => { const n = [...prev]; n.splice(action.data.index, 0, action.data.column); return n })
        } else {
          setColumns((prev) => prev.filter((c) => c.id !== action.data.column.id))
        }
        break
    }
  }

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      const action = prev[prev.length - 1]
      if (!action) return prev
      applyAction(action, "undo")
      setRedoStack((r) => [...r, action])
      return prev.slice(0, -1)
    })
  }, [])

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      const action = prev[prev.length - 1]
      if (!action) return prev
      applyAction(action, "redo")
      setUndoStack((u) => [...u, action])
      return prev.slice(0, -1)
    })
  }, [])

  // ─── Cell editing ───────────────────────────────────────────

  const startEditing = (rowId: string, colKey: string) => {
    if (!canEdit) return
    if (colKey === "done") return
    const row = rows.find((r) => r.id === rowId)
    if (!row) return
    setEditingCell({ rowId, colKey })
    setEditValue(row.cells[colKey] || "")
  }

  const commitEdit = useCallback(() => {
    if (!editingCell) return
    const { rowId, colKey } = editingCell
    const row = rows.find((r) => r.id === rowId)
    if (!row) return
    const oldValue = row.cells[colKey] || ""
    if (oldValue !== editValue) {
      pushUndo({ type: "cell_edit", data: { rowId, colKey, oldValue, newValue: editValue } })
      setRows((prev) =>
        prev.map((r) => (r.id === rowId ? { ...r, cells: { ...r.cells, [colKey]: editValue } } : r)),
      )
      if (row.taskId && onTaskUpdate) {
        const updates: Partial<TaskDetail> = {}
        if (colKey === "title") updates.title = editValue
        if (colKey === "status" && ["todo", "inProgress", "completed"].includes(editValue))
          updates.status = editValue as TaskDetail["status"]
        if (colKey === "priority" && ["low", "normal", "high"].includes(editValue))
          updates.priority = editValue as TaskDetail["priority"]
        if (colKey === "progress") {
          const p = parseInt(editValue)
          if (!isNaN(p)) updates.progress = Math.min(100, Math.max(0, p))
        }
        if (colKey === "dueDate" && editValue) updates.dueDate = new Date(editValue)
        if (Object.keys(updates).length > 0) onTaskUpdate(row.taskId, updates)
      }
    }
    setEditingCell(null)
  }, [editingCell, editValue, rows, pushUndo, onTaskUpdate])

  const handleCellKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") { commitEdit(); return }
    if (e.key === "Escape") { setEditingCell(null); return }
    if (e.key === "Tab") {
      e.preventDefault()
      commitEdit()
      if (editingCell) {
        const colIdx = visibleColumns.findIndex((c) => c.key === editingCell.colKey)
        const rowIdx = rows.findIndex((r) => r.id === editingCell.rowId)
        if (e.shiftKey) {
          if (colIdx > 0) startEditing(editingCell.rowId, visibleColumns[colIdx - 1].key)
          else if (rowIdx > 0) startEditing(rows[rowIdx - 1].id, visibleColumns[visibleColumns.length - 1].key)
        } else {
          if (colIdx < visibleColumns.length - 1) startEditing(editingCell.rowId, visibleColumns[colIdx + 1].key)
          else if (rowIdx < rows.length - 1) startEditing(rows[rowIdx + 1].id, visibleColumns[0].key)
        }
      }
    }
  }

  // ─── Done tickbox ───────────────────────────────────────────

  const toggleRowCheck = (rowId: string) => {
    if (!canEdit) return
    const row = rows.find((r) => r.id === rowId)
    if (!row) return
    const oldValue = !!row.checked
    const newValue = !oldValue
    pushUndo({ type: "toggle_check", data: { rowId, oldValue, newValue } })
    setRows((prev) =>
      prev.map((r) =>
        r.id === rowId
          ? { ...r, checked: newValue, cells: { ...r.cells, done: String(newValue) } }
          : r,
      ),
    )
    if (row.taskId && onTaskUpdate) {
      onTaskUpdate(row.taskId, { status: newValue ? "completed" : "todo" })
    }
  }

  // ─── Row operations ─────────────────────────────────────────

  const addRow = () => {
    if (!canEdit) return
    const newRow: SheetRow = {
      id: `custom-row-${Date.now()}`,
      isCustom: true,
      checked: false,
      cells: columns.reduce((acc, col) => ({ ...acc, [col.key]: "" }), {}),
    }
    pushUndo({ type: "add_row", data: { row: newRow } })
    setRows((prev) => [...prev, newRow])
  }

  const deleteRow = (rowId: string) => {
    if (!canManage) return
    const index = rows.findIndex((r) => r.id === rowId)
    const row = rows[index]
    if (!row) return
    pushUndo({ type: "delete_row", data: { index, row } })
    setRows((prev) => prev.filter((r) => r.id !== rowId))
    setSelectedRows((prev) => { const n = new Set(prev); n.delete(rowId); return n })
  }

  const deleteSelectedRows = () => {
    if (!canManage || selectedRows.size === 0) return
    const toDelete = [...selectedRows]
    toDelete.forEach((id) => deleteRow(id))
    setSelectedRows(new Set())
  }

  // ─── Column operations ──────────────────────────────────────

  const addColumn = () => {
    if (!canManage || !newColumnName.trim()) return
    const key = `custom_${Date.now()}`
    const newCol: SheetColumn = {
      id: `col-${key}`, key, label: newColumnName.trim(), type: newColumnType, width: 150, isCustom: true,
    }
    pushUndo({ type: "add_column", data: { column: newCol } })
    setColumns((prev) => [...prev, newCol])
    setRows((prev) => prev.map((r) => ({ ...r, cells: { ...r.cells, [key]: "" } })))
    setNewColumnName(""); setNewColumnType("text"); setShowAddColumnDialog(false)
  }

  const removeColumn = (colId: string) => {
    if (!canManage) return
    const index = columns.findIndex((c) => c.id === colId)
    const column = columns[index]
    if (!column) return
    pushUndo({ type: "delete_column", data: { index, column } })
    setColumns((prev) => prev.filter((c) => c.id !== colId))
  }

  const toggleColumnVisibility = (colId: string) => {
    setColumns((prev) => prev.map((c) => (c.id === colId ? { ...c, hidden: !c.hidden } : c)))
  }

  const openEditColumn = (col: SheetColumn) => {
    setEditingColumn(col)
    setEditColLabel(col.label)
    setEditColType(col.type)
    setShowEditColumnDialog(true)
  }

  const saveEditColumn = () => {
    if (!editingColumn || !editColLabel.trim()) return
    setColumns((prev) =>
      prev.map((c) =>
        c.id === editingColumn.id
          ? { ...c, label: editColLabel.trim(), type: editingColumn.isCustom ? editColType : c.type }
          : c,
      ),
    )
    setShowEditColumnDialog(false)
    setEditingColumn(null)
  }

  // ─── Copy / Paste ───────────────────────────────────────────

  const copyCell = (rowId: string, colKey: string) => {
    const row = rows.find((r) => r.id === rowId)
    if (!row) return
    const value = row.cells[colKey] || ""
    setClipboard({ value })
    navigator.clipboard?.writeText(value).catch(() => {})
  }

  const pasteCell = (rowId: string, colKey: string) => {
    if (!canEdit || !clipboard) return
    const row = rows.find((r) => r.id === rowId)
    if (!row) return
    const oldValue = row.cells[colKey] || ""
    pushUndo({ type: "cell_edit", data: { rowId, colKey, oldValue, newValue: clipboard.value } })
    setRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, cells: { ...r.cells, [colKey]: clipboard.value } } : r)),
    )
  }

  // ─── Sorting ────────────────────────────────────────────────

  const handleSort = (columnKey: string) => {
    setSortConfig((prev) => {
      if (prev?.column === columnKey)
        return prev.direction === "asc" ? { column: columnKey, direction: "desc" } : null
      return { column: columnKey, direction: "asc" }
    })
  }

  // ─── Processed rows ─────────────────────────────────────────

  const processedRows = useMemo(() => {
    let result = [...rows]
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter((row) => Object.values(row.cells).some((v) => v.toLowerCase().includes(q)))
    }
    if (filterConfig) {
      result = result.filter((row) =>
        (row.cells[filterConfig.column] || "").toLowerCase().includes(filterConfig.value.toLowerCase())
      )
    }
    if (sortConfig) {
      result.sort((a, b) => {
        const aVal = a.cells[sortConfig.column] || ""
        const bVal = b.cells[sortConfig.column] || ""
        const cmp = aVal.localeCompare(bVal, undefined, { numeric: true })
        return sortConfig.direction === "asc" ? cmp : -cmp
      })
    }
    return result
  }, [rows, searchQuery, filterConfig, sortConfig])

  // ─── Row selection ──────────────────────────────────────────

  const toggleRowSelection = (rowId: string) => {
    setSelectedRows((prev) => {
      const n = new Set(prev)
      n.has(rowId) ? n.delete(rowId) : n.add(rowId)
      return n
    })
  }

  const toggleAllRows = () => {
    setSelectedRows(
      selectedRows.size === processedRows.length
        ? new Set()
        : new Set(processedRows.map((r) => r.id)),
    )
  }

  // ─── Export ─────────────────────────────────────────────────

  const buildExportData = () => {
    const exportCols = visibleColumns.filter((c) => c.key !== "done")
    const headers = exportCols.map((c) => c.label)
    const data = processedRows.map((row) =>
      exportCols.map((col) => {
        const val = row.cells[col.key] || ""
        if (col.type === "number" || col.type === "progress") { const n = parseFloat(val); return isNaN(n) ? val : n }
        if (col.type === "status") return STATUS_LABELS[val] || val
        if (col.type === "priority") return val ? val.charAt(0).toUpperCase() + val.slice(1) : val
        return val
      }),
    )
    return { headers, data }
  }

  const exportToExcel = () => {
    const { headers, data } = buildExportData()
    const ws = XLSX.utils.aoa_to_sheet([headers, ...data])
    ws["!cols"] = headers.map((h) => ({ wch: Math.max(h.length + 2, 14) }))
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, (workspaceName || "Sheet").slice(0, 31))
    XLSX.writeFile(wb, `${workspaceName.replace(/[^a-z0-9]/gi, "_")}_sheet_${format(new Date(), "yyyy-MM-dd")}.xlsx`)
  }

  const exportToCSV = () => {
    const { headers, data } = buildExportData()
    const ws = XLSX.utils.aoa_to_sheet([headers, ...data])
    const csv = XLSX.utils.sheet_to_csv(ws)
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${workspaceName.replace(/[^a-z0-9]/gi, "_")}_sheet_${format(new Date(), "yyyy-MM-dd")}.csv`
    document.body.appendChild(a); a.click(); document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  // ─── Keyboard shortcuts ─────────────────────────────────────

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (editingCell) return
      if ((e.ctrlKey || e.metaKey) && e.key === "z") { e.preventDefault(); handleUndo() }
      if ((e.ctrlKey || e.metaKey) && e.key === "y") { e.preventDefault(); handleRedo() }
      if (e.key === "Delete" && selectedRows.size > 0 && canManage) {
        e.preventDefault()
        setDeleteTarget({ type: "row", id: "selected" })
        setDeleteConfirmOpen(true)
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [editingCell, handleUndo, handleRedo, selectedRows, canManage])

  // ─── Cell renderer ──────────────────────────────────────────

  const renderCell = (row: SheetRow, col: SheetColumn) => {
    const isEditing = editingCell?.rowId === row.id && editingCell?.colKey === col.key
    const value = row.cells[col.key] || ""

    if (col.key === "done") {
      return (
        <div className="flex items-center justify-center w-full">
          <Checkbox
            checked={!!row.checked}
            onCheckedChange={() => toggleRowCheck(row.id)}
            disabled={!canEdit}
            className={cn(
              "h-4 w-4 rounded border-2 transition-all",
              row.checked
                ? "border-emerald-500 bg-emerald-500 data-[state=checked]:bg-emerald-500"
                : "border-muted-foreground/40",
              !canEdit && "cursor-not-allowed opacity-60",
            )}
          />
        </div>
      )
    }

    if (isEditing) {
      if (col.type === "status") {
        return (
          <Select value={editValue} onValueChange={(v) => { setEditValue(v); setTimeout(commitEdit, 0) }}>
            <SelectTrigger className="h-7 text-xs border-0 bg-transparent shadow-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todo">To Do</SelectItem>
              <SelectItem value="inProgress">In Progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
        )
      }
      if (col.type === "priority") {
        return (
          <Select value={editValue} onValueChange={(v) => { setEditValue(v); setTimeout(commitEdit, 0) }}>
            <SelectTrigger className="h-7 text-xs border-0 bg-transparent shadow-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="normal">Normal</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
        )
      }
      if (col.type === "date") {
        return (
          <Input ref={inputRef} type="date" value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={commitEdit} onKeyDown={handleCellKeyDown}
            className="h-7 text-xs border-0 bg-transparent shadow-none px-0" />
        )
      }
      if (col.type === "progress") {
        return (
          <Input ref={inputRef} type="number" min={0} max={100} value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={commitEdit} onKeyDown={handleCellKeyDown}
            className="h-7 text-xs border-0 bg-transparent shadow-none px-0" />
        )
      }
      return (
        <Input ref={inputRef} value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={commitEdit} onKeyDown={handleCellKeyDown}
          className="h-7 text-xs border-0 bg-transparent shadow-none px-0" />
      )
    }

    if (col.type === "status") {
      return (
        <span className={cn(
          "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium",
          STATUS_COLORS[value] || "bg-muted text-muted-foreground",
        )}>
          {STATUS_LABELS[value] || value}
        </span>
      )
    }
    if (col.type === "priority") {
      return (
        <span className={cn(
          "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize",
          PRIORITY_COLORS[value] || "bg-muted text-muted-foreground",
        )}>
          {value}
        </span>
      )
    }
    if (col.type === "progress") {
      const p = Math.min(100, Math.max(0, parseInt(value) || 0))
      const barColor = p === 100 ? "bg-emerald-500" : p >= 60 ? "bg-primary" : p >= 30 ? "bg-amber-500" : "bg-red-400"
      return (
        <div className="flex items-center gap-2 w-full pr-1">
          <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
            <div className={cn("h-full rounded-full transition-all duration-300", barColor)} style={{ width: `${p}%` }} />
          </div>
          <span className="text-[11px] tabular-nums text-muted-foreground w-7 text-right shrink-0">{p}%</span>
        </div>
      )
    }
    if (col.type === "date" && value) {
      try {
        const d = new Date(value)
        const isOverdue = d < new Date() && value
        return (
          <span className={cn("text-xs tabular-nums", isOverdue && "text-red-500 dark:text-red-400")}>
            {format(d, "MMM d, yyyy")}
          </span>
        )
      } catch {
        return <span className="text-xs">{value}</span>
      }
    }
    return (
      <span className={cn("text-xs truncate", row.checked && col.key === "title" && "line-through text-muted-foreground")}>
        {value}
      </span>
    )
  }

  // ─── Stats ──────────────────────────────────────────────────

  const stats = useMemo(() => ({
    total:  rows.length,
    done:   rows.filter((r) => r.checked).length,
    custom: rows.filter((r) => r.isCustom).length,
  }), [rows])

  const roleLabel = roleLabels[userRole] || userRole

  // ─── Render ─────────────────────────────────────────────────

  return (
    <TooltipProvider delayDuration={300}>
    <div className="flex flex-col gap-0 rounded-xl border border-border/60 bg-card shadow-sm overflow-hidden">

      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b bg-gradient-to-r from-card to-muted/20">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <FileSpreadsheet className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold leading-none">Sheet</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">Spreadsheet view · auto-synced with tasks</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-3 text-[11px] text-muted-foreground mr-2">
            <span>{stats.total} rows</span>
            <span className="text-border">·</span>
            <span className="text-emerald-600 dark:text-emerald-400">{stats.done} done</span>
            {stats.custom > 0 && (
              <>
                <span className="text-border">·</span>
                <span className="text-amber-600 dark:text-amber-400">{stats.custom} custom</span>
              </>
            )}
          </div>
          <Badge
            variant="outline"
            className={cn(
              "text-[11px] h-6 px-2 gap-1",
              userRole === "admin"  && "border-blue-400/60 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/30",
              userRole === "editor" && "border-amber-400/60 text-amber-600 dark:text-amber-400 bg-amber-50/50 dark:bg-amber-950/30",
              userRole === "viewer" && "border-slate-400/60 text-slate-500 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-900/30",
            )}
          >
            {userRole === "admin"  && <Shield className="h-3 w-3" />}
            {userRole === "editor" && <Edit   className="h-3 w-3" />}
            {userRole === "viewer" && <Eye    className="h-3 w-3" />}
            {roleLabel}
          </Badge>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-2 px-3 py-2 border-b bg-muted/20 flex-wrap">
        <div className="flex items-center gap-1.5 flex-1 flex-wrap">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Search rows..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 w-44 pl-8 text-xs bg-background"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Filter */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className={cn("h-8 text-xs gap-1.5 bg-background", filterConfig && "border-primary text-primary")}>
                <Filter className="h-3.5 w-3.5" />
                Filter
                {filterConfig && <span className="bg-primary text-primary-foreground rounded px-1 text-[10px] leading-4">1</span>}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-52">
              <DropdownMenuLabel className="text-xs text-muted-foreground">Filter by</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {filterConfig && (
                <DropdownMenuItem onClick={() => setFilterConfig(null)} className="text-xs text-destructive">
                  <X className="h-3.5 w-3.5 mr-2" /> Clear filter
                </DropdownMenuItem>
              )}
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="text-xs">Status</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {["todo", "inProgress", "completed"].map((s) => (
                    <DropdownMenuItem key={s} className="text-xs" onClick={() => setFilterConfig({ column: "status", value: s })}>
                      <span className={cn("inline-block w-2 h-2 rounded-full mr-2", s === "todo" ? "bg-sky-500" : s === "inProgress" ? "bg-amber-500" : "bg-emerald-500")} />
                      {STATUS_LABELS[s]}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="text-xs">Priority</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {["high", "normal", "low"].map((p) => (
                    <DropdownMenuItem key={p} className="text-xs" onClick={() => setFilterConfig({ column: "priority", value: p })}>
                      {p.charAt(0).toUpperCase() + p.slice(1)}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="text-xs">Done</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem className="text-xs" onClick={() => setFilterConfig({ column: "done", value: "true" })}>Checked</DropdownMenuItem>
                  <DropdownMenuItem className="text-xs" onClick={() => setFilterConfig({ column: "done", value: "false" })}>Unchecked</DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Column visibility */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 bg-background">
                <Columns className="h-3.5 w-3.5" />
                Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuLabel className="text-xs text-muted-foreground">Show / hide columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {columns.map((col) => (
                <DropdownMenuItem
                  key={col.id}
                  className="flex items-center gap-2 text-xs cursor-pointer"
                  onSelect={(e) => { e.preventDefault(); toggleColumnVisibility(col.id) }}
                >
                  <div className={cn(
                    "h-3.5 w-3.5 rounded border flex items-center justify-center shrink-0",
                    col.hidden ? "border-muted-foreground/40" : "border-primary bg-primary",
                  )}>
                    {!col.hidden && <CheckSquare className="h-2.5 w-2.5 text-primary-foreground" />}
                  </div>
                  <span className="flex-1">{col.label}</span>
                  {col.hidden && <EyeOff className="h-3 w-3 text-muted-foreground" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Separator orientation="vertical" className="h-5 mx-0.5" />

          {/* Undo / Redo */}
          {canEdit && (
            <>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={handleUndo} disabled={undoStack.length === 0}>
                    <Undo2 className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">Undo (Ctrl+Z)</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={handleRedo} disabled={redoStack.length === 0}>
                    <Redo2 className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">Redo (Ctrl+Y)</TooltipContent>
              </Tooltip>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {canEdit && (
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 bg-background" onClick={addRow}>
              <Rows className="h-3.5 w-3.5" />
              Add Row
            </Button>
          )}
          {canManage && (
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 bg-background" onClick={() => setShowAddColumnDialog(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add Column
            </Button>
          )}
          {canManage && selectedRows.size > 0 && (
            <Button variant="destructive" size="sm" className="h-8 text-xs gap-1.5"
              onClick={() => { setDeleteTarget({ type: "row", id: "selected" }); setDeleteConfirmOpen(true) }}>
              <Trash2 className="h-3.5 w-3.5" />
              Delete ({selectedRows.size})
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 bg-background">
                <Download className="h-3.5 w-3.5" />
                Export
                <ChevronDown className="h-3 w-3 ml-0.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={exportToExcel} className="text-xs">
                <FileSpreadsheet className="h-3.5 w-3.5 mr-2 text-emerald-600" />
                Excel (.xlsx)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={exportToCSV} className="text-xs">
                <Download className="h-3.5 w-3.5 mr-2 text-blue-600" />
                CSV (.csv)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Table */}
      <div ref={tableRef} className="sheet-scroll overflow-auto" style={{ maxHeight: "calc(100vh - 340px)", minHeight: 220 }}>
        <table className="w-full border-collapse min-w-max text-sm">
          <thead className="sticky top-0 z-20">
            <tr>
              {/* Select all */}
              <th className="sheet-th w-10 px-2 sticky left-0 z-30 border-r">
                <div className="flex items-center justify-center">
                  <Checkbox
                    checked={processedRows.length > 0 && selectedRows.size === processedRows.length}
                    onCheckedChange={toggleAllRows}
                    className="h-3.5 w-3.5"
                  />
                </div>
              </th>
              {/* Row # */}
              <th className="sheet-th w-9 px-1 sticky left-10 z-30 border-r text-center text-[10px] text-muted-foreground font-medium">
                #
              </th>
              {/* Column headers */}
              {visibleColumns.map((col) => (
                <th
                  key={col.id}
                  className="sheet-th group px-3 border-r relative select-none"
                  style={{ width: col.width, minWidth: col.width }}
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <button
                      className="flex items-center gap-1 min-w-0 flex-1 hover:text-foreground transition-colors text-left"
                      onClick={() => handleSort(col.key)}
                    >
                      <span className="truncate text-[11px] font-semibold text-muted-foreground">{col.label}</span>
                      {sortConfig?.column === col.key
                        ? sortConfig.direction === "asc"
                          ? <ArrowUp   className="h-3 w-3 text-primary shrink-0" />
                          : <ArrowDown className="h-3 w-3 text-primary shrink-0" />
                        : <ArrowUp className="h-3 w-3 opacity-0 group-hover:opacity-30 shrink-0" />
                      }
                    </button>

                    {/* Column context menu — ALL columns */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded hover:bg-accent shrink-0">
                          <MoreHorizontal className="h-3.5 w-3.5" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem className="text-xs" onClick={() => handleSort(col.key)}>
                          <SortAsc  className="h-3.5 w-3.5 mr-2" /> Sort A to Z
                        </DropdownMenuItem>
                        <DropdownMenuItem className="text-xs" onClick={() => setSortConfig({ column: col.key, direction: "desc" })}>
                          <SortDesc className="h-3.5 w-3.5 mr-2" /> Sort Z to A
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-xs" onClick={() => openEditColumn(col)}>
                          <Pencil className="h-3.5 w-3.5 mr-2" />
                          {col.isCustom ? "Edit Column" : "Rename Column"}
                        </DropdownMenuItem>
                        <DropdownMenuItem className="text-xs" onClick={() => toggleColumnVisibility(col.id)}>
                          <EyeOff className="h-3.5 w-3.5 mr-2" /> Hide Column
                        </DropdownMenuItem>
                        {col.isCustom && canManage && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-xs text-destructive focus:text-destructive"
                              onClick={() => { setDeleteTarget({ type: "column", id: col.id }); setDeleteConfirmOpen(true) }}
                            >
                              <Trash2 className="h-3.5 w-3.5 mr-2" /> Delete Column
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  {/* Resize handle */}
                  <div
                    className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary/60 transition-colors"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      setColumnResizing({ colId: col.id, startX: e.clientX, startWidth: col.width })
                    }}
                  />
                </th>
              ))}
              {canEdit && (
                <th className="sheet-th w-10 px-2 text-center text-[10px] text-muted-foreground font-medium">...</th>
              )}
            </tr>
          </thead>

          <tbody>
            {processedRows.length === 0 ? (
              <tr>
                <td colSpan={visibleColumns.length + 3} className="py-16 text-center text-muted-foreground text-sm">
                  <div className="flex flex-col items-center gap-2">
                    <FileSpreadsheet className="h-10 w-10 text-muted-foreground/30" />
                    <p>{searchQuery || filterConfig ? "No matching rows found" : "No data yet. Tasks appear here automatically."}</p>
                  </div>
                </td>
              </tr>
            ) : (
              processedRows.map((row, rowIndex) => (
                <tr
                  key={row.id}
                  className={cn(
                    "group/row border-b border-border/40 transition-colors",
                    "hover:bg-muted/40 dark:hover:bg-muted/20",
                    rowIndex % 2 === 1 && "bg-muted/10 dark:bg-muted/5",
                    selectedRows.has(row.id) && "bg-primary/5 dark:bg-primary/10",
                    row.checked && "opacity-70",
                    row.isCustom && "border-l-2 border-l-amber-400/50",
                  )}
                >
                  {/* Selection */}
                  <td className="sheet-td w-10 px-2 sticky left-0 z-10 bg-inherit border-r">
                    <div className="flex items-center justify-center">
                      <Checkbox checked={selectedRows.has(row.id)} onCheckedChange={() => toggleRowSelection(row.id)} className="h-3.5 w-3.5" />
                    </div>
                  </td>
                  {/* Row number */}
                  <td className="sheet-td w-9 px-1 sticky left-10 z-10 bg-inherit border-r text-center text-[11px] text-muted-foreground tabular-nums">
                    {rowIndex + 1}
                  </td>
                  {/* Data cells */}
                  {visibleColumns.map((col) => {
                    const isEditing = editingCell?.rowId === row.id && editingCell?.colKey === col.key
                    return (
                      <td
                        key={col.id}
                        className={cn(
                          "sheet-td border-r relative",
                          col.key !== "done" && "cursor-cell",
                          isEditing && "ring-2 ring-inset ring-primary z-10 bg-background",
                        )}
                        style={{ width: col.width, minWidth: col.width, maxWidth: col.width }}
                        onDoubleClick={() => startEditing(row.id, col.key)}
                      >
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild disabled={col.key === "done"}>
                            <div className={cn("w-full min-h-[28px] flex items-center overflow-hidden", col.key !== "done" ? "px-2" : "")}>
                              {renderCell(row, col)}
                            </div>
                          </DropdownMenuTrigger>
                          {canEdit && col.key !== "done" && (
                            <DropdownMenuContent className="w-40">
                              <DropdownMenuItem className="text-xs" onClick={() => startEditing(row.id, col.key)}>
                                <Pencil         className="h-3.5 w-3.5 mr-2" /> Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-xs" onClick={() => copyCell(row.id, col.key)}>
                                <Copy           className="h-3.5 w-3.5 mr-2" /> Copy cell
                              </DropdownMenuItem>
                              {clipboard && (
                                <DropdownMenuItem className="text-xs" onClick={() => pasteCell(row.id, col.key)}>
                                  <ClipboardPaste className="h-3.5 w-3.5 mr-2" /> Paste
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          )}
                        </DropdownMenu>
                      </td>
                    )
                  })}
                  {/* Row delete */}
                  {canEdit && (
                    <td className="sheet-td w-10 px-1 text-center">
                      {canManage && (
                        <Button
                          variant="ghost" size="sm"
                          className="h-6 w-6 p-0 opacity-0 group-hover/row:opacity-100 text-muted-foreground hover:text-destructive transition-all"
                          onClick={() => { setDeleteTarget({ type: "row", id: row.id }); setDeleteConfirmOpen(true) }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between px-4 py-2 border-t bg-muted/10 text-[11px] text-muted-foreground flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <span>{processedRows.length} of {rows.length} rows</span>
          <span className="text-border">·</span>
          <span>{visibleColumns.length} columns</span>
          {selectedRows.size > 0 && (
            <>
              <span className="text-border">·</span>
              <span className="text-primary font-medium">{selectedRows.size} selected</span>
            </>
          )}
          {(searchQuery || filterConfig) && (
            <>
              <span className="text-border">·</span>
              <button className="text-primary hover:underline" onClick={() => { setSearchQuery(""); setFilterConfig(null) }}>
                Clear filters
              </button>
            </>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span>{rows.filter((r) => r.checked).length} / {rows.length} done</span>
          {rows.filter((r) => r.isCustom).length > 0 && (
            <span className="text-amber-600 dark:text-amber-400">
              {rows.filter((r) => r.isCustom).length} custom row{rows.filter((r) => r.isCustom).length !== 1 ? "s" : ""}
            </span>
          )}
          {columns.filter((c) => c.hidden).length > 0 && (
            <span>{columns.filter((c) => c.hidden).length} hidden</span>
          )}
        </div>
      </div>
    </div>

    {/* Add Column Dialog */}
    <Dialog open={showAddColumnDialog} onOpenChange={setShowAddColumnDialog}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Plus className="h-4 w-4" /> Add Column</DialogTitle>
          <DialogDescription>Add a new custom column to the sheet.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="col-name">Column name</Label>
            <Input id="col-name" value={newColumnName} onChange={(e) => setNewColumnName(e.target.value)}
              placeholder="e.g. Notes, Owner, Budget..." onKeyDown={(e) => e.key === "Enter" && addColumn()} autoFocus />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="col-type">Data type</Label>
            <Select value={newColumnType} onValueChange={(v) => setNewColumnType(v as SheetColumn["type"])}>
              <SelectTrigger id="col-type"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="text">Text</SelectItem>
                <SelectItem value="number">Number</SelectItem>
                <SelectItem value="date">Date</SelectItem>
                <SelectItem value="checkbox">Checkbox</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setShowAddColumnDialog(false)}>Cancel</Button>
          <Button onClick={addColumn} disabled={!newColumnName.trim()}>Add Column</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* Edit Column Dialog */}
    <Dialog open={showEditColumnDialog} onOpenChange={setShowEditColumnDialog}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-4 w-4" /> {editingColumn?.isCustom ? "Edit Column" : "Rename Column"}
          </DialogTitle>
          <DialogDescription>
            {editingColumn?.isCustom
              ? "Modify the column label and data type."
              : "Rename this column. The data type is fixed for built-in columns."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="edit-col-label">Column name</Label>
            <Input id="edit-col-label" value={editColLabel} onChange={(e) => setEditColLabel(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && saveEditColumn()} autoFocus />
          </div>
          {editingColumn?.isCustom && (
            <div className="grid gap-2">
              <Label htmlFor="edit-col-type">Data type</Label>
              <Select value={editColType} onValueChange={(v) => setEditColType(v as SheetColumn["type"])}>
                <SelectTrigger id="edit-col-type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="text">Text</SelectItem>
                  <SelectItem value="number">Number</SelectItem>
                  <SelectItem value="date">Date</SelectItem>
                  <SelectItem value="checkbox">Checkbox</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          {editingColumn && (
            <p className="text-[11px] text-muted-foreground">
              Key: <code className="bg-muted px-1 rounded">{editingColumn.key}</code>
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setShowEditColumnDialog(false)}>Cancel</Button>
          <Button onClick={saveEditColumn} disabled={!editColLabel.trim()}>Save Changes</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* Delete Confirm */}
    <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Confirm Delete</AlertDialogTitle>
          <AlertDialogDescription>
            {deleteTarget?.type === "row" && deleteTarget.id === "selected"
              ? `Delete ${selectedRows.size} selected row${selectedRows.size !== 1 ? "s" : ""}? This cannot be undone.`
              : deleteTarget?.type === "row"
                ? "Delete this row? This cannot be undone."
                : "Delete this column and all its data? This cannot be undone."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={() => {
              if (deleteTarget?.type === "row") {
                deleteTarget.id === "selected" ? deleteSelectedRows() : deleteRow(deleteTarget.id)
              } else if (deleteTarget?.type === "column") {
                removeColumn(deleteTarget.id)
              }
              setDeleteConfirmOpen(false)
              setDeleteTarget(null)
            }}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </TooltipProvider>
  )
}
