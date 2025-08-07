-- Create storage bucket for reports (this needs to be done in Supabase dashboard)
-- Go to Storage > Create bucket > Name: 'reports' > Public bucket

-- Update system_logs table to include file information
ALTER TABLE system_logs ADD COLUMN IF NOT EXISTS file_url TEXT;
ALTER TABLE system_logs ADD COLUMN IF NOT EXISTS filename TEXT;

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_system_logs_report_type ON system_logs(report_type);
CREATE INDEX IF NOT EXISTS idx_system_logs_user_id ON system_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_system_logs_generated_at ON system_logs(generated_at);

-- Add RLS policies for system_logs if not exists
DO $$
BEGIN
    -- Enable RLS
    ALTER TABLE system_logs ENABLE ROW LEVEL SECURITY;
    
    -- Policy for authenticated users to read their own logs
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'system_logs' 
        AND policyname = 'Users can view their own logs'
    ) THEN
        CREATE POLICY "Users can view their own logs" ON system_logs
        FOR SELECT USING (auth.uid()::text = user_id);
    END IF;
    
    -- Policy for authenticated users to insert logs
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'system_logs' 
        AND policyname = 'Users can insert logs'
    ) THEN
        CREATE POLICY "Users can insert logs" ON system_logs
        FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
    END IF;
    
    -- Policy for admins to view all logs
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'system_logs' 
        AND policyname = 'Admins can view all logs'
    ) THEN
        CREATE POLICY "Admins can view all logs" ON system_logs
        FOR SELECT USING (
            EXISTS (
                SELECT 1 FROM profiles 
                WHERE profiles.id = auth.uid()::text 
                AND profiles.role = 'admin'
            )
        );
    END IF;
END $$; 