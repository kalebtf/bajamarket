'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ArrowLeft, MapPin, ShoppingBag, User } from 'lucide-react'
import Image from 'next/image'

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
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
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
                <h1 className="text-2xl font-bold mb-2">{profile.name || 'Usuario'}</h1>
                
                {profile.city && (
                  <div className="flex items-center justify-center sm:justify-start gap-2 text-muted-foreground mb-2">
                    <MapPin className="h-4 w-4" />
                    <span className="capitalize">{profile.city}</span>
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
