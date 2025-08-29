# Stock Assignments Migration Guide

## Overview
This guide covers creating stock assignments from existing stock models that have user assignments. This migration uses data already in Supabase (no MySQL required).

## Data Source
- **Source**: `stock_models` table with `old_user_id` and `specifications` (JSONB)
- **Target**: `stock_assignments` table
- **User Mapping**: Via `profiles.old_id` to `stock_models.old_user_id`

## Stock Models Table Structure
```sql
-- Source: stock_models table
CREATE TABLE stock_models (
  id UUID PRIMARY KEY,
  old_user_id INTEGER, -- Original MySQL user ID
  specifications JSONB, -- Contains serial, IMEI, IP, etc.
  characteristics TEXT, -- May contain condition info
  notes TEXT,
  created_at TIMESTAMP,
  -- ... other fields
);
```

## Stock Assignments Table Structure
```sql
-- Target: stock_assignments table
CREATE TABLE stock_assignments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  assignment_number TEXT UNIQUE NOT NULL, -- Auto-generated (ASG-YYYY-XXX)
  
  -- Assignment Details
  stock_model_id UUID REFERENCES stock_models(id) NOT NULL,
  user_id UUID REFERENCES profiles(id) NOT NULL,
  
  -- Individual Item Details
  serial_number TEXT,
  imei_1 TEXT, -- For phones
  imei_2 TEXT, -- For dual SIM phones
  ip_address INET, -- For computers
  
  -- Status and Condition
  condition TEXT NOT NULL DEFAULT 'good',
  status TEXT NOT NULL DEFAULT 'assigned',
  
  -- Assignment Details
  assigned_date DATE NOT NULL DEFAULT CURRENT_DATE,
  returned_date DATE,
  notes TEXT,
  
  -- Department/Subsidiary (from user profile)
  department TEXT,
  subsidiary TEXT,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);
```

## Column Mapping Table

| Source | Target Column | Type | Required | Notes |
|--------|---------------|------|----------|-------|
| `stock_models.old_user_id` | `user_id` | UUID | Yes | Map via profiles.old_id |
| `stock_models.id` | `stock_model_id` | UUID | Yes | Direct mapping |
| `stock_models.specifications.serial_number` | `serial_number` | TEXT | No | From JSONB specs |
| `stock_models.specifications.imei_1` | `imei_1` | TEXT | No | From JSONB specs |
| `stock_models.specifications.imei_2` | `imei_2` | TEXT | No | From JSONB specs |
| `stock_models.specifications.ip_address` | `ip_address` | INET | No | From JSONB specs |
| `stock_models.specifications.condition` | `condition` | TEXT | Yes | From JSONB specs or characteristics |
| `stock_models.created_at` | `assigned_date` | DATE | Yes | Use creation date as assignment date |
| `profiles.department` | `department` | TEXT | No | From user profile |
| `profiles.subsidiary` | `subsidiary` | TEXT | No | From user profile |
| `stock_models.notes` | `notes` | TEXT | No | Direct mapping |

## Additional Fields
| Field | Value | Notes |
|-------|-------|-------|
| `id` | UUID | Auto-generated |
| `assignment_number` | TEXT | Auto-generated (ASG-YYYY-XXX) |
| `status` | 'assigned' | Default status |
| `returned_date` | null | No returns initially |

## Migration Process

### Step 1: Verify Prerequisites
Ensure you have:
- ✅ `stock_models` table with `old_user_id` populated
- ✅ `profiles` table with `old_id` populated
- ✅ `stock_assignments` table created

### Step 2: Test Migration Setup
```bash
npm run debug-stock-assignments
```

### Step 3: Run Migration
```bash
npm run migrate:stock-assignments
```

## Migration Script Features

### 1. User Mapping Strategy
- Uses `old_user_id` from `stock_models` to find corresponding `profiles.old_id`
- Maps to Supabase UUID for proper foreign key relationships

### 2. Specifications Extraction
- Extracts data from `specifications` JSONB field:
  - `serial_number` for individual item tracking
  - `imei_1` and `imei_2` for phone identification
  - `ip_address` for computer network tracking
  - `condition` for item status

### 3. Condition Detection
- Primary: Uses `specifications.condition` if available
- Fallback: Parses `characteristics` field for condition keywords
- Default: 'good' if no condition found

### 4. Assignment Date Logic
- Uses `stock_models.created_at` as assignment date
- Represents when the item was first assigned to the user

### 5. Department/Subsidiary Mapping
- Inherits from user profile
- Maintains organizational structure

## Testing

### Debug Script Tests:
1. ✅ Supabase connection
2. ✅ stock_assignments table existence
3. ✅ Stock models with user assignments
4. ✅ Profiles with old_id
5. ✅ User mapping functionality
6. ✅ Assignment creation data preparation
7. ✅ Current assignments verification

### Verification
After migration, verify:
1. ✅ All stock models with `old_user_id` have assignments
2. ✅ User relationships are correct
3. ✅ Specifications data is properly extracted
4. ✅ Assignment numbers are auto-generated
5. ✅ Department/subsidiary information is preserved

## Sample Data Flow

### Input (stock_models):
```json
{
  "id": "uuid-1",
  "name": "iPhone 14",
  "old_user_id": 123,
  "specifications": {
    "serial_number": "ABC123456",
    "imei_1": "123456789012345",
    "imei_2": "123456789012346",
    "condition": "excellent"
  },
  "created_at": "2024-01-15T10:00:00Z"
}
```

### Output (stock_assignments):
```json
{
  "id": "uuid-2",
  "assignment_number": "ASG-2024-001",
  "stock_model_id": "uuid-1",
  "user_id": "user-uuid-123",
  "serial_number": "ABC123456",
  "imei_1": "123456789012345",
  "imei_2": "123456789012346",
  "condition": "excellent",
  "status": "assigned",
  "assigned_date": "2024-01-15",
  "department": "IT",
  "subsidiary": "SOFIMED MAROC"
}
```

## Post-Migration Tasks

### 1. Review Assignments
- Verify all assignments are correct
- Check for any missing user mappings
- Review condition assignments

### 2. Update Status
- Mark items as returned if needed
- Update conditions based on current state
- Add notes for special circumstances

### 3. Inventory Management
- Use assignments for inventory tracking
- Monitor assignment durations
- Track item lifecycle

## Troubleshooting

### Common Issues

1. **No User Mapping Found**
   - Check if `profiles.old_id` exists for the `stock_models.old_user_id`
   - Verify user migration was completed successfully

2. **Missing Specifications**
   - Some items may not have detailed specifications
   - Default values will be used (null for optional fields)

3. **Condition Detection Issues**
   - Review `characteristics` field parsing
   - Manually update conditions if needed

### Debug Commands
```bash
# Test setup
npm run debug-stock-assignments

# Run migration
npm run migrate:stock-assignments

# Check specific assignment
# (Query Supabase directly)
```

## Success Metrics

Migration is successful when:
- ✅ All stock models with `old_user_id` have assignments
- ✅ User relationships are correctly mapped
- ✅ Specifications data is properly extracted
- ✅ Assignment numbers are unique and sequential
- ✅ Department/subsidiary information is preserved
- ✅ No data loss or corruption

## Benefits

1. **Individual Item Tracking**: Each assigned item is now tracked separately
2. **User Accountability**: Clear assignment history for each user
3. **Inventory Management**: Better control over equipment distribution
4. **Audit Trail**: Complete history of item assignments
5. **Condition Monitoring**: Track item condition over time
