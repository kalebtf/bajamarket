'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { useTranslations } from '@/lib/translations'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'
import { ArrowLeft, Upload, X, MapPin, Loader2 } from 'lucide-react'
import Image from 'next/image'
import { v4 as uuidv4 } from 'uuid'
import { CATEGORIES, CONDITIONS, STATES, STATE_CITIES } from '@/lib/constants'
import { getUserPosition, CITY_COORDINATES, BAJA_CENTER } from '@/lib/utils/geo'
import dynamic from 'next/dynamic'

// Dynamic import for map component (avoid SSR)
const ListingMap = dynamic(() => import('@/components/ListingMap'), {
  ssr: false,
  loading: () => <div className="w-full h-[250px] bg-gray-100 rounded-lg animate-pulse" />,
})

const STATUSES = ['disponible', 'apartado', 'vendido']

export default function EditListingPage() {
  const t = useTranslations()
  const router = useRouter()
  const params = useParams()
  const listingId = params?.id as string
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [fetchingListing, setFetchingListing] = useState(true)
  const [uploadingImages, setUploadingImages] = useState(false)
  const [images, setImages] = useState<File[]>([])
  const [imagePreviews, setImagePreviews] = useState<string[]>([])
  const [existingImages, setExistingImages] = useState<any[]>([])
  const [originalPrice, setOriginalPrice] = useState<number>(0)
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    category: '',
    condition: '',
    state: '',
    city: '',
    customCity: '',
    status: 'disponible',
    latitude: null as number | null,
    longitude: null as number | null,
  })
  const supabase = createClient()

  // Available cities based on selected state
  const [availableCities, setAvailableCities] = useState<string[]>([])
  const [showCustomCity, setShowCustomCity] = useState(false)
  
  // Geolocation state
  const [gettingLocation, setGettingLocation] = useState(false)
  const [showLocationMap, setShowLocationMap] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push('/auth/login')
      } else {
        setUser(session.user)
        fetchListing(session.user.id)
      }
    })
  }, [])

  // Update available cities when state changes
  useEffect(() => {
    if (formData.state) {
      const cities = STATE_CITIES[formData.state] || []
      setAvailableCities(cities)
      
      // Check if current city is in the list
      if (formData.city && !cities.includes(formData.city)) {
        setShowCustomCity(true)
      }
    } else {
      setAvailableCities([])
    }
  }, [formData.state])

  const fetchListing = async (userId: string) => {
    try {
      setFetchingListing(true)
      const { data, error } = await supabase
        .from('listings')
        .select(`
          *,
          listing_images(id, image_url, position)
        `)
        .eq('id', listingId)
        .single()

      if (error) throw error

      if (data.user_id !== userId) {
        toast.error('No tienes permiso para editar esta publicación')
        router.push('/')
        return
      }

      // Check if city is custom (not in any state list)
      let isCustomCity = true
      let detectedState = data.state || ''
      
      if (!detectedState) {
        // Try to detect state from city
        for (const [state, cities] of Object.entries(STATE_CITIES)) {
          if (cities.includes(data.city)) {
            detectedState = state
            isCustomCity = false
            break
          }
        }
      } else {
        // Check if city is in the state's list
        const stateCities = STATE_CITIES[detectedState] || []
        isCustomCity = !stateCities.includes(data.city)
      }

      setFormData({
        title: data.title,
        description: data.description || '',
        price: data.price.toString(),
        category: data.category,
        condition: data.condition,
        state: detectedState,
        city: isCustomCity ? '' : data.city,
        customCity: isCustomCity ? data.city : '',
        status: data.status,
        latitude: data.latitude,
        longitude: data.longitude,
      })

      // Show map if coordinates exist
      if (data.latitude && data.longitude) {
        setShowLocationMap(true)
      }

      // Store original price for price drop detection
      setOriginalPrice(data.price)
      setShowCustomCity(isCustomCity)
      setExistingImages(data.listing_images || [])
    } catch (error: any) {
      console.error('Error fetching listing:', error)
      toast.error('Error al cargar la publicación')
      router.push('/')
    } finally {
      setFetchingListing(false)
    }
  }

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (existingImages.length + images.length + files.length > 5) {
      toast.error('Máximo 5 imágenes permitidas')
      return
    }

    setImages([...images, ...files])
    
    files.forEach(file => {
      const reader = new FileReader()
      reader.onloadend = () => {
        setImagePreviews(prev => [...prev, reader.result as string])
      }
      reader.readAsDataURL(file)
    })
  }

  const removeNewImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index))
    setImagePreviews(imagePreviews.filter((_, i) => i !== index))
  }

  const removeExistingImage = async (imageId: string) => {
    try {
      const { error } = await supabase
        .from('listing_images')
        .delete()
        .eq('id', imageId)

      if (error) throw error
      setExistingImages(existingImages.filter(img => img.id !== imageId))
      toast.success('Imagen eliminada')
    } catch (error: any) {
      toast.error('Error al eliminar imagen')
    }
  }

  const uploadNewImages = async (listingId: string) => {
    for (let i = 0; i < images.length; i++) {
      const file = images[i]
      const fileExt = file.name.split('.').pop()
      const fileName = `${user.id}/${listingId}/${uuidv4()}.${fileExt}`

      const { error: uploadError } = await supabase.storage
        .from('listing-images')
        .upload(fileName, file)

      if (uploadError) throw uploadError

      const { data: { publicUrl } } = supabase.storage
        .from('listing-images')
        .getPublicUrl(fileName)

      await supabase
        .from('listing_images')
        .insert({
          listing_id: listingId,
          image_url: publicUrl,
          position: existingImages.length + i,
        })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      // Determine final city value (custom or selected)
      const finalCity = showCustomCity && formData.customCity 
        ? formData.customCity.toLowerCase().trim().replace(/\s+/g, '_')
        : formData.city

      if (!finalCity) throw new Error('Debes seleccionar o escribir una ciudad')

      const newPrice = parseFloat(formData.price)
      
      // Prepare update data
      const updateData: any = {
        title: formData.title,
        description: formData.description,
        price: newPrice,
        category: formData.category,
        condition: formData.condition,
        state: formData.state,
        city: finalCity,
        status: formData.status,
        latitude: formData.latitude,
        longitude: formData.longitude,
      }

      // If price is lowered, save the old price in previous_price
      if (newPrice < originalPrice) {
        updateData.previous_price = originalPrice
      }

      const { error: updateError } = await supabase
        .from('listings')
        .update(updateData)
        .eq('id', listingId)

      if (updateError) throw updateError

      if (images.length > 0) {
        setUploadingImages(true)
        await uploadNewImages(listingId)
      }

      toast.success('¡Publicación actualizada!')
      router.push(`/listings/${listingId}`)
    } catch (error: any) {
      console.error('Error:', error)
      toast.error(error.message || 'Error al actualizar publicación')
    } finally {
      setLoading(false)
      setUploadingImages(false)
    }
  }

  // Geolocation handlers
  const handleGetLocation = async () => {
    setGettingLocation(true)
    try {
      const position = await getUserPosition()
      setFormData(prev => ({
        ...prev,
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      }))
      setShowLocationMap(true)
      toast.success('Ubicación obtenida')
    } catch (error: any) {
      console.error('Geolocation error:', error)
      toast.info('Para usar tu ubicación, habilita los permisos de ubicación en tu navegador. También puedes seleccionar tu ciudad en el mapa.')
      setShowLocationMap(true)
      setFormData(prev => ({
        ...prev,
        latitude: BAJA_CENTER.lat,
        longitude: BAJA_CENTER.lng,
      }))
    } finally {
      setGettingLocation(false)
    }
  }

  const handleLocationChange = (lat: number, lng: number) => {
    setFormData(prev => ({
      ...prev,
      latitude: lat,
      longitude: lng,
    }))
  }

  const handleCitySelect = (cityKey: string) => {
    const coords = CITY_COORDINATES[cityKey]
    if (coords) {
      setFormData(prev => ({
        ...prev,
        latitude: coords.lat,
        longitude: coords.lng,
      }))
      setShowLocationMap(true)
    }
  }

  if (fetchingListing) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <p className="text-gray-600">Cargando...</p>
    </div>
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <header className="sticky top-0 z-50 w-full bg-white border-b shadow-sm">
        <div className="container flex h-16 items-center px-4 max-w-3xl mx-auto">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="mr-2">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-lg font-bold">Editar Publicación</h1>
        </div>
      </header>

      <main className="container max-w-3xl px-4 py-6 mx-auto">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Images */}
          <Card className="border-0 shadow-md">
            <CardHeader className="border-b bg-gray-50">
              <CardTitle className="text-lg">Fotos</CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid grid-cols-3 gap-4">
                {existingImages.map((img) => (
                  <div key={img.id} className="relative aspect-square rounded-xl overflow-hidden border-2 border-gray-200 shadow-sm">
                    <Image src={img.image_url} alt="Existing" fill className="object-cover" />
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      className="absolute top-2 right-2 h-8 w-8 rounded-full shadow-lg"
                      onClick={() => removeExistingImage(img.id)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                {imagePreviews.map((preview, index) => (
                  <div key={`new-${index}`} className="relative aspect-square rounded-xl overflow-hidden border-2 border-primary shadow-sm">
                    <Image src={preview} alt={`Preview ${index + 1}`} fill className="object-cover" />
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      className="absolute top-2 right-2 h-8 w-8 rounded-full shadow-lg"
                      onClick={() => removeNewImage(index)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                {existingImages.length + images.length < 5 && (
                  <label className="aspect-square rounded-xl border-2 border-dashed border-gray-300 flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50 hover:border-primary transition-all">
                    <Upload className="h-10 w-10 text-gray-400 mb-2" />
                    <span className="text-sm text-gray-500 font-medium">Agregar</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={handleImageChange}
                    />
                  </label>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Details */}
          <Card className="border-0 shadow-md">
            <CardHeader className="border-b bg-gray-50">
              <CardTitle className="text-lg">Detalles</CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-5">
              <div className="space-y-2">
                <Label htmlFor="title" className="text-sm font-semibold">Título *</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                  className="h-11"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description" className="text-sm font-semibold">Descripción</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={4}
                  className="resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="price" className="text-sm font-semibold">Precio (MXN) *</Label>
                  <Input
                    id="price"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    required
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="status" className="text-sm font-semibold">Estado *</Label>
                  <Select value={formData.status} onValueChange={(value) => setFormData({ ...formData, status: value })}>
                    <SelectTrigger className="h-11">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((status) => (
                        <SelectItem key={status} value={status}>
                          {t(`listing.status.${status}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="category" className="text-sm font-semibold">Categoría *</Label>
                <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {t(`listing.categories.${cat}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="condition" className="text-sm font-semibold">Condición *</Label>
                <Select value={formData.condition} onValueChange={(value) => setFormData({ ...formData, condition: value })}>
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CONDITIONS.map((cond) => (
                      <SelectItem key={cond} value={cond}>
                        {t(`listing.condition.${cond}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="state" className="text-sm font-semibold">Estado *</Label>
                <Select value={formData.state} onValueChange={(value) => setFormData({ ...formData, state: value })} required>
                  <SelectTrigger className="h-11">
                    <SelectValue placeholder="Selecciona un estado" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATES.map((state) => (
                      <SelectItem key={state} value={state}>
                        {t(`listing.states.${state}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="city" className="text-sm font-semibold">Ciudad/Municipio *</Label>
                {formData.state ? (
                  <>
                    <Select 
                      value={showCustomCity ? 'otra' : formData.city} 
                      onValueChange={(value) => {
                        if (value === 'otra') {
                          setShowCustomCity(true)
                          setFormData({ ...formData, city: '' })
                        } else {
                          setShowCustomCity(false)
                          setFormData({ ...formData, city: value, customCity: '' })
                        }
                      }} 
                      required={!showCustomCity}
                    >
                      <SelectTrigger className="h-11">
                        <SelectValue placeholder="¿Dónde está ubicado?" />
                      </SelectTrigger>
                      <SelectContent>
                        {availableCities.map((city) => (
                          <SelectItem key={city} value={city}>
                            {t(`listing.cities.${city}`)}
                          </SelectItem>
                        ))}
                        <SelectItem value="otra">Otra ciudad/municipio</SelectItem>
                      </SelectContent>
                    </Select>
                    
                    {showCustomCity && (
                      <div className="mt-2">
                        <Input
                          placeholder="Escribe tu ciudad o municipio"
                          value={formData.customCity}
                          onChange={(e) => setFormData({ ...formData, customCity: e.target.value })}
                          required
                          className="h-11"
                        />
                      </div>
                    )}
                  </>
                ) : (
                  <div className="h-11 rounded-md border border-gray-300 bg-gray-50 flex items-center px-3 text-sm text-gray-500">
                    Primero selecciona un estado
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Location Card */}
          <Card className="border-0 shadow-md">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <MapPin className="h-5 w-5 text-primary" />
                Ubicación del producto (opcional)
              </CardTitle>
              <p className="text-sm text-gray-600 mt-1">
                Comparte la ubicación aproximada para que los compradores sepan dónde está el producto
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button
                type="button"
                variant="outline"
                className="w-full h-11"
                onClick={handleGetLocation}
                disabled={gettingLocation}
              >
                {gettingLocation ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Obteniendo ubicación...
                  </>
                ) : formData.latitude && formData.longitude ? (
                  <>
                    <MapPin className="mr-2 h-4 w-4" />
                    Actualizar mi ubicación
                  </>
                ) : (
                  <>
                    <MapPin className="mr-2 h-4 w-4" />
                    📍 Usar mi ubicación actual
                  </>
                )}
              </Button>

              {formData.latitude && formData.longitude && showLocationMap && (
                <div className="space-y-3">
                  <p className="text-sm text-gray-700 font-medium">
                    Haz clic en el mapa para seleccionar la ubicación de tu producto
                  </p>
                  <ListingMap
                    center={[formData.latitude, formData.longitude]}
                    position={[formData.latitude, formData.longitude]}
                    height="250px"
                    draggable={true}
                    onPositionChange={handleLocationChange}
                  />
                  <p className="text-xs text-gray-500 italic">
                    💡 Arrastra el pin para ajustar la ubicación. La ubicación es aproximada. Los compradores verán la zona, no tu dirección exacta.
                  </p>
                </div>
              )}

              {/* City Selector Fallback */}
              <div className="space-y-2">
                <Label className="text-sm text-gray-700">O selecciona una ciudad:</Label>
                <Select onValueChange={handleCitySelect}>
                  <SelectTrigger className="h-11">
                    <SelectValue placeholder="Selecciona tu ciudad" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tijuana">Tijuana</SelectItem>
                    <SelectItem value="mexicali">Mexicali</SelectItem>
                    <SelectItem value="ensenada">Ensenada</SelectItem>
                    <SelectItem value="tecate">Tecate</SelectItem>
                    <SelectItem value="rosarito">Rosarito</SelectItem>
                    <SelectItem value="san_quintin">San Quintín</SelectItem>
                    <SelectItem value="la_paz">La Paz</SelectItem>
                    <SelectItem value="cabo_san_lucas">Cabo San Lucas</SelectItem>
                    <SelectItem value="san_jose_del_cabo">San José del Cabo</SelectItem>
                    <SelectItem value="todos_santos">Todos Santos</SelectItem>
                    <SelectItem value="loreto">Loreto</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Button 
            type="submit" 
            className="w-full h-12 text-base font-semibold shadow-md" 
            disabled={loading || uploadingImages}
          >
            {loading ? (uploadingImages ? 'Subiendo imágenes...' : 'Guardando...') : 'Guardar Cambios'}
          </Button>
        </form>
      </main>
    </div>
  )
}
