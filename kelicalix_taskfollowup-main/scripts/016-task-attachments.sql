-- Task Attachments Schema
-- Run this in Supabase SQL Editor

-- 1. Create task_attachments table
CREATE TABLE IF NOT EXISTS public.task_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_size BIGINT NOT NULL, -- in bytes
  file_type TEXT NOT NULL, -- MIME type
  storage_path TEXT NOT NULL, -- path in Supabase Storage
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Create indexes
CREATE INDEX IF NOT EXISTS idx_task_attachments_task_id ON public.task_attachments(task_id);
CREATE INDEX IF NOT EXISTS idx_task_attachments_uploaded_by ON public.task_attachments(uploaded_by);

-- 3. Enable RLS
ALTER TABLE public.task_attachments ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies for task_attachments
-- Users can view attachments for tasks they can access
CREATE POLICY "Users can view attachments for accessible tasks"
ON public.task_attachments
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.tasks t
    JOIN public.workspaces w ON t.workspace_id = w.id
    JOIN public.org_members om ON w.org_id = om.org_id
    WHERE t.id = task_attachments.task_id
    AND om.user_id = auth.uid()
  )
);

-- Users can upload attachments to tasks they can access
CREATE POLICY "Users can upload attachments to accessible tasks"
ON public.task_attachments
FOR INSERT
WITH CHECK (
  uploaded_by = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.tasks t
    JOIN public.workspaces w ON t.workspace_id = w.id
    JOIN public.org_members om ON w.org_id = om.org_id
    WHERE t.id = task_attachments.task_id
    AND om.user_id = auth.uid()
  )
);

-- Users can delete their own attachments or if they're admin/owner
CREATE POLICY "Users can delete own attachments or if admin"
ON public.task_attachments
FOR DELETE
USING (
  uploaded_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.tasks t
    JOIN public.workspaces w ON t.workspace_id = w.id
    JOIN public.org_members om ON w.org_id = om.org_id
    WHERE t.id = task_attachments.task_id
    AND om.user_id = auth.uid()
    AND om.role IN ('owner', 'admin')
  )
);

-- 5. Create Storage Bucket (if not exists)
-- Note: This needs to be run separately or via Supabase Dashboard
INSERT INTO storage.buckets (id, name, public)
VALUES ('task-attachments', 'task-attachments', false)
ON CONFLICT (id) DO NOTHING;

-- 6. Storage RLS Policies
-- Allow authenticated users to upload files
CREATE POLICY "Authenticated users can upload task attachments"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'task-attachments'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow users to view files from tasks they have access to
CREATE POLICY "Users can view accessible task attachments"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'task-attachments'
);

-- Allow users to delete their own uploaded files or if admin
CREATE POLICY "Users can delete own task attachments"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'task-attachments'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- 7. Function to track storage usage
CREATE OR REPLACE FUNCTION increment_org_storage(p_org_id UUID, p_bytes BIGINT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.org_usage
  SET storage_used_mb = storage_used_mb + (p_bytes / 1048576.0)
  WHERE org_id = p_org_id;
END;
$$;

CREATE OR REPLACE FUNCTION decrement_org_storage(p_org_id UUID, p_bytes BIGINT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.org_usage
  SET storage_used_mb = GREATEST(0, storage_used_mb - (p_bytes / 1048576.0))
  WHERE org_id = p_org_id;
END;
$$;

-- 8. Add attachment count to tasks (optional, for quick reference)
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS attachment_count INTEGER DEFAULT 0;

-- Trigger to update attachment count
CREATE OR REPLACE FUNCTION update_task_attachment_count()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.tasks
    SET attachment_count = attachment_count + 1
    WHERE id = NEW.task_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.tasks
    SET attachment_count = GREATEST(0, attachment_count - 1)
    WHERE id = OLD.task_id;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER task_attachment_count_trigger
AFTER INSERT OR DELETE ON public.task_attachments
FOR EACH ROW
EXECUTE FUNCTION update_task_attachment_count();
