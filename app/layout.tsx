import './globals.css'
import { Toaster } from '@/components/ui/sonner'

export const metadata = {
  title: 'BajaMarket - Marketplace Local de Baja California',
  description: 'Compra y vende artículos usados en Baja California, México',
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
        <Toaster />
      </body>
    </html>
  )
}
