'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from '@/lib/translations'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { ArrowLeft, Settings, Heart, Package, LogOut } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'

interface Listing {
  id: string
  title: string
  price: number
  status: string
  listing_images?: { image_url: string }[]
}

export default function ProfilePage() {
  const t = useTranslations()
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)
  const [myListings, setMyListings] = useState<Listing[]>([])
  const [favorites, setFavorites] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push('/auth/login')
      } else {
        setUser(session.user)
        fetchProfile(session.user.id)
        fetchMyListings(session.user.id)
        fetchFavorites(session.user.id)
      }
    })
  }, [])

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single()

      if (error) throw error
      setProfile(data)
    } catch (error) {
      console.error('Error fetching profile:', error)
    }
  }

  const fetchMyListings = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('listings')
        .select(`
          *,
          listing_images(image_url)
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })

      if (error) throw error
      setMyListings(data || [])
    } catch (error) {
      console.error('Error fetching listings:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchFavorites = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('favorites')
        .select(`
          listing_id,
          listings(
            *,
            listing_images(image_url)
          )
        `)
        .eq('user_id', userId)

      if (error) throw error
      setFavorites(data?.map((f: any) => f.listings) || [])
    } catch (error) {
      console.error('Error fetching favorites:', error)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/')
    router.refresh()
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>{t('common.loading')}</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-background">
        <div className="container flex h-16 items-center justify-between px-4">
          <Button variant="ghost" size="icon" onClick={() => router.push('/')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-lg font-semibold">{t('nav.profile')}</h1>
          <Button variant="ghost" size="icon" onClick={() => router.push('/profile/settings')}>
            <Settings className="h-5 w-5" />
          </Button>
        </div>
      </header>

      {/* Profile Header */}
      <div className="container max-w-2xl px-4 py-6">
        <div className="flex items-center gap-4 mb-6">
          <Avatar className="h-20 w-20">
            <AvatarImage src={profile?.avatar_url} />
            <AvatarFallback className="text-2xl">
              {profile?.name?.[0]?.toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <h2 className="text-2xl font-bold">{profile?.name}</h2>
            <p className="text-muted-foreground">{profile?.email}</p>
            {profile?.city && (
              <p className="text-sm text-muted-foreground capitalize">
                {t(`listing.cities.${profile.city}`)}
              </p>
            )}
          </div>
        </div>

        {profile?.bio && (
          <Card className="mb-6">
            <CardContent className="pt-6">
              <p>{profile.bio}</p>
            </CardContent>
          </Card>
        )}

        {/* Tabs */}
        <Tabs defaultValue="listings" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="listings">
              <Package className="h-4 w-4 mr-2" />
              {t('listing.myListings')} ({myListings.length})
            </TabsTrigger>
            <TabsTrigger value="favorites">
              <Heart className="h-4 w-4 mr-2" />
              {t('listing.favorites')} ({favorites.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="listings" className="mt-6">
            {myListings.length === 0 ? (
              <div className="text-center py-12">
                <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground mb-4">No tienes publicaciones aún</p>
                <Button onClick={() => router.push('/listings/create')}>
                  Crear publicación
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                {myListings.map((listing) => (
                  <Card
                    key={listing.id}
                    className="overflow-hidden cursor-pointer hover:shadow-lg transition-shadow"
                    onClick={() => router.push(`/listings/${listing.id}`)}
                  >
                    <div className="aspect-square relative bg-muted">
                      {listing.listing_images?.[0] && (
                        <Image
                          src={listing.listing_images[0].image_url}
                          alt={listing.title}
                          fill
                          className="object-cover"
                        />
                      )}
                      <Badge
                        className="absolute top-2 right-2"
                        variant={listing.status === 'disponible' ? 'default' : 'secondary'}
                      >
                        {t(`listing.status.${listing.status}`)}
                      </Badge>
                    </div>
                    <CardContent className="p-4">
                      <h3 className="font-semibold text-sm line-clamp-2 mb-2">{listing.title}</h3>
                      <p className="text-lg font-bold text-primary">${listing.price.toLocaleString('es-MX')}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="favorites" className="mt-6">
            {favorites.length === 0 ? (
              <div className="text-center py-12">
                <Heart className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No tienes favoritos aún</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                {favorites.map((listing) => (
                  <Card
                    key={listing.id}
                    className="overflow-hidden cursor-pointer hover:shadow-lg transition-shadow"
                    onClick={() => router.push(`/listings/${listing.id}`)}
                  >
                    <div className="aspect-square relative bg-muted">
                      {listing.listing_images?.[0] && (
                        <Image
                          src={listing.listing_images[0].image_url}
                          alt={listing.title}
                          fill
                          className="object-cover"
                        />
                      )}
                    </div>
                    <CardContent className="p-4">
                      <h3 className="font-semibold text-sm line-clamp-2 mb-2">{listing.title}</h3>
                      <p className="text-lg font-bold text-primary">${listing.price.toLocaleString('es-MX')}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Logout */}
        <div className="mt-8">
          <Button variant="outline" className="w-full" onClick={handleLogout}>
            <LogOut className="mr-2 h-4 w-4" />
            {t('auth.logout')}
          </Button>
        </div>
      </div>
    </div>
  )
}
