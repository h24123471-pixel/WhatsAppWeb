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
  cardBorderRadius: 18,
  headerBackgroundColor: '#0b141a',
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
  /** Kichwa cha detail pane upande wa kulia kwenye dual screen (>= 500dp) */
  dualScreenTitle?: string
  /** Header maalum ya detail pane upande wa kulia kwenye dual screen (>= 500dp) */
  dualScreenHeader?: ReactNode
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
  dualScreenTitle,
  dualScreenHeader,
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
      outerPadH: isDualScreen ? Math.round(8 * dpScale) : 0,
      outerPadTop: statusBarClearance + Math.round(6 * dpScale),
      outerPadBottom: Math.max(insets.bottom, Math.round(8 * dpScale)),
      paneGap: Math.round(10 * dpScale),
      bodyPad: Math.round(8 * dpScale),
      bodyGap: Math.round(8 * dpScale),
      topCornerRadius: mergedCardConfig.cardBorderRadius,
    }
  }, [width, forceDualScreen, insets.top, insets.bottom, mergedCardConfig.cardBorderRadius])

  const detailCardStyle: ViewStyle = {
    backgroundColor: mergedCardConfig.cardBackgroundColor,
    borderColor: mergedCardConfig.cardBorderColor,
    borderWidth: mergedCardConfig.cardBorderWidth,
    borderRadius: mergedCardConfig.cardBorderRadius,
  }

  const topOnlyBodyStyle: ViewStyle = {
    backgroundColor: mergedCardConfig.bodyBackgroundColor,
    borderTopLeftRadius: layoutMetrics.topCornerRadius,
    borderTopRightRadius: layoutMetrics.topCornerRadius,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderTopWidth: mergedCardConfig.cardBorderWidth > 0 ? mergedCardConfig.cardBorderWidth : 1,
    borderTopColor: mergedCardConfig.cardBorderColor,
    borderLeftWidth: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
  }

  const hasDualHeader = Boolean(dualScreenHeader || dualScreenTitle)

  const content =
    !layoutMetrics.isDualScreen && showSingleDetail && rightContent ? (
      <View
        style={[
          styles.screenRoot,
          {
            backgroundColor: mergedCardConfig.screenBackgroundColor,
            paddingHorizontal: 0,
            paddingTop: layoutMetrics.outerPadTop,
            paddingBottom: layoutMetrics.outerPadBottom,
          },
        ]}
      >
        <View
          style={[
            styles.headerWrap,
            { backgroundColor: mergedCardConfig.headerBackgroundColor },
          ]}
        >
          {singleDetailHeader ? (
            singleDetailHeader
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
        </View>

        <View style={[styles.singleDetailBody, topOnlyBodyStyle]}>{rightContent}</View>

        {showBottomNavInSingleDetail && leftBottomNav ? (
          <View>{leftBottomNav}</View>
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
                  },
            ]}
          >
            <View
              style={[
                styles.listContainer,
                layoutMetrics.isDualScreen ? detailCardStyle : null,
              ]}
            >
              <View
                style={[
                  styles.headerWrap,
                  { backgroundColor: mergedCardConfig.headerBackgroundColor },
                ]}
              >
                {leftHeader}
              </View>
              <View
                style={[
                  styles.listBody,
                  topOnlyBodyStyle,
                  {
                    padding: layoutMetrics.bodyPad,
                    gap: layoutMetrics.bodyGap,
                  },
                ]}
              >
                {leftBody}
              </View>
            </View>

            {leftBottomNav ? <View>{leftBottomNav}</View> : null}
          </View>

          {layoutMetrics.isDualScreen ? (
            <View style={styles.rightPane}>
              <View style={[styles.detailCard, detailCardStyle]}>
                {hasDualHeader ? (
                  <View
                    style={[
                      styles.dualDetailHeaderWrap,
                      { backgroundColor: mergedCardConfig.headerBackgroundColor },
                    ]}
                  >
                    {dualScreenHeader ? (
                      dualScreenHeader
                    ) : (
                      <Text
                        maxFontSizeMultiplier={1.15}
                        style={styles.dualDetailTitle}
                        numberOfLines={1}
                      >
                        {dualScreenTitle}
                      </Text>
                    )}
                  </View>
                ) : null}
                <View style={styles.dualDetailBody}>{rightContent}</View>
              </View>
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
  listContainer: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  headerWrap: {
    backgroundColor: '#0b141a',
  },
  listBody: {
    flex: 1,
    minHeight: 0,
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
  dualDetailHeaderWrap: {
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  dualDetailTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#e9edef',
  },
  dualDetailBody: {
    flex: 1,
    minHeight: 0,
  },
  singleDetailBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: '#0b141a',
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
    overflow: 'hidden',
  },
})
