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

interface Listing {
  id: string
  title: string
  description: string
  price: number
  category: string
  city: string
  status: string
  condition: string
  created_at: string
  user_id: string
  listing_images: { image_url: string }[]
  users: {
    id: string
    name: string
    avatar_url: string
    phone: string
    city: string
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
  const [isFavorite, setIsFavorite] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [deleting, setDeleting] = useState(false)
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
          .select('id, name, avatar_url, phone, city, last_active')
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
          <p className="text-3xl font-bold text-primary">${listing.price.toLocaleString('es-MX')} MXN</p>
          <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              {t(`listing.cities.${listing.city}`)}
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
          
          {/* Share Button */}
          <div className="mt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const shareText = `Mira esto en Hidalgo BAzar's: ${listing.title} - $${listing.price.toLocaleString('es-MX')} MXN - https://bajamarket.vercel.app/listings/${listing.id}`
                const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`
                window.open(whatsappUrl, '_blank')
              }}
              className="gap-2"
            >
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
              </svg>
              Compartir por WhatsApp
            </Button>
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
                <p className="font-semibold">{listing.users.name}</p>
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
    </div>
  )
}
