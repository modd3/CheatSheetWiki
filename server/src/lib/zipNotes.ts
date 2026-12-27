import { unzipSync } from 'fflate';
import type { VaultNoteFile } from './vaultImport.js';

export interface UploadedFile {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
}

export interface UploadedFiles {
  archive?: UploadedFile[];
  files?: UploadedFile[];
}

/** Pull markdown notes out of an uploaded zip or a batch of .md uploads. */
export function collectNotes(uploaded: UploadedFiles | undefined): VaultNoteFile[] | null {
  const files: VaultNoteFile[] = [];
  const archive = (uploaded?.archive as UploadedFile[] | undefined)?.[0];

  if (archive) {
    const looksLikeZip =
      archive.originalname.toLowerCase().endsWith('.zip') ||
      archive.mimetype === 'application/zip';

    if (!looksLikeZip) {
      files.push({ path: archive.originalname, content: archive.buffer.toString('utf8') });
      return files;
    }

    let entries: Record<string, Uint8Array>;
    try {
      entries = unzipSync(archive.buffer);
    } catch {
      return null;
    }

    for (const [path, data] of Object.entries(entries)) {
      const normalized = path.replace(/\\/g, '/');
      if (normalized.endsWith('/')) continue;
      if (!normalized.toLowerCase().endsWith('.md')) continue;
      files.push({ path: normalized, content: Buffer.from(data).toString('utf8') });
    }
  }

  for (const file of (uploaded?.files as UploadedFile[] | undefined) ?? []) {
    files.push({ path: file.originalname, content: file.buffer.toString('utf8') });
  }

  return files;
}