import { Fragment, type ReactNode } from 'react'
import {
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { ExternalLink } from 'lucide-react-native'
import {
  parseWhatsAppText,
  type FormattedBlock,
  type FormattedLine,
  type InlineNode,
} from './whatsapp-format'

const URL_SPLIT_REGEX = /((?:https?:\/\/|www\.)[^\s<>"']+)/gi
const TRAILING_PUNCT_REGEX = /[.,!?;:)\]]+$/

function normalizeUrl(raw: string): string | null {
  const cleaned = raw.replace(TRAILING_PUNCT_REGEX, '').trim()
  if (!cleaned) return null
  const withScheme = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`
  try {
    const parsed = new URL(withScheme)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '')
  } catch {
    return url
  }
}

function collectLinksFromText(text: string, acc: string[]): void {
  if (!text) return
  URL_SPLIT_REGEX.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = URL_SPLIT_REGEX.exec(text)) !== null) {
    const normalized = normalizeUrl(match[0])
    if (normalized && !acc.includes(normalized)) {
      acc.push(normalized)
    }
  }
}

function collectLinksFromInline(nodes: InlineNode[], acc: string[]): void {
  for (const node of nodes) {
    if (node.type === 'text' || node.type === 'mono') {
      collectLinksFromText(node.text, acc)
    } else if (node.type === 'bold' || node.type === 'italic' || node.type === 'strike') {
      collectLinksFromInline(node.children, acc)
    }
  }
}

function collectLinksFromBlocks(blocks: FormattedBlock[]): string[] {
  const found: string[] = []
  for (const block of blocks) {
    if (block.type === 'paragraph' || block.type === 'quote') {
      for (const line of block.lines) {
        collectLinksFromInline(line, found)
      }
    } else if (block.type === 'list') {
      for (const item of block.items) {
        collectLinksFromInline(item.content, found)
      }
    }
  }
  return found
}

function openInBrowser(rawUrl: string): void {
  const normalized = normalizeUrl(rawUrl)
  if (!normalized) return
  void Linking.openURL(normalized).catch(() => {})
}

function renderPlainTextWithLinks(
  text: string,
  keyPrefix: string,
  baseStyle?: StyleProp<TextStyle>,
): ReactNode[] {
  const parts = text.split(URL_SPLIT_REGEX)
  return parts.map((part, idx) => {
    if (!part) return null
    const isCandidateUrl = /^(?:https?:\/\/|www\.)/i.test(part)
    if (!isCandidateUrl) {
      return (
        <Text key={`${keyPrefix}-${idx}`} style={[styles.text, baseStyle]}>
          {part}
        </Text>
      )
    }

    const trailingMatch = part.match(TRAILING_PUNCT_REGEX)
    const trailing = trailingMatch ? trailingMatch[0] : ''
    const coreUrl = trailing ? part.slice(0, part.length - trailing.length) : part
    const normalized = normalizeUrl(coreUrl)

    if (!normalized) {
      return (
        <Text key={`${keyPrefix}-${idx}`} style={[styles.text, baseStyle]}>
          {part}
        </Text>
      )
    }

    return (
      <Fragment key={`${keyPrefix}-${idx}`}>
        <Text
          style={[styles.text, baseStyle, styles.linkText]}
          onPress={() => openInBrowser(normalized)}
          suppressHighlighting={false}
        >
          {coreUrl}
        </Text>
        {trailing ? (
          <Text style={[styles.text, baseStyle]}>{trailing}</Text>
        ) : null}
      </Fragment>
    )
  })
}

function renderInline(
  nodes: InlineNode[],
  keyPrefix: string,
  baseStyle?: StyleProp<TextStyle>,
): ReactNode[] {
  return nodes.map((node, index) => {
    const nodeKey = `${keyPrefix}-${index}`
    switch (node.type) {
      case 'text':
        return renderPlainTextWithLinks(node.text, nodeKey, baseStyle)
      case 'bold':
        return (
          <Text key={nodeKey} style={[styles.text, baseStyle, styles.bold]}>
            {renderInline(node.children, nodeKey, baseStyle)}
          </Text>
        )
      case 'italic':
        return (
          <Text key={nodeKey} style={[styles.text, baseStyle, styles.italic]}>
            {renderInline(node.children, nodeKey, baseStyle)}
          </Text>
        )
      case 'strike':
        return (
          <Text key={nodeKey} style={[styles.text, baseStyle, styles.strike]}>
            {renderInline(node.children, nodeKey, baseStyle)}
          </Text>
        )
      case 'code':
        return (
          <Text key={nodeKey} style={[styles.text, baseStyle, styles.code]}>
            {node.text}
          </Text>
        )
      case 'mono':
        return (
          <Text key={nodeKey} style={[styles.text, baseStyle, styles.mono]}>
            {node.text}
          </Text>
        )
    }
  })
}

function renderLines(
  lines: FormattedLine[],
  keyPrefix: string,
  baseStyle?: StyleProp<TextStyle>,
): ReactNode[] {
  return lines.map((line, index) => (
    <Fragment key={`${keyPrefix}-${index}`}>
      {index > 0 ? '\n' : null}
      {renderInline(line, `${keyPrefix}-l${index}`, baseStyle)}
    </Fragment>
  ))
}

function renderBlock(
  block: FormattedBlock,
  index: number,
  textStyle?: StyleProp<TextStyle>,
): ReactNode {
  const blockKey = `b-${index}`
  switch (block.type) {
    case 'paragraph':
      return (
        <View key={blockKey} style={styles.paragraph}>
          <Text style={[styles.text, textStyle]}>{renderLines(block.lines, blockKey, textStyle)}</Text>
        </View>
      )
    case 'quote':
      return (
        <View key={blockKey} style={styles.quote}>
          <Text style={[styles.text, styles.quoteText, textStyle]}>
            {renderLines(block.lines, blockKey, [styles.quoteText, textStyle])}
          </Text>
        </View>
      )
    case 'list':
      return (
        <View key={blockKey} style={styles.list}>
          {block.items.map((item, itemIndex) => {
            const bullet = block.ordered ? `${item.number ?? itemIndex + 1}. ` : '• '
            return (
              <View key={`${blockKey}-i${itemIndex}`} style={styles.listItem}>
                <Text style={[styles.text, styles.bullet, textStyle]}>{bullet}</Text>
                <Text style={[styles.text, styles.listItemBody, textStyle]}>
                  {renderInline(item.content, `${blockKey}-i${itemIndex}`, textStyle)}
                </Text>
              </View>
            )
          })}
        </View>
      )
  }
}

/** Message text with WhatsApp formatting, clickable links, and link preview cards. */
export function FormattedText({
  text,
  style,
  textStyle,
  showLinkPreview = true,
}: {
  text: string
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
  showLinkPreview?: boolean
}) {
  const blocks = parseWhatsAppText(text)
  const links = showLinkPreview ? collectLinksFromBlocks(blocks) : []

  return (
    <View style={[styles.container, style]}>
      {blocks.map((block, index) => renderBlock(block, index, textStyle))}

      {links.length > 0 ? (
        <View style={styles.previewStack}>
          {links.slice(0, 2).map((url) => (
            <TouchableOpacity
              key={url}
              style={styles.previewCard}
              onPress={() => openInBrowser(url)}
              activeOpacity={0.78}
            >
              <View style={styles.previewTextCol}>
                <Text style={styles.previewDomain} numberOfLines={1}>
                  {extractDomain(url)}
                </Text>
                <Text style={styles.previewUrl} numberOfLines={1}>
                  {url}
                </Text>
              </View>
              <ExternalLink size={15} color="#53bdeb" strokeWidth={2} />
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: 4,
  },
  paragraph: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  text: {
    fontSize: 14,
    lineHeight: 20,
    color: '#e9edef',
  },
  linkText: {
    color: '#53bdeb',
    textDecorationLine: 'underline',
  },
  bold: {
    fontWeight: '700',
  },
  italic: {
    fontStyle: 'italic',
  },
  strike: {
    textDecorationLine: 'line-through',
  },
  code: {
    fontFamily: 'monospace',
    fontSize: 12.5,
    backgroundColor: '#202c33',
    color: '#25d366',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  mono: {
    fontFamily: 'monospace',
    fontSize: 12.5,
    color: '#e9edef',
  },
  quote: {
    borderLeftWidth: 3,
    borderLeftColor: '#25d366',
    backgroundColor: '#111b21',
    paddingLeft: 8,
    paddingVertical: 4,
    paddingRight: 6,
    borderRadius: 4,
    opacity: 0.9,
  },
  quoteText: {
    color: '#aebac1',
  },
  list: {
    flexDirection: 'column',
    gap: 2,
    paddingLeft: 6,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  bullet: {
    color: '#25d366',
    fontWeight: '600',
  },
  listItemBody: {
    flex: 1,
    flexWrap: 'wrap',
  },
  previewStack: {
    gap: 6,
    marginTop: 4,
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#53bdeb',
    backgroundColor: 'rgba(11, 20, 26, 0.42)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  previewTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  previewDomain: {
    fontSize: 12,
    fontWeight: '600',
    color: '#53bdeb',
  },
  previewUrl: {
    fontSize: 11.5,
    color: '#aebac1',
  },
})
