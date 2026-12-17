import { memo, useEffect, useRef } from 'react'
import { Animated } from 'react-native'

export const AnimatedBubbleEntrance = memo(function AnimatedBubbleEntrance({
  animateKey,
  children,
}: {
  animateKey: string
  children: React.ReactNode
}) {
  const translateY = useRef(new Animated.Value(18)).current
  const opacity = useRef(new Animated.Value(0)).current

  useEffect(() => {
    translateY.setValue(18)
    opacity.setValue(0)
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: 210,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start()
  }, [animateKey, opacity, translateY])

  return (
    <Animated.View
      style={{
        opacity,
        transform: [{ translateY }],
      }}
    >
      {children}
    </Animated.View>
  )
})
