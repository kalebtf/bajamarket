import { NextRequest, NextResponse } from 'next/server'
import OpenAI from 'openai'

export async function POST(request: NextRequest) {
  try {
    // Initialize OpenAI inside the handler (not at build time)
    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    })

    const { imageUrls } = await request.json()

    if (!imageUrls || !Array.isArray(imageUrls) || imageUrls.length === 0) {
      return NextResponse.json({ error: 'Debes subir al menos una imagen' }, { status: 400 })
    }

    console.log(`🖼️ Received ${imageUrls.length} image(s) for analysis`)

    // Process images: handle both URLs and base64 data
    const processedImages = imageUrls.map((imageData: string) => {
      // Check if it's a base64 data URL
      if (imageData.startsWith('data:image')) {
        // Extract the base64 part (remove the data URL prefix)
        const base64Match = imageData.match(/^data:image\/\w+;base64,(.+)$/)
        if (base64Match) {
          const base64Data = base64Match[1]
          
          // Check size (rough estimate: base64 is ~1.37x larger than original)
          const sizeInBytes = (base64Data.length * 3) / 4
          const sizeInMB = sizeInBytes / (1024 * 1024)
          
          if (sizeInMB > 4) {
            throw new Error('La imagen es muy grande. Debe ser menor a 4MB.')
          }
          
          // Return the full data URL for OpenAI Vision API
          return imageData
        }
      }
      // If it's already a URL, return as is
      return imageData
    })

    console.log(`✅ Processed ${processedImages.length} images successfully`)

    // Prepare content array with text and all images
    const contentArray: any[] = [
      {
        type: 'text',
        text: `Hay ${processedImages.length} IMÁGENES en total. Debes analizar TODAS las imágenes, no solo la primera. Cuenta las imágenes y menciona cada una en tu descripción. Si muestran el mismo producto desde diferentes ángulos, escribe una descripción detallada que cubra todas las vistas. Si muestran diferentes productos, describe cada uno. Proporciona todos los detalles en español.`,
      }
    ]

    // Add all images to the content array
    processedImages.forEach((imageData: string, index: number) => {
      console.log(`📎 Adding image ${index + 1} to content array`)
      contentArray.push({
        type: 'image_url',
        image_url: { url: imageData },
      })
    })

    // Use OpenAI Vision to analyze the images
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `Eres un asistente útil que analiza imágenes de productos para una aplicación de marketplace mexicana.

IMPORTANTE: Hay ${processedImages.length} imágenes proporcionadas. Debes analizar TODAS las ${processedImages.length} imágenes, no solo la primera. Cuenta cada imagen y menciona los detalles que ves en CADA UNA.

Analiza TODAS las ${processedImages.length} imágenes y devuelve SOLO JSON válido con:
- title: Un título corto y descriptivo en español (máximo 60 caracteres) que capture el producto principal
- description: Una descripción detallada en español cubriendo TODAS las ${processedImages.length} imágenes (3-5 oraciones). Menciona detalles específicos que ves en cada imagen.
- category: uno de (electronica, ropa, muebles, vehiculos, hogar, deportes, juguetes, mascotas, bebes, herramientas, inmuebles, servicios, comida, arte, otros)
- condition: uno de (nuevo, usado, como_nuevo)
- suggestedPrice: precio estimado en Pesos Mexicanos (MXN)

Devuelve SOLO el objeto JSON, nada más.`,
        },
        {
          role: 'user',
          content: contentArray,
        },
      ],
      max_tokens: 600,
      temperature: 0.5,
    })

    const aiResponse = completion.choices[0]?.message?.content
    if (!aiResponse) {
      throw new Error('No response from AI')
    }

    console.log('🤖 Raw AI response:', aiResponse)

    // Parse the AI response - handle markdown backticks
    let productData
    try {
      // Remove markdown code blocks and clean the response
      const cleaned = aiResponse
        .replace(/```json?\n?/g, '')
        .replace(/```/g, '')
        .trim()
      
      console.log('🧹 Cleaned response:', cleaned)
      
      // Try to extract JSON if there's extra text
      let jsonStr = cleaned
      const jsonStart = cleaned.indexOf('{')
      const jsonEnd = cleaned.lastIndexOf('}')
      
      if (jsonStart >= 0 && jsonEnd > jsonStart) {
        jsonStr = cleaned.substring(jsonStart, jsonEnd + 1)
      }
      
      productData = JSON.parse(jsonStr)
      console.log('✅ Parsed product data:', productData)
    } catch (e) {
      console.error('Failed to parse AI response:', aiResponse)
      console.error('Parse error:', e)
      return NextResponse.json(
        { error: 'No pude identificar el producto. Intenta con una foto más clara donde se vea bien el artículo.' },
        { status: 400 }
      )
    }

    return NextResponse.json({
      success: true,
      data: productData,
    })
  } catch (error: any) {
    console.error('AI Image Analysis Error:', error)
    
    // Provide user-friendly error messages in Spanish
    let errorMessage = 'Error al analizar la imagen. Intenta de nuevo.'
    
    if (error.message?.includes('formato') || error.message?.includes('format') || error.message?.includes('type')) {
      errorMessage = 'Formato de imagen no compatible. Usa JPG, PNG o WEBP.'
    } else if (error.message?.includes('grande') || error.message?.includes('size') || error.message?.includes('large')) {
      errorMessage = 'La imagen es muy grande. Debe ser menor a 4MB.'
    } else if (error.message?.includes('identificar') || error.message?.includes('clarity') || error.message?.includes('clara')) {
      errorMessage = 'No pude analizar esta imagen. Intenta con una foto más clara.'
    } else if (error.code === 'invalid_api_key' || error.message?.includes('API key')) {
      errorMessage = 'Error de configuración. Contacta al administrador.'
    }
    
    return NextResponse.json(
      { error: errorMessage },
      { status: 400 }
    )
  }
}
