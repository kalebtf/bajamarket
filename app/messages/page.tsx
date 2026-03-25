'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from '@/lib/translations'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ArrowLeft, Send } from 'lucide-react'
import { toast } from 'sonner'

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
  unread_count: number
}

interface Message {
  id: string
  sender_id: string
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
  const supabase = createClient()

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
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
            setMessages((current) => [...current, payload.new as Message])
          }
        )
        .subscribe()

      return () => {
        supabase.removeChannel(channel)
      }
    }
  }, [selectedConversation, user])

  const fetchConversations = async (userId: string) => {
    try {
      setLoading(true)
      // This is a simplified version - in production you'd want a proper conversations table
      const { data: messages } = await supabase
        .from('messages')
        .select(`
          *,
          listings(id, title),
          sender:users!messages_sender_id_fkey(id, name, avatar_url),
          receiver:users!messages_receiver_id_fkey(id, name, avatar_url)
        `)
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
        .order('created_at', { ascending: false })

      // Group by conversation (listing + other user)
      const grouped = new Map()
      messages?.forEach((msg: any) => {
        const otherUser = msg.sender_id === userId ? msg.receiver : msg.sender
        const key = `${msg.listing_id}_${otherUser.id}`
        
        if (!grouped.has(key)) {
          grouped.set(key, {
            id: key,
            listing: msg.listings,
            other_user: otherUser,
            last_message: {
              content: msg.content,
              created_at: msg.created_at,
            },
            unread_count: 0,
          })
        }
      })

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
    if (!newMessage.trim() || !selectedConversation) return

    try {
      const { error } = await supabase.from('messages').insert({
        listing_id: selectedConversation.listing.id,
        sender_id: user.id,
        receiver_id: selectedConversation.other_user.id,
        content: newMessage,
      })

      if (error) throw error
      setNewMessage('')
    } catch (error: any) {
      toast.error(error.message)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>{t('common.loading')}</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 w-full border-b bg-background">
        <div className="container flex h-16 items-center px-4">
          <Button variant="ghost" size="icon" onClick={() => selectedConversation ? setSelectedConversation(null) : router.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="ml-4 text-lg font-semibold">
            {selectedConversation ? selectedConversation.other_user.name : t('nav.messages')}
          </h1>
        </div>
      </header>

      <div className="container max-w-4xl h-[calc(100vh-4rem)]">
        {!selectedConversation ? (
          // Conversations List
          <div className="p-4">
            {conversations.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">No tienes mensajes aún</p>
              </div>
            ) : (
              <div className="space-y-2">
                {conversations.map((conv) => (
                  <Card
                    key={conv.id}
                    className="cursor-pointer hover:bg-muted transition-colors"
                    onClick={() => setSelectedConversation(conv)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center gap-4">
                        <Avatar>
                          <AvatarImage src={conv.other_user.avatar_url} />
                          <AvatarFallback>{conv.other_user.name?.[0]?.toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold">{conv.other_user.name}</p>
                          <p className="text-sm text-muted-foreground truncate">{conv.listing.title}</p>
                          <p className="text-sm text-muted-foreground truncate">{conv.last_message.content}</p>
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
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-4">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender_id === user.id ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[70%] rounded-lg p-3 ${
                        msg.sender_id === user.id
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted'
                      }`}
                    >
                      <p>{msg.content}</p>
                      <p className="text-xs opacity-70 mt-1">
                        {new Date(msg.created_at).toLocaleTimeString('es-MX', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>

            <form onSubmit={handleSendMessage} className="border-t p-4">
              <div className="flex gap-2">
                <Input
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Escribe un mensaje..."
                />
                <Button type="submit" size="icon" disabled={!newMessage.trim()}>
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
