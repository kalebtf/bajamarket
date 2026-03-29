'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import { Icon, LatLngExpression } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { getCategoryColor, getListingCoordinates } from '@/lib/utils/geo'
import Link from 'next/link'
import Image from 'next/image'

// Fix Leaflet default icon issue in Next.js
if (typeof window !== 'undefined') {
  delete (Icon.Default.prototype as any)._getIconUrl
  Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  })
}

interface Listing {
  id: string
  title: string
  price: number
  category: string
  latitude?: number | null
  longitude?: number | null
  city?: string | null
  listing_images?: { image_url: string }[]
}

interface MapViewProps {
  listings: Listing[]
  center?: LatLngExpression
  zoom?: number
  height?: string
}

// Component to recenter map when listings change
function MapController({ center }: { center: LatLngExpression }) {
  const map = useMap()
  useEffect(() => {
    map.setView(center, map.getZoom())
  }, [center, map])
  return null
}

export default function MapView({ 
  listings, 
  center = [28.5, -113.5], 
  zoom = 7,
  height = '100vh'
}: MapViewProps) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <div className="w-full bg-gray-100 flex items-center justify-center" style={{ height }}>
        <p className="text-gray-500">Cargando mapa...</p>
      </div>
    )
  }

  return (
    <div className="w-full" style={{ height }}>
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom={true}
        style={{ height: '100%', width: '100%' }}
        className="z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapController center={center} />
        
        {listings.map((listing) => {
          const coords = getListingCoordinates(listing, true) // Add offset for map display
          if (!coords) return null

          const categoryColor = getCategoryColor(listing.category)
          
          // Create custom colored marker
          const customIcon = new Icon({
            iconUrl: `data:image/svg+xml;base64,${btoa(`
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="32" height="32">
                <path fill="${categoryColor}" stroke="white" stroke-width="2" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
              </svg>
            `)}`,
            iconSize: [32, 32],
            iconAnchor: [16, 32],
            popupAnchor: [0, -32],
          })

          return (
            <Marker 
              key={listing.id} 
              position={[coords.lat, coords.lng]}
              icon={customIcon}
            >
              <Popup className="custom-popup">
                <div className="w-48">
                  {listing.listing_images && listing.listing_images.length > 0 && (
                    <div className="relative w-full h-32 mb-2 rounded overflow-hidden">
                      <Image
                        src={listing.listing_images[0].image_url}
                        alt={listing.title}
                        fill
                        className="object-cover"
                        sizes="192px"
                      />
                    </div>
                  )}
                  <h3 className="font-semibold text-sm mb-1 line-clamp-2">{listing.title}</h3>
                  <p className="text-lg font-bold text-primary mb-2">
                    ${listing.price.toLocaleString('es-MX')}
                  </p>
                  <Link 
                    href={`/listings/${listing.id}`}
                    className="inline-block w-full text-center bg-primary text-white px-3 py-1.5 rounded text-sm font-semibold hover:bg-primary/90"
                  >
                    Ver producto
                  </Link>
                </div>
              </Popup>
            </Marker>
          )
        })}
      </MapContainer>
    </div>
  )
}
