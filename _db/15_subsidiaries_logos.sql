-- Create subsidiaries table for logo management
CREATE TABLE IF NOT EXISTS subsidiaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL UNIQUE,
    logo_url TEXT,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create trigger to update updated_at
CREATE OR REPLACE FUNCTION update_subsidiaries_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_subsidiaries_updated_at
    BEFORE UPDATE ON subsidiaries
    FOR EACH ROW
    EXECUTE FUNCTION update_subsidiaries_updated_at();

-- Insert some sample subsidiaries with logos
INSERT INTO subsidiaries (name, logo_url, description) VALUES
    ('HQ', 'https://example.com/logos/hq-logo.png', 'Headquarters'),
    ('SOFT SOFIMED', 'https://example.com/logos/soft-sofimed-logo.png', 'Software Development Division'),
    ('IT', 'https://example.com/logos/it-logo.png', 'Information Technology Division'),
    ('HR', 'https://example.com/logos/hr-logo.png', 'Human Resources Division')
ON CONFLICT (name) DO NOTHING;

-- Add logo_url column to existing profiles table if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'logo_url') THEN
        ALTER TABLE profiles ADD COLUMN logo_url TEXT;
    END IF;
END $$;

-- Update profiles to reference subsidiaries
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS subsidiary_id UUID REFERENCES subsidiaries(id);

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_subsidiaries_name ON subsidiaries(name);
CREATE INDEX IF NOT EXISTS idx_profiles_subsidiary_id ON profiles(subsidiary_id); 