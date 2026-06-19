-- Fix the task_assignees trigger that's causing insert failures
-- The current trigger uses set_college_from_user() which expects created_by column
-- but task_assignees only has user_id

-- Create a new function specifically for task_assignees that gets college_id from the task
CREATE OR REPLACE FUNCTION set_college_from_task() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.college_id IS NOT NULL THEN RETURN NEW; END IF;
  IF NEW.task_id IS NOT NULL THEN
    SELECT college_id INTO NEW.college_id FROM tasks WHERE id = NEW.task_id;
  END IF;
  -- Fallback to user's college if task doesn't have one
  IF NEW.college_id IS NULL AND NEW.user_id IS NOT NULL THEN
    SELECT college_id INTO NEW.college_id FROM user_profiles WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END$$;

-- Drop the old trigger and create a new one with the correct function
DROP TRIGGER IF EXISTS trg_task_assignees_college_from_task ON task_assignees;

CREATE TRIGGER trg_task_assignees_college_from_task
BEFORE INSERT ON task_assignees FOR EACH ROW
EXECUTE FUNCTION set_college_from_task();
