'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from '@/lib/translations'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Home, Search, Plus, MessageCircle, User, Heart, MapPin } from 'lucide-react'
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
  users?: { name: string; avatar_url: string }
}

export default function HomePage() {
  const t = useTranslations()
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const supabase = createClient()

  useEffect(() => {
    // Check auth status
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

  const fetchListings = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('listings')
        .select(`
          *,
          listing_images(image_url),
          users(name, avatar_url)
        `)
        .eq('status', 'disponible')
        .order('created_at', { ascending: false })
        .limit(20)

      if (error) throw error
      setListings(data || [])
    } catch (error) {
      console.error('Error fetching listings:', error)
    } finally {
      setLoading(false)
    }
  }

  const filteredListings = listings.filter(listing =>
    listing.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    listing.category.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between px-4">
          <Link href="/" className="flex items-center space-x-2">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary text-primary-foreground font-bold text-lg">
              BM
            </div>
            <span className="font-bold text-xl hidden sm:inline-block">BajaMarket</span>
          </Link>
          
          <div className="flex items-center gap-2">
            {user ? (
              <Button variant="ghost" size="icon" onClick={() => router.push('/profile')}>
                <User className="h-5 w-5" />
              </Button>
            ) : (
              <Button onClick={() => router.push('/auth/login')}>
                {t('auth.login')}
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container px-4 py-6 pb-24">
        {/* Search Bar */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              type="search"
              placeholder={t('common.search')}
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Listings Grid */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} className="overflow-hidden animate-pulse">
                <div className="aspect-square bg-muted" />
                <CardContent className="p-4">
                  <div className="h-4 bg-muted rounded mb-2" />
                  <div className="h-6 bg-muted rounded w-20" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredListings.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">
              {searchQuery ? 'No se encontraron resultados' : 'No hay publicaciones disponibles'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredListings.map((listing) => (
              <Card
                key={listing.id}
                className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => router.push(`/listings/${listing.id}`)}
              >
                <div className="aspect-square relative bg-muted">
                  {listing.listing_images && listing.listing_images.length > 0 ? (
                    <Image
                      src={listing.listing_images[0].image_url}
                      alt={listing.title}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                      <Image
                        src="/placeholder.svg"
                        alt="No image"
                        width={100}
                        height={100}
                        className="opacity-50"
                      />
                    </div>
                  )}
                </div>
                <CardContent className="p-4">
                  <h3 className="font-semibold text-sm line-clamp-2 mb-2">{listing.title}</h3>
                  <p className="text-lg font-bold text-primary">${listing.price.toLocaleString('es-MX')}</p>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground mt-2">
                    <MapPin className="h-3 w-3" />
                    <span className="capitalize">{listing.city}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-background border-t">
        <div className="container flex items-center justify-around h-16 px-4">
          <Button variant="ghost" size="sm" className="flex-col h-auto py-2" onClick={() => router.push('/')}>
            <Home className="h-5 w-5" />
            <span className="text-xs mt-1">{t('nav.home')}</span>
          </Button>
          <Button variant="ghost" size="sm" className="flex-col h-auto py-2" onClick={() => router.push('/search')}>
            <Search className="h-5 w-5" />
            <span className="text-xs mt-1">{t('nav.search')}</span>
          </Button>
          <Button
            size="sm"
            className="flex-col h-auto py-2 -mt-8 rounded-full w-14 h-14 shadow-lg"
            onClick={() => user ? router.push('/listings/create') : router.push('/auth/login')}
          >
            <Plus className="h-6 w-6" />
          </Button>
          <Button variant="ghost" size="sm" className="flex-col h-auto py-2" onClick={() => user ? router.push('/messages') : router.push('/auth/login')}>
            <MessageCircle className="h-5 w-5" />
            <span className="text-xs mt-1">{t('nav.messages')}</span>
          </Button>
          <Button variant="ghost" size="sm" className="flex-col h-auto py-2" onClick={() => user ? router.push('/profile') : router.push('/auth/login')}>
            <User className="h-5 w-5" />
            <span className="text-xs mt-1">{t('nav.profile')}</span>
          </Button>
        </div>
      </nav>
    </div>
  )
}
