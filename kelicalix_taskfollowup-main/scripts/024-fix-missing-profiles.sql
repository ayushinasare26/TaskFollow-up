-- Fix missing user_profiles for org_members
-- Run this in Supabase SQL Editor to create profiles for users who joined via invitation
-- but don't have a user_profiles entry yet

BEGIN;

-- Create profiles for org_members who don't have one
INSERT INTO public.user_profiles (id, email, username, full_name)
SELECT 
  om.user_id,
  au.email,
  COALESCE(SPLIT_PART(au.email, '@', 1), 'user'),
  COALESCE(au.raw_user_meta_data->>'full_name', SPLIT_PART(au.email, '@', 1), 'User')
FROM public.org_members om
JOIN auth.users au ON au.id = om.user_id
LEFT JOIN public.user_profiles up ON up.id = om.user_id
WHERE up.id IS NULL
ON CONFLICT (id) DO NOTHING;

-- Verify the fix
SELECT 
  om.user_id,
  om.role,
  up.full_name,
  up.email
FROM public.org_members om
LEFT JOIN public.user_profiles up ON up.id = om.user_id;

COMMIT;
