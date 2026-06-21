import { Text } from 'ink';
import React from 'react';

interface Segment {
  type: 'text' | 'bold' | 'code';
  value: string;
}

function parseLine(line: string): Segment[] {
  const segments: Segment[] = [];
  const regex = /(\*\*(.+?)\*\*|`(.+?)`)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIdx) {
      segments.push({ type: 'text', value: line.slice(lastIdx, match.index) });
    }
    if (match[2]) {
      segments.push({ type: 'bold', value: match[2] });
    } else if (match[3]) {
      segments.push({ type: 'code', value: match[3] });
    }
    lastIdx = regex.lastIndex;
  }
  if (lastIdx < line.length) {
    segments.push({ type: 'text', value: line.slice(lastIdx) });
  }
  return segments;
}

function InlineSegment({ seg }: { seg: Segment }) {
  if (seg.type === 'bold') return <Text bold>{seg.value}</Text>;
  if (seg.type === 'code')
    return (
      <Text backgroundColor="#333" color="#8f8">
        {seg.value}
      </Text>
    );
  return <Text>{seg.value}</Text>;
}

function LineRenderer({ text }: { text: string }) {
  const segments = parseLine(text);
  if (segments.length === 0) return <Text> </Text>;

  // Check if it's a list item
  const listMatch = text.match(/^(\s*[-*]\s)(.*)/);
  if (listMatch) {
    const prefix = listMatch[1] ?? '';
    const rest = listMatch[2] ?? '';
    const restSegs = parseLine(rest);
    return (
      <Text>
        <Text dimColor>{prefix}</Text>
        {restSegs.map((s, i) => (
          <InlineSegment key={i} seg={s} />
        ))}
      </Text>
    );
  }

  return (
    <Text>
      {segments.map((s, i) => (
        <InlineSegment key={i} seg={s} />
      ))}
    </Text>
  );
}

interface MarkdownRendererProps {
  content: string;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  if (!content) return null;

  const lines = content.split('\n');

  return (
    <Text>
      {lines.map((line, i) => (
        <React.Fragment key={i}>
          {i > 0 ? '\n' : null}
          <LineRenderer text={line} />
        </React.Fragment>
      ))}
    </Text>
  );
}
