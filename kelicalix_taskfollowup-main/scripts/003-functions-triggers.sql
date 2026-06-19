-- Database Functions and Triggers for TaskFollowUp MVP
-- This file contains all database functions, triggers, and stored procedures

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create updated_at triggers for all tables
CREATE TRIGGER update_user_profiles_updated_at 
    BEFORE UPDATE ON user_profiles 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_workspaces_updated_at 
    BEFORE UPDATE ON workspaces 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tasks_updated_at 
    BEFORE UPDATE ON tasks 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subtasks_updated_at 
    BEFORE UPDATE ON subtasks 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_meetings_updated_at 
    BEFORE UPDATE ON meetings 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_comments_updated_at 
    BEFORE UPDATE ON comments 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to calculate task progress based on subtasks
CREATE OR REPLACE FUNCTION calculate_task_progress(task_uuid UUID)
RETURNS INTEGER AS $$
DECLARE
    total_subtasks INTEGER;
    completed_subtasks INTEGER;
    progress_percentage INTEGER;
BEGIN
    -- Count total subtasks
    SELECT COUNT(*) INTO total_subtasks
    FROM subtasks
    WHERE task_id = task_uuid;
    
    -- If no subtasks, return current progress
    IF total_subtasks = 0 THEN
        SELECT progress INTO progress_percentage
        FROM tasks
        WHERE id = task_uuid;
        RETURN COALESCE(progress_percentage, 0);
    END IF;
    
    -- Count completed subtasks
    SELECT COUNT(*) INTO completed_subtasks
    FROM subtasks
    WHERE task_id = task_uuid AND status = 'completed';
    
    -- Calculate percentage
    progress_percentage := ROUND((completed_subtasks::DECIMAL / total_subtasks::DECIMAL) * 100);
    
    RETURN progress_percentage;
END;
$$ LANGUAGE plpgsql;

-- Function to update task progress when subtask status changes
CREATE OR REPLACE FUNCTION update_task_progress_on_subtask_change()
RETURNS TRIGGER AS $$
DECLARE
    new_progress INTEGER;
BEGIN
    -- Calculate new progress
    new_progress := calculate_task_progress(COALESCE(NEW.task_id, OLD.task_id));
    
    -- Update parent task progress
    UPDATE tasks 
    SET progress = new_progress,
        status = CASE 
            WHEN new_progress = 100 THEN 'completed'
            WHEN new_progress > 0 THEN 'in_progress'
            ELSE status
        END
    WHERE id = COALESCE(NEW.task_id, OLD.task_id);
    
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Create trigger for subtask changes
CREATE TRIGGER update_task_progress_on_subtask_change_trigger
    AFTER INSERT OR UPDATE OR DELETE ON subtasks
    FOR EACH ROW EXECUTE FUNCTION update_task_progress_on_subtask_change();

-- Function to create notification
CREATE OR REPLACE FUNCTION create_notification(
    p_title TEXT,
    p_message TEXT,
    p_type TEXT,
    p_user_id UUID,
    p_related_task_id UUID DEFAULT NULL,
    p_related_workspace_id UUID DEFAULT NULL,
    p_related_meeting_id UUID DEFAULT NULL,
    p_related_user_id UUID DEFAULT NULL,
    p_priority TEXT DEFAULT 'normal',
    p_action_url TEXT DEFAULT NULL,
    p_metadata JSONB DEFAULT '{}'
)
RETURNS UUID AS $$
DECLARE
    notification_id UUID;
BEGIN
    INSERT INTO notifications (
        title, message, type, user_id, related_task_id, 
        related_workspace_id, related_meeting_id, related_user_id,
        priority, action_url, metadata
    ) VALUES (
        p_title, p_message, p_type, p_user_id, p_related_task_id,
        p_related_workspace_id, p_related_meeting_id, p_related_user_id,
        p_priority, p_action_url, p_metadata
    ) RETURNING id INTO notification_id;
    
    RETURN notification_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to log activity
CREATE OR REPLACE FUNCTION log_activity(
    p_action TEXT,
    p_entity_type TEXT,
    p_entity_id UUID,
    p_old_values JSONB DEFAULT NULL,
    p_new_values JSONB DEFAULT NULL,
    p_user_id UUID DEFAULT NULL,
    p_workspace_id UUID DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    log_id UUID;
BEGIN
    INSERT INTO activity_logs (
        action, entity_type, entity_id, old_values, new_values,
        user_id, workspace_id
    ) VALUES (
        p_action, p_entity_type, p_entity_id, p_old_values, p_new_values,
        COALESCE(p_user_id, auth.uid()), p_workspace_id
    ) RETURNING id INTO log_id;
    
    RETURN log_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to notify task assignees
CREATE OR REPLACE FUNCTION notify_task_assignees()
RETURNS TRIGGER AS $$
DECLARE
    assignee_record RECORD;
    workspace_name TEXT;
    creator_name TEXT;
BEGIN
    -- Get workspace and creator names
    SELECT w.name, up.full_name INTO workspace_name, creator_name
    FROM workspaces w, user_profiles up
    WHERE w.id = NEW.workspace_id AND up.id = NEW.created_by;
    
    -- Notify all assignees
    FOR assignee_record IN 
        SELECT ta.user_id, up.full_name
        FROM task_assignees ta
        JOIN user_profiles up ON ta.user_id = up.id
        WHERE ta.task_id = NEW.id
    LOOP
        -- Skip notification to task creator
        IF assignee_record.user_id != NEW.created_by THEN
            PERFORM create_notification(
                'New Task Assignment',
                format('You have been assigned to task "%s" in workspace "%s" by %s', 
                       NEW.title, workspace_name, creator_name),
                'task_assigned',
                assignee_record.user_id,
                NEW.id,
                NEW.workspace_id,
                NULL,
                NEW.created_by,
                'normal',
                format('/workspace/%s', NEW.workspace_id)
            );
        END IF;
    END LOOP;
    
    -- Log activity
    PERFORM log_activity(
        'task_created',
        'task',
        NEW.id,
        NULL,
        to_jsonb(NEW),
        NEW.created_by,
        NEW.workspace_id
    );
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for task assignment notifications
CREATE TRIGGER notify_task_assignees_trigger
    AFTER INSERT ON tasks
    FOR EACH ROW EXECUTE FUNCTION notify_task_assignees();

-- Function to handle task status changes
CREATE OR REPLACE FUNCTION handle_task_status_change()
RETURNS TRIGGER AS $$
DECLARE
    assignee_record RECORD;
    workspace_name TEXT;
    updater_name TEXT;
BEGIN
    -- Only proceed if status actually changed
    IF OLD.status = NEW.status THEN
        RETURN NEW;
    END IF;
    
    -- Set completed_at timestamp
    IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
        NEW.completed_at = NOW();
        NEW.progress = 100;
    ELSIF NEW.status != 'completed' AND OLD.status = 'completed' THEN
        NEW.completed_at = NULL;
    END IF;
    
    -- Get workspace and updater names
    SELECT w.name, up.full_name INTO workspace_name, updater_name
    FROM workspaces w, user_profiles up
    WHERE w.id = NEW.workspace_id AND up.id = auth.uid();
    
    -- Notify relevant users about status change
    FOR assignee_record IN 
        SELECT DISTINCT ta.user_id
        FROM task_assignees ta
        WHERE ta.task_id = NEW.id
        UNION
        SELECT NEW.created_by
    LOOP
        -- Skip notification to the person who made the change
        IF assignee_record.user_id != auth.uid() THEN
            PERFORM create_notification(
                'Task Status Updated',
                format('Task "%s" status changed from %s to %s by %s', 
                       NEW.title, OLD.status, NEW.status, updater_name),
                'task_updated',
                assignee_record.user_id,
                NEW.id,
                NEW.workspace_id,
                NULL,
                auth.uid(),
                'normal',
                format('/workspace/%s', NEW.workspace_id)
            );
        END IF;
    END LOOP;
    
    -- Log activity
    PERFORM log_activity(
        'task_status_changed',
        'task',
        NEW.id,
        jsonb_build_object('status', OLD.status),
        jsonb_build_object('status', NEW.status),
        auth.uid(),
        NEW.workspace_id
    );
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for task status changes
CREATE TRIGGER handle_task_status_change_trigger
    BEFORE UPDATE ON tasks
    FOR EACH ROW EXECUTE FUNCTION handle_task_status_change();

-- Function to handle new comments
CREATE OR REPLACE FUNCTION handle_new_comment()
RETURNS TRIGGER AS $$
DECLARE
    mentioned_user_id UUID;
    task_title TEXT;
    workspace_id UUID;
    commenter_name TEXT;
BEGIN
    -- Get task details and commenter name
    IF NEW.task_id IS NOT NULL THEN
        SELECT t.title, t.workspace_id INTO task_title, workspace_id
        FROM tasks t WHERE t.id = NEW.task_id;
    ELSIF NEW.subtask_id IS NOT NULL THEN
        SELECT t.title, t.workspace_id INTO task_title, workspace_id
        FROM tasks t
        JOIN subtasks s ON t.id = s.task_id
        WHERE s.id = NEW.subtask_id;
    END IF;
    
    SELECT full_name INTO commenter_name
    FROM user_profiles WHERE id = NEW.created_by;
    
    -- Handle mentions
    IF array_length(NEW.mentions, 1) > 0 THEN
        FOREACH mentioned_user_id IN ARRAY NEW.mentions
        LOOP
            PERFORM create_notification(
                'You were mentioned',
                format('%s mentioned you in a comment on "%s"', commenter_name, task_title),
                'mention',
                mentioned_user_id,
                NEW.task_id,
                workspace_id,
                NULL,
                NEW.created_by,
                'normal',
                format('/workspace/%s', workspace_id)
            );
        END LOOP;
    END IF;
    
    -- Notify task assignees about new comment (excluding commenter and mentioned users)
    IF NEW.task_id IS NOT NULL THEN
        INSERT INTO notifications (title, message, type, user_id, related_task_id, related_workspace_id, related_user_id)
        SELECT 
            'New Comment',
            format('%s commented on task "%s"', commenter_name, task_title),
            'comment_added',
            ta.user_id,
            NEW.task_id,
            workspace_id,
            NEW.created_by
        FROM task_assignees ta
        WHERE ta.task_id = NEW.task_id 
        AND ta.user_id != NEW.created_by
        AND NOT (ta.user_id = ANY(COALESCE(NEW.mentions, '{}')));
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for new comments
CREATE TRIGGER handle_new_comment_trigger
    AFTER INSERT ON comments
    FOR EACH ROW EXECUTE FUNCTION handle_new_comment();

-- Function to get user permissions for a workspace
CREATE OR REPLACE FUNCTION get_user_workspace_permissions(p_user_id UUID, p_workspace_id UUID)
RETURNS JSONB AS $$
DECLARE
    user_role TEXT;
    workspace_role TEXT;
    permissions JSONB;
BEGIN
    -- Get user's global role
    SELECT role INTO user_role
    FROM user_profiles
    WHERE id = p_user_id;
    
    -- Get user's workspace role
    SELECT role INTO workspace_role
    FROM workspace_members
    WHERE user_id = p_user_id AND workspace_id = p_workspace_id;
    
    -- Build permissions based on roles
    permissions := jsonb_build_object(
        'can_read', true,
        'can_create_tasks', false,
        'can_edit_tasks', false,
        'can_delete_tasks', false,
        'can_manage_members', false,
        'can_manage_workspace', false
    );
    
    -- Apply global role permissions
    IF user_role = 'director' THEN
        permissions := jsonb_build_object(
            'can_read', true,
            'can_create_tasks', true,
            'can_edit_tasks', true,
            'can_delete_tasks', true,
            'can_manage_members', true,
            'can_manage_workspace', true
        );
    ELSIF user_role = 'hod' THEN
        permissions := jsonb_build_object(
            'can_read', true,
            'can_create_tasks', true,
            'can_edit_tasks', true,
            'can_delete_tasks', true,
            'can_manage_members', true,
            'can_manage_workspace', false
        );
    ELSIF user_role IN ('teacher', 'faculty') THEN
        permissions := jsonb_build_object(
            'can_read', true,
            'can_create_tasks', true,
            'can_edit_tasks', true,
            'can_delete_tasks', false,
            'can_manage_members', false,
            'can_manage_workspace', false
        );
    END IF;
    
    -- Override with workspace-specific permissions
    IF workspace_role = 'admin' THEN
        permissions := permissions || jsonb_build_object(
            'can_manage_members', true,
            'can_manage_workspace', true
        );
    ELSIF workspace_role = 'moderator' THEN
        permissions := permissions || jsonb_build_object(
            'can_create_tasks', true,
            'can_edit_tasks', true
        );
    END IF;
    
    RETURN permissions;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to search tasks with full-text search
CREATE OR REPLACE FUNCTION search_tasks(
    p_user_id UUID,
    p_query TEXT,
    p_workspace_id UUID DEFAULT NULL,
    p_status TEXT DEFAULT NULL,
    p_priority TEXT DEFAULT NULL,
    p_limit INTEGER DEFAULT 50
)
RETURNS TABLE (
    id UUID,
    title TEXT,
    description TEXT,
    status TEXT,
    priority TEXT,
    due_date TIMESTAMP WITH TIME ZONE,
    workspace_id UUID,
    workspace_name TEXT,
    created_by UUID,
    creator_name TEXT,
    rank REAL
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        t.id,
        t.title,
        t.description,
        t.status,
        t.priority,
        t.due_date,
        t.workspace_id,
        w.name as workspace_name,
        t.created_by,
        up.full_name as creator_name,
        ts_rank(
            to_tsvector('english', t.title || ' ' || COALESCE(t.description, '')),
            plainto_tsquery('english', p_query)
        ) as rank
    FROM tasks t
    JOIN workspaces w ON t.workspace_id = w.id
    JOIN user_profiles up ON t.created_by = up.id
    WHERE 
        -- Apply RLS-like filtering
        (
            -- User can see tasks in workspaces they are members of
            t.workspace_id IN (
                SELECT workspace_id FROM workspace_members 
                WHERE user_id = p_user_id
            ) OR
            -- User can see tasks they are assigned to
            t.id IN (
                SELECT task_id FROM task_assignees 
                WHERE user_id = p_user_id
            ) OR
            -- User can see tasks they created
            t.created_by = p_user_id OR
            -- Directors and HODs can see all tasks
            p_user_id IN (
                SELECT id FROM user_profiles 
                WHERE role IN ('director', 'hod')
            )
        )
        -- Text search
        AND (
            to_tsvector('english', t.title || ' ' || COALESCE(t.description, '')) 
            @@ plainto_tsquery('english', p_query)
        )
        -- Optional filters
        AND (p_workspace_id IS NULL OR t.workspace_id = p_workspace_id)
        AND (p_status IS NULL OR t.status = p_status)
        AND (p_priority IS NULL OR t.priority = p_priority)
    ORDER BY rank DESC, t.updated_at DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get dashboard analytics
CREATE OR REPLACE FUNCTION get_dashboard_analytics(p_user_id UUID, p_workspace_id UUID DEFAULT NULL)
RETURNS JSONB AS $$
DECLARE
    result JSONB;
    total_tasks INTEGER;
    completed_tasks INTEGER;
    in_progress_tasks INTEGER;
    overdue_tasks INTEGER;
    upcoming_deadlines INTEGER;
BEGIN
    -- Get task counts
    SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status = 'completed') as completed,
        COUNT(*) FILTER (WHERE status = 'in_progress') as in_progress,
        COUNT(*) FILTER (WHERE due_date < NOW() AND status != 'completed') as overdue,
        COUNT(*) FILTER (WHERE due_date BETWEEN NOW() AND NOW() + INTERVAL '7 days' AND status != 'completed') as upcoming
    INTO total_tasks, completed_tasks, in_progress_tasks, overdue_tasks, upcoming_deadlines
    FROM tasks t
    WHERE 
        (p_workspace_id IS NULL OR t.workspace_id = p_workspace_id)
        AND (
            -- Apply same filtering as search function
            t.workspace_id IN (
                SELECT workspace_id FROM workspace_members 
                WHERE user_id = p_user_id
            ) OR
            t.id IN (
                SELECT task_id FROM task_assignees 
                WHERE user_id = p_user_id
            ) OR
            t.created_by = p_user_id OR
            p_user_id IN (
                SELECT id FROM user_profiles 
                WHERE role IN ('director', 'hod')
            )
        );
    
    -- Build result JSON
    result := jsonb_build_object(
        'total_tasks', total_tasks,
        'completed_tasks', completed_tasks,
        'in_progress_tasks', in_progress_tasks,
        'todo_tasks', total_tasks - completed_tasks - in_progress_tasks,
        'overdue_tasks', overdue_tasks,
        'upcoming_deadlines', upcoming_deadlines,
        'completion_rate', 
        CASE 
            WHEN total_tasks > 0 THEN ROUND((completed_tasks::DECIMAL / total_tasks::DECIMAL) * 100, 2)
            ELSE 0
        END
    );
    
    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
