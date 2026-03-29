'use client'

import { Suspense, useEffect, useState, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { ArrowLeft, Send, MessageCircle, Check } from 'lucide-react'
import { toast } from 'sonner'
import Image from 'next/image'

interface Message {
  id: string
  sender_id: string
  receiver_id: string
  content: string
  created_at: string
  read: boolean
  listing_id: string
}

function MessagesContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [user, setUser] = useState<any>(null)
  const [conversations, setConversations] = useState<any[]>([])
  const [selectedConversation, setSelectedConversation] = useState<any>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const supabase = createClient()

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        toast.error('Inicia sesión para ver tus mensajes')
        router.push('/auth/login')
      } else {
        setUser(session.user)
        fetchConversations(session.user.id)
      }
    })
  }, [])

  // Handle URL params for pre-filled message and auto-select conversation
  useEffect(() => {
    const handleUrlParams = async () => {
      if (!user || !searchParams) return

      const prefill = searchParams.get('prefill')
      const receiverId = searchParams.get('receiverId')
      const listingId = searchParams.get('listingId')

      if (!receiverId || !listingId) return

      // Pre-fill the message
      if (prefill) {
        setNewMessage(prefill)
      }

      // Wait a bit for conversations to load
      await new Promise(resolve => setTimeout(resolve, 500))

      // Check if conversation already exists
      const existingConv = conversations.find(
        c => c.other_user.id === receiverId && c.listing.id === listingId
      )

      if (existingConv) {
        // Conversation exists - select it
        console.log('Found existing conversation, selecting it')
        setSelectedConversation(existingConv)
        setTimeout(() => inputRef.current?.focus(), 100)
      } else {
        // No conversation exists - create a temporary one
        console.log('No conversation found, creating new one')
        
        // Fetch listing and receiver info
        const { data: listingData } = await supabase
          .from('listings')
          .select('id, title, listing_images(image_url)')
          .eq('id', listingId)
          .single()

        const { data: receiverData } = await supabase
          .from('users')
          .select('id, name, avatar_url')
          .eq('id', receiverId)
          .single()

        if (listingData && receiverData) {
          // Create temporary conversation object
          const tempConversation = {
            listing: listingData,
            other_user: receiverData,
            last_message: null,
            unread_count: 0,
            isNew: true // Flag to indicate this is a new conversation
          }

          setSelectedConversation(tempConversation)
          setMessages([]) // Empty messages for new conversation
          setTimeout(() => inputRef.current?.focus(), 100)
        }
      }
    }

    handleUrlParams()
  }, [user, searchParams, conversations.length])

  useEffect(() => {
    if (selectedConversation && user) {
      fetchMessages(selectedConversation.listing.id, selectedConversation.other_user.id)
      inputRef.current?.focus()

      // REAL-TIME SUBSCRIPTION
      console.log('Setting up realtime for listing:', selectedConversation.listing.id)
      
      const channel = supabase
        .channel('messages')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `listing_id=eq.${selectedConversation.listing.id}`,
          },
          (payload) => {
            console.log('Realtime message received:', payload.new)
            const newMsg = payload.new as Message
            
            // Only add if it's part of this conversation
            if (
              (newMsg.sender_id === user.id && newMsg.receiver_id === selectedConversation.other_user.id) ||
              (newMsg.sender_id === selectedConversation.other_user.id && newMsg.receiver_id === user.id)
            ) {
              setMessages((prev) => {
                // Avoid duplicates
                if (prev.some(m => m.id === newMsg.id)) return prev
                return [...prev, newMsg]
              })
              scrollToBottom()
              
              // Mark as read if we're the receiver
              if (newMsg.receiver_id === user.id) {
                markAsRead(newMsg.id)
              }
            }
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'messages',
            filter: `listing_id=eq.${selectedConversation.listing.id}`,
          },
          (payload) => {
            console.log('Message updated:', payload.new)
            const updatedMsg = payload.new as Message
            setMessages((prev) =>
              prev.map((msg) => (msg.id === updatedMsg.id ? updatedMsg : msg))
            )
          }
        )
        .subscribe((status) => {
          console.log('Subscription status:', status)
        })

      return () => {
        console.log('Cleaning up subscription')
        supabase.removeChannel(channel)
      }
    }
  }, [selectedConversation, user])

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, 100)
  }

  const markAsRead = async (messageId: string) => {
    try {
      await supabase
        .from('messages')
        .update({ read: true })
        .eq('id', messageId)
    } catch (error) {
      console.error('Error marking message as read:', error)
    }
  }

  const fetchConversations = async (userId: string) => {
    try {
      setLoading(true)
      const { data: messagesData } = await supabase
        .from('messages')
        .select('*')
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
        .order('created_at', { ascending: false })

      if (!messagesData || messagesData.length === 0) {
        setLoading(false)
        return
      }

      const grouped = new Map()

      for (const msg of messagesData) {
        const otherUserId = msg.sender_id === userId ? msg.receiver_id : msg.sender_id
        const key = `${msg.listing_id}_${otherUserId}`

        if (!grouped.has(key)) {
          const { data: listingData } = await supabase
            .from('listings')
            .select('id, title, listing_images(image_url)')
            .eq('id', msg.listing_id)
            .single()

          const { data: userData } = await supabase
            .from('users')
            .select('id, name, avatar_url')
            .eq('id', otherUserId)
            .single()

          // Count unread messages for this conversation
          const { count: unreadCount } = await supabase
            .from('messages')
            .select('*', { count: 'exact', head: true })
            .eq('listing_id', msg.listing_id)
            .eq('sender_id', otherUserId)
            .eq('receiver_id', userId)
            .eq('read', false)

          if (listingData && userData) {
            grouped.set(key, {
              id: key,
              listing: listingData,
              other_user: userData,
              last_message: {
                content: msg.content,
                created_at: msg.created_at,
              },
              unread_count: unreadCount || 0,
            })
          }
        }
      }

      setConversations(Array.from(grouped.values()))
    } catch (error) {
      console.error('Error fetching conversations:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchMessages = async (listingId: string, otherUserId: string) => {
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('listing_id', listingId)
        .or(`and(sender_id.eq.${user.id},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${user.id})`)
        .order('created_at', { ascending: true })

      if (error) throw error
      
      // Set messages (empty array if new conversation)
      setMessages(data || [])
      
      if (data && data.length > 0) {
        scrollToBottom()

        // Mark ALL unread messages in this conversation as read
        const unreadMessages = data.filter(m => m.receiver_id === user.id && !m.read)
        if (unreadMessages.length > 0) {
          const { error: updateError } = await supabase
            .from('messages')
            .update({ read: true })
            .eq('listing_id', listingId)
            .eq('sender_id', otherUserId)
            .eq('receiver_id', user.id)
            .eq('read', false)

          if (updateError) {
            console.error('Error marking messages as read:', updateError)
          } else {
            console.log(`Marked ${unreadMessages.length} messages as read`)
            // Refresh conversations to update unread counts
            fetchConversations(user.id)
          }
        }
      }
    } catch (error) {
      console.error('Error fetching messages:', error)
      setMessages([]) // Set empty on error
    }
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newMessage.trim() || !selectedConversation || sending) return

    const messageToSend = newMessage.trim()
    const tempId = `temp-${Date.now()}`
    
    console.log('🚀 [handleSendMessage] Sending message...')
    console.log('User ID (sender):', user.id)
    console.log('Receiver ID:', selectedConversation.other_user.id)
    console.log('Listing ID:', selectedConversation.listing.id)
    console.log('Message:', messageToSend)
    
    // Optimistic UI
    const optimisticMessage: Message = {
      id: tempId,
      sender_id: user.id,
      receiver_id: selectedConversation.other_user.id,
      content: messageToSend,
      created_at: new Date().toISOString(),
      read: false,
      listing_id: selectedConversation.listing.id,
    }

    setMessages((prev) => [...prev, optimisticMessage])
    setNewMessage('')
    setSending(true)
    scrollToBottom()

    try {
      console.log('📤 Inserting into messages table...')
      const { data, error } = await supabase
        .from('messages')
        .insert({
          listing_id: selectedConversation.listing.id,
          sender_id: user.id,
          receiver_id: selectedConversation.other_user.id,
          content: messageToSend,
        })
        .select()
        .single()

      if (error) {
        console.error('❌ Supabase INSERT error:', error)
        console.error('Error code:', error.code)
        console.error('Error message:', error.message)
        console.error('Error details:', error.details)
        console.error('Error hint:', error.hint)
        throw error
      }

      console.log('✅ Message inserted successfully:', data)

      // Replace temp with real message
      setMessages((prev) => 
        prev.map((msg) => (msg.id === tempId ? data : msg))
      )
      
      console.log('Message sent:', data)

      // Keep focus on input after sending
      setTimeout(() => inputRef.current?.focus(), 50)

      // Send email notification (async, don't wait for it)
      try {
        await fetch('/api/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            receiverId: selectedConversation.other_user.id,
            senderName: user.user_metadata?.name || user.email?.split('@')[0] || 'Un usuario',
            listingTitle: selectedConversation.listing.title,
            messageContent: messageToSend,
          }),
        })
      } catch (notifyError) {
        // Don't fail message send if notification fails
        console.log('Email notification failed (non-critical):', notifyError)
      }
    } catch (error: any) {
      console.error('Error sending:', error)
      toast.error('Error al enviar mensaje')
      setMessages((prev) => prev.filter((msg) => msg.id !== tempId))
      setNewMessage(messageToSend)
    } finally {
      setSending(false)
      // KEEP FOCUS ON INPUT
      setTimeout(() => {
        inputRef.current?.focus()
      }, 50)
    }
  }

  const formatTimestamp = (dateString: string) => {
    const date = new Date(dateString)
    const day = date.getDate()
    const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
    const month = months[date.getMonth()]
    const hours = date.getHours()
    const minutes = date.getMinutes().toString().padStart(2, '0')
    const ampm = hours >= 12 ? 'PM' : 'AM'
    const displayHours = hours % 12 || 12
    
    return `${day} ${month}, ${displayHours}:${minutes} ${ampm}`
  }

  const formatTime = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)

    if (diffMins < 1) return 'ahora'
    if (diffMins < 60) return `hace ${diffMins}m`
    if (diffHours < 24) return `hace ${diffHours}h`
    if (diffDays < 7) return `hace ${diffDays}d`
    return date.toLocaleDateString('es-MX')
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-gray-600">Cargando...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full bg-white border-b shadow-sm">
        <div className="container flex h-16 items-center px-4 max-w-4xl mx-auto">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => (selectedConversation ? setSelectedConversation(null) : router.back())}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="ml-4 text-lg font-semibold">
            {selectedConversation ? selectedConversation.other_user.name : 'Mensajes'}
          </h1>
        </div>
      </header>

      <div className="flex-1 container max-w-4xl mx-auto bg-white flex flex-col" style={{ height: 'calc(100vh - 4rem)' }}>
        {!selectedConversation ? (
          <div className="flex-1 overflow-y-auto p-4">
            {conversations.length === 0 ? (
              <div className="text-center py-16">
                <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gray-100 mb-4">
                  <MessageCircle className="h-10 w-10 text-gray-400" />
                </div>
                <p className="text-gray-600 text-lg font-medium mb-2">No tienes mensajes aún</p>
                <p className="text-gray-500 text-sm">Contacta a un vendedor para empezar a chatear</p>
              </div>
            ) : (
              <div className="space-y-2">
                {conversations.map((conv) => (
                  <Card
                    key={conv.id}
                    className="cursor-pointer hover:bg-gray-50 transition-colors border-0 shadow-sm"
                    onClick={() => setSelectedConversation(conv)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center gap-4">
                        <div className="relative">
                          <Avatar className="h-12 w-12">
                            <AvatarImage src={conv.other_user.avatar_url} />
                            <AvatarFallback>{conv.other_user.name?.[0]?.toUpperCase()}</AvatarFallback>
                          </Avatar>
                          {conv.unread_count > 0 && (
                            <div className="absolute -top-1 -right-1 bg-red-600 text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center shadow-lg border-2 border-white">
                              {conv.unread_count > 9 ? '9+' : conv.unread_count}
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                              <p className={`font-semibold ${conv.unread_count > 0 ? 'text-gray-900' : 'text-gray-900'}`}>
                                {conv.other_user.name}
                              </p>
                              {conv.unread_count > 0 && (
                                <div className="bg-red-600 text-white text-xs font-bold rounded-full px-2 py-0.5">
                                  {conv.unread_count}
                                </div>
                              )}
                            </div>
                            <span className="text-xs text-gray-500">{formatTime(conv.last_message.created_at)}</span>
                          </div>
                          <p className="text-sm text-primary font-medium truncate mb-1">{conv.listing.title}</p>
                          <p className={`text-sm truncate ${conv.unread_count > 0 ? 'text-gray-900 font-semibold' : 'text-gray-500'}`}>
                            {conv.last_message.content}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="border-b p-3 bg-gradient-to-r from-primary/5 to-primary/10 flex items-center gap-3 flex-shrink-0">
              {selectedConversation.listing.listing_images?.[0] && (
                <div className="w-12 h-12 rounded-lg overflow-hidden border-2 border-white shadow-sm relative flex-shrink-0">
                  <Image
                    src={selectedConversation.listing.listing_images[0].image_url}
                    alt={selectedConversation.listing.title}
                    fill
                    className="object-cover"
                  />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-600 font-medium">Conversación sobre:</p>
                <p
                  className="font-semibold text-primary cursor-pointer hover:underline truncate"
                  onClick={() => router.push(`/listings/${selectedConversation.listing.id}`)}
                >
                  {selectedConversation.listing.title}
                </p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 bg-gray-50" style={{ minHeight: 0 }}>
              <div className="space-y-3">
                {messages.map((msg) => {
                  const isOwn = msg.sender_id === user.id
                  const isTemp = msg.id.startsWith('temp-')
                  
                  return (
                    <div key={msg.id} className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
                      <div className="max-w-[75%]">
                        <div
                          className={`rounded-2xl px-4 py-2 shadow-sm ${
                            isOwn
                              ? 'bg-primary text-white rounded-br-sm'
                              : 'bg-white text-gray-900 border border-gray-200 rounded-bl-sm'
                          }`}
                        >
                          <p className="text-sm leading-relaxed break-words">{msg.content}</p>
                        </div>
                        <div className={`flex items-center gap-1 mt-1 px-2 ${isOwn ? 'justify-end' : 'justify-start'}`}>
                          <p className="text-xs text-gray-500">
                            {formatTimestamp(msg.created_at)}
                          </p>
                          {isOwn && (
                            <span className="flex items-center ml-1">
                              {msg.read ? (
                                <span className="flex items-center text-blue-500" title="Leído">
                                  <Check className="h-3 w-3" />
                                  <Check className="h-3 w-3 -ml-1.5" />
                                </span>
                              ) : isTemp ? (
                                <Check className="h-3 w-3 text-gray-400" title="Enviando..." />
                              ) : (
                                <Check className="h-3 w-3 text-gray-600" title="Enviado" />
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
                <div ref={messagesEndRef} />
              </div>
            </div>

            <div className="border-t bg-white p-4 flex-shrink-0">
              <form onSubmit={handleSendMessage} className="flex gap-2 items-end">
                <Input
                  ref={inputRef}
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Escribe un mensaje..."
                  className="flex-1 h-11"
                  disabled={sending}
                  autoComplete="off"
                />
                <Button
                  type="submit"
                  size="icon"
                  className="h-11 w-11 shrink-0"
                  disabled={!newMessage.trim() || sending}
                >
                  <Send className="h-5 w-5" />
                </Button>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default function MessagesPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Cargando mensajes...</p>
        </div>
      </div>
    }>
      <MessagesContent />
    </Suspense>
  )
}
