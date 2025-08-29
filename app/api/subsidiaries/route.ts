import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'

export async function GET(request: NextRequest) {
  try {
    const { data: subsidiaries, error } = await supabaseAdmin
      .from('subsidiaries')
      .select('id, name, image')
      .order('name')

    if (error) {
      console.error('Error fetching subsidiaries:', error)
      return NextResponse.json(
        { error: 'Failed to fetch subsidiaries' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      subsidiaries: subsidiaries || []
    })
  } catch (error) {
    console.error('Exception fetching subsidiaries:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
