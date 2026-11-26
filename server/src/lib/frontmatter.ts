// Minimal YAML frontmatter parser for Obsidian notes.
// Supports the subset used by cheat sheets: strings, quoted strings, numbers,
// booleans, inline arrays (`[a, b]`), and block arrays (`- a` on following lines).
// Nested objects and multiline scalars are intentionally not supported.

export interface FrontmatterResult {
  data: Record<string, unknown>;
  content: string;
}

export function parseFrontmatter(raw: string): FrontmatterResult {
  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');

  if (!normalized.startsWith('---\n')) {
    return { data: {}, content: normalized };
  }

  const end = normalized.indexOf('\n---', 4);
  if (end === -1) {
    return { data: {}, content: normalized };
  }

  const header = normalized.slice(4, end);
  const content = normalized.slice(end + 4).replace(/^\n/, '');

  return { data: parseYaml(header), content };
}

function parseYaml(input: string): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  let currentArray: string[] | null = null;

  for (const rawLine of input.split('\n')) {
    const line = rawLine.replace(/\t/g, '  ');
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith('#')) continue;

    const arrayItem = line.match(/^\s*-\s+(.*)$/);
    if (arrayItem && currentArray) {
      currentArray.push(unquote(arrayItem[1].trim()));
      continue;
    }

    const keyValue = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!keyValue) continue;

    const key = keyValue[1];
    const rawValue = keyValue[2].trim();
    currentArray = null;

    if (!rawValue) {
      const empty: string[] = [];
      data[key] = empty;
      currentArray = empty;
      continue;
    }

    if (rawValue.startsWith('[') && rawValue.endsWith(']')) {
      const inner = rawValue.slice(1, -1).trim();
      data[key] = inner ? inner.split(',').map((part) => unquote(part.trim())) : [];
      continue;
    }

    if (rawValue === 'true' || rawValue === 'false') {
      data[key] = rawValue === 'true';
      continue;
    }

    if (/^-?\d+(\.\d+)?$/.test(rawValue)) {
      data[key] = Number(rawValue);
      continue;
    }

    data[key] = unquote(rawValue);
  }

  return data;
}

function unquote(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1).replace(/\\"/g, '"').replace(/\\'/g, "'");
  }
  return value;
}

export function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === 'string' && value.trim()) {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}
