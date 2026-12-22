import { useMemo } from 'react'
import {
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  MoreVertical,
  Pin,
  PinOff,
  Search,
} from 'lucide-react-native'
import { ProfileMenu } from './profile-menu'

export interface ChatsHeaderBarProps {
  deviceId: string
  selectedCount: number
  anySelectedPinned: boolean
  viewingArchived: boolean
  showSearch: boolean
  isActing?: boolean
  title?: string
  onClearSelection: () => void
  onPinSelected: (pinned: boolean) => void
  onArchiveToggleSelected: () => void
  onExitArchived: () => void
  onToggleSearch: () => void
  onNavigateProfile: (route: string) => void
}

const HEADER_BG = '#075e54'
const HEADER_TEXT = '#ffffff'
const ACTIVE_ACCENT = '#25d366'

export function ChatsHeaderBar({
  deviceId,
  selectedCount,
  anySelectedPinned,
  viewingArchived,
  showSearch,
  isActing = false,
  title = 'WhatsApp',
  onClearSelection,
  onPinSelected,
  onArchiveToggleSelected,
  onExitArchived,
  onToggleSearch,
  onNavigateProfile,
}: ChatsHeaderBarProps) {
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()

  const metrics = useMemo(() => {
    const safeWidth = width > 0 ? width : 360
    const dpScale = Math.min(Math.max(safeWidth / 360, 0.9), 1.05)
    const btnSize = Math.round(34 * dpScale)

    return {
      barPadH: Math.round(12 * dpScale),
      barPadV: Math.round(10 * dpScale),
      titleFontSize: 16.5,
      iconSize: Math.round(18 * dpScale),
      btnSize,
      btnRadius: Math.round(btnSize / 2),
      topInset: insets.top,
    }
  }, [insets.top, width])

  const iconBtnStyle = useMemo(
    () => [
      styles.iconBtn,
      {
        width: metrics.btnSize,
        height: metrics.btnSize,
        borderRadius: metrics.btnRadius,
      },
    ],
    [metrics.btnSize, metrics.btnRadius],
  )

  const containerStyle = useMemo(
    () => [
      styles.headerBar,
      {
        paddingTop: metrics.topInset + metrics.barPadV,
        paddingBottom: metrics.barPadV,
        paddingHorizontal: metrics.barPadH,
      },
    ],
    [metrics.barPadH, metrics.barPadV, metrics.topInset],
  )

  const isSelectionMode = selectedCount > 0

  if (isSelectionMode) {
    return (
      <View style={containerStyle}>
        <StatusBar backgroundColor={HEADER_BG} barStyle="light-content" />
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={iconBtnStyle}
            onPress={onClearSelection}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Clear selection"
          >
            <ArrowLeft size={metrics.iconSize} color={HEADER_TEXT} strokeWidth={2} />
          </TouchableOpacity>
          <Text
            maxFontSizeMultiplier={1.15}
            style={[styles.selectionCountText, { fontSize: metrics.titleFontSize }]}
            numberOfLines={1}
          >
            {selectedCount}
          </Text>
        </View>

        <View style={styles.headerActions}>
          {anySelectedPinned ? (
            <TouchableOpacity
              style={iconBtnStyle}
              disabled={isActing}
              onPress={() => onPinSelected(false)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Unpin"
            >
              <PinOff size={metrics.iconSize - 1} color={HEADER_TEXT} strokeWidth={2} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={iconBtnStyle}
              disabled={isActing}
              onPress={() => onPinSelected(true)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Pin"
            >
              <Pin size={metrics.iconSize - 1} color={HEADER_TEXT} strokeWidth={2} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={iconBtnStyle}
            disabled={isActing}
            onPress={onArchiveToggleSelected}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={viewingArchived ? 'Unarchive' : 'Archive'}
          >
            {viewingArchived ? (
              <ArchiveRestore
                size={metrics.iconSize - 1}
                color={HEADER_TEXT}
                strokeWidth={2}
              />
            ) : (
              <Archive
                size={metrics.iconSize - 1}
                color={HEADER_TEXT}
                strokeWidth={2}
              />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={iconBtnStyle}
            onPress={onClearSelection}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Done"
          >
            <MoreVertical
              size={metrics.iconSize - 1}
              color={HEADER_TEXT}
              strokeWidth={2}
            />
          </TouchableOpacity>
        </View>
      </View>
    )
  }

  if (viewingArchived) {
    return (
      <View style={containerStyle}>
        <StatusBar backgroundColor={HEADER_BG} barStyle="light-content" />
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={iconBtnStyle}
            onPress={onExitArchived}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Back to chats"
          >
            <ArrowLeft size={metrics.iconSize} color={HEADER_TEXT} strokeWidth={2} />
          </TouchableOpacity>
          <Text
            maxFontSizeMultiplier={1.15}
            style={[styles.brandTitle, { fontSize: metrics.titleFontSize }]}
            numberOfLines={1}
          >
            Archived
          </Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={[iconBtnStyle, showSearch && styles.iconBtnActive]}
            onPress={onToggleSearch}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Search"
          >
            <Search
              size={metrics.iconSize - 1}
              color={showSearch ? ACTIVE_ACCENT : HEADER_TEXT}
              strokeWidth={2}
            />
          </TouchableOpacity>
          <ProfileMenu deviceId={deviceId} onNavigate={onNavigateProfile} />
        </View>
      </View>
    )
  }

  return (
    <View style={containerStyle}>
      <StatusBar backgroundColor={HEADER_BG} barStyle="light-content" />
      <Text
        maxFontSizeMultiplier={1.15}
        style={[styles.brandTitle, { fontSize: metrics.titleFontSize }]}
        numberOfLines={1}
      >
        {title}
      </Text>

      <View style={styles.headerActions}>
        <TouchableOpacity
          style={[iconBtnStyle, showSearch && styles.iconBtnActive]}
          onPress={onToggleSearch}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Search"
        >
          <Search
            size={metrics.iconSize - 1}
            color={showSearch ? ACTIVE_ACCENT : HEADER_TEXT}
            strokeWidth={2}
          />
        </TouchableOpacity>
        <ProfileMenu deviceId={deviceId} onNavigate={onNavigateProfile} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: HEADER_BG,
    gap: 6,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 2,
  },
  brandTitle: {
    flex: 1,
    minWidth: 0,
    fontWeight: '700',
    color: HEADER_TEXT,
    letterSpacing: 0.2,
  },
  selectionCountText: {
    fontWeight: '600',
    color: HEADER_TEXT,
  },
  iconBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
})
