import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'

type TextWithDefaultProps = typeof Text & {
  defaultProps?: {
    allowFontScaling?: boolean
    maxFontSizeMultiplier?: number
  }
}

const TextComponent = Text as TextWithDefaultProps
TextComponent.defaultProps = {
  ...(TextComponent.defaultProps ?? {}),
  maxFontSizeMultiplier: 1.15,
}

interface SplitScreenShellProps {
  leftHeader: ReactNode
  leftBody: ReactNode
  leftBottomNav?: ReactNode
  rightContent: ReactNode
}

export function SplitScreenShell({
  leftHeader,
  leftBody,
  leftBottomNav,
  rightContent,
}: SplitScreenShellProps) {
  const { width } = useWindowDimensions()
  const [keyboardHeight, setKeyboardHeight] = useState(0)

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow'
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide'

    const onShow = Keyboard.addListener(showEvent, (e) => {
      const h = e.endCoordinates?.height ?? 0
      setKeyboardHeight(h > 0 ? h : 0)
    })
    const onHide = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0)
    })

    return () => {
      onShow.remove()
      onHide.remove()
    }
  }, [])

  const layoutMetrics = useMemo(() => {
    const safeWidth = width > 0 ? width : 360
    const isSplitLayout = safeWidth >= 600
    const dpScale = Math.min(Math.max(safeWidth / 360, 0.9), 1.2)

    const outerPadH = Math.round(8 * dpScale)
    const outerPadV = Math.round(10 * dpScale)
    const paneGap = Math.round(10 * dpScale)
    const bodyPad = Math.round(8 * dpScale)
    const bodyGap = Math.round(8 * dpScale)

    const leftPaneWidth = isSplitLayout
      ? Math.min(Math.max(Math.round(safeWidth * 0.46), 270), 380)
      : undefined

    return {
      isSplitLayout,
      leftPaneWidth,
      outerPadH,
      outerPadV,
      paneGap,
      bodyPad,
      bodyGap,
    }
  }, [width])

  const androidBottomPad =
    Platform.OS === 'android' && keyboardHeight > 0 ? keyboardHeight + 6 : 0

  return (
    <View style={styles.screenRoot}>
      <View
        style={[
          styles.splitRow,
          {
            flexDirection: layoutMetrics.isSplitLayout ? 'row' : 'column',
            paddingHorizontal: layoutMetrics.outerPadH,
            paddingTop: layoutMetrics.outerPadV,
            paddingBottom: layoutMetrics.outerPadV,
            gap: layoutMetrics.paneGap,
          },
        ]}
      >
        {/* PANE YA KUSHOTO: Haipandishwi na keyboard */}
        <View
          style={[
            styles.leftPane,
            layoutMetrics.isSplitLayout
              ? {
                  width: layoutMetrics.leftPaneWidth,
                  flexShrink: 0,
                  gap: layoutMetrics.bodyGap,
                }
              : {
                  width: '100%',
                  flex: 1,
                  minHeight: 0,
                  gap: layoutMetrics.bodyGap,
                },
          ]}
        >
          <View style={styles.listCard}>
            <View style={styles.headerWrap}>{leftHeader}</View>
            <View
              style={[
                styles.listBody,
                {
                  padding: layoutMetrics.bodyPad,
                  gap: layoutMetrics.bodyGap,
                },
              ]}
            >
              {leftBody}
            </View>
          </View>

          {leftBottomNav ? (
            <View style={styles.leftBottomNavWrap}>{leftBottomNav}</View>
          ) : null}
        </View>

        {/* PANE YA KULIA: Hupanda juu ya keyboard */}
        {layoutMetrics.isSplitLayout ? (
          <KeyboardAvoidingView
            style={[
              styles.rightPane,
              androidBottomPad > 0 ? { paddingBottom: androidBottomPad } : null,
            ]}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            enabled={Platform.OS === 'ios'}
          >
            <View style={styles.detailCard}>{rightContent}</View>
          </KeyboardAvoidingView>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  splitRow: {
    flex: 1,
    alignItems: 'stretch',
  },
  leftPane: {
    minHeight: 0,
  },
  listCard: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    overflow: 'hidden',
  },
  headerWrap: {
    backgroundColor: '#111b21',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  listBody: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#0b141a',
  },
  leftBottomNavWrap: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
  },
  rightPane: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },
  detailCard: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    overflow: 'hidden',
  },
})
