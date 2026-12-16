// Gets the text out of an uploaded file: plain text as it is, Word (.docx) unpacked here, PDF read by the model.
import { extname } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { llmReady, readPdf } from '@server/core/llm.ts';

export class FileError extends Error {}
const need = (cond, message) => {
  if (!cond) throw new FileError(message);
};

const TEXT_TYPES = [
  '.txt',
  '.md',
  '.markdown',
  '.csv',
  '.tsv',
  '.json',
  '.yaml',
  '.yml',
  '.xml',
  '.html',
  '.log',
  '.sql',
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.py',
  '.java',
  '.cs',
  '.sh',
  '.ini',
  '.conf',
  '.toml',
];
export const ACCEPTED = [...TEXT_TYPES, '.docx', '.pdf'];

function plain(buffer) {
  if (buffer[0] === 0xff && buffer[1] === 0xfe) return new TextDecoder('utf-16le').decode(buffer);
  need(!buffer.includes(0), 'זה לא קובץ טקסט');
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1255').decode(buffer); // older Hebrew files
  }
}

// One entry of a zip archive, found through its central directory.
function unzip(buffer, wanted) {
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  need(end >= 0, 'קובץ Word לא תקין');
  let at = buffer.readUInt32LE(end + 16);
  for (let i = buffer.readUInt16LE(end + 10); i > 0; i--) {
    const method = buffer.readUInt16LE(at + 10);
    const packed = buffer.readUInt32LE(at + 20);
    const nameLength = buffer.readUInt16LE(at + 28);
    const local = buffer.readUInt32LE(at + 42);
    if (buffer.toString('utf8', at + 46, at + 46 + nameLength) === wanted) {
      const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
      const data = buffer.subarray(start, start + packed);
      // The size limit stops a small archive that unpacks into something huge.
      return method === 0 ? data : inflateRawSync(data, { maxOutputLength: 30 * 1024 * 1024 });
    }
    at += 46 + nameLength + buffer.readUInt16LE(at + 30) + buffer.readUInt16LE(at + 32);
  }
  throw new FileError('קובץ Word לא תקין');
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function docx(buffer) {
  let xml;
  try {
    xml = unzip(buffer, 'word/document.xml').toString('utf8');
  } catch {
    throw new FileError('לא הצלחתי לקרוא את קובץ ה-Word');
  }
  return xml
    .replace(/<w:tab\/>|<\/w:tc>/g, '\t')
    .replace(/<w:br[^>]*\/>|<\/w:p>/g, '\n')
    .replace(/<w:instrText[^>]*>[\s\S]*?<\/w:instrText>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, e) => {
      if (e[0] !== '#') return ENTITIES[e] ?? all;
      const code = e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return code <= 0x10ffff ? String.fromCodePoint(code) : all;
    })
    .replace(/\n{3,}/g, '\n\n');
}

export async function extractText(name, buffer) {
  const ext = extname(name).toLowerCase();
  need(
    ACCEPTED.includes(ext),
    'סוג הקובץ לא נתמך. אפשר להעלות PDF, Word (docx) או קובצי טקסט (txt, md, csv, json ועוד)'
  );
  if (ext === '.docx') return docx(buffer);
  if (ext !== '.pdf') return plain(buffer);
  need(buffer.subarray(0, 5).toString() === '%PDF-', 'זה לא קובץ PDF תקין');
  need(llmReady(), 'כדי לקרוא PDF צריך ANTHROPIC_API_KEY בקובץ .env');
  try {
    return await readPdf(buffer);
  } catch (err) {
    console.error(err);
    throw new FileError('לא הצלחתי לקרוא את ה-PDF. ייתכן שהוא מוגן, ארוך מדי או פגום');
  }
}
