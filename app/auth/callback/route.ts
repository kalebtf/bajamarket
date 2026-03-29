import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const origin = requestUrl.origin

  if (code) {
    try {
      const supabase = await createClient()
      const { error } = await supabase.auth.exchangeCodeForSession(code)
      
      if (error) {
        console.error('OAuth callback error:', error)
        // Redirect to login with error
        return NextResponse.redirect(`${origin}/auth/login?error=oauth_failed`)
      }
    } catch (error) {
      console.error('OAuth callback exception:', error)
      return NextResponse.redirect(`${origin}/auth/login?error=oauth_failed`)
    }
  }

  // Successful authentication - redirect to home
  return NextResponse.redirect(`${origin}/`)
}
