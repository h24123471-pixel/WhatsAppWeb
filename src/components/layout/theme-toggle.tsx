import { useState } from 'react'
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'

export type AppThemeMode = 'light' | 'dark' | 'system'

const THEME_OPTIONS: { value: AppThemeMode; label: string; glyph: string }[] = [
  { value: 'light', label: 'Light', glyph: '☀' },
  { value: 'dark', label: 'Dark', glyph: '☾' },
  { value: 'system', label: 'System', glyph: '◐' },
]

export function ThemeToggle({
  value = 'dark',
  onChangeTheme,
}: {
  value?: AppThemeMode
  onChangeTheme?: (theme: AppThemeMode) => void
}) {
  const [open, setOpen] = useState(false)
  const current = THEME_OPTIONS.find((item) => item.value === value) ?? THEME_OPTIONS[1]

  const selectTheme = (mode: AppThemeMode) => {
    setOpen(false)
    onChangeTheme?.(mode)
  }

  return (
    <View>
      <TouchableOpacity
        style={[styles.trigger, open && styles.triggerOpen]}
        onPress={() => setOpen(true)}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Toggle theme"
      >
        <Text style={styles.triggerGlyph}>{current.glyph}</Text>
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.menuCard} onPress={() => {}}>
            {THEME_OPTIONS.map((item, index) => {
              const active = item.value === value
              const isLast = index === THEME_OPTIONS.length - 1
              return (
                <TouchableOpacity
                  key={item.value}
                  style={[
                    styles.menuItem,
                    active && styles.menuItemActive,
                    isLast && styles.menuItemLast,
                  ]}
                  onPress={() => selectTheme(item.value)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.menuText, active && styles.menuTextActive]}>
                    {item.label}
                  </Text>
                  {active ? <Text style={styles.checkmark}>✓</Text> : null}
                </TouchableOpacity>
              )
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  trigger: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  triggerOpen: {
    borderColor: '#25d366',
  },
  triggerGlyph: {
    fontSize: 15,
    color: '#e9edef',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.65)',
    alignItems: 'flex-end',
    paddingTop: 56,
    paddingHorizontal: 14,
  },
  menuCard: {
    width: 148,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    paddingVertical: 4,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  menuItemActive: {
    backgroundColor: 'rgba(37, 211, 102, 0.14)',
  },
  menuItemLast: {
    borderBottomWidth: 0,
  },
  menuText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#e9edef',
  },
  menuTextActive: {
    color: '#25d366',
    fontWeight: '600',
  },
  checkmark: {
    fontSize: 14,
    fontWeight: '700',
    color: '#25d366',
  },
})
