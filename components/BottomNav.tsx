'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Home, Search, Plus, MessageCircle, User, MapPin } from 'lucide-react'

export default function BottomNav() {
  const router = useRouter()
  const pathname = usePathname()
  const [user, setUser] = useState<any>(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const supabase = createClient()

  // Don't show bottom nav on auth pages, listing detail pages, or messages page (they have their own layouts)
  const hideNav = pathname?.startsWith('/auth') || pathname?.startsWith('/listings/') || pathname === '/messages' || pathname === '/map'

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      
      // Update last_active when user loads any page
      if (session?.user) {
        supabase
          .from('users')
          .update({ last_active: new Date().toISOString() })
          .eq('id', session.user.id)
          .then(({ error }) => {
            if (error) console.log('Last active update error (non-critical):', error)
          })
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  // Fetch and subscribe to unread message count
  useEffect(() => {
    if (!user) {
      setUnreadCount(0)
      return
    }

    console.log('🔔 [BottomNav] Setting up unread badge for user:', user.id)

    const fetchUnreadCount = async () => {
      try {
        const { count, error } = await supabase
          .from('messages')
          .select('*', { count: 'exact', head: true })
          .eq('receiver_id', user.id)
          .eq('read', false)

        if (!error && count !== null) {
          console.log('📬 [BottomNav] Unread messages count:', count, 'for user:', user.id)
          setUnreadCount(count)
        } else if (error) {
          console.error('❌ [BottomNav] Error fetching unread count:', error)
        }
      } catch (error) {
        console.error('[BottomNav] Error fetching unread count:', error)
      }
    }

    fetchUnreadCount()

    // Set up real-time subscription for unread messages
    console.log('📡 [BottomNav] Setting up real-time subscription for receiver_id:', user.id)
    const channel = supabase
      .channel(`unread-messages-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${user.id}`,
        },
        (payload) => {
          console.log('🔔 [BottomNav] Unread message change detected:', payload.eventType)
          console.log('[BottomNav] Payload:', payload)
          // Refetch count on any change
          fetchUnreadCount()
        }
      )
      .subscribe((status) => {
        console.log('📡 [BottomNav] Subscription status:', status)
      })

    return () => {
      console.log('🔌 [BottomNav] Unsubscribing from unread messages')
      supabase.removeChannel(channel)
    }
  }, [user])

  if (hideNav) return null

  const NavItem = ({ href, icon: Icon, label, isActive, badge }: any) => (
    <button
      onClick={() => router.push(href)}
      className={`flex flex-col items-center justify-center gap-1 transition-all relative ${
        isActive ? 'text-primary' : 'text-gray-500 hover:text-gray-700'
      }`}
    >
      <div className="relative">
        <Icon className={`h-6 w-6 ${isActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
        {badge && badge > 0 && (
          <div className="absolute -top-2 -right-2 bg-red-600 text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center shadow-lg">
            {badge > 99 ? '99+' : badge}
          </div>
        )}
      </div>
      <span className={`text-xs ${isActive ? 'font-semibold' : 'font-medium'}`}>{label}</span>
    </button>
  )

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-200 shadow-lg">
      <div className="flex items-center justify-around h-16 max-w-lg mx-auto px-2">
        <NavItem 
          href="/" 
          icon={Home} 
          label="Inicio" 
          isActive={pathname === '/'} 
        />
        <NavItem 
          href="/search" 
          icon={Search} 
          label="Buscar" 
          isActive={pathname === '/search'} 
        />
        <NavItem 
          href="/map" 
          icon={MapPin} 
          label="Mapa" 
          isActive={pathname === '/map'} 
        />
        <button
          onClick={() => router.push(user ? '/listings/create' : '/auth/login')}
          className="flex items-center justify-center w-14 h-14 -mt-6 bg-gradient-to-r from-primary to-primary/90 text-white rounded-full shadow-lg hover:scale-105 transition-transform"
        >
          <Plus className="h-7 w-7" strokeWidth={2.5} />
        </button>
        <NavItem 
          href={user ? '/messages' : '/auth/login'} 
          icon={MessageCircle} 
          label="Mensajes" 
          isActive={pathname === '/messages'}
          badge={unreadCount}
        />
        <NavItem 
          href={user ? '/profile' : '/auth/login'} 
          icon={User} 
          label="Perfil" 
          isActive={pathname === '/profile'} 
        />
      </div>
    </nav>
  )
}
