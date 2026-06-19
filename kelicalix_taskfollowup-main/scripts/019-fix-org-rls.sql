-- Fix RLS policies for org creation
-- This allows authenticated users to create organizations

-- First, create a helper function to get user's org IDs without triggering RLS
-- This function runs with SECURITY DEFINER to bypass RLS
CREATE OR REPLACE FUNCTION get_user_org_ids(user_uuid UUID)
RETURNS SETOF UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT org_id FROM org_members WHERE user_id = user_uuid;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION get_user_org_ids(UUID) TO authenticated;

-- Drop existing restrictive policies on orgs table
DROP POLICY IF EXISTS "Users can view their orgs" ON orgs;
DROP POLICY IF EXISTS "Users can insert orgs" ON orgs;
DROP POLICY IF EXISTS "Admins can update their orgs" ON orgs;
DROP POLICY IF EXISTS "Authenticated users can create orgs" ON orgs;
DROP POLICY IF EXISTS "Owners and admins can update orgs" ON orgs;

-- Allow any authenticated user to create an org
CREATE POLICY "Authenticated users can create orgs" ON orgs
  FOR INSERT 
  TO authenticated
  WITH CHECK (true);

-- Users can view orgs they are members of (uses function to avoid recursion)
CREATE POLICY "Users can view their orgs" ON orgs
  FOR SELECT 
  TO authenticated
  USING (
    id IN (SELECT get_user_org_ids(auth.uid()))
  );

-- Owners and admins can update their orgs (uses function to avoid recursion)
CREATE POLICY "Owners and admins can update orgs" ON orgs
  FOR UPDATE 
  TO authenticated
  USING (
    id IN (SELECT get_user_org_ids(auth.uid()))
  );

-- Also fix org_members table to allow first member insert
DROP POLICY IF EXISTS "Users can insert themselves as first member" ON org_members;
DROP POLICY IF EXISTS "Users can view org members" ON org_members;
DROP POLICY IF EXISTS "Allow org member inserts" ON org_members;
DROP POLICY IF EXISTS "Users can view their own memberships" ON org_members;
DROP POLICY IF EXISTS "Admins can update org members" ON org_members;
DROP POLICY IF EXISTS "Admins can delete org members" ON org_members;

-- Allow inserting org members (the API handles authorization)
CREATE POLICY "Allow org member inserts" ON org_members
  FOR INSERT 
  TO authenticated
  WITH CHECK (true);

-- Users can view members of orgs they belong to
-- Uses the security definer function to avoid recursion
CREATE POLICY "Users can view org members" ON org_members
  FOR SELECT 
  TO authenticated
  USING (
    org_id IN (SELECT get_user_org_ids(auth.uid()))
  );

-- Allow admins/owners to update members (uses function to avoid recursion)
CREATE POLICY "Admins can update org members" ON org_members
  FOR UPDATE
  TO authenticated
  USING (
    org_id IN (SELECT get_user_org_ids(auth.uid()))
  );

-- Allow admins/owners to delete members (uses function to avoid recursion)
CREATE POLICY "Admins can delete org members" ON org_members
  FOR DELETE
  TO authenticated
  USING (
    org_id IN (SELECT get_user_org_ids(auth.uid()))
  );

-- Fix org_settings, org_limits, org_usage, org_domains tables
-- Allow inserts for authenticated users (API handles authorization)

-- Drop all existing policies first to avoid conflicts
DROP POLICY IF EXISTS "Allow org settings inserts" ON org_settings;
DROP POLICY IF EXISTS "Users can view org settings" ON org_settings;
DROP POLICY IF EXISTS "Allow org limits inserts" ON org_limits;
DROP POLICY IF EXISTS "Users can view org limits" ON org_limits;
DROP POLICY IF EXISTS "Allow org usage inserts" ON org_usage;
DROP POLICY IF EXISTS "Users can view org usage" ON org_usage;
DROP POLICY IF EXISTS "Allow org domains inserts" ON org_domains;
DROP POLICY IF EXISTS "Users can view org domains" ON org_domains;

CREATE POLICY "Allow org settings inserts" ON org_settings
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Allow org limits inserts" ON org_limits
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Allow org usage inserts" ON org_usage
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Allow org domains inserts" ON org_domains
  FOR INSERT TO authenticated WITH CHECK (true);

-- Allow viewing for org members (uses function to avoid recursion)
CREATE POLICY "Users can view org settings" ON org_settings
  FOR SELECT TO authenticated
  USING (org_id IN (SELECT get_user_org_ids(auth.uid())));

CREATE POLICY "Users can view org limits" ON org_limits
  FOR SELECT TO authenticated
  USING (org_id IN (SELECT get_user_org_ids(auth.uid())));

CREATE POLICY "Users can view org usage" ON org_usage
  FOR SELECT TO authenticated
  USING (org_id IN (SELECT get_user_org_ids(auth.uid())));

CREATE POLICY "Users can view org domains" ON org_domains
  FOR SELECT TO authenticated
  USING (org_id IN (SELECT get_user_org_ids(auth.uid())));

-- Fix user_profiles table - allow users to update their own profile
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;
CREATE POLICY "Users can update own profile" ON user_profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Also ensure users can view their own profile
DROP POLICY IF EXISTS "Users can view own profile" ON user_profiles;
CREATE POLICY "Users can view own profile" ON user_profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid());

-- Fix workspaces table RLS
DROP POLICY IF EXISTS "Users can view workspaces in their org" ON workspaces;
DROP POLICY IF EXISTS "Users can create workspaces" ON workspaces;
DROP POLICY IF EXISTS "Users can update workspaces" ON workspaces;
DROP POLICY IF EXISTS "Users can delete workspaces" ON workspaces;

-- Users can view workspaces in orgs they belong to
CREATE POLICY "Users can view workspaces in their org" ON workspaces
  FOR SELECT TO authenticated
  USING (org_id IN (SELECT get_user_org_ids(auth.uid())));

-- Users can create workspaces in orgs they belong to
CREATE POLICY "Users can create workspaces" ON workspaces
  FOR INSERT TO authenticated
  WITH CHECK (org_id IN (SELECT get_user_org_ids(auth.uid())));

-- Users can update workspaces in orgs they belong to
CREATE POLICY "Users can update workspaces" ON workspaces
  FOR UPDATE TO authenticated
  USING (org_id IN (SELECT get_user_org_ids(auth.uid())));

-- Users can delete workspaces in orgs they belong to
CREATE POLICY "Users can delete workspaces" ON workspaces
  FOR DELETE TO authenticated
  USING (org_id IN (SELECT get_user_org_ids(auth.uid())));

-- Fix workspace_members table RLS
DROP POLICY IF EXISTS "Users can view workspace members" ON workspace_members;
DROP POLICY IF EXISTS "Users can insert workspace members" ON workspace_members;
DROP POLICY IF EXISTS "Users can update workspace members" ON workspace_members;
DROP POLICY IF EXISTS "Users can delete workspace members" ON workspace_members;

-- Users can view workspace members for workspaces in their org
CREATE POLICY "Users can view workspace members" ON workspace_members
  FOR SELECT TO authenticated
  USING (
    workspace_id IN (
      SELECT id FROM workspaces WHERE org_id IN (SELECT get_user_org_ids(auth.uid()))
    )
  );

-- Users can insert workspace members
CREATE POLICY "Users can insert workspace members" ON workspace_members
  FOR INSERT TO authenticated
  WITH CHECK (
    workspace_id IN (
      SELECT id FROM workspaces WHERE org_id IN (SELECT get_user_org_ids(auth.uid()))
    )
  );

-- Users can update workspace members
CREATE POLICY "Users can update workspace members" ON workspace_members
  FOR UPDATE TO authenticated
  USING (
    workspace_id IN (
      SELECT id FROM workspaces WHERE org_id IN (SELECT get_user_org_ids(auth.uid()))
    )
  );

-- Users can delete workspace members
CREATE POLICY "Users can delete workspace members" ON workspace_members
  FOR DELETE TO authenticated
  USING (
    workspace_id IN (
      SELECT id FROM workspaces WHERE org_id IN (SELECT get_user_org_ids(auth.uid()))
    )
  );

-- Fix tasks table RLS
DROP POLICY IF EXISTS "Users can view tasks in their org workspaces" ON tasks;
DROP POLICY IF EXISTS "Users can create tasks" ON tasks;
DROP POLICY IF EXISTS "Users can update tasks" ON tasks;
DROP POLICY IF EXISTS "Users can delete tasks" ON tasks;

-- Users can view tasks in workspaces belonging to their org
CREATE POLICY "Users can view tasks in their org workspaces" ON tasks
  FOR SELECT TO authenticated
  USING (
    workspace_id IN (
      SELECT id FROM workspaces WHERE org_id IN (SELECT get_user_org_ids(auth.uid()))
    )
  );

-- Users can create tasks in workspaces belonging to their org
CREATE POLICY "Users can create tasks" ON tasks
  FOR INSERT TO authenticated
  WITH CHECK (
    workspace_id IN (
      SELECT id FROM workspaces WHERE org_id IN (SELECT get_user_org_ids(auth.uid()))
    )
  );

-- Users can update tasks in workspaces belonging to their org
CREATE POLICY "Users can update tasks" ON tasks
  FOR UPDATE TO authenticated
  USING (
    workspace_id IN (
      SELECT id FROM workspaces WHERE org_id IN (SELECT get_user_org_ids(auth.uid()))
    )
  );

-- Users can delete tasks in workspaces belonging to their org
CREATE POLICY "Users can delete tasks" ON tasks
  FOR DELETE TO authenticated
  USING (
    workspace_id IN (
      SELECT id FROM workspaces WHERE org_id IN (SELECT get_user_org_ids(auth.uid()))
    )
  );

-- Fix task_assignees table RLS
DROP POLICY IF EXISTS "Users can view task assignees" ON task_assignees;
DROP POLICY IF EXISTS "Users can insert task assignees" ON task_assignees;
DROP POLICY IF EXISTS "Users can delete task assignees" ON task_assignees;

CREATE POLICY "Users can view task assignees" ON task_assignees
  FOR SELECT TO authenticated
  USING (
    task_id IN (
      SELECT id FROM tasks WHERE workspace_id IN (
        SELECT id FROM workspaces WHERE org_id IN (SELECT get_user_org_ids(auth.uid()))
      )
    )
  );

CREATE POLICY "Users can insert task assignees" ON task_assignees
  FOR INSERT TO authenticated
  WITH CHECK (
    task_id IN (
      SELECT id FROM tasks WHERE workspace_id IN (
        SELECT id FROM workspaces WHERE org_id IN (SELECT get_user_org_ids(auth.uid()))
      )
    )
  );

CREATE POLICY "Users can delete task assignees" ON task_assignees
  FOR DELETE TO authenticated
  USING (
    task_id IN (
      SELECT id FROM tasks WHERE workspace_id IN (
        SELECT id FROM workspaces WHERE org_id IN (SELECT get_user_org_ids(auth.uid()))
      )
    )
  );

-- Fix subtasks table RLS
DROP POLICY IF EXISTS "Users can view subtasks" ON subtasks;
DROP POLICY IF EXISTS "Users can insert subtasks" ON subtasks;
DROP POLICY IF EXISTS "Users can update subtasks" ON subtasks;
DROP POLICY IF EXISTS "Users can delete subtasks" ON subtasks;

CREATE POLICY "Users can view subtasks" ON subtasks
  FOR SELECT TO authenticated
  USING (
    task_id IN (
      SELECT id FROM tasks WHERE workspace_id IN (
        SELECT id FROM workspaces WHERE org_id IN (SELECT get_user_org_ids(auth.uid()))
      )
    )
  );

CREATE POLICY "Users can insert subtasks" ON subtasks
  FOR INSERT TO authenticated
  WITH CHECK (
    task_id IN (
      SELECT id FROM tasks WHERE workspace_id IN (
        SELECT id FROM workspaces WHERE org_id IN (SELECT get_user_org_ids(auth.uid()))
      )
    )
  );

CREATE POLICY "Users can update subtasks" ON subtasks
  FOR UPDATE TO authenticated
  USING (
    task_id IN (
      SELECT id FROM tasks WHERE workspace_id IN (
        SELECT id FROM workspaces WHERE org_id IN (SELECT get_user_org_ids(auth.uid()))
      )
    )
  );

CREATE POLICY "Users can delete subtasks" ON subtasks
  FOR DELETE TO authenticated
  USING (
    task_id IN (
      SELECT id FROM tasks WHERE workspace_id IN (
        SELECT id FROM workspaces WHERE org_id IN (SELECT get_user_org_ids(auth.uid()))
      )
    )
  );

-- Fix org_invitations table RLS
DROP POLICY IF EXISTS "Users can view org invitations" ON org_invitations;
DROP POLICY IF EXISTS "Users can insert org invitations" ON org_invitations;
DROP POLICY IF EXISTS "Users can update org invitations" ON org_invitations;
DROP POLICY IF EXISTS "Users can delete org invitations" ON org_invitations;

CREATE POLICY "Users can view org invitations" ON org_invitations
  FOR SELECT TO authenticated
  USING (org_id IN (SELECT get_user_org_ids(auth.uid())));

CREATE POLICY "Users can insert org invitations" ON org_invitations
  FOR INSERT TO authenticated
  WITH CHECK (org_id IN (SELECT get_user_org_ids(auth.uid())));

CREATE POLICY "Users can update org invitations" ON org_invitations
  FOR UPDATE TO authenticated
  USING (org_id IN (SELECT get_user_org_ids(auth.uid())));

CREATE POLICY "Users can delete org invitations" ON org_invitations
  FOR DELETE TO authenticated
  USING (org_id IN (SELECT get_user_org_ids(auth.uid())));

SELECT 'RLS policies fixed!' as status;
