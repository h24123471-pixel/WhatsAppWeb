import { type ReactNode } from 'react'
import {
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'

export const TARGET_MIN_DP = 600

export function useDpScale() {
  const { width, height } = useWindowDimensions()
  const shortestSideDp = Math.min(width, height)
  const isBelow600Dp = shortestSideDp < TARGET_MIN_DP
  const dpScale = isBelow600Dp
    ? TARGET_MIN_DP / Math.max(shortestSideDp, 1)
    : 1

  const scaleStyle: ViewStyle | null = isBelow600Dp
    ? {
        width: width * dpScale,
        height: height * dpScale,
        transform: [
          { translateX: -(width * dpScale - width) / 2 },
          { translateY: -(height * dpScale - height) / 2 },
          { scale: 1 / dpScale },
        ],
      }
    : null

  return {
    width,
    height,
    shortestSideDp,
    isBelow600Dp,
    dpScale,
    scaleStyle,
  }
}

export function DpScaleView({
  children,
  style,
}: {
  children: ReactNode
  style?: StyleProp<ViewStyle>
}) {
  const { scaleStyle } = useDpScale()

  return <View style={[styles.frame, scaleStyle, style]}>{children}</View>
}

const styles = StyleSheet.create({
  frame: {
    flex: 1,
  },
})
