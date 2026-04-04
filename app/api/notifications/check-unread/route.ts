import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'

export const dynamic = 'force-dynamic'
export const maxDuration = 60 // Allow up to 60 seconds for processing

export async function GET(request: NextRequest) {
  try {
    // Check for authorization (simple cron secret)
    const authHeader = request.headers.get('authorization')
    const cronSecret = process.env.CRON_SECRET || 'dev-secret-key'
    
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check if Resend API key is configured
    if (!process.env.RESEND_API_KEY) {
      console.log('⚠️ RESEND_API_KEY not configured - skipping email notifications')
      return NextResponse.json({ 
        message: 'Email service not configured',
        processed: 0 
      })
    }

    // Initialize Resend
    const resend = new Resend(process.env.RESEND_API_KEY)

    // Create Supabase admin client
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Get current timestamp minus 15 minutes
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString()

    console.log(`🔍 Checking for unread messages older than ${fifteenMinutesAgo}`)

    // Find unread messages older than 15 minutes
    const { data: unreadMessages, error: messagesError } = await supabase
      .from('messages')
      .select(`
        id,
        listing_id,
        sender_id,
        receiver_id,
        content,
        created_at,
        read,
        sender:users!messages_sender_id_fkey(name, email),
        receiver:users!messages_receiver_id_fkey(name, email),
        listing:listings(title, id)
      `)
      .eq('read', false)
      .lt('created_at', fifteenMinutesAgo)
      .order('created_at', { ascending: true })
      .limit(50) // Process max 50 per run

    if (messagesError) {
      console.error('Error fetching messages:', messagesError)
      throw messagesError
    }

    if (!unreadMessages || unreadMessages.length === 0) {
      console.log('✅ No unread messages to process')
      return NextResponse.json({ 
        message: 'No unread messages found',
        processed: 0 
      })
    }

    console.log(`📧 Found ${unreadMessages.length} unread messages to process`)

    let emailsSent = 0
    let emailsSkipped = 0

    // Process each unread message
    for (const message of unreadMessages) {
      try {
        // Build conversation ID (consistent format for tracking)
        const conversationId = [message.listing_id, message.sender_id, message.receiver_id]
          .sort()
          .join('-')

        // Check if we already sent an email for this conversation today
        const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
        
        const { data: recentNotifications } = await supabase
          .from('email_notifications')
          .select('id')
          .eq('conversation_id', conversationId)
          .eq('recipient_id', message.receiver_id)
          .gte('sent_at', oneDayAgo)
          .limit(1)

        if (recentNotifications && recentNotifications.length > 0) {
          console.log(`⏭️  Skipping - already sent email for conversation ${conversationId} today`)
          emailsSkipped++
          continue
        }

        // Get receiver email
        const receiverEmail = message.receiver?.email
        const receiverName = message.receiver?.name || 'Usuario'
        const senderName = message.sender?.name || 'Un usuario'
        const listingTitle = message.listing?.title || 'un producto'

        if (!receiverEmail) {
          console.log(`⚠️ No email found for receiver ${message.receiver_id}`)
          emailsSkipped++
          continue
        }

        // Build chat URL
        const chatUrl = `${process.env.NEXT_PUBLIC_BASE_URL}/messages?listing=${message.listing_id}&user=${message.sender_id}`

        // Send email
        console.log(`📨 Sending email to ${receiverEmail} for message ${message.id}`)

        const { data: emailResult, error: emailError } = await resend.emails.send({
          from: 'Hidalgo BAzar\'s <notificaciones@hidalgobazars.com>',
          to: receiverEmail,
          subject: `💬 Nuevo mensaje sobre "${listingTitle}"`,
          html: `
            <!DOCTYPE html>
            <html>
              <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
              </head>
              <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
                  <h1 style="color: white; margin: 0; font-size: 24px;">💬 Tienes un nuevo mensaje</h1>
                </div>
                
                <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e5e7eb; border-top: none;">
                  <p style="font-size: 16px; margin-bottom: 20px;">
                    Hola <strong>${receiverName}</strong>,
                  </p>
                  
                  <p style="font-size: 16px; margin-bottom: 20px;">
                    <strong>${senderName}</strong> te envió un mensaje sobre tu publicación:
                  </p>
                  
                  <div style="background: white; padding: 20px; border-radius: 8px; border-left: 4px solid #667eea; margin-bottom: 25px;">
                    <p style="margin: 0; font-size: 18px; font-weight: 600; color: #667eea;">
                      📦 ${listingTitle}
                    </p>
                  </div>
                  
                  <div style="text-align: center; margin: 30px 0;">
                    <a href="${chatUrl}" style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 14px 32px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px;">
                      Ver mensaje
                    </a>
                  </div>
                  
                  <p style="font-size: 14px; color: #6b7280; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                    💡 <strong>Tip:</strong> Responde rápido para aumentar tus posibilidades de venta.
                  </p>
                  
                  <p style="font-size: 12px; color: #9ca3af; margin-top: 20px;">
                    Recibes este correo porque tienes una cuenta activa en Hidalgo BAzar's. Para dejar de recibir notificaciones, ajusta tus preferencias en tu perfil.
                  </p>
                </div>
              </body>
            </html>
          `,
        })

        if (emailError) {
          console.error(`❌ Failed to send email for message ${message.id}:`, emailError)
          emailsSkipped++
          continue
        }

        console.log(`✅ Email sent successfully:`, emailResult)

        // Record the notification in database
        const { error: insertError } = await supabase
          .from('email_notifications')
          .insert({
            conversation_id: conversationId,
            recipient_id: message.receiver_id,
            recipient_email: receiverEmail,
            message_id: message.id,
          })

        if (insertError) {
          console.error('Error recording notification:', insertError)
          // Don't fail - email was sent successfully
        }

        emailsSent++

        // Small delay to avoid rate limiting (Resend free tier: 10 emails/second)
        await new Promise(resolve => setTimeout(resolve, 150))

      } catch (error) {
        console.error(`Error processing message ${message.id}:`, error)
        emailsSkipped++
      }
    }

    console.log(`✅ Email notification job complete: ${emailsSent} sent, ${emailsSkipped} skipped`)

    return NextResponse.json({
      success: true,
      processed: unreadMessages.length,
      sent: emailsSent,
      skipped: emailsSkipped,
    })

  } catch (error: any) {
    console.error('Email notification cron error:', error)
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}
