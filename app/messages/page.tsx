'use client'

import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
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
}

export default function MessagesPage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [conversations, setConversations] = useState<any[]>([])
  const [selectedConversation, setSelectedConversation] = useState<any>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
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

  useEffect(() => {
    if (selectedConversation && user) {
      fetchMessages(selectedConversation.listing.id, selectedConversation.other_user.id)

      // Subscribe to real-time messages for this conversation
      const channel = supabase
        .channel(`messages:${selectedConversation.listing.id}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `listing_id=eq.${selectedConversation.listing.id}`,
          },
          (payload) => {
            const newMsg = payload.new as Message
            console.log('New message received:', newMsg)
            
            // Only add if it's for this conversation
            if (
              (newMsg.sender_id === user.id && newMsg.receiver_id === selectedConversation.other_user.id) ||
              (newMsg.sender_id === selectedConversation.other_user.id && newMsg.receiver_id === user.id)
            ) {
              setMessages((current) => {
                // Avoid duplicates
                if (current.some(m => m.id === newMsg.id)) {
                  return current
                }
                return [...current, newMsg]
              })
              scrollToBottom()
            }
          }
        )
        .subscribe((status) => {
          console.log('Realtime subscription status:', status)
        })

      return () => {
        console.log('Unsubscribing from channel')
        supabase.removeChannel(channel)
      }
    }
  }, [selectedConversation, user])

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, 100)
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

          if (listingData && userData) {
            grouped.set(key, {
              id: key,
              listing: listingData,
              other_user: userData,
              last_message: {
                content: msg.content,
                created_at: msg.created_at,
              },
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
      setMessages(data || [])
      scrollToBottom()

      // Mark messages as read
      await supabase
        .from('messages')
        .update({ read: true })
        .eq('listing_id', listingId)
        .eq('receiver_id', user.id)
        .eq('sender_id', otherUserId)
    } catch (error) {
      console.error('Error fetching messages:', error)
    }
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newMessage.trim() || !selectedConversation || sending) return

    const messageToSend = newMessage.trim()
    const tempId = `temp-${Date.now()}`
    const inputElement = document.querySelector('input[placeholder=\"Escribe un mensaje...\"]') as HTMLInputElement
    
    // Optimistic UI update - show message immediately
    const optimisticMessage: Message = {
      id: tempId,
      sender_id: user.id,
      receiver_id: selectedConversation.other_user.id,
      content: messageToSend,
      created_at: new Date().toISOString(),
      read: false,
    }

    setMessages((prev) => [...prev, optimisticMessage])
    setNewMessage('')
    scrollToBottom()
    setSending(true)

    // Keep focus on input
    setTimeout(() => {
      inputElement?.focus()
    }, 100)

    try {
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

      if (error) throw error

      // Replace optimistic message with real one
      setMessages((prev) => 
        prev.map((msg) => (msg.id === tempId ? data : msg))
      )
      
      console.log('Message sent successfully:', data)
    } catch (error: any) {
      console.error('Error sending message:', error)
      toast.error(error.message || 'Error al enviar mensaje')
      // Remove optimistic message on error
      setMessages((prev) => prev.filter((msg) => msg.id !== tempId))
      setNewMessage(messageToSend)
    } finally {
      setSending(false)
      inputElement?.focus()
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
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-600">Cargando...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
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

      {/* Content */}
      <div className="flex-1 container max-w-4xl mx-auto bg-white flex flex-col" style={{ height: 'calc(100vh - 4rem)' }}>
        {!selectedConversation ? (
          // Conversations List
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
                        <Avatar className="h-12 w-12">
                          <AvatarImage src={conv.other_user.avatar_url} />
                          <AvatarFallback>{conv.other_user.name?.[0]?.toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <p className="font-semibold text-gray-900">{conv.other_user.name}</p>
                            <span className="text-xs text-gray-500">{formatTime(conv.last_message.created_at)}</span>
                          </div>
                          <p className="text-sm text-primary font-medium truncate mb-1">{conv.listing.title}</p>
                          <p className="text-sm text-gray-500 truncate">{conv.last_message.content}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        ) : (
          // Chat View - FIXED LAYOUT WITH REAL-TIME
          <>
            {/* Listing Info Bar */}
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

            {/* Messages Area */}
            <div 
              ref={messagesContainerRef}
              className="flex-1 overflow-y-auto p-4 bg-gray-50"
              style={{ minHeight: 0 }}
            >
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
                            <Check className={`h-3 w-3 ${
                              isTemp ? 'text-gray-400' : 'text-green-600'
                            }`} />
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Input Bar - ALWAYS VISIBLE */}
            <div className="border-t bg-white p-4 flex-shrink-0">
              <form onSubmit={handleSendMessage} className="flex gap-2 items-end">
                <Input
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Escribe un mensaje..."
                  className="flex-1 h-11"
                  disabled={sending}
                  autoComplete="off"
                  autoFocus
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
