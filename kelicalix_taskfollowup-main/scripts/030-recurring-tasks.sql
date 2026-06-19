-- Weekly recurring tasks support.
-- Generated occurrences share recurrence_series_id so future occurrences can be removed together.

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS recurrence_series_id UUID,
  ADD COLUMN IF NOT EXISTS recurrence_frequency TEXT CHECK (recurrence_frequency IS NULL OR recurrence_frequency IN ('weekly')),
  ADD COLUMN IF NOT EXISTS recurrence_active BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_tasks_recurrence_series_id ON public.tasks (recurrence_series_id);
CREATE INDEX IF NOT EXISTS idx_tasks_recurrence_future ON public.tasks (recurrence_series_id, due_date)
  WHERE recurrence_series_id IS NOT NULL;
