import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native'
import { ArrowLeft } from 'lucide-react-native'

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

export const SPLIT_SCREEN_MIN_DP = 500

export interface SplitScreenShellProps {
  leftHeader: ReactNode
  leftBody: ReactNode
  leftBottomNav?: ReactNode
  rightContent?: ReactNode
  /** Kutoka Splash Screen (>= 500dp); usipopitisha hutumia width >= 500dp */
  forceDualScreen?: boolean
  /** Huwasha single-page detail view (< 500dp) */
  showSingleDetail?: boolean
  /** Kichwa cha single-page detail view (< 500dp) */
  singleDetailTitle?: string
  /** Header maalum ya single-page detail view (< 500dp) */
  singleDetailHeader?: ReactNode
  /** Kitufe cha kurudi nyuma kwenye single-page detail view (< 500dp) */
  onBackSingleDetail?: () => void
  /** Huonyesha leftBottomNav hata kwenye single-page detail (< 500dp) */
  showBottomNavInSingleDetail?: boolean
}

export function SplitScreenShell({
  leftHeader,
  leftBody,
  leftBottomNav,
  rightContent,
  forceDualScreen,
  showSingleDetail = false,
  singleDetailTitle,
  singleDetailHeader,
  onBackSingleDetail,
  showBottomNavInSingleDetail = false,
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
    const isDualScreen =
      typeof forceDualScreen === 'boolean'
        ? forceDualScreen
        : safeWidth >= SPLIT_SCREEN_MIN_DP

    const dpScale = Math.min(Math.max(safeWidth / 360, 0.9), 1.2)

    return {
      isDualScreen,
      leftPaneWidth: isDualScreen
        ? Math.min(Math.max(Math.round(safeWidth * 0.46), 250), 380)
        : undefined,
      outerPadH: Math.round(8 * dpScale),
      outerPadTop: Math.round(12 * dpScale),
      outerPadBottom: Math.round(10 * dpScale),
      paneGap: Math.round(10 * dpScale),
      bodyPad: Math.round(8 * dpScale),
      bodyGap: Math.round(8 * dpScale),
    }
  }, [width, forceDualScreen])

  const androidBottomPad =
    Platform.OS === 'android' && keyboardHeight > 0 ? keyboardHeight + 6 : 0

  // SINGLE PAGE DETAIL (< 500dp)
  if (!layoutMetrics.isDualScreen && showSingleDetail && rightContent) {
    return (
      <View
        style={[
          styles.screenRoot,
          {
            paddingHorizontal: layoutMetrics.outerPadH,
            paddingTop: layoutMetrics.outerPadTop,
            paddingBottom: layoutMetrics.outerPadBottom,
            gap: layoutMetrics.bodyGap,
          },
        ]}
      >
        <KeyboardAvoidingView
          style={[
            styles.singleDetailFlex,
            androidBottomPad > 0 ? { paddingBottom: androidBottomPad } : null,
          ]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          enabled={Platform.OS === 'ios'}
        >
          <View style={styles.detailCard}>
            {singleDetailHeader ? (
              <View style={styles.headerWrap}>{singleDetailHeader}</View>
            ) : onBackSingleDetail || singleDetailTitle ? (
              <View style={styles.singleDetailBar}>
                {onBackSingleDetail ? (
                  <TouchableOpacity
                    style={styles.backBtn}
                    onPress={onBackSingleDetail}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel="Back"
                  >
                    <ArrowLeft size={18} color="#e9edef" strokeWidth={2} />
                  </TouchableOpacity>
                ) : null}
                {singleDetailTitle ? (
                  <Text
                    maxFontSizeMultiplier={1.15}
                    style={styles.singleDetailTitle}
                    numberOfLines={1}
                  >
                    {singleDetailTitle}
                  </Text>
                ) : null}
              </View>
            ) : null}

            <View style={styles.singleDetailBody}>{rightContent}</View>
          </View>
        </KeyboardAvoidingView>

        {showBottomNavInSingleDetail && leftBottomNav ? (
          <View style={styles.leftBottomNavWrap}>{leftBottomNav}</View>
        ) : null}
      </View>
    )
  }

  // SPLIT SCREEN (>= 500dp) AU SINGLE PAGE LIST (< 500dp)
  return (
    <View style={styles.screenRoot}>
      <View
        style={[
          styles.splitRow,
          {
            flexDirection: layoutMetrics.isDualScreen ? 'row' : 'column',
            paddingHorizontal: layoutMetrics.outerPadH,
            paddingTop: layoutMetrics.outerPadTop,
            paddingBottom: layoutMetrics.outerPadBottom,
            gap: layoutMetrics.paneGap,
          },
        ]}
      >
        {/* PANE YA KUSHOTO / SINGLE PAGE: Haipandishwi na keyboard */}
        <View
          style={[
            styles.leftPane,
            layoutMetrics.isDualScreen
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

        {/* PANE YA KULIA: Inaonekana tu kuanzia 500dp */}
        {layoutMetrics.isDualScreen ? (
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
  singleDetailFlex: {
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
  singleDetailBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: '#111b21',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  backBtn: {
    padding: 4,
  },
  singleDetailTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '700',
    color: '#e9edef',
  },
  singleDetailBody: {
    flex: 1,
    minHeight: 0,
  },
})
