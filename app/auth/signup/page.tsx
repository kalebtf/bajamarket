'use client'

import { useState } from 'react'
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
import { CheckCircle2 } from 'lucide-react'

const CITIES = ['tijuana', 'ensenada', 'rosarito', 'mexicali', 'tecate']

export default function SignUpPage() {
  const t = useTranslations()
  const router = useRouter()
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    name: '',
    city: '',
    phone: '',
  })
  const [loading, setLoading] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const supabase = createClient()

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const { data, error } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            name: formData.name,
            city: formData.city,
            phone: formData.phone,
          },
        },
      })

      if (error) throw error

      // Show confirmation message
      setShowConfirmation(true)
      toast.success('¡Cuenta creada! Revisa tu correo para confirmar.')
    } catch (error: any) {
      toast.error(error.message || 'Error al crear cuenta')
    } finally {
      setLoading(false)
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
            BajaMarket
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
              <Input
                id="password"
                type="password"
                placeholder="Mínimo 6 caracteres"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
                minLength={6}
                className="h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="city" className="text-sm font-semibold">{t('common.city')}</Label>
              <Select value={formData.city} onValueChange={(value) => setFormData({ ...formData, city: value })} required>
                <SelectTrigger className="h-11">
                  <SelectValue placeholder="Selecciona tu ciudad" />
                </SelectTrigger>
                <SelectContent>
                  {CITIES.map((city) => (
                    <SelectItem key={city} value={city} className="capitalize">
                      {t(`listing.cities.${city}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
