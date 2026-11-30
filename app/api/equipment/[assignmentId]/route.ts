import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ assignmentId: string }> }
) {
  try {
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

    // Sanitize the data for public access
    const publicData = {
      id: assignment.id,
      assignment_number: assignment.assignment_number,
      equipment: {
        model: stockModel.model,
        model_number: stockModel.model_number,
        brand: stockModel.brand,
        category_name: stockCategory.name,
        category_icon: stockCategory.icon,
        serial_number: assignment.serial_number,
        imei_1: assignment.imei_1,
        imei_2: assignment.imei_2,
        ip_address: assignment.ip_address,
        condition: assignment.condition,
        status: assignment.status,
        characteristics: stockModel.characteristics,
        specifications: stockModel.specifications
      },
      user: {
        full_name: profile.full_name,
        email: profile.email,
        role: profile.role,
        department: assignment.department,
        subsidiary: assignment.subsidiary
      },
      assignment: {
        assigned_date: assignment.assigned_date,
        returned_date: assignment.returned_date,
        notes: assignment.notes
      },
      metadata: {
        created_at: assignment.created_at,
        updated_at: assignment.updated_at,
        access_date: new Date().toISOString()
      }
    }

    // Log the access (optional - for analytics)
    try {
      await supabaseAdmin
        .from('equipment_access_logs')
        .insert({
          assignment_id: assignmentId,
          access_date: new Date().toISOString(),
          user_agent: request.headers.get('user-agent') || 'Unknown',
          ip_address: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'Unknown'
        })
    } catch (logError) {
      // Don't fail the request if logging fails
      console.error('Error logging access:', logError)
    }

    return NextResponse.json(publicData)

  } catch (error) {
    console.error('Error in equipment API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
