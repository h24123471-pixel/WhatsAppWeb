export const COMPOSER_MAX_HEIGHT_PX = 256

// 1 = inafungua tray, 0 = haifungui tray (muonekano unabaki wa kawaida)
export const ATTACH_ENABLED: 0 | 1 = 0

export interface ComposerReplyTarget {
  id: string
  authorLabel: string
  previewText: string
  accentColor?: string
}

export function isAttachFlagActive(flag: 0 | 1 | boolean | undefined): boolean {
  if (typeof flag === 'boolean') return flag
  if (typeof flag === 'number') return flag === 1
  return ATTACH_ENABLED === 1
}
