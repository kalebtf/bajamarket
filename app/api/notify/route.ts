import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  try {
    const { receiverId, senderName, listingTitle, messageContent } = await request.json()

    if (!receiverId || !senderName || !listingTitle) {
      return NextResponse.json(
        { error: 'Missing required fields: receiverId, senderName, listingTitle' },
        { status: 400 }
      )
    }

    // Create Supabase client with service role key
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Look up receiver's email from users table
    const { data: receiver, error: userError } = await supabase
      .from('users')
      .select('email, name')
      .eq('id', receiverId)
      .single()

    if (userError || !receiver) {
      console.error('Error fetching receiver:', userError)
      return NextResponse.json(
        { error: 'Receiver not found' },
        { status: 404 }
      )
    }

    // Email notification data
    const emailData = {
      to: receiver.email,
      receiverName: receiver.name,
      senderName,
      listingTitle,
      messagePreview: messageContent?.substring(0, 100) || 'Tienes un nuevo mensaje',
      timestamp: new Date().toISOString(),
    }

    // TODO: Integrate with email service (Resend, SendGrid, etc.)
    // For now, just log the email that would be sent
    console.log('📧 EMAIL NOTIFICATION (not sent - email service not configured):')
    console.log('─────────────────────────────────────────────────────────')
    console.log(`To: ${emailData.to}`)
    console.log(`Subject: Nuevo mensaje en Hidalgo BAzar's`)
    console.log(``)
    console.log(`Hola ${emailData.receiverName},`)
    console.log(``)
    console.log(`${emailData.senderName} te envió un mensaje sobre tu publicación:`)
    console.log(`"${emailData.listingTitle}"`)
    console.log(``)
    console.log(`Mensaje: ${emailData.messagePreview}`)
    console.log(``)
    console.log(`Entra a Hidalgo BAzar's para responder:`)
    console.log(`${process.env.NEXT_PUBLIC_BASE_URL}/messages`)
    console.log(``)
    console.log(`¡Gracias por usar Hidalgo BAzar's!`)
    console.log('─────────────────────────────────────────────────────────')

    // When ready to send real emails, use Resend:
    /*
    import { Resend } from 'resend'
    const resend = new Resend(process.env.RESEND_API_KEY)
    
    await resend.emails.send({
      from: 'Hidalgo BAzar\'s <notifications@hidalgobaazars.com>',
      to: emailData.to,
      subject: 'Nuevo mensaje en Hidalgo BAzar\'s',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #1877F2;">Nuevo mensaje en Hidalgo BAzar's</h2>
          <p>Hola ${emailData.receiverName},</p>
          <p>${emailData.senderName} te envió un mensaje sobre tu publicación:</p>
          <h3 style="color: #333;">"${emailData.listingTitle}"</h3>
          <div style="background: #f0f2f5; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 0;">${emailData.messagePreview}</p>
          </div>
          <a href="${process.env.NEXT_PUBLIC_BASE_URL}/messages" 
             style="display: inline-block; background: #1877F2; color: white; padding: 12px 24px; 
                    text-decoration: none; border-radius: 8px; font-weight: bold;">
            Ver mensaje
          </a>
          <p style="color: #666; font-size: 12px; margin-top: 30px;">
            Este correo fue enviado porque tienes una cuenta en Hidalgo BAzar's.
          </p>
        </div>
      `
    })
    */

    return NextResponse.json({
      success: true,
      message: 'Email notification logged (email service not configured yet)',
      emailData,
    })
  } catch (error: any) {
    console.error('Error in notify API:', error)
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}
