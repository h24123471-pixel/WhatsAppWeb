import { useMemo } from 'react'
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native'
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

export function ChatsHeaderBar({
  deviceId,
  selectedCount,
  anySelectedPinned,
  viewingArchived,
  showSearch,
  isActing = false,
  title = 'Whatsapp\nMessages',
  onClearSelection,
  onPinSelected,
  onArchiveToggleSelected,
  onExitArchived,
  onToggleSearch,
  onNavigateProfile,
}: ChatsHeaderBarProps) {
  const { width } = useWindowDimensions()

  const dpScale = useMemo(() => {
    const safeWidth = width > 0 ? width : 360
    return Math.min(Math.max(safeWidth / 360, 0.9), 1.15)
  }, [width])

  const barPadH = Math.round(10 * dpScale)
  const barPadV = Math.round(10 * dpScale)
  const titleFontSize = Math.round(15.5 * dpScale)
  const iconSize = Math.round(15 * dpScale)
  const btnSize = Math.round(32 * dpScale)

  const isSelectionMode = selectedCount > 0

  if (isSelectionMode) {
    return (
      <View
        style={[
          styles.headerBar,
          { paddingHorizontal: barPadH, paddingVertical: barPadV },
        ]}
      >
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={[
              styles.iconBtn,
              { width: btnSize, height: btnSize, borderRadius: btnSize / 2 },
            ]}
            onPress={onClearSelection}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Clear selection"
          >
            <ArrowLeft size={iconSize + 1} color="#e9edef" strokeWidth={2} />
          </TouchableOpacity>
          <Text
            maxFontSizeMultiplier={1.15}
            style={[styles.selectionCountText, { fontSize: titleFontSize }]}
            numberOfLines={1}
          >
            {selectedCount}
          </Text>
        </View>

        <View style={styles.headerActions}>
          {anySelectedPinned ? (
            <TouchableOpacity
              style={[
                styles.iconBtn,
                { width: btnSize, height: btnSize, borderRadius: btnSize / 2 },
              ]}
              disabled={isActing}
              onPress={() => onPinSelected(false)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Unpin"
            >
              <PinOff size={iconSize} color="#e9edef" strokeWidth={2} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[
                styles.iconBtn,
                { width: btnSize, height: btnSize, borderRadius: btnSize / 2 },
              ]}
              disabled={isActing}
              onPress={() => onPinSelected(true)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Pin"
            >
              <Pin size={iconSize} color="#e9edef" strokeWidth={2} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[
              styles.iconBtn,
              { width: btnSize, height: btnSize, borderRadius: btnSize / 2 },
            ]}
            disabled={isActing}
            onPress={onArchiveToggleSelected}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={viewingArchived ? 'Unarchive' : 'Archive'}
          >
            {viewingArchived ? (
              <ArchiveRestore size={iconSize} color="#e9edef" strokeWidth={2} />
            ) : (
              <Archive size={iconSize} color="#e9edef" strokeWidth={2} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.iconBtn,
              { width: btnSize, height: btnSize, borderRadius: btnSize / 2 },
            ]}
            onPress={onClearSelection}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Done"
          >
            <MoreVertical size={iconSize} color="#e9edef" strokeWidth={2} />
          </TouchableOpacity>
        </View>
      </View>
    )
  }

  if (viewingArchived) {
    return (
      <View
        style={[
          styles.headerBar,
          { paddingHorizontal: barPadH, paddingVertical: barPadV },
        ]}
      >
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={[
              styles.iconBtn,
              { width: btnSize, height: btnSize, borderRadius: btnSize / 2 },
            ]}
            onPress={onExitArchived}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Back to chats"
          >
            <ArrowLeft size={iconSize + 1} color="#e9edef" strokeWidth={2} />
          </TouchableOpacity>
          <Text
            maxFontSizeMultiplier={1.15}
            style={[styles.brandTitleSingle, { fontSize: titleFontSize - 0.5 }]}
            numberOfLines={1}
          >
            Archived
          </Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={[
              styles.iconBtn,
              { width: btnSize, height: btnSize, borderRadius: btnSize / 2 },
              showSearch && styles.iconBtnActive,
            ]}
            onPress={onToggleSearch}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Search"
          >
            <Search
              size={iconSize}
              color={showSearch ? '#25d366' : '#e9edef'}
              strokeWidth={2}
            />
          </TouchableOpacity>
          <ProfileMenu deviceId={deviceId} onNavigate={onNavigateProfile} />
        </View>
      </View>
    )
  }

  return (
    <View
      style={[
        styles.headerBar,
        { paddingHorizontal: barPadH, paddingVertical: barPadV },
      ]}
    >
      <Text
        maxFontSizeMultiplier={1.15}
        style={[
          styles.brandTitle,
          { fontSize: titleFontSize, lineHeight: Math.round(titleFontSize * 1.25) },
        ]}
        numberOfLines={2}
      >
        {title}
      </Text>

      <View style={styles.headerActions}>
        <TouchableOpacity
          style={[
            styles.iconBtn,
            { width: btnSize, height: btnSize, borderRadius: btnSize / 2 },
            showSearch && styles.iconBtnActive,
          ]}
          onPress={onToggleSearch}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Search"
        >
          <Search
            size={iconSize}
            color={showSearch ? '#25d366' : '#e9edef'}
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
    gap: 4,
  },
  brandTitle: {
    flex: 1,
    minWidth: 0,
    fontWeight: '700',
    color: '#e9edef',
  },
  brandTitleSingle: {
    flex: 1,
    minWidth: 0,
    fontWeight: '700',
    color: '#e9edef',
  },
  selectionCountText: {
    fontWeight: '600',
    color: '#e9edef',
  },
  iconBtn: {
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnActive: {
    backgroundColor: 'rgba(37, 211, 102, 0.16)',
    borderWidth: 1,
    borderColor: '#25d366',
  },
})
