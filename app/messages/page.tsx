'use client'

import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from '@/lib/translations'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ArrowLeft, Send, MessageCircle } from 'lucide-react'
import { toast } from 'sonner'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'

interface Conversation {
  id: string
  listing: {
    id: string
    title: string
  }
  other_user: {
    id: string
    name: string
    avatar_url: string
  }
  last_message: {
    content: string
    created_at: string
  }
}

interface Message {
  id: string
  sender_id: string
  receiver_id: string
  content: string
  created_at: string
  read: boolean
}

export default function MessagesPage() {
  const t = useTranslations()
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedConversation, setSelectedConversation] = useState<any>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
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
      
      // Subscribe to new messages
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
            const newMsg = payload.new as Message
            // Only add if it's for this conversation
            if (
              (newMsg.sender_id === user.id && newMsg.receiver_id === selectedConversation.other_user.id) ||
              (newMsg.sender_id === selectedConversation.other_user.id && newMsg.receiver_id === user.id)
            ) {
              setMessages((current) => [...current, newMsg])
              scrollToBottom()
            }
          }
        )
        .subscribe()

      return () => {
        supabase.removeChannel(channel)
      }
    }
  }, [selectedConversation, user])

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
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

      // Group by conversation (listing + other user)
      const grouped = new Map()
      
      for (const msg of messagesData) {
        const otherUserId = msg.sender_id === userId ? msg.receiver_id : msg.sender_id
        const key = `${msg.listing_id}_${otherUserId}`
        
        if (!grouped.has(key)) {
          // Fetch listing and user data
          const { data: listingData } = await supabase
            .from('listings')
            .select('id, title')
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

    setSending(true)
    try {
      const { error } = await supabase.from('messages').insert({
        listing_id: selectedConversation.listing.id,
        sender_id: user.id,
        receiver_id: selectedConversation.other_user.id,
        content: newMessage.trim(),
      })

      if (error) throw error
      setNewMessage('')
    } catch (error: any) {
      toast.error(error.message || 'Error al enviar mensaje')
    } finally {
      setSending(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-600">{t('common.loading')}</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-50 w-full bg-white border-b shadow-sm">
        <div className="container flex h-16 items-center px-4 max-w-4xl mx-auto">
          <Button variant="ghost" size="icon" onClick={() => selectedConversation ? setSelectedConversation(null) : router.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="ml-4 text-lg font-semibold">
            {selectedConversation ? selectedConversation.other_user.name : t('nav.messages')}
          </h1>
        </div>
      </header>

      <div className="container max-w-4xl mx-auto h-[calc(100vh-4rem)] bg-white">
        {!selectedConversation ? (
          // Conversations List
          <div className="p-4">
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
                            <span className="text-xs text-gray-500">
                              {formatDistanceToNow(new Date(conv.last_message.created_at), { 
                                addSuffix: true, 
                                locale: es 
                              })}
                            </span>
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
          // Chat View
          <div className="flex flex-col h-full">
            {/* Listing Info */}
            <div className="border-b p-3 bg-gray-50">
              <p className="text-sm text-gray-600">Conversación sobre:</p>
              <p className="font-semibold text-primary cursor-pointer hover:underline" onClick={() => router.push(`/listings/${selectedConversation.listing.id}`)}>
                {selectedConversation.listing.title}
              </p>
            </div>

            {/* Messages */}
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-4">
                {messages.map((msg) => {
                  const isOwn = msg.sender_id === user.id
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                    >
                      <div className={`max-w-[70%] ${isOwn ? 'order-2' : 'order-1'}`}>
                        <div
                          className={`rounded-2xl px-4 py-2 ${
                            isOwn
                              ? 'bg-primary text-white rounded-br-none'
                              : 'bg-gray-100 text-gray-900 rounded-bl-none'
                          }`}
                        >
                          <p className="text-sm">{msg.content}</p>
                        </div>
                        <p className={`text-xs text-gray-500 mt-1 ${isOwn ? 'text-right' : 'text-left'}`}>
                          {formatDistanceToNow(new Date(msg.created_at), { 
                            addSuffix: true, 
                            locale: es 
                          })}
                        </p>
                      </div>
                    </div>
                  )
                })}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>

            {/* Input */}
            <form onSubmit={handleSendMessage} className="border-t p-4 bg-white">
              <div className="flex gap-2">
                <Input
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Escribe un mensaje..."
                  className="flex-1 h-11"
                  disabled={sending}
                />
                <Button type="submit" size="icon" className="h-11 w-11" disabled={!newMessage.trim() || sending}>
                  <Send className="h-5 w-5" />
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
