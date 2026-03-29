'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from '@/lib/translations'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'
import { ArrowLeft, Upload, X, ShoppingBag, MapPin, Loader2 } from 'lucide-react'
import Image from 'next/image'
import { v4 as uuidv4 } from 'uuid'
import { CATEGORIES, CONDITIONS, STATES, STATE_CITIES } from '@/lib/constants'
import { getUserPosition, CITY_COORDINATES, BAJA_CENTER } from '@/lib/utils/geo'
import dynamic from 'next/dynamic'

// Dynamic import for map component (avoid SSR)
const ListingMap = dynamic(() => import('@/components/ListingMap'), {
  ssr: false,
  loading: () => <div className="w-full h-[200px] bg-gray-100 rounded-lg animate-pulse" />,
})

export default function CreateListingPage() {
  const t = useTranslations()
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [uploadingImages, setUploadingImages] = useState(false)
  const [aiAnalyzing, setAIAnalyzing] = useState(false)
  const [images, setImages] = useState<File[]>([])
  const [imagePreviews, setImagePreviews] = useState<string[]>([])
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    category: '',
    condition: '',
    state: '',
    city: '',
    customCity: '',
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
      }
    })
  }, [])

  // Update available cities when state changes
  useEffect(() => {
    if (formData.state) {
      const cities = STATE_CITIES[formData.state] || []
      setAvailableCities(cities)
      // Reset city when state changes
      setFormData(prev => ({ ...prev, city: '', customCity: '' }))
      setShowCustomCity(false)
    } else {
      setAvailableCities([])
    }
  }, [formData.state])

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    
    // Validate each file
    for (const file of files) {
      // Check file type
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
      if (!validTypes.includes(file.type)) {
        toast.error('La imagen debe ser JPG, PNG o WEBP.')
        return
      }
      
      // Check file size (5MB max)
      const maxSize = 5 * 1024 * 1024 // 5MB in bytes
      if (file.size > maxSize) {
        toast.error('La imagen debe ser menor a 5MB.')
        return
      }
    }
    
    if (images.length + files.length > 5) {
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

  const removeImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index))
    setImagePreviews(imagePreviews.filter((_, i) => i !== index))
  }

  const uploadImages = async (listingId: string) => {
    const uploadedUrls: string[] = []
    
    for (let i = 0; i < images.length; i++) {
      const file = images[i]
      const fileExt = file.name.split('.').pop()
      const fileName = `${user.id}/${listingId}/${uuidv4()}.${fileExt}`

      const { data, error } = await supabase.storage
        .from('listing-images')
        .upload(fileName, file)

      if (error) {
        console.error('Upload error:', error)
        throw error
      }

      const { data: { publicUrl } } = supabase.storage
        .from('listing-images')
        .getPublicUrl(fileName)

      uploadedUrls.push(publicUrl)

      await supabase
        .from('listing_images')
        .insert({
          listing_id: listingId,
          image_url: publicUrl,
          position: i,
        })
    }

    return uploadedUrls
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Form validation with friendly Spanish messages
    if (images.length === 0) {
      toast.error('📸 Agrega al menos una foto de tu producto')
      return
    }

    if (!formData.title.trim()) {
      toast.error('✏️ Escribe un título para tu producto')
      document.getElementById('title-input')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    if (!formData.price || parseFloat(formData.price) <=0) {
      toast.error('💰 Ingresa un precio válido')
      document.getElementById('price-input')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    if (!formData.category) {
      toast.error('🏷️ Selecciona una categoría')
      document.getElementById('category-select')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    if (!formData.state) {
      toast.error('📍 Selecciona un estado')
      document.getElementById('state-select')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    if (!formData.city && !formData.customCity) {
      toast.error('📍 Selecciona una ciudad')
      document.getElementById('city-select')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    setLoading(true)

    try {
      if (!user) throw new Error('Debes iniciar sesión')

      // Determine final city value (custom or selected)
      const finalCity = showCustomCity && formData.customCity 
        ? formData.customCity.toLowerCase().trim().replace(/\s+/g, '_')
        : formData.city

      if (!finalCity) throw new Error('Debes seleccionar o escribir una ciudad')

      console.log('Creating listing...')

      const { data: listing, error: listingError } = await supabase
        .from('listings')
        .insert({
          user_id: user.id,
          title: formData.title,
          description: formData.description,
          price: parseFloat(formData.price),
          category: formData.category,
          condition: formData.condition,
          state: formData.state,
          city: finalCity,
          status: 'disponible',
          latitude: formData.latitude,
          longitude: formData.longitude,
        })
        .select()
        .single()

      if (listingError) {
        console.error('Listing error:', listingError)
        throw listingError
      }

      console.log('Listing created:', listing)

      if (images.length > 0) {
        setUploadingImages(true)
        console.log('Uploading images...')
        await uploadImages(listing.id)
        console.log('Images uploaded')
      }

      toast.success('¡Publicación creada exitosamente!')
      // Redirect to home page instead of listing detail
      router.push('/')
      router.refresh()
    } catch (error: any) {
      console.error('Full error:', error)
      toast.error(error.message || 'Error al crear publicación')
    } finally {
      setLoading(false)
      setUploadingImages(false)
    }
  }

  // Image compression helper
  const compressImage = (file: File, maxWidth = 800, maxHeight = 800, quality = 0.8): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.readAsDataURL(file)
      reader.onload = (event) => {
        const img = new Image()
        img.src = event.target?.result as string
        img.onload = () => {
          const canvas = document.createElement('canvas')
          let width = img.width
          let height = img.height

          // Calculate new dimensions
          if (width > height) {
            if (width > maxWidth) {
              height = (height * maxWidth) / width
              width = maxWidth
            }
          } else {
            if (height > maxHeight) {
              width = (width * maxHeight) / height
              height = maxHeight
            }
          }

          canvas.width = width
          canvas.height = height

          const ctx = canvas.getContext('2d')
          ctx?.drawImage(img, 0, 0, width, height)

          // Convert to base64
          const compressedDataUrl = canvas.toDataURL('image/jpeg', quality)
          resolve(compressedDataUrl)
        }
        img.onerror = reject
      }
      reader.onerror = reject
    })
  }

  // Check base64 size in MB
  const getBase64SizeMB = (base64: string): number => {
    const sizeInBytes = (base64.length * 3) / 4
    return sizeInBytes / (1024 * 1024)
  }

  // AI Autofill handler
  const handleAIAutofill = async () => {
    if (images.length === 0) {
      toast.error('Primero sube una foto')
      return
    }

    setAIAnalyzing(true)

    try {
      toast.info('Analizando imágenes...')
      
      // Compress images before sending
      const compressedImages: string[] = []
      
      // Limit to first 2 images to avoid payload issues
      const imagesToProcess = images.slice(0, 2)
      
      for (const image of imagesToProcess) {
        try {
          const compressed = await compressImage(image, 800, 800, 0.7)
          const sizeMB = getBase64SizeMB(compressed)
          
          // If still too large, compress more
          if (sizeMB > 1) {
            const moreCompressed = await compressImage(image, 600, 600, 0.6)
            compressedImages.push(moreCompressed)
          } else {
            compressedImages.push(compressed)
          }
        } catch (error) {
          console.error('Error compressing image:', error)
        }
      }

      // If no images were compressed successfully, use first original (but only first one)
      const imagesToSend = compressedImages.length > 0 ? compressedImages : [imagePreviews[0]]

      // Send compressed images
      const response = await fetch('/api/ai-autofill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrls: imagesToSend }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Error al analizar la imagen')
      }

      console.log('✅ AI analysis result:', result.data)

      // Auto-fill form fields
      setFormData(prev => ({
        ...prev,
        title: result.data.title || prev.title,
        description: result.data.description || prev.description,
        price: result.data.suggestedPrice?.toString() || prev.price,
        category: result.data.category || prev.category,
        condition: result.data.condition || prev.condition,
      }))

      toast.success('¡Formulario completado con IA!')
    } catch (error: any) {
      console.error('AI Autofill Error:', error)
      if (error.message?.includes('413') || error.message?.includes('Too Large') || error.message?.includes('Content Too Large')) {
        toast.error('No se pudo analizar las imágenes. Intenta con fotos más pequeñas.')
      } else {
        toast.error(error.message || 'Error al analizar las imágenes')
      }
    } finally {
      setAIAnalyzing(false)
    }
  }

  // Geolocation handler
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
      // Friendly info message, not scary error
      toast.info('Para usar tu ubicación, habilita los permisos de ubicación en tu navegador. También puedes seleccionar tu ciudad en el mapa.')
      // Still show the map so user can select manually
      setShowLocationMap(true)
      // Set to Baja center as default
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

  if (!user) {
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
          <h1 className="text-lg font-bold">Crear Publicación</h1>
        </div>
      </header>

      <main className="container max-w-3xl px-4 py-6 mx-auto">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Images */}
          <Card className="border-0 shadow-md">
            <CardHeader className="border-b bg-gray-50">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg">Fotos</CardTitle>
                  <p className="text-sm text-gray-500 mt-1">Agrega hasta 5 fotos de tu artículo</p>
                </div>
                {images.length > 0 && (
                  <Button
                    type="button"
                    onClick={handleAIAutofill}
                    disabled={aiAnalyzing}
                    className="bg-gradient-to-r from-purple-500 to-primary hover:from-purple-600 hover:to-primary/90"
                  >
                    {aiAnalyzing ? '🤖 Analizando...' : '✨ Generar con IA'}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid grid-cols-3 gap-4">
                {imagePreviews.map((preview, index) => (
                  <div key={index} className="relative aspect-square rounded-xl overflow-hidden border-2 border-gray-200 shadow-sm">
                    <Image src={preview} alt={`Preview ${index + 1}`} fill className="object-cover" />
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      className="absolute top-2 right-2 h-8 w-8 rounded-full shadow-lg"
                      onClick={() => removeImage(index)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                {images.length < 5 && (
                  <label className="aspect-square rounded-xl border-2 border-dashed border-gray-300 flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50 hover:border-primary transition-all">
                    <Upload className="h-10 w-10 text-gray-400 mb-2" />
                    <span className="text-sm text-gray-500 font-medium">Agregar foto</span>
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
              <CardTitle className="text-lg">Detalles del Artículo</CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-5">
              <div className="space-y-2">
                <Label htmlFor="title" className="text-sm font-semibold">Título *</Label>
                <Input
                  id="title-input"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                  placeholder="Ej: iPhone 13 Pro Max 256GB"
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
                  placeholder="Describe tu artículo: estado, características, razón de venta..."
                  className="resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="price" className="text-sm font-semibold">Precio (MXN) *</Label>
                  <Input
                    id="price-input"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    required
                    placeholder="0.00"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="condition" className="text-sm font-semibold">Condición *</Label>
                  <Select value={formData.condition} onValueChange={(value) => setFormData({ ...formData, condition: value })} required>
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Selecciona" />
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
              </div>

              <div className="space-y-2">
                <Label htmlFor="category" className="text-sm font-semibold">Categoría *</Label>
                <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })} required>
                  <SelectTrigger id="category-select" className="h-11">
                    <SelectValue placeholder="Selecciona una categoría" />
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
            {loading ? (uploadingImages ? 'Subiendo imágenes...' : 'Creando...') : 'Publicar Artículo'}
          </Button>
        </form>
      </main>
    </div>
  )
}
