'use client'

import { useEffect, useState, useRef } from 'react'
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet'
import { Icon, LatLngExpression, Map as LeafletMap } from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Fix Leaflet default icon issue in Next.js
if (typeof window !== 'undefined') {
  delete (Icon.Default.prototype as any)._getIconUrl
  Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  })
}

interface ListingMapProps {
  center: LatLngExpression
  position: LatLngExpression
  height?: string
  draggable?: boolean
  onPositionChange?: (lat: number, lng: number) => void
}

// Component to re-center map when center prop changes
function MapRecenter({ center }: { center: LatLngExpression }) {
  const map = useMap()
  
  useEffect(() => {
    map.setView(center, map.getZoom())
  }, [center, map])
  
  return null
}

// Component to handle draggable marker
function DraggableMarker({ 
  position, 
  draggable, 
  onPositionChange 
}: { 
  position: LatLngExpression
  draggable: boolean
  onPositionChange?: (lat: number, lng: number) => void
}) {
  const [markerPosition, setMarkerPosition] = useState(position)
  const markerRef = useRef<any>(null)

  const eventHandlers = {
    dragend() {
      const marker = markerRef.current
      if (marker != null) {
        const newPos = marker.getLatLng()
        setMarkerPosition([newPos.lat, newPos.lng])
        onPositionChange?.(newPos.lat, newPos.lng)
      }
    },
  }

  // Update marker position when prop changes
  useEffect(() => {
    setMarkerPosition(position)
  }, [position])

  return (
    <Marker
      draggable={draggable}
      eventHandlers={eventHandlers}
      position={markerPosition}
      ref={markerRef}
    />
  )
}

// Component to handle map clicks
function MapClickHandler({ 
  onClick 
}: { 
  onClick?: (lat: number, lng: number) => void 
}) {
  useMapEvents({
    click(e) {
      onClick?.(e.latlng.lat, e.latlng.lng)
    },
  })
  return null
}

export default function ListingMap({
  center,
  position,
  height = '200px',
  draggable = false,
  onPositionChange,
}: ListingMapProps) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <div className="w-full bg-gray-100 rounded-lg flex items-center justify-center" style={{ height }}>
        <p className="text-gray-500 text-sm">Cargando mapa...</p>
      </div>
    )
  }

  return (
    <div className="w-full rounded-lg overflow-hidden border border-gray-200" style={{ height }}>
      <MapContainer
        center={center}
        zoom={13}
        scrollWheelZoom={false}
        style={{ height: '100%', width: '100%' }}
        className="z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapRecenter center={center} />
        <DraggableMarker 
          position={position} 
          draggable={draggable}
          onPositionChange={onPositionChange}
        />
        {draggable && <MapClickHandler onClick={onPositionChange} />}
      </MapContainer>
    </div>
  )
}
