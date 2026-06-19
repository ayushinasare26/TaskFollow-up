-- Add is_personal column to workspaces table for personal workspace support
-- Personal workspaces are auto-created for each user when they join an org

ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS is_personal BOOLEAN DEFAULT false;

-- Add a bio column to user_profiles if it doesn't exist (used by settings page)
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS bio TEXT;
