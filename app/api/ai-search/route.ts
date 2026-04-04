import { NextRequest, NextResponse } from 'next/server'
import OpenAI from 'openai'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  try {
    // Check if OpenAI API key is configured
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { 
          error: 'La búsqueda inteligente no está disponible en este momento. Usa la búsqueda normal.',
          feature_disabled: true 
        },
        { status: 503 }
      )
    }

    // Initialize OpenAI inside the handler (not at build time)
    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    })

    // Create server-side Supabase client
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { query } = await request.json()

    if (!query) {
      return NextResponse.json({ error: 'Query is required' }, { status: 400 })
    }

    // Use OpenAI to extract search parameters from natural language
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `You are a helpful assistant that extracts search parameters from natural language queries for a Mexican marketplace app.
Extract the following from the user's query and return ONLY valid JSON:
- category (one of: electronica, ropa, muebles, vehiculos, hogar, deportes, juguetes, mascotas, bebes, herramientas, inmuebles, servicios, comida, arte, otros)
- minPrice (number or null)
- maxPrice (number or null)
- city (lowercase, no accents, use _ for spaces, or null)
- state (baja_california, baja_california_sur, or null)
- keywords (array of relevant search terms)

Examples:
"busco una tele barata en tijuana" -> {"category": "electronica", "maxPrice": 5000, "city": "tijuana", "state": "baja_california", "keywords": ["television", "tv"]}
"necesito muebles usados" -> {"category": "muebles", "keywords": ["usados"]}
"ropa de marca en menos de 500 pesos" -> {"category": "ropa", "maxPrice": 500, "keywords": ["marca"]}

Return ONLY the JSON object, nothing else.`,
        },
        {
          role: 'user',
          content: query,
        },
      ],
      temperature: 0.3,
    })

    const aiResponse = completion.choices[0]?.message?.content
    if (!aiResponse) {
      throw new Error('No response from AI')
    }

    // Parse the AI response
    let searchParams
    try {
      searchParams = JSON.parse(aiResponse)
    } catch (e) {
      console.error('Failed to parse AI response:', aiResponse)
      throw new Error('Invalid AI response format')
    }

    // Log AI extraction for debugging
    console.log('🔍 User query:', query)
    console.log('🤖 AI extracted:', JSON.stringify(searchParams, null, 2))

    // Helper function to remove accents for better matching
    const removeAccents = (str: string) => {
      return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    }

    // Helper function to build keyword search query
    const buildKeywordQuery = (keywords: string[]) => {
      if (!keywords || keywords.length === 0) return null
      
      const queries: string[] = []
      keywords.forEach((kw: string) => {
        const normalized = removeAccents(kw.toLowerCase())
        queries.push(`title.ilike.%${kw}%`)
        queries.push(`description.ilike.%${kw}%`)
        // Also search without accents
        if (normalized !== kw.toLowerCase()) {
          queries.push(`title.ilike.%${normalized}%`)
          queries.push(`description.ilike.%${normalized}%`)
        }
      })
      return queries.join(',')
    }

    // Fallback search strategy
    let listings: any[] | null = null
    let searchStrategy = ''

    // Strategy 1: Full search with all filters
    try {
      console.log('📍 Strategy 1: Category + Keywords + Filters')
      let dbQuery = supabase
        .from('listings')
        .select(`
          id,
          title,
          price,
          category,
          city,
          state,
          status,
          listing_images(image_url)
        `)
        .eq('status', 'disponible')
        .order('created_at', { ascending: false })
        .limit(10)

      // Apply category filter
      if (searchParams.category) {
        dbQuery = dbQuery.eq('category', searchParams.category)
      }
      // Apply location filters
      if (searchParams.city) {
        dbQuery = dbQuery.eq('city', searchParams.city)
      }
      if (searchParams.state) {
        dbQuery = dbQuery.eq('state', searchParams.state)
      }
      // Apply price filters
      if (searchParams.minPrice) {
        dbQuery = dbQuery.gte('price', searchParams.minPrice)
      }
      if (searchParams.maxPrice) {
        dbQuery = dbQuery.lte('price', searchParams.maxPrice)
      }

      // Apply keyword search
      if (searchParams.keywords && searchParams.keywords.length > 0) {
        const keywordQuery = buildKeywordQuery(searchParams.keywords)
        if (keywordQuery) {
          dbQuery = dbQuery.or(keywordQuery)
        }
      }

      const { data, error } = await dbQuery
      if (!error && data && data.length > 0) {
        listings = data
        searchStrategy = 'full'
        console.log(`✅ Strategy 1 found ${data.length} results`)
      } else {
        console.log('❌ Strategy 1: 0 results')
      }
    } catch (e) {
      console.error('Strategy 1 error:', e)
    }

    // Strategy 2: Keywords only (no category filter)
    if (!listings || listings.length === 0) {
      try {
        console.log('📍 Strategy 2: Keywords only (no category)')
        if (searchParams.keywords && searchParams.keywords.length > 0) {
          const keywordQuery = buildKeywordQuery(searchParams.keywords)
          if (keywordQuery) {
            let dbQuery = supabase
              .from('listings')
              .select(`
                id,
                title,
                price,
                category,
                city,
                state,
                status,
                listing_images(image_url)
              `)
              .eq('status', 'disponible')
              .or(keywordQuery)
              .order('created_at', { ascending: false })
              .limit(10)

            // Keep location and price filters
            if (searchParams.city) {
              dbQuery = dbQuery.eq('city', searchParams.city)
            }
            if (searchParams.state) {
              dbQuery = dbQuery.eq('state', searchParams.state)
            }
            if (searchParams.minPrice) {
              dbQuery = dbQuery.gte('price', searchParams.minPrice)
            }
            if (searchParams.maxPrice) {
              dbQuery = dbQuery.lte('price', searchParams.maxPrice)
            }

            const { data, error } = await dbQuery
            if (!error && data && data.length > 0) {
              listings = data
              searchStrategy = 'keywords'
              console.log(`✅ Strategy 2 found ${data.length} results`)
            } else {
              console.log('❌ Strategy 2: 0 results')
            }
          }
        }
      } catch (e) {
        console.error('Strategy 2 error:', e)
      }
    }

    // Strategy 3: Category only (no keywords)
    if (!listings || listings.length === 0) {
      try {
        console.log('📍 Strategy 3: Category only')
        if (searchParams.category) {
          let dbQuery = supabase
            .from('listings')
            .select(`
              id,
              title,
              price,
              category,
              city,
              state,
              status,
              listing_images(image_url)
            `)
            .eq('status', 'disponible')
            .eq('category', searchParams.category)
            .order('created_at', { ascending: false })
            .limit(10)

          // Keep location and price filters
          if (searchParams.city) {
            dbQuery = dbQuery.eq('city', searchParams.city)
          }
          if (searchParams.state) {
            dbQuery = dbQuery.eq('state', searchParams.state)
          }
          if (searchParams.minPrice) {
            dbQuery = dbQuery.gte('price', searchParams.minPrice)
          }
          if (searchParams.maxPrice) {
            dbQuery = dbQuery.lte('price', searchParams.maxPrice)
          }

          const { data, error } = await dbQuery
          if (!error && data && data.length > 0) {
            listings = data
            searchStrategy = 'category'
            console.log(`✅ Strategy 3 found ${data.length} results`)
          } else {
            console.log('❌ Strategy 3: 0 results')
          }
        }
      } catch (e) {
        console.error('Strategy 3 error:', e)
      }
    }

    console.log(`🎯 Final strategy used: ${searchStrategy || 'none'}, Results: ${listings?.length || 0}`)

    // Generate friendly response
    let responseMessage = ''
    if (listings && listings.length > 0) {
      const cheapest = listings.reduce((min, listing) => 
        listing.price < min.price ? listing : min
      )
      
      responseMessage = `Encontré ${listings.length} ${listings.length === 1 ? 'resultado' : 'resultados'}.`
      if (searchParams.city) {
        responseMessage += ` en ${searchParams.city.charAt(0).toUpperCase() + searchParams.city.slice(1).replace(/_/g, ' ')}.`
      }
      responseMessage += ` El más barato es $${cheapest.price.toLocaleString('es-MX')} MXN.`
    } else {
      responseMessage = 'No encontramos resultados. Intenta con otras palabras o ajusta tu búsqueda.'
    }

    return NextResponse.json({
      success: true,
      message: responseMessage,
      count: listings?.length || 0,
      listings: listings || [],
      searchParams,
      strategy: searchStrategy,
    })
  } catch (error: any) {
    console.error('AI Search Error:', error)
    return NextResponse.json(
      { error: error.message || 'Error processing search' },
      { status: 500 }
    )
  }
}
