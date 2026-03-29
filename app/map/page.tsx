'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import dynamic from 'next/dynamic'
import { Loader2, ArrowLeft } from 'lucide-react'
import { BAJA_CENTER } from '@/lib/utils/geo'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'

// Dynamic import to avoid SSR issues with Leaflet
const MapView = dynamic(() => import('@/components/MapView'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-screen bg-gray-100 flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-primary" />
        <p className="text-gray-500">Cargando mapa...</p>
      </div>
    </div>
  ),
})

interface Listing {
  id: string
  title: string
  price: number
  category: string
  latitude: number | null
  longitude: number | null
  city: string | null
  listing_images?: { image_url: string }[]
}

export default function MapPage() {
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    async function fetchListings() {
      try {
        const { data, error } = await supabase
          .from('listings')
          .select('id, title, price, category, latitude, longitude, city, listing_images(image_url)')
          .eq('status', 'disponible')
          .order('created_at', { ascending: false })
          .limit(500) // Limit for performance

        if (error) throw error

        setListings(data || [])
      } catch (error) {
        console.error('Error fetching listings:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchListings()
  }, [supabase])

  if (loading) {
    return (
      <div className="w-full h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-primary" />
          <p className="text-gray-500">Cargando productos...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="relative w-full h-screen">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 bg-white shadow-md p-4">
        <div className="max-w-7xl mx-auto flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push('/')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-xl font-bold text-gray-900">
              Mapa de Productos
            </h1>
            <p className="text-sm text-gray-600">
              {listings.length} productos disponibles
            </p>
          </div>
        </div>
      </div>

      {/* Map */}
      <div className="pt-20 h-full">
        <MapView 
          listings={listings}
          center={[BAJA_CENTER.lat, BAJA_CENTER.lng]}
          zoom={7}
          height="calc(100vh - 5rem)"
        />
      </div>
    </div>
  )
}
