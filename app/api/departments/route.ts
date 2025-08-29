import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'

export async function GET(request: NextRequest) {
  try {
    const { data: departments, error } = await supabaseAdmin
      .from('departments')
      .select('id, name')
      .order('name')

    if (error) {
      console.error('Error fetching departments:', error)
      return NextResponse.json(
        { error: 'Failed to fetch departments' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      departments: departments || []
    })
  } catch (error) {
    console.error('Exception fetching departments:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
