import { createContext, useContext, useMemo, type ReactNode } from 'react'
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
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

export interface ShellCardStyleConfig {
  screenBackgroundColor: string
  cardBackgroundColor: string
  cardBorderColor: string
  cardBorderWidth: number
  cardBorderRadius: number
  headerBackgroundColor: string
  bodyBackgroundColor: string
}

export const DEFAULT_SHELL_CARD_CONFIG: ShellCardStyleConfig = {
  screenBackgroundColor: '#0b141a',
  cardBackgroundColor: '#111b21',
  cardBorderColor: '#222e35',
  cardBorderWidth: 1,
  cardBorderRadius: 16,
  headerBackgroundColor: '#111b21',
  bodyBackgroundColor: '#0b141a',
}

interface SplitScreenCardContextValue {
  config: ShellCardStyleConfig
  forceShellCardStyle: boolean
  resolveCardStyle: (localStyle?: StyleProp<ViewStyle>) => StyleProp<ViewStyle>
}

const SplitScreenCardContext = createContext<SplitScreenCardContextValue>({
  config: DEFAULT_SHELL_CARD_CONFIG,
  forceShellCardStyle: true,
  resolveCardStyle: (localStyle) => [
    {
      backgroundColor: DEFAULT_SHELL_CARD_CONFIG.cardBackgroundColor,
      borderColor: DEFAULT_SHELL_CARD_CONFIG.cardBorderColor,
      borderWidth: DEFAULT_SHELL_CARD_CONFIG.cardBorderWidth,
      borderRadius: DEFAULT_SHELL_CARD_CONFIG.cardBorderRadius,
    },
    localStyle,
  ],
})

/**
 * Hutumiwa na card yoyote ndani ya page ili ifuate muundo wa SplitScreenShell.
 * Kama `forceShellCardStyle` ni true, style ya SplitScreenShell huwekwa mwisho ili ishinde ya ndani.
 */
export function useSplitScreenCardStyle(localStyle?: StyleProp<ViewStyle>): StyleProp<ViewStyle> {
  const ctx = useContext(SplitScreenCardContext)
  return useMemo(() => {
    const shellCard: ViewStyle = {
      backgroundColor: ctx.config.cardBackgroundColor,
      borderColor: ctx.config.cardBorderColor,
      borderWidth: ctx.config.cardBorderWidth,
      borderRadius: ctx.config.cardBorderRadius,
    }
    return ctx.forceShellCardStyle ? [localStyle, shellCard] : [shellCard, localStyle]
  }, [ctx.config, ctx.forceShellCardStyle, localStyle])
}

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
  /** Muundo wa card unaosimamiwa na SplitScreenShell kwa paji zote */
  cardConfig?: Partial<ShellCardStyleConfig>
  /** Ikibaki true (chaguo-msingi), muundo wa SplitScreenShell unashinda style ya ndani ya page */
  forceShellCardStyle?: boolean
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
  cardConfig,
  forceShellCardStyle = true,
}: SplitScreenShellProps) {
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()

  const mergedCardConfig = useMemo<ShellCardStyleConfig>(
    () => ({
      ...DEFAULT_SHELL_CARD_CONFIG,
      ...cardConfig,
    }),
    [cardConfig],
  )

  const contextValue = useMemo<SplitScreenCardContextValue>(
    () => ({
      config: mergedCardConfig,
      forceShellCardStyle,
      resolveCardStyle: (localStyle) => {
        const shellCard: ViewStyle = {
          backgroundColor: mergedCardConfig.cardBackgroundColor,
          borderColor: mergedCardConfig.cardBorderColor,
          borderWidth: mergedCardConfig.cardBorderWidth,
          borderRadius: mergedCardConfig.cardBorderRadius,
        }
        return forceShellCardStyle ? [localStyle, shellCard] : [shellCard, localStyle]
      },
    }),
    [mergedCardConfig, forceShellCardStyle],
  )

  const layoutMetrics = useMemo(() => {
    const safeWidth = width > 0 ? width : 360
    const isDualScreen =
      typeof forceDualScreen === 'boolean'
        ? forceDualScreen
        : safeWidth >= SPLIT_SCREEN_MIN_DP

    const dpScale = Math.min(Math.max(safeWidth / 360, 0.9), 1.2)
    const statusBarClearance = Math.max(insets.top, 28)

    return {
      isDualScreen,
      leftPaneWidth: isDualScreen
        ? Math.min(Math.max(Math.round(safeWidth * 0.46), 250), 380)
        : undefined,
      outerPadH: Math.round(8 * dpScale),
      outerPadTop: statusBarClearance + Math.round(6 * dpScale),
      outerPadBottom: Math.max(insets.bottom, Math.round(10 * dpScale)),
      paneGap: Math.round(10 * dpScale),
      bodyPad: Math.round(8 * dpScale),
      bodyGap: Math.round(8 * dpScale),
    }
  }, [width, forceDualScreen, insets.top, insets.bottom])

  const dynamicCardStyle: ViewStyle = {
    backgroundColor: mergedCardConfig.cardBackgroundColor,
    borderColor: mergedCardConfig.cardBorderColor,
    borderWidth: mergedCardConfig.cardBorderWidth,
    borderRadius: mergedCardConfig.cardBorderRadius,
  }

  const dynamicHeaderWrap: ViewStyle = {
    backgroundColor: mergedCardConfig.headerBackgroundColor,
    borderBottomColor: mergedCardConfig.cardBorderColor,
  }

  const dynamicBodyStyle: ViewStyle = {
    backgroundColor: mergedCardConfig.bodyBackgroundColor,
    padding: layoutMetrics.bodyPad,
    gap: layoutMetrics.bodyGap,
  }

  const content =
    !layoutMetrics.isDualScreen && showSingleDetail && rightContent ? (
      <View
        style={[
          styles.screenRoot,
          {
            backgroundColor: mergedCardConfig.screenBackgroundColor,
            paddingHorizontal: layoutMetrics.outerPadH,
            paddingTop: layoutMetrics.outerPadTop,
            paddingBottom: layoutMetrics.outerPadBottom,
            gap: layoutMetrics.bodyGap,
          },
        ]}
      >
        <View style={[styles.detailCard, dynamicCardStyle]}>
          {singleDetailHeader ? (
            <View style={[styles.headerWrap, dynamicHeaderWrap]}>{singleDetailHeader}</View>
          ) : onBackSingleDetail || singleDetailTitle ? (
            <View style={[styles.singleDetailBar, dynamicHeaderWrap]}>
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

        {showBottomNavInSingleDetail && leftBottomNav ? (
          <View style={[styles.leftBottomNavWrap, dynamicCardStyle]}>{leftBottomNav}</View>
        ) : null}
      </View>
    ) : (
      <View
        style={[
          styles.screenRoot,
          { backgroundColor: mergedCardConfig.screenBackgroundColor },
        ]}
      >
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
            <View style={[styles.listCard, dynamicCardStyle]}>
              <View style={[styles.headerWrap, dynamicHeaderWrap]}>{leftHeader}</View>
              <View style={[styles.listBody, dynamicBodyStyle]}>{leftBody}</View>
            </View>

            {leftBottomNav ? (
              <View style={[styles.leftBottomNavWrap, dynamicCardStyle]}>{leftBottomNav}</View>
            ) : null}
          </View>

          {layoutMetrics.isDualScreen ? (
            <View style={styles.rightPane}>
              <View style={[styles.detailCard, dynamicCardStyle]}>{rightContent}</View>
            </View>
          ) : null}
        </View>
      </View>
    )

  return (
    <SplitScreenCardContext.Provider value={contextValue}>
      {content}
    </SplitScreenCardContext.Provider>
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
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
    overflow: 'hidden',
  },
  headerWrap: {
    borderBottomWidth: 1,
  },
  listBody: {
    flex: 1,
    minHeight: 0,
  },
  leftBottomNavWrap: {
    overflow: 'hidden',
  },
  rightPane: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },
  detailCard: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  singleDetailBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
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
