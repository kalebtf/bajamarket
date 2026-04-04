// Geolocation utilities for Hidalgo BAzar's
import { STATE_CITIES } from '@/lib/constants'

// Default coordinates for Baja California cities
export const CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  tijuana: { lat: 32.5149, lng: -117.0382 },
  mexicali: { lat: 32.6245, lng: -115.4523 },
  ensenada: { lat: 31.8667, lng: -116.5964 },
  tecate: { lat: 32.5722, lng: -116.6214 },
  rosarito: { lat: 32.3634, lng: -117.0583 },
  san_quintin: { lat: 30.5594, lng: -115.9325 },
  la_paz: { lat: 24.1426, lng: -110.3128 },
  cabo_san_lucas: { lat: 22.8905, lng: -109.9167 },
  san_jose_del_cabo: { lat: 23.0598, lng: -109.7005 },
  todos_santos: { lat: 23.4489, lng: -110.2231 },
  loreto: { lat: 26.0122, lng: -111.3479 },
}

// Baja California peninsula center for map default
export const BAJA_CENTER = { lat: 28.5, lng: -113.5 }

/**
 * Calculate distance between two coordinates using Haversine formula
 * @param lat1 Latitude of first point
 * @param lon1 Longitude of first point
 * @param lat2 Latitude of second point
 * @param lon2 Longitude of second point
 * @returns Distance in kilometers
 */
export function getDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371 // Earth's radius in kilometers
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  const distance = R * c
  
  return Math.round(distance * 10) / 10 // Round to 1 decimal
}

/**
 * Convert degrees to radians
 */
function toRad(degrees: number): number {
  return degrees * (Math.PI / 180)
}

/**
 * Get coordinates for a listing
 * Returns listing coordinates if available, otherwise city default with small random offset
 * @param listing Listing object with coordinates and city
 * @param addOffset If true, adds small random offset to city defaults (for map display)
 */
export function getListingCoordinates(
  listing: {
    id?: string
    latitude?: number | null
    longitude?: number | null
    city?: string | null
  },
  addOffset = false
): { lat: number; lng: number; isApproximate: boolean } | null {
  // If listing has explicit coordinates, use them (exact location)
  if (listing.latitude && listing.longitude) {
    return { lat: listing.latitude, lng: listing.longitude, isApproximate: false }
  }
  
  // Otherwise, use city default coordinates
  if (listing.city) {
    const cityKey = listing.city.toLowerCase().trim()
    const cityCoords = CITY_COORDINATES[cityKey]
    
    if (cityCoords) {
      if (addOffset) {
        // Add small random offset so listings don't stack on the same point
        // Creates a ~1km spread around the city center
        // Use listing ID as seed for consistent positioning (same listing = same position)
        const seed = listing.id ? hashString(listing.id) : Math.random()
        const offsetLat = (seededRandom(seed) - 0.5) * 0.02
        const offsetLng = (seededRandom(seed + 1) - 0.5) * 0.02
        
        return {
          lat: cityCoords.lat + offsetLat,
          lng: cityCoords.lng + offsetLng,
          isApproximate: true
        }
      }
      return { ...cityCoords, isApproximate: true }
    }
  }
  
  return null
}

/**
 * Simple hash function to convert string to number (for seeding random)
 */
function hashString(str: string): number {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash // Convert to 32bit integer
  }
  return Math.abs(hash) / 2147483647 // Normalize to 0-1
}

/**
 * Seeded random number generator (simple LCG)
 */
function seededRandom(seed: number): number {
  const x = Math.sin(seed) * 10000
  return x - Math.floor(x)
}

/**
 * Format distance for display
 */
export function formatDistance(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`
  }
  return `${distanceKm} km`
}

/**
 * Get user's current position
 */
export function getUserPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported'))
      return
    }
    
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
    })
  })
}

/**
 * Get category color for map pins
 */
export function getCategoryColor(category: string): string {
  const colors: Record<string, string> = {
    ropa: '#10b981', // green
    vehiculos: '#ef4444', // red
    electronica: '#3b82f6', // blue
    hogar: '#f59e0b', // amber
    deportes: '#8b5cf6', // purple
    juguetes: '#ec4899', // pink
    libros: '#6366f1', // indigo
    mascotas: '#14b8a6', // teal
    otros: '#6b7280', // gray
  }
  
  return colors[category] || colors.otros
}

/**
 * Normalize city name for consistent database storage
 * Handles: trimming, lowercase, accent removal, space normalization
 * @param city Raw city input from user
 * @returns Normalized city string (e.g., "Tijuana " -> "tijuana", "San José" -> "san_jose")
 */
export function normalizeCity(city: string): string {
  if (!city) return ''
  
  return city
    .trim()                                      // Remove leading/trailing spaces
    .toLowerCase()                               // Convert to lowercase
    .normalize('NFD')                            // Decompose accented characters
    .replace(/[\u0300-\u036f]/g, '')            // Remove accent marks
    .replace(/\s+/g, '_')                        // Replace spaces with underscores
}

/**
 * Format normalized city name for display
 * @param city Normalized city string (e.g., "san_jose_del_cabo")
 * @returns Display-friendly format (e.g., "San José del Cabo")
 */
export function formatCityDisplay(city: string): string {
  if (!city) return ''
  
  return city
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

/**
 * Baja California region boundaries
 * Approximate bounding box for Baja California + Baja California Sur
 */
export const BAJA_BOUNDARIES = {
  // Northernmost point: Near Tijuana
  north: 32.72,
  // Southernmost point: Cabo San Lucas
  south: 22.88,
  // Westernmost point: Pacific coast
  west: -117.13,
  // Easternmost point: Gulf of California coast
  east: -109.36,
}

/**
 * Check if coordinates are within Baja California region
 * @param lat Latitude
 * @param lng Longitude
 * @returns true if within Baja California or Baja California Sur
 */
export function isWithinBajaRegion(lat: number, lng: number): boolean {
  return (
    lat >= BAJA_BOUNDARIES.south &&
    lat <= BAJA_BOUNDARIES.north &&
    lng >= BAJA_BOUNDARIES.west &&
    lng <= BAJA_BOUNDARIES.east
  )
}

/**
 * Validate if a city belongs to allowed Baja states
 * @param city Normalized city name
 * @param state State code
 * @returns true if city is in Baja California or Baja California Sur
 */
export function isValidBajaCity(city: string, state: string): boolean {
  if (!city || !state) return false
  
  const allowedStates = ['baja_california', 'baja_california_sur']
  if (!allowedStates.includes(state)) return false
  
  // Check if city exists in the state's city list
  const stateCities = STATE_CITIES[state] || []
  return stateCities.includes(city)
}
