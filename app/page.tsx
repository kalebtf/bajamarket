'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useTranslations } from '@/lib/translations'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
} from '@/components/ui/alert-dialog'
import { toast } from 'sonner'
import { Home, Search, Plus, MessageCircle, User, MapPin, ShoppingBag, Heart, Sparkles } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import { formatCityName } from '@/lib/utils/format'
import { getDistance, getUserPosition, getListingCoordinates, formatDistance } from '@/lib/utils/geo'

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
  latitude?: number | null
  longitude?: number | null
  previous_price?: number | null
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
  const [showAISearch, setShowAISearch] = useState(false)
  const [aiQuery, setAIQuery] = useState('')
  const [aiLoading, setAILoading] = useState(false)
  const [aiResponse, setAIResponse] = useState<any>(null)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const ITEMS_PER_PAGE = 20
  const supabase = createClient()
  
  // User location for distance calculation
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null)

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

  // Try to get user's location for distance calculation
  useEffect(() => {
    getUserPosition()
      .then((position) => {
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        })
      })
      .catch(() => {
        // Silently fail if user doesn't allow geolocation
        console.log('Geolocation not available or denied')
      })
  }, [])

  const fetchListings = async (loadMore = false) => {
    try {
      if (loadMore) {
        setLoadingMore(true)
      } else {
        setLoading(true)
      }
      
      const from = loadMore ? listings.length : 0
      const to = from + ITEMS_PER_PAGE - 1
      
      console.log(`Fetching listings from ${from} to ${to}...`)
      
      // Fetch all listings with status "disponible", ordered newest first
      const { data, error, count } = await supabase
        .from('listings')
        .select(`
          *,
          listing_images(image_url)
        `, { count: 'exact' })
        .eq('status', 'disponible')
        .order('created_at', { ascending: false })
        .range(from, to)

      console.log('Listings data:', data)
      console.log('Total count:', count)

      if (error) {
        console.error('Supabase error:', error)
        throw error
      }
      
      if (loadMore) {
        setListings(prev => [...prev, ...(data || [])])
      } else {
        setListings(data || [])
      }
      
      // Check if there are more items
      setHasMore((data?.length || 0) === ITEMS_PER_PAGE)
      
      console.log('Total listings loaded:', loadMore ? listings.length + (data?.length || 0) : data?.length || 0)
    } catch (error: any) {
      console.error('Error fetching listings:', error)
      toast.error('Error al cargar publicaciones: ' + (error.message || 'Error desconocido'))
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }

  const loadMore = () => {
    setPage(prev => prev + 1)
    fetchListings(true)
  }

  const filteredListings = listings.filter(listing =>
    listing.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    listing.category.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // AI Search handler
  const handleAISearch = async () => {
    if (!aiQuery.trim()) {
      toast.error('Escribe tu búsqueda')
      return
    }

    setAILoading(true)
    setAIResponse(null)

    try {
      const response = await fetch('/api/ai-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: aiQuery }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Error en la búsqueda')
      }

      setAIResponse(data)
      toast.success('Búsqueda completada')
    } catch (error: any) {
      console.error('AI Search Error:', error)
      toast.error(error.message || 'Error al buscar con IA')
    } finally {
      setAILoading(false)
    }
  }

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
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => router.push('/profile')}
                className="flex items-center gap-2 text-white hover:bg-white/20 hover:text-white"
              >
                <User className="h-4 w-4" />
                <span className="hidden sm:inline">Perfil</span>
              </Button>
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
        <div className="mb-4">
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
          
          {/* AI Search Button */}
          <div className="text-center mt-3">
            <button
              onClick={() => setShowAISearch(true)}
              className="inline-flex items-center gap-2 text-sm text-primary hover:text-primary/80 font-medium transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              <span>🤖 Buscar con IA</span>
            </button>
          </div>
        </div>

        {/* Category Icons Bar - Horizontal Scrollable */}
        <div className="mb-6 relative">
          <div className="bg-white shadow-sm border-y border-gray-100 -mx-4 px-4">
            <div 
              id="category-scroll"
              className="flex gap-3 py-3 overflow-x-auto scroll-smooth"
              style={{ 
                scrollbarWidth: 'none',
                msOverflowStyle: 'none',
                WebkitOverflowScrolling: 'touch',
                scrollSnapType: 'x mandatory'
              }}
            >
              <style jsx>{`
                #category-scroll::-webkit-scrollbar {
                  display: none;
                }
              `}</style>
              
              {/* "Todas" - All categories button */}
              <button
                onClick={() => {
                  setSearchQuery('')
                  router.push('/')
                }}
                className={`flex-shrink-0 flex flex-col items-center gap-1.5 px-4 py-2 rounded-lg transition-all min-w-[80px] ${
                  !searchQuery ? 'bg-primary/10 border border-primary/20' : 'hover:bg-gray-50'
                }`}
                style={{ scrollSnapAlign: 'start' }}
              >
                <span className="text-2xl">🏪</span>
                <span className="text-xs font-medium text-gray-700 whitespace-nowrap">Todas</span>
              </button>

              {[
                { key: 'electronica', emoji: '📱' },
                { key: 'ropa', emoji: '👕' },
                { key: 'muebles', emoji: '🛋️' },
                { key: 'vehiculos', emoji: '🚗' },
                { key: 'hogar', emoji: '🏠' },
                { key: 'deportes', emoji: '⚽' },
                { key: 'juguetes', emoji: '🧸' },
                { key: 'mascotas', emoji: '🐾' },
                { key: 'bebes', emoji: '👶' },
                { key: 'herramientas', emoji: '🔧' },
                { key: 'inmuebles', emoji: '🏢' },
                { key: 'servicios', emoji: '💼' },
                { key: 'comida', emoji: '🍕' },
                { key: 'arte', emoji: '🎨' },
                { key: 'otros', emoji: '📦' }
              ].map((cat) => (
                <button
                  key={cat.key}
                  onClick={() => router.push(`/search?category=${cat.key}`)}
                  className="flex-shrink-0 flex flex-col items-center gap-1.5 px-4 py-2 rounded-lg hover:bg-gray-50 transition-all min-w-[80px]"
                  style={{ scrollSnapAlign: 'start' }}
                >
                  <span className="text-2xl">{cat.emoji}</span>
                  <span className="text-xs font-medium text-gray-700 whitespace-nowrap">{t(`listing.categories.${cat.key}`)}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Desktop scroll buttons */}
          <div className="hidden md:block">
            <button
              onClick={() => {
                const container = document.getElementById('category-scroll')
                if (container) container.scrollBy({ left: -200, behavior: 'smooth' })
              }}
              className="absolute left-0 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white shadow-lg rounded-full p-2 z-10"
            >
              <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              onClick={() => {
                const container = document.getElementById('category-scroll')
                if (container) container.scrollBy({ left: 200, behavior: 'smooth' })
              }}
              className="absolute right-0 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white shadow-lg rounded-full p-2 z-10"
            >
              <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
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
                    
                    {/* Price with optional "Rebajado" badge */}
                    <div className="mb-2">
                      {listing.previous_price && listing.previous_price > listing.price && !isSold ? (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xl font-bold text-primary">
                            ${listing.price.toLocaleString('es-MX')}
                          </p>
                          <Badge className="bg-red-100 text-red-700 border-red-300 text-[10px] px-1.5 py-0">
                            Rebajado
                          </Badge>
                          <span className="text-xs text-gray-500 line-through">
                            ${listing.previous_price.toLocaleString('es-MX')}
                          </span>
                        </div>
                      ) : (
                        <p className={`text-xl font-bold ${
                          isSold ? 'text-gray-400 line-through' : 'text-primary'
                        }`}>
                          ${listing.price.toLocaleString('es-MX')}
                        </p>
                      )}
                    </div>
                    
                    {/* Location with Distance */}
                    <div className="flex items-center gap-1 text-xs text-gray-500 mb-1.5">
                      <MapPin className="h-3 w-3" />
                      <span>{formatCityName(listing.city)}</span>
                      {userLocation && (() => {
                        const coords = getListingCoordinates(listing as any)
                        if (coords) {
                          const distance = getDistance(
                            userLocation.lat,
                            userLocation.lng,
                            coords.lat,
                            coords.lng
                          )
                          return (
                            <span className="text-[10px] text-primary font-medium">
                              • A {formatDistance(distance)} de ti
                            </span>
                          )
                        }
                        return null
                      })()}
                    </div>
                    
                    {/* Category & Date */}
                    <div className="flex items-center justify-between gap-1 text-xs">
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                          🏷️ {t(`listing.categories.${listing.category}`)}
                        </span>
                      </div>
                      <span className="text-[10px] text-gray-500">
                        {(() => {
                          const diffDays = Math.floor((Date.now() - new Date(listing.created_at).getTime()) / 86400000)
                          return diffDays === 0 ? 'Hoy' : diffDays === 1 ? 'Ayer' : `${diffDays}d`
                        })()}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}

        {/* Load More Button */}
        {!loading && filteredListings.length > 0 && hasMore && (
          <div className="mt-8 text-center">
            <Button
              onClick={loadMore}
              disabled={loadingMore}
              className="px-8 py-3"
            >
              {loadingMore ? 'Cargando...' : 'Cargar más'}
            </Button>
          </div>
        )}
      </main>

      {/* AI Search Dialog */}
      <AlertDialog open={showAISearch} onOpenChange={setShowAISearch}>
        <AlertDialogContent className="max-w-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Búsqueda con IA
            </AlertDialogTitle>
            <AlertDialogDescription>
              Describe lo que buscas en lenguaje natural. Ejemplo: "busco una tele barata en Tijuana"
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-4 mt-4">
            <div className="flex gap-2">
              <Input
                value={aiQuery}
                onChange={(e) => setAIQuery(e.target.value)}
                placeholder="¿Qué estás buscando?"
                onKeyPress={(e) => e.key === 'Enter' && handleAISearch()}
                disabled={aiLoading}
                className="flex-1"
              />
              <Button 
                onClick={handleAISearch} 
                disabled={aiLoading || !aiQuery.trim()}
                className="bg-primary hover:bg-primary/90"
              >
                {aiLoading ? '🤖 Buscando...' : 'Buscar'}
              </Button>
            </div>

            {/* Show what AI understood while loading */}
            {aiLoading && aiResponse && aiResponse.searchParams && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-900">
                  🤖 Buscando: 
                  {aiResponse.searchParams.category && ` categoría=${t(`listing.categories.${aiResponse.searchParams.category}`)}`}
                  {aiResponse.searchParams.keywords && aiResponse.searchParams.keywords.length > 0 && 
                    `, palabras=${aiResponse.searchParams.keywords.join(', ')}`}
                  {aiResponse.searchParams.city && `, ciudad=${aiResponse.searchParams.city}`}
                  {aiResponse.searchParams.maxPrice && `, precio max=$${aiResponse.searchParams.maxPrice}`}
                </p>
              </div>
            )}

            {aiResponse && (
              <div className="space-y-4">
                {/* Show what AI understood */}
                {aiResponse.searchParams && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <p className="text-xs font-semibold text-blue-900 mb-1">Búsqueda interpretada:</p>
                    <p className="text-sm text-blue-800">
                      {aiResponse.searchParams.category && `📁 ${t(`listing.categories.${aiResponse.searchParams.category}`)}`}
                      {aiResponse.searchParams.keywords && aiResponse.searchParams.keywords.length > 0 && 
                        ` • 🔍 ${aiResponse.searchParams.keywords.join(', ')}`}
                      {aiResponse.searchParams.city && ` • 📍 ${aiResponse.searchParams.city}`}
                      {aiResponse.searchParams.maxPrice && ` • 💰 max $${aiResponse.searchParams.maxPrice}`}
                    </p>
                  </div>
                )}

                {/* AI Response Message */}
                <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
                  <p className="text-sm font-medium text-gray-900">{aiResponse.message}</p>
                </div>

                {/* Results */}
                {aiResponse.listings && aiResponse.listings.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 max-h-96 overflow-y-auto">
                    {aiResponse.listings.map((listing: any) => (
                      <div
                        key={listing.id}
                        onClick={() => {
                          setShowAISearch(false)
                          router.push(`/listings/${listing.id}`)
                        }}
                        className="cursor-pointer hover:opacity-80 transition-opacity border rounded-lg overflow-hidden"
                      >
                        <div className="aspect-square relative bg-gray-100">
                          {listing.listing_images?.[0] && (
                            <Image
                              src={listing.listing_images[0].image_url}
                              alt={listing.title}
                              fill
                              className="object-cover"
                            />
                          )}
                        </div>
                        <div className="p-2">
                          <p className="text-sm font-medium line-clamp-2">{listing.title}</p>
                          <p className="text-lg font-bold text-primary">${listing.price.toLocaleString('es-MX')}</p>
                          <p className="text-xs text-gray-500 capitalize">{listing.city}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-4 flex justify-end">
            <Button variant="outline" onClick={() => {
              setShowAISearch(false)
              setAIQuery('')
              setAIResponse(null)
            }}>
              Cerrar
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
