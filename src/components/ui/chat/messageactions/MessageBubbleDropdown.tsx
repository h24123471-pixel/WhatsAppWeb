import { useRef, type ComponentRef, type RefObject } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { ChevronDown } from 'lucide-react-native'
import type { ActiveMessagePopupState } from '../../../../features/chat/message-actions.helpers'

export function MessageBubbleDropdown({
  messageId,
  isDeleted,
  canDeleteForAll,
  paneRef,
  onOpenPopup,
}: {
  messageId: string
  isDeleted: boolean
  canDeleteForAll: boolean
  paneRef: RefObject<ComponentRef<typeof View> | null>
  onOpenPopup: (state: ActiveMessagePopupState) => void
}) {
  const triggerRef = useRef<ComponentRef<typeof View>>(null)

  const handlePress = () => {
    const triggerNode = triggerRef.current as unknown as {
      measureLayout?: (
        relativeToNativeNode: unknown,
        onSuccess: (x: number, y: number, width: number, height: number) => void,
        onFail: () => void,
      ) => void
    } | null

    if (!triggerNode?.measureLayout || !paneRef.current) {
      onOpenPopup({
        messageId,
        isDeleted,
        canDeleteForAll,
        anchorX: 120,
        anchorY: 140,
        anchorHeight: 24,
      })
      return
    }

    triggerNode.measureLayout(
      paneRef.current,
      (x: number, y: number, _w: number, h: number) => {
        onOpenPopup({
          messageId,
          isDeleted,
          canDeleteForAll,
          anchorX: x,
          anchorY: y,
          anchorHeight: h,
        })
      },
      () => {
        onOpenPopup({
          messageId,
          isDeleted,
          canDeleteForAll,
          anchorX: 120,
          anchorY: 140,
          anchorHeight: 24,
        })
      },
    )
  }

  return (
    <View ref={triggerRef} style={styles.triggerWrap} collapsable={false}>
      <TouchableOpacity
        style={styles.triggerBtn}
        onPress={handlePress}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel="Message options"
      >
        <ChevronDown size={15} color="#8696a0" strokeWidth={2} />
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  triggerWrap: {
    alignSelf: 'center',
  },
  triggerBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
