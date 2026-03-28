'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useTranslations } from '@/lib/translations'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { Home, Search, Plus, MessageCircle, User, MapPin, ShoppingBag, Heart } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'

interface Listing {
  id: string
  title: string
  price: number
  category: string
  city: string
  status: string
  condition: string
  created_at: string
  user_id: string
  listing_images?: { image_url: string }[]
}

export default function HomePage() {
  const t = useTranslations()
  const router = useRouter()
  const pathname = usePathname()
  const [user, setUser] = useState<any>(null)
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [unreadCount, setUnreadCount] = useState(0)
  const supabase = createClient()

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    fetchListings()
  }, [])

  // Fetch and subscribe to unread message count
  useEffect(() => {
    if (!user) {
      setUnreadCount(0)
      return
    }

    console.log('🔔 Setting up unread badge for user:', user.id)

    const fetchUnreadCount = async () => {
      try {
        const { count, error } = await supabase
          .from('messages')
          .select('*', { count: 'exact', head: true })
          .eq('receiver_id', user.id)
          .eq('read', false)

        if (!error && count !== null) {
          console.log('📬 Unread messages count:', count, 'for user:', user.id)
          setUnreadCount(count)
        } else if (error) {
          console.error('❌ Error fetching unread count:', error)
        }
      } catch (error) {
        console.error('Error fetching unread count:', error)
      }
    }

    fetchUnreadCount()

    // Set up real-time subscription for unread messages
    console.log('📡 Setting up real-time subscription for receiver_id:', user.id)
    const channel = supabase
      .channel('unread-messages')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${user.id}`,
        },
        (payload) => {
          console.log('🔔 Unread message change detected:', payload)
          console.log('Event type:', payload.eventType)
          console.log('Message data:', payload.new || payload.old)
          // Refetch count on any change
          fetchUnreadCount()
        }
      )
      .subscribe((status) => {
        console.log('📡 Subscription status:', status)
      })

    return () => {
      console.log('🔌 Unsubscribing from unread messages')
      supabase.removeChannel(channel)
    }
  }, [user])

  const fetchListings = async () => {
    try {
      setLoading(true)
      console.log('Fetching listings from Supabase...')
      
      // FIX: Fetch ALL listings (including sold), we'll style them differently
      const { data, error } = await supabase
        .from('listings')
        .select(`
          *,
          listing_images(image_url)
        `)
        .order('created_at', { ascending: false })
        .limit(20)

      console.log('Listings data:', data)
      console.log('Listings error:', error)

      if (error) {
        console.error('Supabase error:', error)
        throw error
      }
      
      setListings(data || [])
      console.log('Total listings loaded:', data?.length || 0)
    } catch (error: any) {
      console.error('Error fetching listings:', error)
      toast.error('Error al cargar publicaciones: ' + (error.message || 'Error desconocido'))
    } finally {
      setLoading(false)
    }
  }

  const filteredListings = listings.filter(listing =>
    listing.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    listing.category.toLowerCase().includes(searchQuery.toLowerCase())
  )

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
    <div className="min-h-screen bg-background">
      {/* Header - Facebook Style Dark Blue */}
      <header className="sticky top-0 z-50 w-full bg-gradient-to-r from-[#1565C0] to-[#1976D2] shadow-md">
        <div className="container flex h-16 items-center justify-between px-4 max-w-7xl mx-auto">
          <Link href="/" className="flex items-center space-x-3 group">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-white/20 shadow-lg group-hover:bg-white/30 transition-all">
              <ShoppingBag className="h-6 w-6 text-white" strokeWidth={2.5} />
            </div>
            <div className="block">
              <span className="font-bold text-xl text-white drop-shadow-sm">
                Hidalgo BAzar's
              </span>
              <p className="text-xs text-white/80 -mt-1">Compra y vende en tu comunidad</p>
            </div>
          </Link>
          
          <div className="flex items-center gap-3">
            {user ? (
              <>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => router.push('/profile')}
                  className="flex items-center gap-2 text-white hover:bg-white/20 hover:text-white"
                >
                  <User className="h-4 w-4" />
                  <span className="hidden sm:inline">Perfil</span>
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={async () => {
                    await supabase.auth.signOut()
                    setUser(null)
                    toast.success('Sesión cerrada')
                    router.push('/')
                    router.refresh()
                  }}
                  className="bg-white text-red-600 border-white hover:bg-red-50 hover:text-red-700 hover:border-white font-semibold"
                >
                  Cerrar Sesión
                </Button>
              </>
            ) : (
              <Button 
                onClick={() => router.push('/auth/login')}
                className="font-semibold shadow-lg bg-white text-primary hover:bg-white/90 hover:scale-105 transition-all"
              >
                Iniciar Sesión
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container max-w-7xl mx-auto px-4 py-6 pb-24">
        {/* Search Bar */}
        <div className="mb-8">
          <div className="relative max-w-2xl mx-auto">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
            <Input
              type="search"
              placeholder="Buscar artículos, categorías..."
              className="pl-12 pr-4 h-12 text-base rounded-full border-gray-300 shadow-sm focus:shadow-md transition-all"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Listings Grid */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <Card key={i} className="overflow-hidden border-0 shadow-sm animate-pulse">
                <div className="aspect-square bg-gray-200" />
                <CardContent className="p-3">
                  <div className="h-4 bg-gray-200 rounded mb-2" />
                  <div className="h-6 bg-gray-200 rounded w-20" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredListings.length === 0 ? (
          <div className="text-center py-16">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gray-100 mb-4">
              <ShoppingBag className="h-10 w-10 text-gray-400" />
            </div>
            <p className="text-gray-600 text-lg font-medium">
              {searchQuery ? 'No se encontraron resultados' : 'No hay publicaciones disponibles'}
            </p>
            <p className="text-gray-500 text-sm mt-2">
              {!user && 'Inicia sesión para crear tu primera publicación'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {filteredListings.map((listing) => {
              const isSold = listing.status === 'vendido'
              const isReserved = listing.status === 'apartado'
              
              return (
                <Card
                  key={listing.id}
                  className={`marketplace-card group cursor-pointer relative ${isSold ? 'opacity-75' : ''}`}
                >
                  <div 
                    className="marketplace-card-image relative"
                    onClick={() => router.push(`/listings/${listing.id}`)}
                  >
                    {listing.listing_images && listing.listing_images.length > 0 ? (
                      <Image
                        src={listing.listing_images[0].image_url}
                        alt={listing.title}
                        fill
                        className={`object-cover hover-scale-image ${
                          isSold ? 'grayscale' : ''
                        }`}
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-100 to-gray-200">
                        <ShoppingBag className="h-12 w-12 text-gray-300" />
                      </div>
                    )}
                    
                    {/* Favorite Heart Icon */}
                    {!isSold && !isReserved && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          // Toggle favorite functionality
                        }}
                        className="favorite-icon"
                        aria-label="Add to favorites"
                      >
                        <Heart className="h-4 w-4 text-gray-600 hover:text-red-500 hover:fill-red-500 transition-colors" />
                      </button>
                    )}
                    
                    {/* Sold/Reserved Overlay */}
                    {(isSold || isReserved) && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center backdrop-blur-[1px]">
                        <div className={`
                          px-5 py-2.5 rounded-xl font-bold text-white text-base shadow-2xl border-2 border-white/20
                          ${isSold ? 'bg-red-600' : 'bg-yellow-600'}
                        `}>
                          {isSold ? 'VENDIDO' : 'APARTADO'}
                        </div>
                      </div>
                    )}
                  </div>
                  <CardContent 
                    className="p-3.5"
                    onClick={() => router.push(`/listings/${listing.id}`)}
                  >
                    <h3 className={`font-semibold text-sm line-clamp-2 mb-2 group-hover:text-primary transition-colors duration-200 ${
                      isSold ? 'text-gray-500' : 'text-gray-900'
                    }`}>
                      {listing.title}
                    </h3>
                    <p className={`text-xl font-bold mb-2 ${
                      isSold ? 'text-gray-400 line-through' : 'text-primary'
                    }`}>
                      ${listing.price.toLocaleString('es-MX')}
                    </p>
                    <div className="flex items-center gap-1 text-xs text-gray-500">
                      <MapPin className="h-3 w-3" />
                      <span className="capitalize">{listing.city}</span>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}

        {/* Categories Section */}
        {!loading && filteredListings.length > 0 && (
          <div className="mt-12">
            <h2 className="text-lg font-bold mb-4 text-gray-900">Categorías Populares</h2>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
              {['electronica', 'ropa', 'muebles', 'vehiculos', 'hogar', 'deportes', 'juguetes', 'otros'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => router.push(`/search?category=${cat}`)}
                  className="flex flex-col items-center gap-2 p-3 rounded-xl hover:bg-gray-100 transition-colors"
                >
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                    <span className="text-2xl">
                      {cat === 'electronica' ? '📱' : 
                       cat === 'ropa' ? '👕' : 
                       cat === 'muebles' ? '🛋️' : 
                       cat === 'vehiculos' ? '🚗' : 
                       cat === 'hogar' ? '🏠' : 
                       cat === 'deportes' ? '⚽' : 
                       cat === 'juguetes' ? '🧸' : '📦'}
                    </span>
                  </div>
                  <span className="text-xs font-medium text-gray-700 capitalize">{t(`listing.categories.${cat}`)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t shadow-lg">
        <div className="container max-w-7xl mx-auto flex items-center justify-around h-16 px-4">
          <NavItem href="/" icon={Home} label={t('nav.home')} isActive={pathname === '/'} />
          <NavItem href="/search" icon={Search} label={t('nav.search')} isActive={pathname === '/search'} />
          <button
            onClick={() => user ? router.push('/listings/create') : router.push('/auth/login')}
            className="flex items-center justify-center w-14 h-14 -mt-8 rounded-full bg-gradient-to-br from-primary to-primary/80 shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
          >
            <Plus className="h-7 w-7 text-white" strokeWidth={3} />
          </button>
          <NavItem 
            href={user ? '/messages' : '/auth/login'} 
            icon={MessageCircle} 
            label={t('nav.messages')} 
            isActive={pathname === '/messages'}
            badge={unreadCount}
          />
          <NavItem 
            href={user ? '/profile' : '/auth/login'} 
            icon={User} 
            label={t('nav.profile')} 
            isActive={pathname === '/profile'} 
          />
        </div>
      </nav>
    </div>
  )
}
