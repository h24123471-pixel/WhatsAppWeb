import type { StyleProp, ViewStyle, TextStyle, ImageStyle } from 'react-native'

type AnyStyle = StyleProp<ViewStyle | TextStyle | ImageStyle>

export function cn(...styles: (AnyStyle | false | null | undefined)[]): AnyStyle[] {
  return styles.filter((item): item is AnyStyle => Boolean(item))
}
