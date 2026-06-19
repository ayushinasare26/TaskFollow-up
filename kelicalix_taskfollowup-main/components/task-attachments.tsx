"use client"

import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Paperclip, Download, Trash2, FileText, Image as ImageIcon, File } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"

interface Attachment {
  id: string
  file_name: string
  file_size: number
  file_type: string
  storage_path: string
  created_at: string
  uploaded_by: string
  url?: string
  uploader?: {
    id: string
    username: string
    full_name: string
    avatar_url?: string
  }
}

interface TaskAttachmentsProps {
  taskId: string
  attachments: Attachment[]
  onAttachmentsChange: () => void
}

export function TaskAttachments({ taskId, attachments, onAttachmentsChange }: TaskAttachmentsProps) {
  const { user } = useAuth()
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const getFileIcon = (fileType: string) => {
    if (fileType.startsWith('image/')) return <ImageIcon className="h-4 w-4" />
    if (fileType === 'application/pdf') return <FileText className="h-4 w-4" />
    return <File className="h-4 w-4" />
  }

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validate file size (10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File size must be less than 10MB")
      return
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('taskId', taskId)

      const res = await fetch('/api/attachments', {
        method: 'POST',
        body: formData,
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload file')
      }

      toast.success('File uploaded successfully')
      onAttachmentsChange()
      
      // Reset input
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    } catch (error: any) {
      toast.error(error.message)
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (attachmentId: string, fileName: string) => {
    if (!confirm(`Delete ${fileName}?`)) return

    try {
      const res = await fetch(`/api/attachments?attachmentId=${attachmentId}`, {
        method: 'DELETE',
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete file')
      }

      toast.success('File deleted')
      onAttachmentsChange()
    } catch (error: any) {
      toast.error(error.message)
    }
  }

  const handleDownload = (url: string, fileName: string) => {
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    link.target = '_blank'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium flex items-center gap-2">
          <Paperclip className="h-4 w-4" />
          Attachments ({attachments.length})
        </h4>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileSelect}
            className="hidden"
            accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? "Uploading..." : "Add File"}
          </Button>
        </div>
      </div>

      {attachments.length > 0 ? (
        <div className="space-y-2">
          {attachments.map((attachment) => (
            <Card key={attachment.id} className="p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="text-muted-foreground">
                    {getFileIcon(attachment.file_type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">
                      {attachment.file_name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatFileSize(attachment.file_size)} • 
                      {attachment.uploader?.full_name || 'Unknown'} • 
                      {new Date(attachment.created_at).toLocaleDateString()}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {attachment.url && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDownload(attachment.url!, attachment.file_name)}
                      title="Download"
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                  )}
                  {user?.id === attachment.uploaded_by && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(attachment.id, attachment.file_name)}
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-6 text-sm text-muted-foreground border rounded-lg border-dashed">
          No attachments yet. Click "Add File" to upload.
        </div>
      )}
    </div>
  )
}
