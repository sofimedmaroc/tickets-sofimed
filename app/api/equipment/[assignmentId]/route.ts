import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { getCurrentUserProfile } from '@/app/dashboard/_actions'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ assignmentId: string }> }
) {
  try {
    const currentProfile = await getCurrentUserProfile()
    const canViewSensitiveDetails = currentProfile?.is_active === true &&
      ['admin', 'manager'].includes(currentProfile.role)

    const { assignmentId } = await params

    if (!assignmentId) {
      return NextResponse.json({ error: 'Assignment ID is required' }, { status: 400 })
    }

    // Fetch assignment details with joined data
    const { data: assignment, error } = await supabaseAdmin
      .from('stock_assignments')
      .select(`
        id,
        assignment_number,
        serial_number,
        imei_1,
        imei_2,
        ip_address,
        condition,
        status,
        assigned_date,
        returned_date,
        notes,
        department,
        subsidiary,
        created_at,
        updated_at,
        stock_models!inner(
          model,
          model_number,
          brand,
          characteristics,
          specifications,
          stock_categories!inner(
            name,
            icon
          )
        ),
        profiles!stock_assignments_user_id_fkey(
          full_name,
          email,
          role
        )
      `)
      .eq('id', assignmentId)
      .is('deleted_at', null)
      .single()

    if (error) {
      console.error('Error fetching assignment:', error)
      return NextResponse.json({ error: 'Assignment not found' }, { status: 404 })
    }

    if (!assignment) {
      return NextResponse.json({ error: 'Assignment not found' }, { status: 404 })
    }

    const stockModel = assignment.stock_models[0]
    const stockCategory = stockModel?.stock_categories[0]
    const profile = assignment.profiles[0]

    if (!stockModel || !stockCategory || !profile) {
      console.error('Assignment is missing joined equipment or user data:', assignmentId)
      return NextResponse.json({ error: 'Assignment details not found' }, { status: 404 })
    }

    const maskSerial = (serial: string | null) => {
      if (!serial) return null
      const suffix = serial.slice(-4)
      return `${'*'.repeat(Math.max(0, serial.length - suffix.length))}${suffix}`
    }

    const publicData = {
      id: assignment.id,
      assignment_number: assignment.assignment_number,
      access_level: canViewSensitiveDetails ? 'internal' : 'public',
      equipment: {
        model: stockModel.model,
        model_number: stockModel.model_number,
        brand: stockModel.brand,
        category_name: stockCategory.name,
        category_icon: stockCategory.icon,
        serial_number: canViewSensitiveDetails ? assignment.serial_number : maskSerial(assignment.serial_number),
        imei_1: canViewSensitiveDetails ? assignment.imei_1 : null,
        imei_2: canViewSensitiveDetails ? assignment.imei_2 : null,
        ip_address: canViewSensitiveDetails ? assignment.ip_address : null,
        condition: assignment.condition,
        status: assignment.status,
        characteristics: canViewSensitiveDetails ? stockModel.characteristics : null,
        specifications: canViewSensitiveDetails ? stockModel.specifications : null
      },
      user: canViewSensitiveDetails ? {
        full_name: profile.full_name,
        email: profile.email,
        role: profile.role,
        department: assignment.department,
        subsidiary: assignment.subsidiary
      } : null,
      assignment: {
        assigned_date: assignment.assigned_date,
        returned_date: assignment.returned_date,
        notes: canViewSensitiveDetails ? assignment.notes : null
      },
      metadata: {
        created_at: assignment.created_at,
        updated_at: assignment.updated_at,
        access_date: new Date().toISOString()
      }
    }

    return NextResponse.json(publicData)

  } catch (error) {
    console.error('Error in equipment API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
