'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { useTranslations } from '@/lib/translations'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import { ArrowLeft, Heart, Share2, MessageCircle, MapPin, Flag, Edit, Trash2 } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { formatCityName } from '@/lib/utils/format'
import { getDistance, getUserPosition, getListingCoordinates, formatDistance } from '@/lib/utils/geo'
import dynamic from 'next/dynamic'

// Dynamic import for map component
const ListingMap = dynamic(() => import('@/components/ListingMap'), {
  ssr: false,
  loading: () => <div className="w-full h-[300px] bg-gray-100 rounded-lg animate-pulse" />,
})

interface Listing {
  id: string
  title: string
  description: string
  price: number
  previous_price?: number | null
  category: string
  city: string
  status: string
  condition: string
  created_at: string
  user_id: string
  latitude?: number | null
  longitude?: number | null
  views?: number
  listing_images: { image_url: string }[]
  users: {
    id: string
    name: string
    avatar_url: string
    phone: string
    city: string
    instagram?: string
    facebook?: string
    tiktok?: string
  }
}

// Helper function for relative time
const getRelativeTime = (timestamp: string) => {
  const now = new Date()
  const then = new Date(timestamp)
  const diffMs = now.getTime() - then.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Hace un momento'
  if (diffMins < 60) return `Hace ${diffMins} minuto${diffMins > 1 ? 's' : ''}`
  if (diffHours < 24) return `Hace ${diffHours} hora${diffHours > 1 ? 's' : ''}`
  if (diffDays < 30) return `Hace ${diffDays} día${diffDays > 1 ? 's' : ''}`
  return new Date(timestamp).toLocaleDateString('es-MX', { month: 'long', day: 'numeric' })
}

export default function ListingDetailPage() {
  const t = useTranslations()
  const router = useRouter()
  const params = useParams()
  const [user, setUser] = useState<any>(null)
  const [listing, setListing] = useState<Listing | null>(null)
  const [otherListings, setOtherListings] = useState<Listing[]>([])
  const [similarListings, setSimilarListings] = useState<Listing[]>([])
  const [sellerListingCount, setSellerListingCount] = useState(0)
  const [isFavorite, setIsFavorite] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [showQRDialog, setShowQRDialog] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null)
  const supabase = createClient()
  const listingId = params?.id as string

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
    })
  }, [])

  useEffect(() => {
    if (listingId) {
      fetchListing()
    }
  }, [listingId])

  // Get user location for distance calculation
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
      })
  }, [])

  useEffect(() => {
    if (user && listingId) {
      checkFavorite()
    }
  }, [user, listingId])

  const fetchListing = async () => {
    try {
      setLoading(true)
      console.log('Fetching listing:', listingId)
      
      // FIX: Removed users join to avoid ambiguous relationship error
      const { data, error } = await supabase
        .from('listings')
        .select(`
          *,
          listing_images(image_url)
        `)
        .eq('id', listingId)
        .maybeSingle()

      console.log('Listing data:', data)
      console.log('Listing error:', error)

      if (error) {
        console.error('Supabase error:', error)
        throw error
      }
      
      if (!data) {
        console.error('No listing found for ID:', listingId)
        toast.error('Publicación no encontrada')
        return
      }
      
      // Fetch user data separately to avoid ambiguous relationship
      if (data.user_id) {
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('id, name, avatar_url, phone, city, last_active, instagram, facebook, tiktok')
          .eq('id', data.user_id)
          .single()
        
        if (!userError && userData) {
          data.users = userData
        }
      }
      
      setListing(data)

      // Increment view count (fire and forget)
      supabase
        .from('listings')
        .update({ views: (data.views || 0) + 1 })
        .eq('id', listingId)
        .then(({ error }) => {
          if (error) console.log('View count error (non-critical):', error)
        })

      // Fetch other listings from same seller
      if (data.user_id) {
        const { data: others } = await supabase
          .from('listings')
          .select(`
            *,
            listing_images(image_url)
          `)
          .eq('user_id', data.user_id)
          .eq('status', 'disponible')
          .neq('id', listingId)
          .limit(4)

        setOtherListings(others || [])

        // Fetch seller's total listing count for reputation badge
        const { count } = await supabase
          .from('listings')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', data.user_id)
        
        setSellerListingCount(count || 0)
      }

      // Fetch similar products (same category + same state)
      if (data.category && data.state) {
        const { data: similar } = await supabase
          .from('listings')
          .select(`
            *,
            listing_images(image_url)
          `)
          .eq('category', data.category)
          .eq('state', data.state)
          .eq('status', 'disponible')
          .neq('id', listingId)
          .limit(6)

        // If less than 4 results, fetch from same category (any state)
        if (similar && similar.length < 4) {
          const { data: moreSimilar } = await supabase
            .from('listings')
            .select(`
              *,
              listing_images(image_url)
            `)
            .eq('category', data.category)
            .eq('status', 'disponible')
            .neq('id', listingId)
            .limit(6)
          
          setSimilarListings(moreSimilar || [])
        } else {
          setSimilarListings(similar || [])
        }
      }
    } catch (error: any) {
      console.error('Error fetching listing:', error)
      toast.error('Error al cargar la publicación: ' + (error.message || 'Error desconocido'))
    } finally {
      setLoading(false)
    }
  }

  const checkFavorite = async () => {
    try {
      const { data } = await supabase
        .from('favorites')
        .select('*')
        .eq('user_id', user.id)
        .eq('listing_id', listingId)
        .single()

      setIsFavorite(!!data)
    } catch (error) {
      // Not a favorite
    }
  }

  const toggleFavorite = async () => {
    if (!user) {
      router.push('/auth/login')
      return
    }

    try {
      if (isFavorite) {
        await supabase
          .from('favorites')
          .delete()
          .eq('user_id', user.id)
          .eq('listing_id', listingId)
        setIsFavorite(false)
        toast.success('Eliminado de favoritos')
      } else {
        await supabase
          .from('favorites')
          .insert({ user_id: user.id, listing_id: listingId })
        setIsFavorite(true)
        toast.success('Agregado a favoritos')
      }
    } catch (error: any) {
      toast.error(error.message)
    }
  }

  const handleShare = async () => {
    const url = window.location.href
    if (navigator.share) {
      await navigator.share({
        title: listing?.title,
        text: listing?.description,
        url,
      })
    } else {
      await navigator.clipboard.writeText(url)
      toast.success('Enlace copiado al portapapeles')
    }
  }

  const handleContactSeller = () => {
    if (!listing?.users?.phone) {
      toast.error('El vendedor no tiene número de teléfono registrado')
      return
    }
    
    const phone = listing.users.phone.replace(/\\D/g, '') // Remove non-digits
    const message = `Hola, me interesa tu publicación: ${listing.title}`
    const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
    console.log('Opening WhatsApp:', whatsappUrl) // Debug
    window.open(whatsappUrl, '_blank')
  }

  const handleSendMessage = async () => {
    if (!user || !listing) {
      router.push('/auth/login')
      return
    }

    // Don't auto-send - just navigate to messages page with pre-filled text
    const prefillText = `Hola! Me interesa tu publicación: ${listing.title}`
    const queryParams = new URLSearchParams({
      receiverId: listing.user_id,
      listingId: listing.id,
      prefill: prefillText
    })
    
    router.push(`/messages?${queryParams.toString()}`)
  }

  const handleStatusChange = async (newStatus: string) => {
    if (!user || !isOwner) {
      toast.error('No tienes permiso para cambiar el estado')
      return
    }

    try {
      const { error } = await supabase
        .from('listings')
        .update({ status: newStatus })
        .eq('id', listingId)

      if (error) throw error

      setListing({ ...listing, status: newStatus })
      toast.success('Estado actualizado')
    } catch (error: any) {
      console.error('Error updating status:', error)
      toast.error('Error al actualizar el estado')
    }
  }

  const handleDeleteListing = async () => {
    if (!user || !isOwner) {
      toast.error('No tienes permiso para eliminar esta publicación')
      return
    }

    setDeleting(true)

    try {
      // Delete associated images first
      const { error: imagesError } = await supabase
        .from('listing_images')
        .delete()
        .eq('listing_id', listingId)

      if (imagesError) throw imagesError

      // Delete the listing
      const { error: listingError } = await supabase
        .from('listings')
        .delete()
        .eq('id', listingId)

      if (listingError) throw listingError

      toast.success('Publicación eliminada')
      router.push('/profile')
    } catch (error: any) {
      console.error('Error deleting listing:', error)
      toast.error('Error al eliminar la publicación')
    } finally {
      setDeleting(false)
      setShowDeleteDialog(false)
    }
  }

  // Get seller reputation badge based on listing count
  const getSellerReputationBadge = () => {
    if (sellerListingCount >= 10) {
      return {
        label: 'Vendedor destacado ⭐',
        className: 'bg-yellow-100 text-yellow-800 border-yellow-300'
      }
    } else if (sellerListingCount >= 5) {
      return {
        label: 'Vendedor activo',
        className: 'bg-blue-100 text-blue-800 border-blue-300'
      }
    } else {
      return {
        label: 'Nuevo vendedor',
        className: 'bg-gray-100 text-gray-800 border-gray-300'
      }
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>{t('common.loading')}</p>
      </div>
    )
  }

  if (!listing) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>Publicación no encontrada</p>
      </div>
    )
  }

  const isOwner = user?.id === listing.user_id

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'disponible':
        return 'default'
      case 'apartado':
        return 'secondary'
      case 'vendido':
        return 'destructive'
      default:
        return 'outline'
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'disponible':
        return 'bg-green-500'
      case 'apartado':
        return 'bg-yellow-500'
      case 'vendido':
        return 'bg-red-500'
      default:
        return 'bg-gray-500'
    }
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur">
        <div className="container flex h-16 items-center justify-between px-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={toggleFavorite}>
              <Heart className={`h-5 w-5 ${isFavorite ? 'fill-red-500 text-red-500' : ''}`} />
            </Button>
            <Button variant="ghost" size="icon" onClick={handleShare}>
              <Share2 className="h-5 w-5" />
            </Button>
            {isOwner && (
              <Button variant="ghost" size="icon" onClick={() => router.push(`/listings/${listingId}/edit`)}>
                <Edit className="h-5 w-5" />
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Images Carousel - Enhanced with rounded corners */}
      {listing.listing_images && listing.listing_images.length > 0 ? (
        <div className="relative aspect-square md:aspect-video max-w-2xl mx-auto overflow-hidden rounded-2xl shadow-lg bg-gray-100">
          {listing.listing_images.length === 1 ? (
            <Image
              src={listing.listing_images[0].image_url}
              alt={listing.title}
              fill
              className="object-cover"
              priority
            />
          ) : (
            <Carousel className="w-full h-full">
              <CarouselContent>
                {listing.listing_images.map((img, index) => (
                  <CarouselItem key={index}>
                    <div className="relative aspect-square md:aspect-video">
                      <Image
                        src={img.image_url}
                        alt={`${listing.title} - ${index + 1}`}
                        fill
                        className="object-cover"
                        priority={index === 0}
                      />
                    </div>
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious className="left-4 bg-white/90 hover:bg-white shadow-lg" />
              <CarouselNext className="right-4 bg-white/90 hover:bg-white shadow-lg" />
              
              {/* Carousel Dots Indicator */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
                {listing.listing_images.map((_, index) => (
                  <div
                    key={index}
                    className="w-2 h-2 rounded-full bg-white/60 shadow-md"
                  />
                ))}
              </div>
            </Carousel>
          )}
        </div>
      ) : (
        <div className="aspect-square md:aspect-video max-w-2xl mx-auto bg-muted flex items-center justify-center rounded-2xl">
          <p className="text-muted-foreground">Sin imágenes</p>
        </div>
      )}

      {/* Content */}
      <main className="container max-w-2xl px-4 py-6 space-y-6">
        {/* Price and Title */}
        <div>
          <div className="flex items-start justify-between mb-2">
            <h1 className="text-2xl font-bold flex-1">{listing.title}</h1>
            <Badge variant={getStatusBadgeVariant(listing.status)} className="ml-2">
              {t(`listing.status.${listing.status}`)}
            </Badge>
          </div>
          
          {/* Price with optional "Rebajado" badge */}
          <div className="flex items-center gap-3">
            <p className="text-3xl font-bold text-primary">${listing.price.toLocaleString('es-MX')} MXN</p>
            {listing.previous_price && listing.previous_price > listing.price && (
              <div className="flex items-center gap-2">
                <Badge className="bg-red-100 text-red-700 border-red-300">Rebajado</Badge>
                <span className="text-lg text-gray-500 line-through">
                  ${listing.previous_price.toLocaleString('es-MX')}
                </span>
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              {formatCityName(listing.city)}
            </span>
            <span>•</span>
            <span>{t(`listing.categories.${listing.category}`)}</span>
            <span>•</span>
            <span>{t(`listing.condition.${listing.condition}`)}</span>
          </div>
          <div className="flex items-center gap-4 mt-2 text-sm text-gray-600">
            <span>📅 Publicado {getRelativeTime(listing.created_at)}</span>
            <span>•</span>
            <span>👁 {listing.views || 0} vista{(listing.views || 0) !== 1 ? 's' : ''}</span>
          </div>
          
          {/* Map Section */}
          {(() => {
            const coords = getListingCoordinates(listing)
            if (coords) {
              // Determine if location is exact or approximate
              const isExactLocation = listing.latitude && listing.longitude
              const locationLabel = isExactLocation 
                ? "📍 Ubicación del vendedor" 
                : `📍 Ubicación aproximada (zona de ${formatCityName(listing.city)})`
              
              return (
                <div className="mt-4">
                  <h3 className="text-sm font-semibold text-gray-700 mb-2">{locationLabel}</h3>
                  <ListingMap
                    center={[coords.lat, coords.lng]}
                    position={[coords.lat, coords.lng]}
                    height="300px"
                    draggable={false}
                  />
                  {userLocation && (() => {
                    const distance = getDistance(
                      userLocation.lat,
                      userLocation.lng,
                      coords.lat,
                      coords.lng
                    )
                    return (
                      <p className="text-sm text-gray-600 mt-2">
                        📍 A {formatDistance(distance)} de tu ubicación
                      </p>
                    )
                  })()}
                </div>
              )
            }
            return null
          })()}
                      userLocation.lng,
                      coords.lat,
                      coords.lng
                    )
                    return (
                      <p className="text-sm text-gray-600 mt-2">
                        📍 A {formatDistance(distance)} de tu ubicación
                      </p>
                    )
                  })()}
                </div>
              )
            }
            return null
          })()}
          
          {/* Share Buttons + QR Code */}
          <div className="mt-4">
            <p className="text-sm font-semibold text-gray-700 mb-2">Compartir:</p>
            <div className="flex flex-wrap gap-2">
              {/* WhatsApp */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const shareText = `Mira esto en Hidalgo BAzar's: ${listing.title} - $${listing.price.toLocaleString('es-MX')} MXN`
                  const shareUrl = `${window.location.origin}/listings/${listing.id}`
                  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText + ' ' + shareUrl)}`
                  window.open(whatsappUrl, '_blank')
                }}
                className="gap-2"
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                </svg>
                WhatsApp
              </Button>

              {/* Facebook */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const shareUrl = `${window.location.origin}/listings/${listing.id}`
                  const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`
                  window.open(fbUrl, '_blank', 'width=600,height=400')
                }}
                className="gap-2"
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                </svg>
                Facebook
              </Button>

              {/* Telegram */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const shareText = `${listing.title} - $${listing.price.toLocaleString('es-MX')} MXN`
                  const shareUrl = `${window.location.origin}/listings/${listing.id}`
                  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`
                  window.open(telegramUrl, '_blank')
                }}
                className="gap-2"
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
                </svg>
                Telegram
              </Button>

              {/* Twitter/X */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const shareText = `${listing.title} - $${listing.price.toLocaleString('es-MX')} MXN`
                  const shareUrl = `${window.location.origin}/listings/${listing.id}`
                  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`
                  window.open(twitterUrl, '_blank', 'width=600,height=400')
                }}
                className="gap-2"
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
                Twitter
              </Button>

              {/* QR Code Generator */}
              <div className="flex flex-col gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowQRDialog(true)}
                  className="gap-2 border-purple-300 text-purple-700 hover:bg-purple-50"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                  </svg>
                  Generar QR
                </Button>
                <p className="text-[10px] text-gray-500 max-w-[200px]">
                  Comparte este código en tu tianguis o bazar para que escaneen y vean tu publicación
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Owner Controls - Status Management & Delete */}
        {isOwner && (
          <Card className="border-2 border-primary/20 bg-primary/5">
            <CardHeader>
              <CardTitle className="text-lg">Administrar publicación</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-gray-700">Estado de la publicación</label>
                <Select value={listing.status} onValueChange={handleStatusChange}>
                  <SelectTrigger className="w-full h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="disponible">
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${getStatusColor('disponible')}`} />
                        <span>Disponible</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="apartado">
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${getStatusColor('apartado')}`} />
                        <span>Apartado</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="vendido">
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${getStatusColor('vendido')}`} />
                        <span>Vendido</span>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-600">
                  {listing.status === 'disponible' && '✓ Tu publicación es visible para compradores'}
                  {listing.status === 'apartado' && '⏳ Tu publicación aparece como reservada'}
                  {listing.status === 'vendido' && '✓ Tu publicación aparece como vendida'}
                </p>
              </div>
              
              <div className="pt-2 border-t">
                <Button
                  variant="destructive"
                  className="w-full"
                  onClick={() => setShowDeleteDialog(true)}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Eliminar publicación
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Description */}
        {listing.description && (
          <Card>
            <CardHeader>
              <CardTitle>Descripción</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap">{listing.description}</p>
            </CardContent>
          </Card>
        )}

        {/* Seller Info */}
        <Card>
          <CardHeader>
            <CardTitle>{t('listing.sellerInfo')}</CardTitle>
          </CardHeader>
          <CardContent>
            <Link href={`/profile/${listing.users.id}`} className="flex items-center gap-4 hover:opacity-80 transition-opacity">
              <Avatar className="h-12 w-12">
                <AvatarImage src={listing.users.avatar_url} />
                <AvatarFallback>{listing.users.name?.[0]?.toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <p className="font-semibold">{listing.users.name}</p>
                  <Badge className={`text-xs px-2 py-0.5 border ${getSellerReputationBadge().className}`}>
                    {getSellerReputationBadge().label}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground capitalize">{listing.users.city}</p>
                {listing.users.last_active && (
                  <p className="text-xs text-gray-500 mt-1">
                    {(() => {
                      const lastActive = new Date(listing.users.last_active)
                      const now = new Date()
                      const diffMinutes = Math.floor((now.getTime() - lastActive.getTime()) / 60000)
                      
                      if (diffMinutes < 5) {
                        return '🟢 En línea'
                      } else if (diffMinutes < 60) {
                        return `Últ. conexión hace ${diffMinutes} min`
                      } else if (diffMinutes < 1440) {
                        const hours = Math.floor(diffMinutes / 60)
                        return `Últ. conexión hace ${hours}h`
                      } else {
                        const days = Math.floor(diffMinutes / 1440)
                        return `Últ. conexión hace ${days}d`
                      }
                    })()}
                  </p>
                )}
                
                {/* Social Media Links */}
                {(listing.users.instagram || listing.users.facebook || listing.users.tiktok) && (
                  <div className="flex items-center gap-2 mt-2">
                    {listing.users.instagram && (
                      <a 
                        href={`https://instagram.com/${listing.users.instagram.replace('@', '')}`} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-pink-600 hover:text-pink-700 transition-colors"
                        title="Instagram"
                      >
                        <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                        </svg>
                      </a>
                    )}
                    {listing.users.facebook && (
                      <a 
                        href={`https://facebook.com/${listing.users.facebook}`} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-blue-600 hover:text-blue-700 transition-colors"
                        title="Facebook"
                      >
                        <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                        </svg>
                      </a>
                    )}
                    {listing.users.tiktok && (
                      <a 
                        href={`https://tiktok.com/@${listing.users.tiktok.replace('@', '')}`} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-gray-900 hover:text-gray-700 transition-colors"
                        title="TikTok"
                      >
                        <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>
                        </svg>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </Link>
          </CardContent>
        </Card>

        {/* Other Listings */}
        {otherListings.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>{t('listing.otherListings')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                {otherListings.map((item) => (
                  <div
                    key={item.id}
                    className="cursor-pointer hover:opacity-80 transition-opacity"
                    onClick={() => router.push(`/listings/${item.id}`)}
                  >
                    <div className="aspect-square relative bg-muted rounded-lg overflow-hidden mb-2">
                      {item.listing_images?.[0] && (
                        <Image
                          src={item.listing_images[0].image_url}
                          alt={item.title}
                          fill
                          className="object-cover"
                        />
                      )}
                    </div>
                    <p className="text-sm font-medium line-clamp-2">{item.title}</p>
                    <p className="text-sm font-bold text-primary">${item.price.toLocaleString('es-MX')}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Similar Products Section */}
        {similarListings.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Productos similares</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                {similarListings.map((item) => (
                  <div
                    key={item.id}
                    className="cursor-pointer hover:opacity-80 transition-opacity"
                    onClick={() => router.push(`/listings/${item.id}`)}
                  >
                    <div className="aspect-square relative bg-muted rounded-lg overflow-hidden mb-2">
                      {item.listing_images?.[0] && (
                        <Image
                          src={item.listing_images[0].image_url}
                          alt={item.title}
                          fill
                          className="object-cover"
                        />
                      )}
                    </div>
                    <p className="text-sm font-medium line-clamp-2">{item.title}</p>
                    <p className="text-sm font-bold text-primary">${item.price.toLocaleString('es-MX')}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </main>

      {/* Bottom Action Bar - Contact Seller */}
      {!isOwner && listing.users && (
        <div className="fixed bottom-0 left-0 right-0 z-[60] bg-white border-t-2 border-gray-200 p-4 shadow-2xl">
          <div className="container max-w-2xl flex gap-3">
            <Button
              size="lg"
              variant="outline"
              className="flex-1"
              onClick={() => user ? handleSendMessage() : router.push('/auth/login')}
            >
              <MessageCircle className="mr-2 h-5 w-5" />
              Enviar Mensaje
            </Button>
            {listing.users.phone && listing.users.phone.trim() !== '' ? (
              <Button
                size="lg"
                className="flex-1 bg-green-600 hover:bg-green-700"
                onClick={handleContactSeller}
              >
                <svg className="mr-2 h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                </svg>
                WhatsApp
              </Button>
            ) : (
              <div className="flex-1 relative group">
                <Button
                  size="lg"
                  className="w-full opacity-50 cursor-not-allowed bg-gray-400"
                  disabled
                >
                  <svg className="mr-2 h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                  </svg>
                  WhatsApp
                </Button>
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                  El vendedor no tiene n\u00famero registrado
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar publicación?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. La publicación y todas sus imágenes serán eliminadas permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteListing}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? 'Eliminando...' : 'Eliminar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* QR Code Dialog */}
      <AlertDialog open={showQRDialog} onOpenChange={setShowQRDialog}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Código QR de la publicación</AlertDialogTitle>
            <AlertDialogDescription>
              Escanea o captura este código para compartir tu publicación en tianguis o bazares.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col items-center gap-4 py-4">
            <div className="bg-white p-4 rounded-lg border-2 border-gray-200">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
                  `${window.location.origin}/listings/${listingId}`
                )}`}
                alt="QR Code"
                className="w-48 h-48"
              />
            </div>
            <p className="text-xs text-center text-gray-600">
              Captura de pantalla este código para imprimirlo o compartirlo
            </p>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cerrar</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
