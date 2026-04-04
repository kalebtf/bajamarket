import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { normalizeCity } from '@/lib/utils/geo'
import { STATE_CITIES } from '@/lib/constants'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const query = searchParams.get('q')
    const state = searchParams.get('state')

    if (!query || query.length < 2) {
      // Return predefined cities for the selected state
      if (state && STATE_CITIES[state]) {
        return NextResponse.json({ 
          suggestions: STATE_CITIES[state].slice(0, 5)
        })
      }
      return NextResponse.json({ suggestions: [] })
    }

    // Normalize the search query
    const normalizedQuery = normalizeCity(query)

    // Create server-side Supabase client
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Strategy: Combine predefined cities + existing cities from DB
    let suggestions: string[] = []

    // 1. First, check predefined cities for the state
    if (state && STATE_CITIES[state]) {
      const matchingPredefined = STATE_CITIES[state].filter(city => 
        city.includes(normalizedQuery)
      )
      suggestions.push(...matchingPredefined)
    }

    // 2. Fetch existing cities from listings table
    const { data: listingCities, error: listingsError } = await supabase
      .from('listings')
      .select('city')
      .not('city', 'is', null)
      .limit(100)

    if (!listingsError && listingCities) {
      const uniqueCities = new Set<string>()
      listingCities.forEach((row: any) => {
        if (row.city) {
          const normalized = normalizeCity(row.city)
          if (normalized.includes(normalizedQuery)) {
            uniqueCities.add(normalized)
          }
        }
      })
      
      // Add DB cities that aren't already in suggestions
      uniqueCities.forEach(city => {
        if (!suggestions.includes(city)) {
          suggestions.push(city)
        }
      })
    }

    // 3. Fetch existing cities from users table
    const { data: userCities, error: usersError } = await supabase
      .from('users')
      .select('city')
      .not('city', 'is', null)
      .limit(100)

    if (!usersError && userCities) {
      const uniqueCities = new Set<string>()
      userCities.forEach((row: any) => {
        if (row.city) {
          const normalized = normalizeCity(row.city)
          if (normalized.includes(normalizedQuery)) {
            uniqueCities.add(normalized)
          }
        }
      })
      
      // Add DB cities that aren't already in suggestions
      uniqueCities.forEach(city => {
        if (!suggestions.includes(city)) {
          suggestions.push(city)
        }
      })
    }

    // Sort by relevance (exact match first, then startsWith, then contains)
    suggestions.sort((a, b) => {
      const aExact = a === normalizedQuery ? 0 : (a.startsWith(normalizedQuery) ? 1 : 2)
      const bExact = b === normalizedQuery ? 0 : (b.startsWith(normalizedQuery) ? 1 : 2)
      
      if (aExact !== bExact) return aExact - bExact
      return a.localeCompare(b)
    })

    // Return top 5 unique suggestions
    return NextResponse.json({ 
      suggestions: suggestions.slice(0, 5)
    })

  } catch (error: any) {
    console.error('City suggest error:', error)
    return NextResponse.json(
      { error: 'Error al buscar ciudades', suggestions: [] },
      { status: 500 }
    )
  }
}
