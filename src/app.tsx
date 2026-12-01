import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DasiPage } from './page/dasi/DasiPage'

export function AppView() {
  const [queryClient] = useState(() => new QueryClient())

  return (
    <QueryClientProvider client={queryClient}>
      <DasiPage />
    </QueryClientProvider>
  )
}
