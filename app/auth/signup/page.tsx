'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from '@/lib/translations'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { toast } from 'sonner'
import Link from 'next/link'
import { CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { STATES, STATE_CITIES } from '@/lib/constants'
import { formatCityName, formatStateName } from '@/lib/utils/format'

export default function SignUpPage() {
  const t = useTranslations()
  const router = useRouter()
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    name: '',
    state: '',
    city: '',
    customCity: '',
    phone: '',
  })
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [availableCities, setAvailableCities] = useState<string[]>([])
  const [showCustomCity, setShowCustomCity] = useState(false)
  const supabase = createClient()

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

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Validation
    if (formData.password.length < 6) {
      toast.error('La contraseña debe tener al menos 6 caracteres')
      return
    }

    if (formData.password !== formData.confirmPassword) {
      toast.error('Las contraseñas no coinciden')
      return
    }

    // Determine final city value (custom or selected)
    const finalCity = showCustomCity && formData.customCity 
      ? formData.customCity.toLowerCase().trim().replace(/\s+/g, '_')
      : formData.city

    if (!finalCity) {
      toast.error('Debes seleccionar o escribir una ciudad')
      return
    }

    setLoading(true)

    try {
      const { data, error } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            name: formData.name,
            city: finalCity,
            phone: formData.phone,
          },
        },
      })

      if (error) {
        console.error('Signup error:', error)
        throw error
      }

      // Check if this is a duplicate email attempt
      // Supabase returns success but with identities = [] for existing unconfirmed users
      // Or returns success with a user that already exists
      if (data?.user && !data.user.identities?.length) {
        toast.error('Este correo ya está registrado. Intenta iniciar sesión.', {
          duration: 5000,
          action: {
            label: 'Ir a Login',
            onClick: () => router.push('/auth/login')
          }
        })
        return
      }

      // Successful signup
      setShowConfirmation(true)
      toast.success('¡Cuenta creada! Revisa tu correo para confirmar.')
    } catch (error: any) {
      console.error('Signup exception:', error)
      
      // Handle specific Supabase errors
      if (error.message?.includes('already registered') || 
          error.message?.includes('already exists') ||
          error.message?.includes('duplicate')) {
        toast.error('Este correo ya está registrado. Intenta iniciar sesión.', {
          duration: 5000,
          action: {
            label: 'Ir a Login',
            onClick: () => router.push('/auth/login')
          }
        })
      } else if (error.message?.includes('Invalid email')) {
        toast.error('El correo electrónico no es válido')
      } else if (error.message?.includes('Password')) {
        toast.error('La contraseña no cumple con los requisitos')
      } else {
        toast.error(error.message || 'Error al crear cuenta')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleSignup = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`
        }
      })

      if (error) {
        toast.error('Error al conectar con Google')
      }
    } catch (error) {
      toast.error('Error al conectar con Google')
    }
  }

  if (showConfirmation) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-primary/5 via-background to-primary/10">
        <Card className="w-full max-w-md shadow-xl border-0">
          <CardHeader className="space-y-3 pb-6">
            <div className="flex items-center justify-center mb-2">
              <div className="flex items-center justify-center w-20 h-20 rounded-full bg-green-100">
                <CheckCircle2 className="w-12 h-12 text-green-600" />
              </div>
            </div>
            <CardTitle className="text-2xl text-center font-bold">
              ¡Revisa tu correo!
            </CardTitle>
            <CardDescription className="text-center text-base">
              Te hemos enviado un correo de confirmación
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert className="bg-green-50 border-green-200">
              <AlertDescription className="text-sm text-green-800">
                <strong className="block mb-2">Hemos enviado un enlace de confirmación a:</strong>
                <span className="font-semibold">{formData.email}</span>
                <div className="mt-3 space-y-1">
                  <p>📧 Revisa tu bandeja de entrada</p>
                  <p>📂 Si no lo ves, revisa tu carpeta de spam</p>
                  <p>🔗 Haz clic en el enlace para activar tu cuenta</p>
                </div>
              </AlertDescription>
            </Alert>
            <div className="pt-4">
              <Button 
                onClick={() => router.push('/auth/login')} 
                className="w-full"
                variant="outline"
              >
                Ir a iniciar sesión
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-primary/5 via-background to-primary/10">
      <Card className="w-full max-w-md shadow-xl border-0">
        <CardHeader className="space-y-3 pb-6">
          <div className="flex items-center justify-center mb-2">
            <div className="flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-primary to-primary/80 shadow-lg">
              <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
            </div>
          </div>
          <CardTitle className="text-3xl text-center font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
            Hidalgo BAzar's
          </CardTitle>
          <CardDescription className="text-center text-base">
            Crea tu cuenta gratis
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSignUp} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-sm font-semibold">{t('auth.name')}</Label>
              <Input
                id="name"
                type="text"
                placeholder="Tu nombre completo"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                className="h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-semibold">{t('auth.email')}</Label>
              <Input
                id="email"
                type="email"
                placeholder="tu@email.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
                className="h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-semibold">{t('auth.password')}</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Mínimo 6 caracteres"
                  value={formData.password}
                  onChange={(e) => {
                    const newPassword = e.target.value
                    setFormData({ ...formData, password: newPassword })
                    
                    // Real-time validation
                    if (newPassword.length > 0 && newPassword.length < 6) {
                      setPasswordError('La contraseña debe tener al menos 6 caracteres')
                    } else {
                      setPasswordError('')
                    }
                  }}
                  required
                  className="h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {passwordError ? (
                <p className="text-xs text-red-500">{passwordError}</p>
              ) : (
                <p className="text-xs text-gray-500">Mínimo 6 caracteres</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-sm font-semibold">Confirmar Contraseña</Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Repite tu contraseña"
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  required
                  className="h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {formData.confirmPassword && formData.password !== formData.confirmPassword && (
                <p className="text-xs text-red-500">Las contraseñas no coinciden</p>
              )}
            </div>
            
            {/* State */}
            <div className="space-y-2">
              <Label htmlFor="state" className="text-sm font-semibold">Estado</Label>
              <Select value={formData.state} onValueChange={(value) => setFormData({ ...formData, state: value })} required>
                <SelectTrigger className="h-11">
                  <SelectValue placeholder="Selecciona tu estado" />
                </SelectTrigger>
                <SelectContent>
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
              <Label htmlFor="city" className="text-sm font-semibold">Ciudad/Municipio</Label>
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
                      <SelectValue placeholder="Selecciona tu ciudad" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableCities.map((city) => (
                        <SelectItem key={city} value={city}>
                          {formatCityName(city)}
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
            
            <div className="space-y-2">
              <Label htmlFor="phone" className="text-sm font-semibold">{t('profile.phone')} (opcional)</Label>
              <Input
                id="phone"
                type="tel"
                placeholder="664 123 4567"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="h-11"
              />
            </div>
            <Button type="submit" className="w-full h-11 text-base font-semibold mt-6" disabled={loading}>
              {loading ? 'Creando cuenta...' : 'Crear cuenta'}
            </Button>
          </form>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-gray-500">o</span>
            </div>
          </div>

          {/* Google OAuth Button */}
          <Button
            type="button"
            variant="outline"
            className="w-full h-11 text-base font-semibold bg-white hover:bg-gray-50 border-gray-300 text-gray-700"
            onClick={handleGoogleSignup}
          >
            <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Continuar con Google
          </Button>
        </CardContent>
        <CardFooter className="flex flex-col space-y-4 pb-6">
          <div className="w-full h-px bg-gradient-to-r from-transparent via-gray-300 to-transparent"></div>
          <div className="text-sm text-center text-muted-foreground">
            {t('auth.alreadyHaveAccount')}{' '}
            <Link href="/auth/login" className="text-primary hover:underline font-semibold">
              {t('auth.login')}
            </Link>
          </div>
        </CardFooter>
      </Card>
    </div>
  )
}
