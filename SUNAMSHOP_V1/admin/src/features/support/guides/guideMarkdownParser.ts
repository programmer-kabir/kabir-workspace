export type GuideKey = 'admin' | 'user';

export interface TocItem {
  id: string;
  level: 2 | 3;
  text: string;
}

export type Block =
  | { type: 'heading'; level: number; text: string; id: string }
  | { type: 'paragraph'; text: string }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'hr' }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'ul'; items: { indent: number; text: string }[] }
  | { type: 'ol'; items: { num: string; text: string }[] };

function slugifyHeading(text: string, index: number): string {
  const clean = text
    .replace(/[`*_~]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return clean ? `sec-${index}-${clean}` : `sec-${index}`;
}

function parseTableCells(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  return trimmed.split('|').map((c) => c.trim());
}

function isTableSeparator(line: string): boolean {
  const cells = parseTableCells(line);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

export function parseMarkdown(md: string): { blocks: Block[]; toc: TocItem[] } {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  const toc: TocItem[] = [];
  let i = 0;
  let headingIdx = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const text = hMatch[2].trim();
      headingIdx++;
      const id = slugifyHeading(text, headingIdx);
      blocks.push({ type: 'heading', level, text, id });
      if (level === 2 || level === 3) {
        toc.push({ id, level, text: text.replace(/`/g, '') });
      }
      i++;
      continue;
    }

    if (trimmed.startsWith('>')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'blockquote', lines: qLines });
      continue;
    }

    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = parseTableCells(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim().length > 0) {
        rows.push(parseTableCells(lines[i]));
        i++;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    if (/^(\s*)[-*]\s+/.test(raw)) {
      const items: { indent: number; text: string }[] = [];
      while (i < lines.length) {
        const m = lines[i].match(/^(\s*)[-*]\s+(.+)$/);
        if (!m) break;
        items.push({ indent: m[1].length, text: m[2].trim() });
        i++;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: { num: string; text: string }[] = [];
      while (i < lines.length) {
        const m = lines[i].trim().match(/^(\d+)[.)]\s+(.+)$/);
        if (!m) break;
        items.push({ num: m[1], text: m[2].trim() });
        i++;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    const paraLines: string[] = [trimmed];
    i++;
    while (i < lines.length) {
      const next = lines[i];
      const nt = next.trim();
      if (
        !nt ||
        /^---+$/.test(nt) ||
        /^#{1,4}\s+/.test(nt) ||
        nt.startsWith('>') ||
        /^(\s*)[-*]\s+/.test(next) ||
        /^\d+[.)]\s+/.test(nt) ||
        (nt.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(nt);
      i++;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return { blocks, toc };
}

export function blockMatchesQuery(block: Block, qLower: string): boolean {
  if (!qLower) return true;
  if (block.type === 'hr') return false;
  if (block.type === 'heading' || block.type === 'paragraph') {
    return block.text.toLowerCase().includes(qLower);
  }
  if (block.type === 'blockquote') {
    return block.lines.some((l) => l.toLowerCase().includes(qLower));
  }
  if (block.type === 'ul') {
    return block.items.some((it) => it.text.toLowerCase().includes(qLower));
  }
  if (block.type === 'ol') {
    return block.items.some((it) => it.text.toLowerCase().includes(qLower));
  }
  if (block.type === 'table') {
    return (
      block.headers.some((h) => h.toLowerCase().includes(qLower)) ||
      block.rows.some((r) => r.some((c) => c.toLowerCase().includes(qLower)))
    );
  }
  return false;
}
