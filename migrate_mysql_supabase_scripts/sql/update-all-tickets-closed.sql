-- ===================================================================
-- UPDATE ALL TICKETS TO CLOSED STATUS
-- ===================================================================
-- This SQL script updates all tickets in the database to "closed" status
-- and updates the updated_at timestamp.

-- Show current status distribution before update
SELECT 
  status, 
  COUNT(*) as count,
  ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER(), 2) as percentage
FROM tickets 
GROUP BY status 
ORDER BY count DESC;

-- Update all tickets to closed status
UPDATE tickets 
SET 
  status = 'closed',
  updated_at = NOW()
WHERE status != 'closed';

-- Show results
SELECT 
  COUNT(*) as total_tickets_updated
FROM tickets 
WHERE status = 'closed';

-- Show new status distribution
SELECT 
  status, 
  COUNT(*) as count,
  ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER(), 2) as percentage
FROM tickets 
GROUP BY status 
ORDER BY count DESC;

-- Show sample of updated tickets
SELECT 
  ticket_number,
  title,
  status,
  updated_at
FROM tickets 
WHERE status = 'closed'
ORDER BY updated_at DESC
LIMIT 10;
