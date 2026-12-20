import React from 'react';
import { Linking, Platform, StyleSheet, Text, TextStyle, View } from 'react-native';

import { ThemePalette } from '@/constants/theme';

interface AiChatMarkdownProps {
  content: string;
  colors: ThemePalette;
}

const INLINE_TOKEN_SOURCE =
  '(\\*\\*\\*[^*\\n]+?\\*\\*\\*|\\*\\*[^*\\n]+?\\*\\*|__[^_\\n]+?__|`[^`\\n]+?`|\\[[^\\]\\n]+?\\]\\(https?:\\/\\/[^\\s)]+\\)|\\*[^*\\s][^*\\n]*?[^\\s*]\\*|\\*[^*\\s]\\*)';

const HEADING_REGEX = /^(#{1,6})\s+(.+)$/;
const UL_REGEX = /^(\s*)([*\-•])\s+(.+)$/;
const OL_REGEX = /^(\s*)(\d+)\.\s+(.+)$/;

const MONO_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

function renderInline(
  text: string,
  colors: ThemePalette,
  keyPrefix = 'inline',
): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex = new RegExp(INLINE_TOKEN_SOURCE, 'g');
  let lastIndex = 0;
  let matchIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${matchIndex++}`;

    if (token.startsWith('***') && token.endsWith('***')) {
      const inner = token.slice(3, -3);
      nodes.push(
        <Text key={key} style={styles.boldItalic}>
          {renderInline(inner, colors, key)}
        </Text>,
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      const inner = token.slice(2, -2);
      nodes.push(
        <Text key={key} style={styles.bold}>
          {renderInline(inner, colors, key)}
        </Text>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      const inner = token.slice(1, -1);
      nodes.push(
        <Text key={key} style={styles.italic}>
          {renderInline(inner, colors, key)}
        </Text>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      const inner = token.slice(1, -1);
      nodes.push(
        <Text
          key={key}
          style={[
            styles.inlineCode,
            {
              backgroundColor: colors.surfaceElevated,
              color: colors.text,
            },
          ]}>
          {inner}
        </Text>,
      );
    } else if (token.startsWith('[')) {
      const splitIdx = token.indexOf('](');
      if (splitIdx > 1) {
        const label = token.slice(1, splitIdx);
        const url = token.slice(splitIdx + 2, -1);
        nodes.push(
          <Text
            key={key}
            onPress={() => void Linking.openURL(url)}
            style={[styles.link, { color: colors.primary }]}>
            {label}
          </Text>,
        );
      } else {
        nodes.push(token);
      }
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function AiChatMarkdown({ content, colors }: AiChatMarkdownProps) {
  const normalized = content.replace(/\r\n?/g, '\n').trim();
  if (!normalized) {
    return null;
  }

  const lines = normalized.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const prevIndex = i;
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;

      blocks.push(
        <View
          key={`code-${i}`}
          style={[
            styles.codeBlock,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
            },
          ]}>
          <Text selectable style={[styles.codeBlockText, { color: colors.text }]}>
            {codeLines.join('\n')}
          </Text>
        </View>,
      );
      continue;
    }

    // Heading (#, ##, ###...)
    const headingMatch = HEADING_REGEX.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingStyle: TextStyle =
        level <= 2 ? styles.headingLg : styles.headingSm;
      blocks.push(
        <Text
          key={`h-${i}`}
          selectable
          style={[headingStyle, { color: colors.text }]}>
          {renderInline(headingMatch[2], colors, `h-${i}`)}
        </Text>,
      );
      i += 1;
      continue;
    }

    // Unordered list item (*, -, •)
    const ulMatch = UL_REGEX.exec(rawLine);
    if (ulMatch) {
      const listItems: React.ReactNode[] = [];
      while (i < lines.length) {
        const itemMatch = UL_REGEX.exec(lines[i]);
        if (!itemMatch) break;

        const indentLevel = Math.min(Math.floor(itemMatch[1].length / 2), 2);
        const bulletChar = indentLevel === 0 ? '•' : '◦';
        listItems.push(
          <View
            key={`ul-${i}`}
            style={[
              styles.listRow,
              indentLevel > 0 ? { paddingLeft: indentLevel * 14 } : undefined,
            ]}>
            <Text style={[styles.bullet, { color: colors.primary }]}>
              {bulletChar}
            </Text>
            <Text selectable style={[styles.bodyText, styles.listText, { color: colors.text }]}>
              {renderInline(itemMatch[3], colors, `ul-${i}`)}
            </Text>
          </View>,
        );
        i += 1;
      }

      blocks.push(
        <View key={`ul-group-${i}`} style={styles.listGroup}>
          {listItems}
        </View>,
      );
      continue;
    }

    // Ordered list item (1., 2., ...)
    const olMatch = OL_REGEX.exec(rawLine);
    if (olMatch) {
      const listItems: React.ReactNode[] = [];
      while (i < lines.length) {
        const itemMatch = OL_REGEX.exec(lines[i]);
        if (!itemMatch) break;

        const indentLevel = Math.min(Math.floor(itemMatch[1].length / 2), 2);
        listItems.push(
          <View
            key={`ol-${i}`}
            style={[
              styles.listRow,
              indentLevel > 0 ? { paddingLeft: indentLevel * 14 } : undefined,
            ]}>
            <Text style={[styles.orderedIndex, { color: colors.primary }]}>
              {itemMatch[2]}.
            </Text>
            <Text selectable style={[styles.bodyText, styles.listText, { color: colors.text }]}>
              {renderInline(itemMatch[3], colors, `ol-${i}`)}
            </Text>
          </View>,
        );
        i += 1;
      }

      blocks.push(
        <View key={`ol-group-${i}`} style={styles.listGroup}>
          {listItems}
        </View>,
      );
      continue;
    }

    // Regular paragraph (group consecutive plain lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i];
      const curTrimmed = cur.trim();
      if (
        !curTrimmed ||
        curTrimmed.startsWith('```') ||
        HEADING_REGEX.test(curTrimmed) ||
        UL_REGEX.test(cur) ||
        OL_REGEX.test(cur)
      ) {
        break;
      }
      paraLines.push(curTrimmed);
      i += 1;
    }

    if (paraLines.length > 0) {
      blocks.push(
        <Text key={`p-${i}`} selectable style={[styles.bodyText, { color: colors.text }]}>
          {renderInline(paraLines.join('\n'), colors, `p-${i}`)}
        </Text>,
      );
    }

    if (i === prevIndex) {
      i += 1;
    }
  }

  return <View style={styles.container}>{blocks}</View>;
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 20,
  },
  headingLg: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
  },
  headingSm: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
  bold: {
    fontWeight: '700',
  },
  italic: {
    fontStyle: 'italic',
  },
  boldItalic: {
    fontWeight: '700',
    fontStyle: 'italic',
  },
  inlineCode: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  link: {
    textDecorationLine: 'underline',
    fontWeight: '500',
  },
  listGroup: {
    gap: 5,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  bullet: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    width: 12,
    textAlign: 'center',
  },
  orderedIndex: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
    minWidth: 18,
  },
  listText: {
    flex: 1,
  },
  codeBlock: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  codeBlockText: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    lineHeight: 18,
  },
});
