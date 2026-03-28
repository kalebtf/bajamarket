import { NextRequest, NextResponse } from 'next/server'
import OpenAI from 'openai'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  try {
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

    // Query Supabase with extracted parameters
    const supabase = createClient()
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

    // Apply filters
    if (searchParams.category) {
      dbQuery = dbQuery.eq('category', searchParams.category)
    }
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

    // Text search in title and description if keywords exist
    if (searchParams.keywords && searchParams.keywords.length > 0) {
      const keywordQuery = searchParams.keywords
        .map((kw: string) => `title.ilike.%${kw}%,description.ilike.%${kw}%`)
        .join(',')
      dbQuery = dbQuery.or(keywordQuery)
    }

    const { data: listings, error } = await dbQuery

    if (error) {
      throw error
    }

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
      responseMessage = 'No encontré resultados para tu búsqueda. Intenta con otros términos o ajusta los filtros.'
    }

    return NextResponse.json({
      success: true,
      message: responseMessage,
      count: listings?.length || 0,
      listings: listings || [],
      searchParams,
    })
  } catch (error: any) {
    console.error('AI Search Error:', error)
    return NextResponse.json(
      { error: error.message || 'Error processing search' },
      { status: 500 }
    )
  }
}
