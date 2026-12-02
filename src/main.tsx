import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'
import { ThemeProvider } from 'next-themes'
import { HashRouter } from 'react-router-dom'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import gowaLogo from '@/assets/gowa-logo.webp'
import './global.css'
import './styles/layout-shell.css'
import App from './App.tsx'

const applyIconHref = (selector: string, rel: string, href: string) => {
  let el = document.querySelector<HTMLLinkElement>(selector)
  if (!el) {
    el = document.createElement('link')
    el.rel = rel
    document.head.appendChild(el)
  }
  el.type = 'image/webp'
  el.href = href
}

applyIconHref('link[rel="icon"]', 'icon', gowaLogo)
applyIconHref('link[rel="apple-touch-icon"]', 'apple-touch-icon', gowaLogo)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <TooltipProvider>
          <HashRouter>
            <App />
          </HashRouter>
        </TooltipProvider>
        <Toaster richColors position="top-right" />
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
)
