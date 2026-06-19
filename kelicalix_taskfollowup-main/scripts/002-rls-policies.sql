-- Row Level Security Policies for TaskFollowUp MVP
-- This file contains all RLS policies for secure data access

-- Enable RLS on all tables
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_assignees ENABLE ROW LEVEL SECURITY;
ALTER TABLE subtasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE meeting_attendees ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

-- User Profiles Policies
CREATE POLICY "Users can read all profiles" ON user_profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON user_profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON user_profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Workspaces Policies
CREATE POLICY "Users can read workspaces they are members of" ON workspaces FOR SELECT 
USING (
    id IN (
        SELECT workspace_id FROM workspace_members 
        WHERE user_id = auth.uid()
    ) OR 
    -- Directors and HODs can see all workspaces
    auth.uid() IN (
        SELECT id FROM user_profiles 
        WHERE role IN ('director', 'hod')
    )
);

CREATE POLICY "Users can create workspaces" ON workspaces FOR INSERT 
WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Workspace admins can update workspaces" ON workspaces FOR UPDATE 
USING (
    id IN (
        SELECT workspace_id FROM workspace_members 
        WHERE user_id = auth.uid() AND role = 'admin'
    ) OR
    -- Directors can update any workspace
    auth.uid() IN (
        SELECT id FROM user_profiles 
        WHERE role = 'director'
    )
);

-- Workspace Members Policies
CREATE POLICY "Users can read workspace members for their workspaces" ON workspace_members FOR SELECT 
USING (
    workspace_id IN (
        SELECT workspace_id FROM workspace_members 
        WHERE user_id = auth.uid()
    ) OR
    -- Directors and HODs can see all members
    auth.uid() IN (
        SELECT id FROM user_profiles 
        WHERE role IN ('director', 'hod')
    )
);

CREATE POLICY "Workspace admins can manage members" ON workspace_members FOR ALL 
USING (
    workspace_id IN (
        SELECT workspace_id FROM workspace_members 
        WHERE user_id = auth.uid() AND role = 'admin'
    ) OR
    -- Directors can manage any workspace members
    auth.uid() IN (
        SELECT id FROM user_profiles 
        WHERE role = 'director'
    )
);

-- Tasks Policies with Role-Based Access
CREATE POLICY "Users can read tasks based on role and membership" ON tasks FOR SELECT 
USING (
    -- Directors can see all tasks
    auth.uid() IN (
        SELECT id FROM user_profiles WHERE role = 'director'
    ) OR
    -- HODs can see tasks in their department workspaces
    (
        auth.uid() IN (
            SELECT id FROM user_profiles WHERE role = 'hod'
        ) AND
        workspace_id IN (
            SELECT w.id FROM workspaces w
            JOIN workspace_members wm ON w.id = wm.workspace_id
            WHERE wm.user_id = auth.uid()
        )
    ) OR
    -- Users can see tasks in workspaces they are members of
    workspace_id IN (
        SELECT workspace_id FROM workspace_members 
        WHERE user_id = auth.uid()
    ) OR
    -- Users can see tasks they are assigned to
    id IN (
        SELECT task_id FROM task_assignees 
        WHERE user_id = auth.uid()
    ) OR
    -- Users can see tasks they created
    created_by = auth.uid()
);

CREATE POLICY "Users can create tasks in their workspaces" ON tasks FOR INSERT 
WITH CHECK (
    workspace_id IN (
        SELECT workspace_id FROM workspace_members 
        WHERE user_id = auth.uid()
    ) AND
    auth.uid() = created_by
);

CREATE POLICY "Users can update tasks based on role and permissions" ON tasks FOR UPDATE 
USING (
    -- Directors can update any task
    auth.uid() IN (
        SELECT id FROM user_profiles WHERE role = 'director'
    ) OR
    -- HODs can update tasks in their workspaces
    (
        auth.uid() IN (
            SELECT id FROM user_profiles WHERE role = 'hod'
        ) AND
        workspace_id IN (
            SELECT workspace_id FROM workspace_members 
            WHERE user_id = auth.uid() AND role IN ('admin', 'moderator')
        )
    ) OR
    -- Task creators can update their tasks
    created_by = auth.uid() OR
    -- Task assignees can update task status and progress
    id IN (
        SELECT task_id FROM task_assignees 
        WHERE user_id = auth.uid()
    )
);

-- Task Assignees Policies
CREATE POLICY "Users can read task assignees for accessible tasks" ON task_assignees FOR SELECT 
USING (
    task_id IN (
        SELECT id FROM tasks -- This will use the tasks RLS policy
    )
);

CREATE POLICY "Users can manage task assignees for tasks they can manage" ON task_assignees FOR ALL 
USING (
    task_id IN (
        SELECT id FROM tasks 
        WHERE created_by = auth.uid() OR
        auth.uid() IN (
            SELECT id FROM user_profiles WHERE role IN ('director', 'hod')
        )
    )
);

-- Subtasks Policies
CREATE POLICY "Users can read subtasks for accessible tasks" ON subtasks FOR SELECT 
USING (
    task_id IN (
        SELECT id FROM tasks -- This will use the tasks RLS policy
    )
);

CREATE POLICY "Users can manage subtasks for accessible tasks" ON subtasks FOR ALL 
USING (
    task_id IN (
        SELECT id FROM tasks 
        WHERE created_by = auth.uid() OR
        id IN (
            SELECT task_id FROM task_assignees 
            WHERE user_id = auth.uid()
        ) OR
        auth.uid() IN (
            SELECT id FROM user_profiles WHERE role IN ('director', 'hod')
        )
    )
);

-- Meetings Policies
CREATE POLICY "Users can read meetings for their workspaces" ON meetings FOR SELECT 
USING (
    workspace_id IN (
        SELECT workspace_id FROM workspace_members 
        WHERE user_id = auth.uid()
    ) OR
    id IN (
        SELECT meeting_id FROM meeting_attendees 
        WHERE user_id = auth.uid()
    ) OR
    auth.uid() IN (
        SELECT id FROM user_profiles WHERE role IN ('director', 'hod')
    )
);

CREATE POLICY "Users can create meetings in their workspaces" ON meetings FOR INSERT 
WITH CHECK (
    workspace_id IN (
        SELECT workspace_id FROM workspace_members 
        WHERE user_id = auth.uid()
    ) AND
    auth.uid() = created_by
);

CREATE POLICY "Meeting creators and admins can update meetings" ON meetings FOR UPDATE 
USING (
    created_by = auth.uid() OR
    auth.uid() IN (
        SELECT id FROM user_profiles WHERE role IN ('director', 'hod')
    )
);

-- Meeting Attendees Policies
CREATE POLICY "Users can read meeting attendees for accessible meetings" ON meeting_attendees FOR SELECT 
USING (
    meeting_id IN (
        SELECT id FROM meetings -- This will use the meetings RLS policy
    )
);

CREATE POLICY "Users can manage their own meeting attendance" ON meeting_attendees FOR ALL 
USING (
    user_id = auth.uid() OR
    meeting_id IN (
        SELECT id FROM meetings WHERE created_by = auth.uid()
    ) OR
    auth.uid() IN (
        SELECT id FROM user_profiles WHERE role IN ('director', 'hod')
    )
);

-- Comments Policies
CREATE POLICY "Users can read comments for accessible content" ON comments FOR SELECT 
USING (
    (task_id IS NOT NULL AND task_id IN (SELECT id FROM tasks)) OR
    (subtask_id IS NOT NULL AND subtask_id IN (SELECT id FROM subtasks)) OR
    (meeting_id IS NOT NULL AND meeting_id IN (SELECT id FROM meetings))
);

CREATE POLICY "Users can create comments on accessible content" ON comments FOR INSERT 
WITH CHECK (
    auth.uid() = created_by AND (
        (task_id IS NOT NULL AND task_id IN (SELECT id FROM tasks)) OR
        (subtask_id IS NOT NULL AND subtask_id IN (SELECT id FROM subtasks)) OR
        (meeting_id IS NOT NULL AND meeting_id IN (SELECT id FROM meetings))
    )
);

CREATE POLICY "Users can update their own comments" ON comments FOR UPDATE 
USING (created_by = auth.uid());

-- Attachments Policies
CREATE POLICY "Users can read attachments for accessible content" ON attachments FOR SELECT 
USING (
    (task_id IS NOT NULL AND task_id IN (SELECT id FROM tasks)) OR
    (subtask_id IS NOT NULL AND subtask_id IN (SELECT id FROM subtasks)) OR
    (comment_id IS NOT NULL AND comment_id IN (SELECT id FROM comments))
);

CREATE POLICY "Users can upload attachments to accessible content" ON attachments FOR INSERT 
WITH CHECK (
    auth.uid() = uploaded_by AND (
        (task_id IS NOT NULL AND task_id IN (SELECT id FROM tasks)) OR
        (subtask_id IS NOT NULL AND subtask_id IN (SELECT id FROM subtasks)) OR
        (comment_id IS NOT NULL AND comment_id IN (SELECT id FROM comments))
    )
);

-- Notifications Policies
CREATE POLICY "Users can read their own notifications" ON notifications FOR SELECT 
USING (user_id = auth.uid());

CREATE POLICY "System can create notifications" ON notifications FOR INSERT 
WITH CHECK (true); -- This will be handled by service role

CREATE POLICY "Users can update their own notifications" ON notifications FOR UPDATE 
USING (user_id = auth.uid());

-- Activity Logs Policies
CREATE POLICY "Directors can read all activity logs" ON activity_logs FOR SELECT 
USING (
    auth.uid() IN (
        SELECT id FROM user_profiles WHERE role = 'director'
    )
);

CREATE POLICY "HODs can read activity logs for their workspaces" ON activity_logs FOR SELECT 
USING (
    auth.uid() IN (
        SELECT id FROM user_profiles WHERE role = 'hod'
    ) AND
    workspace_id IN (
        SELECT workspace_id FROM workspace_members 
        WHERE user_id = auth.uid()
    )
);

CREATE POLICY "System can create activity logs" ON activity_logs FOR INSERT 
WITH CHECK (true); -- This will be handled by service role
