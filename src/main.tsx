import { SafeAreaProvider } from 'react-native-safe-area-context'
import { AppView } from './app'

export function Main() {
  return (
    <SafeAreaProvider>
      <AppView />
    </SafeAreaProvider>
  )
}
