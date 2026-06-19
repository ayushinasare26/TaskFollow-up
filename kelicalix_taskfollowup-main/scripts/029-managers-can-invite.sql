-- Add managers_can_invite column to org_settings
-- When true, managers can send email invitations to add new members to the organization
ALTER TABLE org_settings ADD COLUMN IF NOT EXISTS managers_can_invite BOOLEAN DEFAULT false;
