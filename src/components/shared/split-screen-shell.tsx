import { useEffect, useState, type ReactNode } from 'react'
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native'
import { DP_DESIGN_WIDTH, DP_MIN_SCALE, DpScaleView } from '../layout/dp-scale'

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

  const scale =
    width > 0 && width < DP_DESIGN_WIDTH
      ? Math.min(1, Math.max(DP_MIN_SCALE, width / DP_DESIGN_WIDTH))
      : 1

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

  const androidBottomPad =
    Platform.OS === 'android' && keyboardHeight > 0
      ? keyboardHeight / scale + 6
      : 0

  return (
    <View style={styles.screenRoot}>
      <DpScaleView designWidth={DP_DESIGN_WIDTH} minScale={DP_MIN_SCALE} style={styles.flexOne}>
        <View style={styles.splitRow}>
          {/* PANE YA KUSHOTO: Haipandishwi na keyboard */}
          <View style={styles.leftPane}>
            <View style={styles.listCard}>
              <View style={styles.headerWrap}>{leftHeader}</View>
              <View style={styles.listBody}>{leftBody}</View>
            </View>

            {leftBottomNav ? (
              <View style={styles.leftBottomNavWrap}>{leftBottomNav}</View>
            ) : null}
          </View>

          {/* PANE YA KULIA: Hupanda juu ya keyboard */}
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
        </View>
      </DpScaleView>
    </View>
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  flexOne: {
    flex: 1,
  },
  splitRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 10,
  },
  leftPane: {
    width: '44%',
    minWidth: 165,
    gap: 8,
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
    padding: 8,
    gap: 8,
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
