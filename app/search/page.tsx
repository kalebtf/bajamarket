'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from '@/lib/translations'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent } from '@/components/ui/card'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Label } from '@/components/ui/label'
import { ArrowLeft, Search as SearchIcon, SlidersHorizontal, MapPin, ShoppingBag } from 'lucide-react'
import Image from 'next/image'
import { CATEGORIES, STATES, STATE_CITIES, CONDITIONS } from '@/lib/constants'
import { formatCityName, formatStateName } from '@/lib/utils/format'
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
  latitude?: number | null
  longitude?: number | null
  listing_images?: { image_url: string }[]
}

function SearchContent() {
  const t = useTranslations()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [searchQuery, setSearchQuery] = useState(searchParams?.get('query') || '')
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState({
    category: searchParams?.get('category') || 'all',
    state: 'all',
    city: 'all',
    condition: 'all',
    minPrice: '',
    maxPrice: '',
    sortBy: 'newest',
    distance: 'all', // New distance filter
  })
  const [availableCities, setAvailableCities] = useState<string[]>([])
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null)
  const supabase = createClient()

  // Update available cities when state changes
  useEffect(() => {
    if (filters.state && filters.state !== 'all') {
      const cities = STATE_CITIES[filters.state] || []
      setAvailableCities(cities)
      // Reset city when state changes
      setFilters(prev => ({ ...prev, city: 'all' }))
    } else {
      setAvailableCities([])
    }
  }, [filters.state])

  useEffect(() => {
    // Update category from URL params
    const categoryParam = searchParams?.get('category')
    const queryParam = searchParams?.get('query')
    
    if (categoryParam) {
      setFilters(prev => ({ ...prev, category: categoryParam }))
    }
    if (queryParam) {
      setSearchQuery(queryParam)
    }
  }, [searchParams])

  useEffect(() => {
    fetchListings()
  }, [filters, searchQuery])

  // Get user location for distance filtering
  useEffect(() => {
    getUserPosition()
      .then((position) => {
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        })
      })
      .catch(() => {
        // Silently fail
      })
  }, [])

  const fetchListings = async () => {
    try {
      setLoading(true)
      let query = supabase
        .from('listings')
        .select(`
          *,
          listing_images(image_url)
        `)
        .eq('status', 'disponible')

      // Apply text search if there's a search query (search in title AND description)
      if (searchQuery.trim()) {
        query = query.or(`title.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%`)
      }

      // Apply filters (treat "all" as no filter)
      if (filters.category && filters.category !== 'all') {
        query = query.eq('category', filters.category)
      }
      // State filter - match state column OR city in state's cities
      if (filters.state && filters.state !== 'all') {
        const stateCities = STATE_CITIES[filters.state] || []
        const cityList = stateCities.map(c => `'${c}'`).join(',')
        query = query.or(`state.eq.${filters.state},city.in.(${stateCities.join(',')})`)
      }
      if (filters.city && filters.city !== 'all') {
        query = query.eq('city', filters.city)
      }
      if (filters.condition && filters.condition !== 'all') {
        query = query.eq('condition', filters.condition)
      }
      if (filters.minPrice) {
        query = query.gte('price', parseFloat(filters.minPrice))
      }
      if (filters.maxPrice) {
        query = query.lte('price', parseFloat(filters.maxPrice))
      }

      // Apply sorting
      switch (filters.sortBy) {
        case 'price_low':
          query = query.order('price', { ascending: true })
          break
        case 'price_high':
          query = query.order('price', { ascending: false })
          break
        default:
          query = query.order('created_at', { ascending: false })
      }

      const { data, error } = await query

      if (error) throw error
      setListings(data || [])
    } catch (error) {
      console.error('Error fetching listings:', error)
    } finally {
      setLoading(false)
    }
  }

  // Apply client-side distance filtering
  const filteredListings = listings.filter((listing) => {
    // If no distance filter or no user location, show all
    if (filters.distance === 'all' || !userLocation) {
      return true
    }
    
    const coords = getListingCoordinates(listing)
    if (!coords) {
      return true // Show listings without coordinates
    }
    
    const distance = getDistance(
      userLocation.lat,
      userLocation.lng,
      coords.lat,
      coords.lng
    )
    
    // Parse distance filter (e.g., "5", "10", "25", "50")
    const maxDistance = parseFloat(filters.distance)
    return distance <= maxDistance
  })

  const resetFilters = () => {
    setFilters({
      category: 'all',
      state: 'all',
      city: 'all',
      condition: 'all',
      minPrice: '',
      maxPrice: '',
      sortBy: 'newest',
      distance: 'all',
    })
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full bg-white border-b shadow-sm">
        <div className="container flex h-16 items-center gap-4 px-4 max-w-7xl mx-auto">
          <Button variant="ghost" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1 relative">
            <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              type="search"
              placeholder={t('common.search')}
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon">
                <SlidersHorizontal className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>{t('common.filter')}</SheetTitle>
              </SheetHeader>
              <div className="space-y-6 mt-6">
                {/* Category */}
                <div className="space-y-2">
                  <Label>{t('common.category')}</Label>
                  <Select
                    value={filters.category}
                    onValueChange={(value) => setFilters({ ...filters, category: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Todas" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas</SelectItem>
                      {CATEGORIES.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {t(`listing.categories.${cat}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* State */}
                <div className="space-y-2">
                  <Label>Estado</Label>
                  <Select
                    value={filters.state}
                    onValueChange={(value) => setFilters({ ...filters, state: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Todos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos</SelectItem>
                      {STATES.map((state) => (
                        <SelectItem key={state} value={state}>
                          {formatStateName(state)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* City */}
                <div className="space-y-2">
                  <Label>Ciudad</Label>
                  {filters.state && filters.state !== 'all' ? (
                    <Select
                      value={filters.city}
                      onValueChange={(value) => setFilters({ ...filters, city: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Todas" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todas</SelectItem>
                        {availableCities.map((city) => (
                          <SelectItem key={city} value={city}>
                            {formatCityName(city)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <div className="h-10 rounded-md border border-gray-300 bg-gray-50 flex items-center px-3 text-sm text-gray-500">
                      Primero selecciona un estado
                    </div>
                  )}
                </div>

                {/* Condition */}
                <div className="space-y-2">
                  <Label>{t('common.condition')}</Label>
                  <Select
                    value={filters.condition}
                    onValueChange={(value) => setFilters({ ...filters, condition: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Todas" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas</SelectItem>
                      {CONDITIONS.map((cond) => (
                        <SelectItem key={cond} value={cond}>
                          {t(`listing.condition.${cond}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Distance Filter - Only show if user has allowed geolocation */}
                {userLocation && (
                  <div className="space-y-2">
                    <Label>Distancia</Label>
                    <Select
                      value={filters.distance}
                      onValueChange={(value) => setFilters({ ...filters, distance: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Cualquier distancia" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Cualquier distancia</SelectItem>
                        <SelectItem value="5">Menos de 5 km</SelectItem>
                        <SelectItem value="10">Menos de 10 km</SelectItem>
                        <SelectItem value="25">Menos de 25 km</SelectItem>
                        <SelectItem value="50">Menos de 50 km</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Price Range */}
                <div className="space-y-2">
                  <Label>Rango de Precio (MXN)</Label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      placeholder="Mín"
                      value={filters.minPrice}
                      onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })}
                    />
                    <Input
                      type="number"
                      placeholder="Máx"
                      value={filters.maxPrice}
                      onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
                    />
                  </div>
                </div>

                {/* Sort */}
                <div className="space-y-2">
                  <Label>Ordenar por</Label>
                  <Select
                    value={filters.sortBy}
                    onValueChange={(value) => setFilters({ ...filters, sortBy: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="newest">Más recientes</SelectItem>
                      <SelectItem value="price_low">Precio: menor a mayor</SelectItem>
                      <SelectItem value="price_high">Precio: mayor a menor</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Reset */}
                <Button variant="outline" className="w-full" onClick={resetFilters}>
                  Limpiar Filtros
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      {/* Results */}
      <main className="container px-4 py-6 max-w-7xl mx-auto">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-gray-600 font-medium">
            {filteredListings.length} {filteredListings.length === 1 ? 'resultado' : 'resultados'}
            {searchQuery && ` para "${searchQuery}"`}
            {!searchQuery && filters.category && filters.category !== 'all' && ` en ${t(`listing.categories.${filters.category}`)}`}
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} className="overflow-hidden border-0 shadow-sm animate-pulse">
                <div className="aspect-square bg-gray-200" />
                <CardContent className="p-4">
                  <div className="h-4 bg-gray-200 rounded mb-2" />
                  <div className="h-6 bg-gray-200 rounded w-20" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredListings.length === 0 ? (
          <div className="text-center py-12">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gray-100 mb-4">
              <ShoppingBag className="h-10 w-10 text-gray-400" />
            </div>
            <p className="text-gray-600 font-medium">No se encontraron resultados</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {filteredListings.map((listing) => (
              <Card
                key={listing.id}
                className="marketplace-card group cursor-pointer"
                onClick={() => router.push(`/listings/${listing.id}`)}
              >
                <div className="marketplace-card-image">
                  {listing.listing_images && listing.listing_images.length > 0 ? (
                    <Image
                      src={listing.listing_images[0].image_url}
                      alt={listing.title}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-100 to-gray-200">
                      <ShoppingBag className="h-12 w-12 text-gray-300" />
                    </div>
                  )}
                </div>
                <CardContent className="p-3">
                  <h3 className="font-semibold text-sm line-clamp-2 mb-2 text-gray-900 group-hover:text-primary transition-colors">
                    {listing.title}
                  </h3>
                  <p className="text-xl font-bold text-primary mb-2">
                    ${listing.price.toLocaleString('es-MX')}
                  </p>
                  <div className="flex items-center gap-1 text-xs text-gray-500">
                    <MapPin className="h-3 w-3" />
                    <span>{formatCityName(listing.city)}</span>
                    {userLocation && (() => {
                      const coords = getListingCoordinates(listing)
                      if (coords) {
                        const distance = getDistance(
                          userLocation.lat,
                          userLocation.lng,
                          coords.lat,
                          coords.lng
                        )
                        return (
                          <span className="text-[10px] text-primary font-medium">
                            • A {formatDistance(distance)}
                          </span>
                        )
                      }
                      return null
                    })()}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

export default function SearchPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Cargando búsqueda...</p>
        </div>
      </div>
    }>
      <SearchContent />
    </Suspense>
  )
}
