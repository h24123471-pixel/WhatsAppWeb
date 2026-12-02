import { Fragment, type ReactNode } from 'react'
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import {
  parseWhatsAppText,
  type FormattedBlock,
  type FormattedLine,
  type InlineNode,
} from './whatsapp-format'

function renderInline(nodes: InlineNode[], baseStyle?: StyleProp<TextStyle>): ReactNode[] {
  return nodes.map((node, index) => {
    switch (node.type) {
      case 'text':
        return (
          <Text key={index} style={[styles.text, baseStyle]}>
            {node.text}
          </Text>
        )
      case 'bold':
        return (
          <Text key={index} style={[styles.text, baseStyle, styles.bold]}>
            {renderInline(node.children, baseStyle)}
          </Text>
        )
      case 'italic':
        return (
          <Text key={index} style={[styles.text, baseStyle, styles.italic]}>
            {renderInline(node.children, baseStyle)}
          </Text>
        )
      case 'strike':
        return (
          <Text key={index} style={[styles.text, baseStyle, styles.strike]}>
            {renderInline(node.children, baseStyle)}
          </Text>
        )
      case 'code':
        return (
          <Text key={index} style={[styles.text, baseStyle, styles.code]}>
            {node.text}
          </Text>
        )
      case 'mono':
        return (
          <Text key={index} style={[styles.text, baseStyle, styles.mono]}>
            {node.text}
          </Text>
        )
    }
  })
}

function renderLines(lines: FormattedLine[], baseStyle?: StyleProp<TextStyle>): ReactNode[] {
  return lines.map((line, index) => (
    <Fragment key={index}>
      {index > 0 ? '\n' : null}
      {renderInline(line, baseStyle)}
    </Fragment>
  ))
}

function renderBlock(
  block: FormattedBlock,
  index: number,
  textStyle?: StyleProp<TextStyle>,
): ReactNode {
  switch (block.type) {
    case 'paragraph':
      return (
        <View key={index} style={styles.paragraph}>
          <Text style={[styles.text, textStyle]}>{renderLines(block.lines, textStyle)}</Text>
        </View>
      )
    case 'quote':
      return (
        <View key={index} style={styles.quote}>
          <Text style={[styles.text, styles.quoteText, textStyle]}>
            {renderLines(block.lines, [styles.quoteText, textStyle])}
          </Text>
        </View>
      )
    case 'list':
      return (
        <View key={index} style={styles.list}>
          {block.items.map((item, itemIndex) => {
            const bullet = block.ordered ? `${item.number ?? itemIndex + 1}. ` : '• '
            return (
              <View key={itemIndex} style={styles.listItem}>
                <Text style={[styles.text, styles.bullet, textStyle]}>{bullet}</Text>
                <Text style={[styles.text, styles.listItemBody, textStyle]}>
                  {renderInline(item.content, textStyle)}
                </Text>
              </View>
            )
          })}
        </View>
      )
  }
}

/** Message text with WhatsApp formatting, rendered as React Native components. */
export function FormattedText({
  text,
  style,
  textStyle,
}: {
  text: string
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
}) {
  return (
    <View style={[styles.container, style]}>
      {parseWhatsAppText(text).map((block, index) => renderBlock(block, index, textStyle))}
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
})
