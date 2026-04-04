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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { toast } from 'sonner'
import { ArrowLeft, Upload, Camera } from 'lucide-react'
import { v4 as uuidv4 } from 'uuid'
import { STATE_CITIES } from '@/lib/constants'
import { formatCityName, formatStateName } from '@/lib/utils/format'

export default function ProfileSettingsPage() {
  const t = useTranslations()
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    state: '',
    city: '',
    phone: '',
    bio: '',
    instagram: '',
    facebook: '',
    tiktok: '',
  })
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const supabase = createClient()

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push('/auth/login')
      } else {
        setUser(session.user)
        fetchProfile(session.user.id)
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
      setFormData({
        name: data.name || '',
        state: data.state || '',
        city: data.city || '',
        phone: data.phone || '',
        bio: data.bio || '',
        instagram: data.instagram || '',
        facebook: data.facebook || '',
        tiktok: data.tiktok || '',
      })
    } catch (error) {
      console.error('Error fetching profile:', error)
    }
  }

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 5 * 1024 * 1024) {
      toast.error('La imagen debe ser menor a 5MB')
      return
    }

    setAvatarFile(file)
    const reader = new FileReader()
    reader.onloadend = () => {
      setAvatarPreview(reader.result as string)
    }
    reader.readAsDataURL(file)
  }

  const uploadAvatar = async () => {
    if (!avatarFile || !user) return null

    try {
      const fileExt = avatarFile.name.split('.').pop()
      const fileName = `${user.id}/avatar-${uuidv4()}.${fileExt}`

      const { error: uploadError } = await supabase.storage
        .from('listing-images')
        .upload(fileName, avatarFile)

      if (uploadError) throw uploadError

      const { data: { publicUrl } } = supabase.storage
        .from('listing-images')
        .getPublicUrl(fileName)

      return publicUrl
    } catch (error) {
      console.error('Error uploading avatar:', error)
      throw error
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      let avatarUrl = profile?.avatar_url

      if (avatarFile) {
        setUploadingAvatar(true)
        avatarUrl = await uploadAvatar()
      }

      const { error } = await supabase
        .from('users')
        .update({
          name: formData.name,
          state: formData.state,
          city: formData.city, // Already normalized from dropdown
          phone: formData.phone,
          bio: formData.bio,
          instagram: formData.instagram,
          facebook: formData.facebook,
          tiktok: formData.tiktok,
          avatar_url: avatarUrl,
        })
        .eq('id', user.id)

      if (error) throw error

      toast.success('¡Perfil actualizado!')
      router.push('/profile')
    } catch (error: any) {
      console.error('Error:', error)
      toast.error(error.message || 'Error al actualizar perfil')
    } finally {
      setLoading(false)
      setUploadingAvatar(false)
    }
  }

  if (!user || !profile) {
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
          <h1 className="text-lg font-bold">Configuración</h1>
        </div>
      </header>

      <main className="container max-w-3xl px-4 py-6 mx-auto">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Avatar */}
          <Card className="border-0 shadow-md">
            <CardHeader className="border-b bg-gray-50">
              <CardTitle className="text-lg">Foto de Perfil</CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="flex items-center gap-6">
                <div className="relative">
                  <Avatar className="h-24 w-24">
                    <AvatarImage src={avatarPreview || profile.avatar_url} />
                    <AvatarFallback className="text-2xl">
                      {formData.name?.[0]?.toUpperCase() || '?'}
                    </AvatarFallback>
                  </Avatar>
                  <label className="absolute bottom-0 right-0 p-2 bg-primary text-white rounded-full cursor-pointer hover:bg-primary/90 transition-all shadow-lg">
                    <Camera className="h-4 w-4" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleAvatarChange}
                    />
                  </label>
                </div>
                <div>
                  <p className="font-semibold text-gray-900">{formData.name}</p>
                  <p className="text-sm text-gray-500">Haz clic en el ícono para cambiar tu foto</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Personal Info */}
          <Card className="border-0 shadow-md">
            <CardHeader className="border-b bg-gray-50">
              <CardTitle className="text-lg">Información Personal</CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-5">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-sm font-semibold">Nombre completo *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  className="h-11"
                  placeholder="Tu nombre"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="state" className="text-sm font-semibold">Estado *</Label>
                <Select value={formData.state} onValueChange={(value) => setFormData({ ...formData, state: value, city: '' })} required>
                  <SelectTrigger className="h-11">
                    <SelectValue placeholder="Selecciona tu estado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="baja_california">Baja California</SelectItem>
                    <SelectItem value="baja_california_sur">Baja California Sur</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="city" className="text-sm font-semibold">Ciudad *</Label>
                {formData.state ? (
                  <Select 
                    value={formData.city} 
                    onValueChange={(value) => setFormData({ ...formData, city: value })} 
                    required
                  >
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Selecciona tu ciudad" />
                    </SelectTrigger>
                    <SelectContent>
                      {(STATE_CITIES[formData.state] || []).map((city) => (
                        <SelectItem key={city} value={city}>
                          {formatCityName(city)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <div className="h-11 rounded-md border border-gray-300 bg-gray-50 flex items-center px-3 text-sm text-gray-500">
                    Primero selecciona un estado
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone" className="text-sm font-semibold">Teléfono</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="h-11"
                  placeholder="664 123 4567"
                />
                <p className="text-xs text-gray-500">Para contacto por WhatsApp</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="bio" className="text-sm font-semibold">Biografía</Label>
                <Textarea
                  id="bio"
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  rows={4}
                  className="resize-none"
                  placeholder="Cuéntanos un poco sobre ti..."
                />
                <p className="text-xs text-gray-500">Máximo 500 caracteres</p>
              </div>
            </CardContent>
          </Card>

          {/* Social Media */}
          <Card className="border-0 shadow-md">
            <CardHeader className="border-b bg-gray-50">
              <CardTitle className="text-lg">Redes Sociales</CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-5">
              <div className="space-y-2">
                <Label htmlFor="instagram" className="text-sm font-semibold">Instagram</Label>
                <Input
                  id="instagram"
                  value={formData.instagram}
                  onChange={(e) => setFormData({ ...formData, instagram: e.target.value })}
                  className="h-11"
                  placeholder="@tu_usuario_de_instagram"
                />
                <p className="text-xs text-gray-500">Solo tu nombre de usuario, sin el link completo</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="facebook" className="text-sm font-semibold">Facebook</Label>
                <Input
                  id="facebook"
                  value={formData.facebook}
                  onChange={(e) => setFormData({ ...formData, facebook: e.target.value })}
                  className="h-11"
                  placeholder="facebook.com/tu.perfil"
                />
                <p className="text-xs text-gray-500">Tu URL de Facebook o nombre de usuario</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="tiktok" className="text-sm font-semibold">TikTok</Label>
                <Input
                  id="tiktok"
                  value={formData.tiktok}
                  onChange={(e) => setFormData({ ...formData, tiktok: e.target.value })}
                  className="h-11"
                  placeholder="@tu_usuario_de_tiktok"
                />
                <p className="text-xs text-gray-500">Solo tu nombre de usuario, sin el link completo</p>
              </div>
            </CardContent>
          </Card>

          {/* Account Info */}
          <Card className="border-0 shadow-md bg-gray-50">
            <CardHeader>
              <CardTitle className="text-lg">Información de Cuenta</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label className="text-sm font-semibold text-gray-700">Email</Label>
                <p className="text-gray-900">{user.email}</p>
                <p className="text-xs text-gray-500 mt-1">No se puede cambiar el email</p>
              </div>
            </CardContent>
          </Card>

          <Button 
            type="submit" 
            className="w-full h-12 text-base font-semibold shadow-md" 
            disabled={loading || uploadingAvatar}
          >
            {loading ? (uploadingAvatar ? 'Subiendo foto...' : 'Guardando...') : 'Guardar Cambios'}
          </Button>
        </form>
      </main>
    </div>
  )
}
