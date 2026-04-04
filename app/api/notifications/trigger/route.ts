import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    // Get the cron secret from environment
    const cronSecret = process.env.CRON_SECRET || 'dev-secret-key'
    
    // Call the check-unread endpoint internally
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'
    
    console.log('🔄 Manually triggering email notification check...')
    
    const response = await fetch(`${baseUrl}/api/notifications/check-unread`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${cronSecret}`,
      },
    })

    const data = await response.json()

    console.log('📊 Trigger result:', data)

    return NextResponse.json({
      success: true,
      message: 'Email notification check triggered',
      result: data,
    })

  } catch (error: any) {
    console.error('Manual trigger error:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to trigger notification check' },
      { status: 500 }
    )
  }
}
