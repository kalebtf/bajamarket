import './globals.css'
import 'leaflet/dist/leaflet.css'
import { Toaster } from '@/components/ui/sonner'
import BottomNav from '@/components/BottomNav'

export const metadata = {
  title: "Hidalgo BAzar's - Compra y vende en tu comunidad",
  description: 'Marketplace local para comprar y vender artículos usados en tu comunidad',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="es">
      <head>
        <script dangerouslySetInnerHTML={{__html:'window.addEventListener("error",function(e){if(e.error instanceof DOMException&&e.error.name==="DataCloneError"&&e.message&&e.message.includes("PerformanceServerTiming")){e.stopImmediatePropagation();e.preventDefault()}},true);'}} />
      </head>
      <body>
        {children}
        <BottomNav />
        <Toaster />
      </body>
    </html>
  )
}
