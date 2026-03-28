import { NextRequest, NextResponse } from 'next/server'
import OpenAI from 'openai'

export async function POST(request: NextRequest) {
  try {
    // Initialize OpenAI inside the handler (not at build time)
    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    })

    const { imageUrl } = await request.json()

    if (!imageUrl) {
      return NextResponse.json({ error: 'Image URL is required' }, { status: 400 })
    }

    // Use OpenAI Vision to analyze the image
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `You are a helpful assistant that analyzes product images for a Mexican marketplace app.
Analyze the image and return ONLY valid JSON with:
- title: A short, descriptive title in Spanish (max 60 characters)
- description: A detailed description in Spanish (2-3 sentences)
- category: one of (electronica, ropa, muebles, vehiculos, hogar, deportes, juguetes, mascotas, bebes, herramientas, inmuebles, servicios, comida, arte, otros)
- condition: one of (nuevo, usado, como_nuevo)
- suggestedPrice: estimated price in Mexican Pesos (MXN)

Examples:
Image of laptop -> {"title": "Laptop HP negra", "description": "Laptop en buen estado, funciona perfectamente. Incluye cargador.", "category": "electronica", "condition": "usado", "suggestedPrice": 5000}
Image of shoes -> {"title": "Zapatos deportivos Nike", "description": "Tenis Nike originales en excelente estado. Talla 9. Poco uso.", "category": "ropa", "condition": "como_nuevo", "suggestedPrice": 800}

Return ONLY the JSON object, nothing else.`,
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Analyze this product image and provide details in Spanish',
            },
            {
              type: 'image_url',
              image_url: {
                url: imageUrl,
              },
            },
          ],
        },
      ],
      max_tokens: 500,
      temperature: 0.5,
    })

    const aiResponse = completion.choices[0]?.message?.content
    if (!aiResponse) {
      throw new Error('No response from AI')
    }

    // Parse the AI response
    let productData
    try {
      productData = JSON.parse(aiResponse)
    } catch (e) {
      console.error('Failed to parse AI response:', aiResponse)
      throw new Error('Invalid AI response format')
    }

    return NextResponse.json({
      success: true,
      data: productData,
    })
  } catch (error: any) {
    console.error('AI Image Analysis Error:', error)
    return NextResponse.json(
      { error: error.message || 'Error analyzing image' },
      { status: 500 }
    )
  }
}
