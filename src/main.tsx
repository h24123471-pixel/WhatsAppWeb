import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { AppView } from './app'

const queryClient = new QueryClient()

export function Main() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AppView />
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}
