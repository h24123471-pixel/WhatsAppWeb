import { useMemo, useState, type ReactNode } from 'react'
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native'

export const DP_DESIGN_WIDTH = 600

export interface DpScaleViewProps {
  children: ReactNode
  designWidth?: number
  style?: StyleProp<ViewStyle>
}

export function DpScaleView({
  children,
  designWidth = DP_DESIGN_WIDTH,
  style,
}: DpScaleViewProps) {
  const [size, setSize] = useState({ width: 0, height: 0 })

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout
    if (width > 0 && height > 0 && (width !== size.width || height !== size.height)) {
      setSize({ width, height })
    }
  }

  const metrics = useMemo(() => {
    if (size.width <= 0 || size.height <= 0 || designWidth <= 0) {
      return { scale: 1, baseWidth: size.width, baseHeight: size.height }
    }
    const scale = Math.min(1, size.width / designWidth)
    return {
      scale,
      baseWidth: size.width / scale,
      baseHeight: size.height / scale,
    }
  }, [size.width, size.height, designWidth])

  const shouldScale = metrics.scale < 0.999 && size.width > 0 && size.height > 0

  return (
    <View style={[styles.outer, style]} onLayout={handleLayout}>
      {shouldScale ? (
        <View
          style={{
            width: metrics.baseWidth,
            height: metrics.baseHeight,
            transform: [
              { translateX: -(metrics.baseWidth - size.width) / 2 },
              { translateY: -(metrics.baseHeight - size.height) / 2 },
              { scale: metrics.scale },
            ],
          }}
        >
          {children}
        </View>
      ) : (
        <View style={styles.fill}>{children}</View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    overflow: 'hidden',
  },
  fill: {
    flex: 1,
  },
})
