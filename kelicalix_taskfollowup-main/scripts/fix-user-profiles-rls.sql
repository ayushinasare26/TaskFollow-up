-- Fix user_profiles RLS to allow users to always read their own profile
-- The current policy blocks users with null college_id from reading their own profile

-- Drop the restrictive college-based policy
DROP POLICY IF EXISTS "Read profiles same college or super" ON user_profiles;

-- Create a more permissive policy that allows:
-- 1. Users to always read their own profile
-- 2. Super devs to read all profiles
-- 3. Users to read profiles in the same college (if college_id is set)
-- 4. Users to read profiles of people in the same organization/workspace
CREATE POLICY "Read profiles permissive" ON user_profiles FOR SELECT USING (
  -- Always allow reading own profile
  id = auth.uid()
  OR
  -- Super dev can read all
  is_super_dev()
  OR
  -- Same college (if both have college_id set)
  (
    college_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM user_profiles up WHERE up.id = auth.uid() AND up.college_id = user_profiles.college_id
    )
  )
  OR
  -- Same workspace members can see each other
  EXISTS (
    SELECT 1 FROM workspace_members wm1
    JOIN workspace_members wm2 ON wm1.workspace_id = wm2.workspace_id
    WHERE wm1.user_id = auth.uid() AND wm2.user_id = user_profiles.id
  )
);
