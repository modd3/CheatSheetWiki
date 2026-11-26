// Dependency-free markdown renderer for article bodies.
//
// It covers the subset used by imported Obsidian notes and the legacy seed
// articles: ATX headings, paragraphs, ordered/unordered lists, fenced code
// blocks, blockquotes/callouts, tables, horizontal rules, and inline
// code/bold/italic/links/images.
//
// All raw HTML is escaped, so article bodies can be rendered with
// `dangerouslySetInnerHTML` without trusting the source.

export interface MarkdownHeading {
  id: string;
  text: string;
  level: number;
}

export interface RenderedMarkdown {
  html: string;
  headings: MarkdownHeading[];
}

interface RenderState {
  headings: MarkdownHeading[];
  usedIds: Map<string, number>;
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char);
}

function sanitizeUrl(raw: string): string | null {
  const url = raw.trim();
  if (!url) return null;

  // Allow relative links, fragments, and explicit safe schemes only.
  if (/^(https?:\/\/|mailto:|\/|#)/i.test(url)) return url;
  if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return null;
  return url;
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/[*_~]/g, '')
    .trim();
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}

function uniqueId(base: string, used: Map<string, number>): string {
  const count = used.get(base) ?? 0;
  used.set(base, count + 1);
  return count === 0 ? base : `${base}-${count + 1}`;
}

function renderInline(text: string): string {
  const tokens: string[] = [];
  const stash = (html: string): string => {
    tokens.push(html);
    return `\u0000${tokens.length - 1}\u0000`;
  };

  // Inline code first so its contents are not parsed as markdown.
  let output = text.replace(/`([^`]+)`/g, (_match, code: string) =>
    stash(`<code>${escapeHtml(code)}</code>`),
  );

  // Images and links.
  output = output.replace(
    /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
    (_match, alt: string, url: string, title?: string) => {
      const safe = sanitizeUrl(url);
      if (!safe) return escapeHtml(alt);
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
      return stash(
        `<img src="${escapeHtml(safe)}" alt="${escapeHtml(alt)}"${titleAttr} loading="lazy" />`,
      );
    },
  );

  output = output.replace(
    /\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
    (_match, label: string, url: string, title?: string) => {
      const safe = sanitizeUrl(url);
      if (!safe) return escapeHtml(label);
      const external = /^https?:\/\//i.test(safe);
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
      const rel = external ? ' rel="noopener noreferrer"' : '';
      return stash(
        `<a href="${escapeHtml(safe)}"${titleAttr}${rel}>${escapeHtml(label)}</a>`,
      );
    },
  );

  output = escapeHtml(output);

  // Emphasis.
  output = output.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  output = output.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
  output = output.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  output = output.replace(/(^|[^_])_([^_\n]+)_/g, '$1<em>$2</em>');
  output = output.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');

  // Restore stashed inline HTML.
  output = output.replace(/\u0000(\d+)\u0000/g, (_match, index: string) => tokens[Number(index)] ?? '');
  return output;
}

export function renderCodeBlock(language: string, code: string): string {
  const lang = language.trim() || 'text';
  const body = code.replace(/\n$/, '');

  return [
    `<div class="code-block code-block-chrome" data-language="${escapeHtml(lang)}">`,
    '  <div class="code-block-header">',
    '    <span class="code-block-dots" aria-hidden="true">',
    '      <span class="code-dot code-dot-red"></span>',
    '      <span class="code-dot code-dot-yellow"></span>',
    '      <span class="code-dot code-dot-green"></span>',
    '    </span>',
    `    <span class="code-block-lang">${escapeHtml(lang)}</span>`,
    '  </div>',
    `  <pre><code class="language-${escapeHtml(lang)}">${escapeHtml(body)}</code></pre>`,
    '</div>',
  ].join('\n');
}

function normalizeLine(line: string): string {
  // Legacy articles use an em dash for bullets.
  return line.replace(/^(\s*)[—–]\s+/, '$1- ');
}

function indentOf(line: string): number {
  return line.match(/^\s*/)?.[0].length ?? 0;
}

function isFence(line: string): boolean {
  return /^\s*(```|~~~)/.test(line);
}

function isHeading(line: string): boolean {
  return /^\s{0,3}#{1,6}\s+/.test(line);
}

function isRule(line: string): boolean {
  return /^\s*([-*_])\s*(\1\s*){2,}$/.test(line);
}

function isBlockquote(line: string): boolean {
  return /^\s{0,3}>\s?/.test(line);
}

function isListItem(line: string): boolean {
  return /^\s*([-*+]|\d+[.)])\s+/.test(line);
}

function isTableStart(lines: string[], index: number): boolean {
  const current = lines[index];
  const next = lines[index + 1];
  if (!current || !next) return false;
  if (!current.includes('|')) return false;
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(next);
}

function isBlockStart(lines: string[], index: number): boolean {
  const line = lines[index];
  if (!line) return true;
  return (
    isFence(line) ||
    isHeading(line) ||
    isRule(line) ||
    isBlockquote(line) ||
    isListItem(line) ||
    isTableStart(lines, index)
  );
}

function splitTableRow(line: string): string[] {
  let row = line.trim();
  if (row.startsWith('|')) row = row.slice(1);
  if (row.endsWith('|')) row = row.slice(0, -1);
  return row.split('|').map((cell) => cell.trim());
}

function parseAlignment(cell: string): 'left' | 'center' | 'right' | null {
  const trimmed = cell.trim();
  const left = trimmed.startsWith(':');
  const right = trimmed.endsWith(':');
  if (left && right) return 'center';
  if (right) return 'right';
  if (left) return 'left';
  return null;
}

function renderTable(lines: string[], start: number, state: RenderState): { html: string; next: number } {
  const header = splitTableRow(lines[start]);
  const alignments = splitTableRow(lines[start + 1]).map(parseAlignment);
  let index = start + 2;

  const alignAttr = (column: number): string => {
    const align = alignments[column];
    return align ? ` style="text-align:${align}"` : '';
  };

  const head = header
    .map((cell, column) => `<th${alignAttr(column)}>${renderInline(cell)}</th>`)
    .join('');

  const rows: string[] = [];
  while (index < lines.length && lines[index].trim() && lines[index].includes('|')) {
    const cells = splitTableRow(lines[index]);
    const row = header
      .map((_header, column) => `<td${alignAttr(column)}>${renderInline(cells[column] ?? '')}</td>`)
      .join('');
    rows.push(`<tr>${row}</tr>`);
    index += 1;
  }

  const html = [
    '<div class="table-wrap">',
    '<table>',
    `<thead><tr>${head}</tr></thead>`,
    rows.length ? `<tbody>${rows.join('')}</tbody>` : '',
    '</table>',
    '</div>',
  ].join('');

  // `state` is part of the signature so nested rendering shares heading ids.
  void state;
  return { html, next: index };
}

function renderList(
  lines: string[],
  start: number,
  state: RenderState,
): { html: string; next: number } {
  const firstMatch = lines[start].match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
  if (!firstMatch) return { html: '', next: start + 1 };

  const ordered = /^\d/.test(firstMatch[1]);
  const baseIndent = indentOf(lines[start]);
  const items: { content: string; children: string[] }[] = [];
  let index = start;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) break;

    const match = line.match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
    const indent = indentOf(line);

    if (!match) break;
    if (indent < baseIndent) break;

    if (indent === baseIndent) {
      items.push({ content: match[2], children: [] });
    } else {
      const current = items[items.length - 1];
      if (!current) break;
      current.children.push(line.slice(Math.min(line.length, baseIndent + 2)));
    }

    index += 1;
  }

  const renderedItems = items.map((item) => {
    let content = item.content;
    let checkbox = '';

    const task = content.match(/^\[([ xX])\]\s+(.*)$/);
    if (task) {
      const checked = task[1].toLowerCase() === 'x';
      checkbox = `<input type="checkbox" disabled${checked ? ' checked' : ''} /> `;
      content = task[2];
    }

    const nested = item.children.length
      ? renderBlocks(item.children, state).html
      : '';

    return `<li>${checkbox}${renderInline(content)}${nested}</li>`;
  });

  const tag = ordered ? 'ol' : 'ul';
  return {
    html: `<${tag}>${renderedItems.join('')}</${tag}>`,
    next: index,
  };
}

function renderBlockquote(
  lines: string[],
  start: number,
  state: RenderState,
): { html: string; next: number } {
  const inner: string[] = [];
  let index = start;

  while (index < lines.length && isBlockquote(lines[index])) {
    inner.push(lines[index].replace(/^\s{0,3}>\s?/, ''));
    index += 1;
  }

  const first = inner[0] ?? '';
  const callout = first.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i);

  if (callout) {
    const kind = callout[1].toLowerCase();
    const title = callout[2].trim();
    const bodyLines = [title, ...inner.slice(1)].filter((line, i) => i > 0 || line);
    const body = renderBlocks(bodyLines, state).html;
    return {
      html: [
        `<div class="callout callout-${kind}">`,
        `<p class="callout-title">${escapeHtml(kind)}${title ? ` — ${escapeHtml(title)}` : ''}</p>`,
        body,
        '</div>',
      ].join(''),
      next: index,
    };
  }

  return {
    html: `<blockquote>${renderBlocks(inner, state).html}</blockquote>`,
    next: index,
  };
}

function renderBlocks(lines: string[], state: RenderState): { html: string } {
  const blocks: string[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      index += 1;
      continue;
    }

    // Fenced code block.
    if (isFence(line)) {
      const match = line.match(/^\s*(?:```|~~~)\s*([^\s`]*)/);
      const language = match?.[1] ?? '';
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !/^\s*(```|~~~)\s*$/.test(lines[index])) {
        code.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push(renderCodeBlock(language, code.join('\n')));
      continue;
    }

    // Heading.
    if (isHeading(line)) {
      const match = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
      if (match) {
        const level = match[1].length;
        const rawText = match[2];
        const plainText = stripInlineMarkdown(rawText);
        const id = uniqueId(slugify(plainText), state.usedIds);
        state.headings.push({ id, text: plainText, level });
        blocks.push(
          `<h${level} id="${escapeHtml(id)}">${renderInline(rawText)}</h${level}>`,
        );
        index += 1;
        continue;
      }
    }

    // Horizontal rule.
    if (isRule(line)) {
      blocks.push('<hr />');
      index += 1;
      continue;
    }

    // Table.
    if (isTableStart(lines, index)) {
      const table = renderTable(lines, index, state);
      blocks.push(table.html);
      index = table.next;
      continue;
    }

    // Blockquote / callout.
    if (isBlockquote(line)) {
      const quote = renderBlockquote(lines, index, state);
      blocks.push(quote.html);
      index = quote.next;
      continue;
    }

    // List.
    if (isListItem(line)) {
      const list = renderList(lines, index, state);
      blocks.push(list.html);
      index = list.next;
      continue;
    }

    // Paragraph: join consecutive plain lines.
    const paragraph: string[] = [];
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines, index)) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    blocks.push(`<p>${renderInline(paragraph.join(' '))}</p>`);
  }

  return { html: blocks.join('\n') };
}

export function renderMarkdown(markdown: string): RenderedMarkdown {
  const normalized = markdown.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n').map(normalizeLine);
  const state: RenderState = { headings: [], usedIds: new Map() };
  const { html } = renderBlocks(lines, state);
  return { html, headings: state.headings };
}
