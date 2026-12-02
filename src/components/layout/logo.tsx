import {
  Image,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'

const logoSource = require('../../assets/gowa-logo.webp')

export function Logo({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.container, style]}>
      <Image source={logoSource} style={styles.icon} resizeMode="contain" />
      <Text style={styles.label}>gowa</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  label: {
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: -0.3,
    color: '#e9edef',
  },
})
