-- Tickets table to store support tickets
CREATE TABLE tickets (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_number TEXT UNIQUE NOT NULL, -- Auto-generated ticket number (e.g., TKT-2024-001)
  
  -- Ticket details
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  
  -- Priority and status
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'pending', 'resolved', 'closed', 'cancelled')),
  
  -- Category and type
  category TEXT NOT NULL, -- e.g., 'IT Support', 'HR', 'Facilities', 'Finance'
  subcategory TEXT, -- e.g., 'Hardware', 'Software', 'Network'
  ticket_type TEXT NOT NULL DEFAULT 'request' CHECK (ticket_type IN ('request', 'incident', 'problem', 'change')),
  
  -- Relationships
  created_by UUID REFERENCES profiles(id) NOT NULL,
  assigned_to UUID REFERENCES profiles(id),
  department TEXT NOT NULL, -- Department that created the ticket
  subsidiary TEXT NOT NULL, -- Subsidiary that created the ticket
  
  -- Resolution details
  resolution TEXT,
  resolution_notes TEXT,
  
  -- SLA and timing
  due_date TIMESTAMP WITH TIME ZONE,
  resolved_at TIMESTAMP WITH TIME ZONE,
  closed_at TIMESTAMP WITH TIME ZONE,
  
  -- Additional metadata
  tags TEXT[], -- Array of tags for categorization
  attachments JSONB DEFAULT '[]'::jsonb, -- Store file references
  custom_fields JSONB DEFAULT '{}'::jsonb, -- Flexible custom fields
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Indexes for performance
CREATE INDEX idx_tickets_created_by ON tickets(created_by);
CREATE INDEX idx_tickets_assigned_to ON tickets(assigned_to);
CREATE INDEX idx_tickets_status ON tickets(status);
CREATE INDEX idx_tickets_priority ON tickets(priority);
CREATE INDEX idx_tickets_department ON tickets(department);
CREATE INDEX idx_tickets_subsidiary ON tickets(subsidiary);
CREATE INDEX idx_tickets_created_at ON tickets(created_at);
CREATE INDEX idx_tickets_ticket_number ON tickets(ticket_number);

-- Function to generate ticket number
CREATE OR REPLACE FUNCTION generate_ticket_number()
RETURNS TEXT AS $$
DECLARE
  year_part TEXT;
  sequence_num INTEGER;
  ticket_num TEXT;
BEGIN
  year_part := EXTRACT(YEAR FROM NOW())::TEXT;
  
  -- Get the next sequence number for this year
  SELECT COALESCE(MAX(
    CASE 
      WHEN ticket_number ~ ('^TKT-' || year_part || '-\d+$')
      THEN CAST(SPLIT_PART(ticket_number, '-', 3) AS INTEGER)
      ELSE 0
    END
  ), 0) + 1
  INTO sequence_num
  FROM tickets;
  
  ticket_num := 'TKT-' || year_part || '-' || LPAD(sequence_num::TEXT, 4, '0');
  
  RETURN ticket_num;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-generate ticket number
CREATE OR REPLACE FUNCTION set_ticket_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.ticket_number IS NULL OR NEW.ticket_number = '' THEN
    NEW.ticket_number := generate_ticket_number();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_set_ticket_number
  BEFORE INSERT ON tickets
  FOR EACH ROW EXECUTE PROCEDURE set_ticket_number();

-- Update timestamp trigger
CREATE TRIGGER update_tickets_updated_at
  BEFORE UPDATE ON tickets
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column(); 