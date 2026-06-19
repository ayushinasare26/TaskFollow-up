-- 005-college-rbac.sql
-- Colleges, role model, invitations, college_id propagation, triggers, and RLS with super-dev override

-- 1) Colleges
CREATE TABLE IF NOT EXISTS colleges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  email_domain TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- seed exactly two colleges
INSERT INTO colleges (name, slug, email_domain)
VALUES
  ('Symbiosis Institute of Technology (SIT Nagpur)', 'sit-nagpur', 'sitnagpur.siu.edu.in'),
  ('Symbiosis Law School (SLS Nagpur)', 'sls-nagpur', 'slsnagpur.edu.in')
ON CONFLICT (slug) DO NOTHING;

-- 2) Roles and user_roles
CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  level INT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Seed roles
INSERT INTO roles (name, level) VALUES
  ('director', 7),
  ('deputy_director', 6),
  ('hod', 5),
  ('senior_faculty', 4),
  ('faculty', 3),
  ('junior_faculty', 2),
  ('staff', 1)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, role_id, college_id)
);

-- 3) Add college_id to primary tables (nullable initially to allow backfill)
ALTER TABLE IF EXISTS user_profiles ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES colleges(id);
ALTER TABLE IF EXISTS workspaces ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES colleges(id);
ALTER TABLE IF EXISTS workspace_members ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES colleges(id);
ALTER TABLE IF EXISTS tasks ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES colleges(id);
ALTER TABLE IF EXISTS task_assignees ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES colleges(id);
ALTER TABLE IF EXISTS subtasks ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES colleges(id);
ALTER TABLE IF EXISTS meetings ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES colleges(id);
ALTER TABLE IF EXISTS meeting_attendees ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES colleges(id);
ALTER TABLE IF EXISTS comments ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES colleges(id);
ALTER TABLE IF EXISTS attachments ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES colleges(id);
ALTER TABLE IF EXISTS notifications ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES colleges(id);
ALTER TABLE IF EXISTS activity_logs ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES colleges(id);

-- 4) Invitations table
CREATE TABLE IF NOT EXISTS invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  department TEXT,
  invited_by UUID NOT NULL REFERENCES user_profiles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','revoked','expired')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 5) Helper: super-dev email constant
CREATE OR REPLACE FUNCTION app_super_dev_email()
RETURNS TEXT LANGUAGE sql STABLE AS $$
  SELECT 'amritanshsingh2085@gmail.com'::text;
$$;

-- 6) Backfill college_id via email domain for user_profiles
--    and then cascade to other tables using triggers defined below
DO $$
DECLARE r RECORD; dom TEXT; c_id UUID; v_email TEXT;
BEGIN
  FOR r IN SELECT up.id, up.email FROM user_profiles up LOOP
    v_email := r.email;
    IF v_email IS NOT NULL AND position('@' IN v_email) > 0 THEN
      dom := substring(v_email from position('@' in v_email) + 1);
      SELECT id INTO c_id FROM colleges WHERE email_domain = dom;
      IF c_id IS NOT NULL THEN
        UPDATE user_profiles SET college_id = c_id WHERE id = r.id;
      END IF;
    END IF;
  END LOOP;
END$$;

-- 7) Triggers to auto-set college_id based on relationships/user
CREATE OR REPLACE FUNCTION set_college_from_user() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.college_id IS NOT NULL THEN RETURN NEW; END IF;
  IF NEW.created_by IS NOT NULL THEN
    SELECT college_id INTO NEW.college_id FROM user_profiles WHERE id = NEW.created_by;
  ELSIF NEW.user_id IS NOT NULL THEN
    SELECT college_id INTO NEW.college_id FROM user_profiles WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END$$;

CREATE OR REPLACE FUNCTION set_college_from_workspace() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.college_id IS NOT NULL THEN RETURN NEW; END IF;
  IF NEW.workspace_id IS NOT NULL THEN
    SELECT college_id INTO NEW.college_id FROM workspaces WHERE id = NEW.workspace_id;
  END IF;
  RETURN NEW;
END$$;

-- Attach triggers
DO $$
BEGIN
  -- workspaces from creator
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_workspaces_college_from_user'
  ) THEN
    CREATE TRIGGER trg_workspaces_college_from_user
    BEFORE INSERT ON workspaces FOR EACH ROW
    EXECUTE FUNCTION set_college_from_user();
  END IF;

  -- workspace_members from workspace/user
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_workspace_members_college'
  ) THEN
    CREATE TRIGGER trg_workspace_members_college
    BEFORE INSERT ON workspace_members FOR EACH ROW
    EXECUTE FUNCTION set_college_from_workspace();
  END IF;

  -- tasks from workspace/creator
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_tasks_college_from_workspace'
  ) THEN
    CREATE TRIGGER trg_tasks_college_from_workspace
    BEFORE INSERT ON tasks FOR EACH ROW
    EXECUTE FUNCTION set_college_from_workspace();
  END IF;

  -- subtasks from parent task
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_subtasks_college_from_task'
  ) THEN
    CREATE TRIGGER trg_subtasks_college_from_task
    BEFORE INSERT ON subtasks FOR EACH ROW
    EXECUTE FUNCTION set_college_from_user();
  END IF;

  -- task_assignees from task
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_task_assignees_college_from_task'
  ) THEN
    CREATE TRIGGER trg_task_assignees_college_from_task
    BEFORE INSERT ON task_assignees FOR EACH ROW
    EXECUTE FUNCTION set_college_from_user();
  END IF;

  -- meetings from workspace/creator
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_meetings_college_from_workspace'
  ) THEN
    CREATE TRIGGER trg_meetings_college_from_workspace
    BEFORE INSERT ON meetings FOR EACH ROW
    EXECUTE FUNCTION set_college_from_workspace();
  END IF;

  -- meeting_attendees from meeting
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_meeting_attendees_college'
  ) THEN
    CREATE TRIGGER trg_meeting_attendees_college
    BEFORE INSERT ON meeting_attendees FOR EACH ROW
    EXECUTE FUNCTION set_college_from_user();
  END IF;

  -- comments from task/subtask/meeting
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_comments_college'
  ) THEN
    CREATE TRIGGER trg_comments_college
    BEFORE INSERT ON comments FOR EACH ROW
    EXECUTE FUNCTION set_college_from_user();
  END IF;

  -- attachments from task/subtask/comment
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_attachments_college'
  ) THEN
    CREATE TRIGGER trg_attachments_college
    BEFORE INSERT ON attachments FOR EACH ROW
    EXECUTE FUNCTION set_college_from_user();
  END IF;

  -- notifications from user/related objects
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_notifications_college'
  ) THEN
    CREATE TRIGGER trg_notifications_college
    BEFORE INSERT ON notifications FOR EACH ROW
    EXECUTE FUNCTION set_college_from_user();
  END IF;

  -- activity_logs from workspace
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_activity_logs_college'
  ) THEN
    CREATE TRIGGER trg_activity_logs_college
    BEFORE INSERT ON activity_logs FOR EACH ROW
    EXECUTE FUNCTION set_college_from_user();
  END IF;
END$$;

-- 8) RLS: enable and enforce college scoping with super-dev override
DO $$
DECLARE t REGCLASS; sql TEXT;
BEGIN
  FOR t IN SELECT unnest(ARRAY[
    'user_profiles'::regclass,
    'workspaces'::regclass,
    'workspace_members'::regclass,
    'tasks'::regclass,
    'task_assignees'::regclass,
    'subtasks'::regclass,
    'meetings'::regclass,
    'meeting_attendees'::regclass,
    'comments'::regclass,
    'attachments'::regclass,
    'notifications'::regclass,
    'activity_logs'::regclass,
    'invitations'::regclass,
    'user_roles'::regclass
  ]) LOOP
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY;', t);
  END LOOP;
END$$;

-- Utility expression for super-dev
CREATE OR REPLACE FUNCTION is_super_dev() RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT coalesce(auth.jwt() ->> 'email', '') = app_super_dev_email();
$$;

-- Drop broad read policies that may conflict and replace with college-scoped ones
-- User profiles
DROP POLICY IF EXISTS "Users can read all profiles" ON user_profiles;
CREATE POLICY "Read profiles same college or super" ON user_profiles FOR SELECT USING (
  is_super_dev() OR (
    college_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM user_profiles up WHERE up.id = auth.uid() AND up.college_id = user_profiles.college_id
    )
  )
);
CREATE POLICY "Update own profile" ON user_profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Insert own profile" ON user_profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Generic policy template function
CREATE OR REPLACE FUNCTION same_college(record_college UUID) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT is_super_dev() OR EXISTS (
    SELECT 1 FROM user_profiles up WHERE up.id = auth.uid() AND up.college_id = record_college
  );
$$;

-- Apply to key tables
-- Workspaces
DROP POLICY IF EXISTS "Users can read workspaces they are members of" ON workspaces;
CREATE POLICY "Read workspaces same college or super" ON workspaces FOR SELECT USING (same_college(college_id));
CREATE POLICY "Insert workspaces same college" ON workspaces FOR INSERT WITH CHECK (same_college(college_id));
CREATE POLICY "Update workspaces same college" ON workspaces FOR UPDATE USING (same_college(college_id));

-- Workspace members
DROP POLICY IF EXISTS "Users can read workspace members for their workspaces" ON workspace_members;
DROP POLICY IF EXISTS "Workspace admins can manage members" ON workspace_members;
CREATE POLICY "Read workspace_members same college" ON workspace_members FOR SELECT USING (same_college(college_id));
CREATE POLICY "All on workspace_members same college" ON workspace_members FOR ALL USING (same_college(college_id));

-- Tasks
DROP POLICY IF EXISTS "Users can read tasks based on role and membership" ON tasks;
DROP POLICY IF EXISTS "Users can create tasks in their workspaces" ON tasks;
DROP POLICY IF EXISTS "Users can update tasks based on role and permissions" ON tasks;
CREATE POLICY "Read tasks same college" ON tasks FOR SELECT USING (same_college(college_id));
CREATE POLICY "Insert tasks same college" ON tasks FOR INSERT WITH CHECK (same_college(college_id));
CREATE POLICY "Update tasks same college" ON tasks FOR UPDATE USING (same_college(college_id));
CREATE POLICY "Delete tasks same college" ON tasks FOR DELETE USING (same_college(college_id));

-- Task assignees
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'task_assignees' AND policyname = 'All on task_assignees same college'
  ) THEN
    CREATE POLICY "All on task_assignees same college" ON task_assignees FOR ALL USING (same_college(college_id));
  END IF;
END$$;

-- Subtasks
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'subtasks' AND policyname = 'All on subtasks same college'
  ) THEN
    CREATE POLICY "All on subtasks same college" ON subtasks FOR ALL USING (same_college(college_id));
  END IF;
END$$;

-- Meetings and attendees
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'meetings' AND policyname = 'All on meetings same college'
  ) THEN
    CREATE POLICY "All on meetings same college" ON meetings FOR ALL USING (same_college(college_id));
  END IF;
END$$;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'meeting_attendees' AND policyname = 'All on meeting_attendees same college'
  ) THEN
    CREATE POLICY "All on meeting_attendees same college" ON meeting_attendees FOR ALL USING (same_college(college_id));
  END IF;
END$$;

-- Comments, attachments, notifications, activity_logs
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'comments' AND policyname = 'All on comments same college'
  ) THEN
    CREATE POLICY "All on comments same college" ON comments FOR ALL USING (same_college(college_id));
  END IF;
END$$;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'attachments' AND policyname = 'All on attachments same college'
  ) THEN
    CREATE POLICY "All on attachments same college" ON attachments FOR ALL USING (same_college(college_id));
  END IF;
END$$;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'notifications' AND policyname = 'All on notifications same college'
  ) THEN
    CREATE POLICY "All on notifications same college" ON notifications FOR ALL USING (same_college(college_id));
  END IF;
END$$;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'activity_logs' AND policyname = 'All on activity_logs same college'
  ) THEN
    CREATE POLICY "All on activity_logs same college" ON activity_logs FOR ALL USING (same_college(college_id));
  END IF;
END$$;

-- Invitations and user_roles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'invitations' AND policyname = 'All on invitations same college'
  ) THEN
    CREATE POLICY "All on invitations same college" ON invitations FOR ALL USING (same_college(college_id));
  END IF;
END$$;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_roles' AND policyname = 'All on user_roles same college'
  ) THEN
    CREATE POLICY "All on user_roles same college" ON user_roles FOR ALL USING (same_college(college_id));
  END IF;
END$$;

-- 9) Enforce domain validation through a function (used by Edge Functions)
CREATE OR REPLACE FUNCTION college_id_for_email(p_email TEXT)
RETURNS UUID LANGUAGE plpgsql STABLE AS $$
DECLARE dom TEXT; cid UUID; super_email TEXT;
BEGIN
  super_email := app_super_dev_email();
  IF p_email = super_email THEN
    RETURN NULL; -- super dev not bound to a college
  END IF;
  IF p_email IS NULL OR position('@' IN p_email) = 0 THEN
    RETURN NULL;
  END IF;
  dom := substring(p_email from position('@' in p_email) + 1);
  SELECT id INTO cid FROM colleges WHERE email_domain = dom;
  RETURN cid;
END$$;

-- 10) Director/deputy_director restriction for creating invitations will be implemented in Edge Functions using user_roles

-- Additional: auto-assign user_profiles.college_id on insert based on email
CREATE OR REPLACE FUNCTION set_profile_college_from_email() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.college_id IS NULL THEN
    NEW.college_id := college_id_for_email(NEW.email);
  END IF;
  RETURN NEW;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_user_profiles_set_college_from_email'
  ) THEN
    CREATE TRIGGER trg_user_profiles_set_college_from_email
    BEFORE INSERT ON user_profiles FOR EACH ROW
    EXECUTE FUNCTION set_profile_college_from_email();
  END IF;
END$$;

-- Enable RLS and allow read on colleges
ALTER TABLE colleges ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'colleges' AND policyname = 'Read colleges'
  ) THEN
    CREATE POLICY "Read colleges" ON colleges FOR SELECT USING (true);
  END IF;
END$$;

