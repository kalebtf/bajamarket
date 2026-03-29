'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ArrowLeft, MapPin, ShoppingBag, User } from 'lucide-react'
import Image from 'next/image'
import { formatCityName } from '@/lib/utils/format'

interface Listing {
  id: string
  title: string
  price: number
  category: string
  city: string
  status: string
  created_at: string
  listing_images?: { image_url: string }[]
}

interface UserProfile {
  id: string
  name: string
  email: string
  city: string
  bio: string
  avatar_url: string
  phone: string
  created_at: string
}

export default function PublicProfilePage({ params }: { params: { id: string } }) {
  const router = useRouter()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [listings, setListings] = useState<Listing[]>([])
  const [totalListingCount, setTotalListingCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    fetchProfileAndListings()
  }, [params.id])

  const fetchProfileAndListings = async () => {
    try {
      setLoading(true)

      // Fetch user profile
      const { data: profileData, error: profileError } = await supabase
        .from('users')
        .select('*')
        .eq('id', params.id)
        .single()

      if (profileError) {
        console.error('Error fetching profile:', profileError)
        setProfile(null)
      } else {
        setProfile(profileData)
      }

      // Fetch user's active listings
      const { data: listingsData, error: listingsError } = await supabase
        .from('listings')
        .select(`
          *,
          listing_images(image_url)
        `)
        .eq('user_id', params.id)
        .eq('status', 'disponible')
        .order('created_at', { ascending: false })

      if (listingsError) {
        console.error('Error fetching listings:', listingsError)
      } else {
        setListings(listingsData || [])
      }

      // Fetch total listing count for reputation badge
      const { count } = await supabase
        .from('listings')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', params.id)
      
      setTotalListingCount(count || 0)
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  // Get seller reputation badge based on listing count
  const getSellerReputationBadge = () => {
    if (totalListingCount >= 10) {
      return {
        label: 'Vendedor destacado ⭐',
        className: 'bg-yellow-100 text-yellow-800 border-yellow-300'
      }
    } else if (totalListingCount >= 5) {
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
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Cargando perfil...</p>
        </div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container max-w-2xl mx-auto px-4 py-8">
          <Button variant="ghost" onClick={() => router.back()} className="mb-4">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver
          </Button>
          <Card>
            <CardContent className="p-8 text-center">
              <User className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
              <h2 className="text-xl font-semibold mb-2">Usuario no encontrado</h2>
              <p className="text-muted-foreground">Este perfil no existe o fue eliminado</p>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#1565C0] to-[#1976D2] text-white py-4 sticky top-0 z-50 shadow-md">
        <div className="container max-w-4xl mx-auto px-4">
          <Button 
            variant="ghost" 
            onClick={() => router.back()}
            className="text-white hover:bg-white/20 hover:text-white"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver
          </Button>
        </div>
      </div>

      <div className="container max-w-4xl mx-auto px-4 py-8">
        {/* Profile Card */}
        <Card className="mb-8">
          <CardContent className="p-8">
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <Avatar className="h-24 w-24">
                <AvatarImage src={profile.avatar_url} alt={profile.name} />
                <AvatarFallback className="text-2xl bg-primary text-white">
                  {profile.name?.charAt(0).toUpperCase() || 'U'}
                </AvatarFallback>
              </Avatar>
              
              <div className="flex-1 text-center sm:text-left">
                <div className="flex items-center justify-center sm:justify-start gap-2 mb-2">
                  <h1 className="text-2xl font-bold">{profile.name || 'Usuario'}</h1>
                  <Badge className={`text-xs px-2 py-0.5 border ${getSellerReputationBadge().className}`}>
                    {getSellerReputationBadge().label}
                  </Badge>
                </div>
                
                {profile.city && (
                  <div className="flex items-center justify-center sm:justify-start gap-2 text-muted-foreground mb-2">
                    <MapPin className="h-4 w-4" />
                    <span>{formatCityName(profile.city)}</span>
                  </div>
                )}
                
                {/* Social Media Links */}
                {(profile.instagram || profile.facebook || profile.tiktok) && (
                  <div className="flex items-center justify-center sm:justify-start gap-3 mt-3">
                    {profile.instagram && (
                      <a 
                        href={`https://instagram.com/${profile.instagram.replace('@', '')}`} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-pink-600 hover:text-pink-700 transition-colors"
                        title="Instagram"
                      >
                        <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                        </svg>
                      </a>
                    )}
                    {profile.facebook && (
                      <a 
                        href={`https://facebook.com/${profile.facebook}`} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-700 transition-colors"
                        title="Facebook"
                      >
                        <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                        </svg>
                      </a>
                    )}
                    {profile.tiktok && (
                      <a 
                        href={`https://tiktok.com/@${profile.tiktok.replace('@', '')}`} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-gray-900 hover:text-gray-700 transition-colors"
                        title="TikTok"
                      >
                        <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>
                        </svg>
                      </a>
                    )}
                  </div>
                )}
                
                {profile.bio && (
                  <p className="text-muted-foreground mt-4">{profile.bio}</p>
                )}
                
                <div className="mt-4 text-sm text-muted-foreground">
                  Miembro desde {new Date(profile.created_at).toLocaleDateString('es-MX', { 
                    month: 'long', 
                    year: 'numeric' 
                  })}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Listings Section */}
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">
            Publicaciones activas ({listings.length})
          </h2>
        </div>

        {listings.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <ShoppingBag className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">Sin publicaciones activas</h3>
              <p className="text-muted-foreground">
                Este usuario no tiene publicaciones disponibles en este momento
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {listings.map((listing) => (
              <Card
                key={listing.id}
                className="marketplace-card group cursor-pointer"
                onClick={() => router.push(`/listings/${listing.id}`)}
              >
                <div className="marketplace-card-image relative">
                  {listing.listing_images && listing.listing_images.length > 0 ? (
                    <Image
                      src={listing.listing_images[0].image_url}
                      alt={listing.title}
                      fill
                      className="object-cover hover-scale-image"
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-100 to-gray-200">
                      <ShoppingBag className="h-12 w-12 text-gray-300" />
                    </div>
                  )}
                </div>
                <CardContent className="p-3.5">
                  <h3 className="font-semibold text-sm line-clamp-2 mb-2 text-gray-900 group-hover:text-primary transition-colors duration-200">
                    {listing.title}
                  </h3>
                  <p className="text-xl font-bold text-primary mb-2">
                    ${listing.price.toLocaleString('es-MX')}
                  </p>
                  <div className="flex items-center gap-1 text-xs text-gray-500">
                    <MapPin className="h-3 w-3" />
                    <span className="capitalize">{listing.city}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
