import type { BookChapter, BookMemory, BookPerson, BookSections, BookVoiceNote } from './book.js';
import { qrMatrix } from './qr.js';

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 54;
const CONTENT_W = PAGE_W - MARGIN * 2;

type FontKey = 'F1' | 'F2' | 'F3';
type Rgb = [number, number, number];

const INK: Rgb = [0.06, 0.09, 0.16];
const MUTED: Rgb = [0.39, 0.45, 0.55];
const SOFT: Rgb = [0.58, 0.63, 0.71];
const ACCENT: Rgb = [0.31, 0.275, 0.898];
const WHITE: Rgb = [1, 1, 1];
const LINE: Rgb = [0.85, 0.87, 0.91];
const PANEL: Rgb = [0.96, 0.97, 1];
const PAPER: Rgb = [0.11, 0.15, 0.23];

type ImageAsset = { name: string; data: Buffer; width: number; height: number };

type TextOptions = {
  size?: number;
  font?: FontKey;
  color?: Rgb;
  align?: 'left' | 'center' | 'right';
};

type ParagraphOptions = TextOptions & {
  x?: number;
  width?: number;
  lineHeight?: number;
  after?: number;
};

function n(value: number) {
  return (Math.round(value * 100) / 100).toString();
}

function rgb(color: Rgb) {
  return `${n(color[0])} ${n(color[1])} ${n(color[2])}`;
}

function normalizeText(value: unknown) {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00a0/g, ' ')
    .replace(/\t/g, '    ')
    .replace(/[^\x09\x0A\x20-\xFF]/g, '');
}

function escapePdf(value: string) {
  return normalizeText(value)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/\n/g, ' ');
}

function charWidth(char: string) {
  if (char === ' ') return 0.28;
  if ('iljI.,;:!|'.includes(char)) return 0.28;
  if ('mwMW@'.includes(char)) return 0.82;
  if (/[A-Z]/.test(char)) return 0.66;
  if (/[0-9]/.test(char)) return 0.56;
  if (/[a-z]/.test(char)) return 0.5;
  return 0.5;
}

function widthOf(text: string, size: number, bold = false) {
  let total = 0;
  for (const char of text) total += charWidth(char);
  return total * size * (bold ? 1.04 : 1);
}

function splitLongWord(word: string, maxWidth: number, size: number, bold: boolean) {
  const parts: string[] = [];
  let part = '';
  for (const char of word) {
    const next = part + char;
    if (part && widthOf(next, size, bold) > maxWidth) {
      parts.push(part);
      part = char;
    } else {
      part = next;
    }
  }
  if (part) parts.push(part);
  return parts.length ? parts : [word];
}

function wrapText(text: string, maxWidth: number, size: number, bold = false) {
  const paragraphs = normalizeText(text).split('\n');
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }

    let line = '';
    for (const word of words) {
      const pieces = widthOf(word, size, bold) > maxWidth ? splitLongWord(word, maxWidth, size, bold) : [word];
      for (const piece of pieces) {
        const candidate = line ? `${line} ${piece}` : piece;
        if (widthOf(candidate, size, bold) <= maxWidth || !line) {
          line = candidate;
        } else {
          lines.push(line);
          line = piece;
        }
      }
    }
    if (line) lines.push(line);
  }

  return lines.length ? lines : [''];
}

function jpegSize(buffer: Buffer) {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;

  let index = 2;
  while (index + 9 < buffer.length) {
    if (buffer[index] !== 0xff) {
      index += 1;
      continue;
    }
    const marker = buffer[index + 1];
    index += 2;

    if (marker === 0xd8 || marker === 0xd9) continue;
    if (marker === 0xda) break;
    if (index + 1 >= buffer.length) break;

    const length = buffer.readUInt16BE(index);
    if (length < 2) break;

    const isStartOfFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isStartOfFrame && index + 7 < buffer.length) {
      return {
        height: buffer.readUInt16BE(index + 3),
        width: buffer.readUInt16BE(index + 5),
      };
    }

    index += length;
  }

  return null;
}

function imageObject(asset: ImageAsset) {
  const head = Buffer.from(
    `<< /Type /XObject /Subtype /Image /Width ${asset.width} /Height ${asset.height} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${asset.data.length} >>\nstream\n`,
    'latin1',
  );
  return Buffer.concat([head, asset.data, Buffer.from('\nendstream', 'latin1')]);
}

class PdfBook {
  private pages: string[][] = [];
  private current: string[] = [];
  private images: ImageAsset[] = [];
  private imageKeys = new Map<string, string>();
  y = MARGIN + 12;

  addPage() {
    if (this.current.length) this.pages.push(this.current);
    this.current = [];
    this.y = MARGIN + 12;
  }

  private push(command: string) {
    this.current.push(command);
  }

  rect(x: number, top: number, width: number, height: number, color: Rgb) {
    this.push(`${rgb(color)} rg ${n(x)} ${n(PAGE_H - top - height)} ${n(width)} ${n(height)} re f`);
  }

  line(x1: number, top1: number, x2: number, top2: number, width = 0.8, color: Rgb = LINE) {
    this.push(
      `${rgb(color)} RG ${n(width)} w ${n(x1)} ${n(PAGE_H - top1)} m ${n(x2)} ${n(PAGE_H - top2)} l S`,
    );
  }

  circle(cx: number, top: number, radius: number, color: Rgb) {
    const x = cx;
    const y = PAGE_H - top;
    const c = radius * 0.5523;
    const path = [
      `${n(x + radius)} ${n(y)} m`,
      `${n(x + radius)} ${n(y + c)} ${n(x + c)} ${n(y + radius)} ${n(x)} ${n(y + radius)} c`,
      `${n(x - c)} ${n(y + radius)} ${n(x - radius)} ${n(y + c)} ${n(x - radius)} ${n(y)} c`,
      `${n(x - radius)} ${n(y - c)} ${n(x - c)} ${n(y - radius)} ${n(x)} ${n(y - radius)} c`,
      `${n(x + c)} ${n(y - radius)} ${n(x + radius)} ${n(y - c)} ${n(x + radius)} ${n(y)} c`,
      'f',
    ];
    this.push(`${rgb(color)} rg ${path.join(' ')}`);
  }

  text(value: string, x: number, top: number, options: TextOptions = {}) {
    const { size = 11, font = 'F1', color = INK, align = 'left' } = options;
    const clean = normalizeText(value);
    const width = widthOf(clean, size, font === 'F2');
    const start = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
    this.push(
      `BT /${font} ${n(size)} Tf ${rgb(color)} rg 1 0 0 1 ${n(start)} ${n(PAGE_H - top)} Tm (${escapePdf(clean)}) Tj ET`,
    );
  }

  paragraph(value: string, options: ParagraphOptions = {}) {
    const {
      x = MARGIN,
      width = CONTENT_W,
      size = 11,
      lineHeight = size * 1.55,
      font = 'F1',
      color = INK,
      align = 'left',
      after = 0,
    } = options;

    const lines = wrapText(value, width, size, font === 'F2');
    for (const line of lines) {
      if (this.y + lineHeight > PAGE_H - MARGIN) this.addPage();
      if (align === 'center') this.text(line, x + width / 2, this.y, { size, font, color, align: 'center' });
      else if (align === 'right') this.text(line, x + width, this.y, { size, font, color, align: 'right' });
      else this.text(line, x, this.y, { size, font, color });
      this.y += lineHeight;
    }
    this.y += after;
  }

  ensure(height: number) {
    if (this.y + height > PAGE_H - MARGIN) this.addPage();
  }

  /** Vector QR code: crisp at any print size, no embedded bitmap needed. */
  qr(text: string, x: number, top: number, size: number, light: Rgb = WHITE, dark: Rgb = INK) {
    const { size: modules, data } = qrMatrix(text);
    const cell = size / modules;
    this.rect(x, top, size, size, light);
    const commands: string[] = [`${rgb(dark)} rg`];
    for (let row = 0; row < modules; row += 1) {
      for (let col = 0; col < modules; col += 1) {
        if (!data[row * modules + col]) continue;
        const left = x + col * cell;
        const bottom = PAGE_H - top - (row + 1) * cell;
        commands.push(`${n(left)} ${n(bottom)} ${n(cell + 0.3)} ${n(cell + 0.3)} re f`);
      }
    }
    this.push(commands.join(' '));
  }

  image(dataUrl: string, maxWidth = CONTENT_W, maxHeight = 180) {
    const match = /^data:image\/jpe?g;base64,([\s\S]+)$/i.exec(String(dataUrl ?? '').trim());
    if (!match) return 0;

    const base64 = match[1].replace(/\s+/g, '');
    const key = `${base64.length}:${base64.slice(0, 48)}`;
    let asset = this.images.find((item) => item.name === this.imageKeys.get(key));

    if (!asset) {
      const data = Buffer.from(base64, 'base64');
      const size = jpegSize(data);
      if (!size) return 0;
      asset = { name: `Im${this.images.length}`, data, width: size.width, height: size.height };
      this.images.push(asset);
      this.imageKeys.set(key, asset.name);
    }

    const scale = Math.min(maxWidth / asset.width, maxHeight / asset.height, 1);
    const width = asset.width * scale;
    const height = asset.height * scale;
    if (this.y + height > PAGE_H - MARGIN) this.addPage();

    const x = MARGIN + (CONTENT_W - width) / 2;
    this.push(
      `q ${n(width)} 0 0 ${n(height)} ${n(x)} ${n(PAGE_H - this.y - height)} cm /${asset.name} Do Q`,
    );
    return height;
  }

  finalize() {
    if (this.current.length) this.pages.push(this.current);
    this.current = [];

    this.pages.forEach((page, index) => {
      if (index === 0) return;
      page.push(
        `BT /F1 8 Tf ${rgb(SOFT)} rg 1 0 0 1 ${n(PAGE_W / 2)} ${n(28)} Tm (${escapePdf(String(index + 1))}) Tj ET`,
      );
    });
  }

  get pageCount() {
    return this.pages.length;
  }

  build(sections: BookSections) {
    const objects = new Map<number, Buffer>();
    const imageBase = 6;
    const pageBase = imageBase + this.images.length;

    objects.set(1, Buffer.from('<< /Type /Catalog /Pages 2 0 R >>', 'latin1'));
    objects.set(3, Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', 'latin1'));
    objects.set(4, Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>', 'latin1'));
    objects.set(5, Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>', 'latin1'));

    this.images.forEach((asset, index) => {
      objects.set(imageBase + index, imageObject(asset));
    });

    const pageObjects: number[] = [];
    this.pages.forEach((page, index) => {
      const pageNumber = pageBase + index * 2;
      const contentNumber = pageNumber + 1;
      pageObjects.push(pageNumber);

      const xobjects = this.images.length
        ? `/XObject << ${this.images.map((asset, imageIndex) => `/${asset.name} ${imageBase + imageIndex} 0 R`).join(' ')} >>`
        : '';

      objects.set(
        pageNumber,
        Buffer.from(
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(PAGE_W)} ${n(PAGE_H)}] ` +
            `/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> ${xobjects} >> /Contents ${contentNumber} 0 R >>`,
          'latin1',
        ),
      );

      const content = Buffer.from(page.join('\n'), 'latin1');
      objects.set(
        contentNumber,
        Buffer.concat([
          Buffer.from(`<< /Length ${content.length} >>\nstream\n`, 'latin1'),
          content,
          Buffer.from('\nendstream', 'latin1'),
        ]),
      );
    });

    objects.set(
      2,
      Buffer.from(
        `<< /Type /Pages /Kids [${pageObjects.map((pageNumber) => `${pageNumber} 0 R`).join(' ')}] /Count ${this.pages.length} >>`,
        'latin1',
      ),
    );

    const highest = Math.max(...objects.keys());
    const infoNumber = highest + 1;
    objects.set(
      infoNumber,
      Buffer.from(
        `<< /Title (${escapePdf(sections.title)}) /Author (${escapePdf(sections.familyName)}) ` +
          `/Subject (A family memory book made with StoryBook) /Creator (StoryBook) /Producer (StoryBook) >>`,
        'latin1',
      ),
    );

    const chunks: Buffer[] = [];
    let offset = 0;
    const write = (chunk: Buffer) => {
      chunks.push(chunk);
      offset += chunk.length;
    };

    write(Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'latin1'));

    const offsets = new Map<number, number>();
    const maxNumber = Math.max(...objects.keys());
    for (let number = 1; number <= maxNumber; number += 1) {
      const body = objects.get(number);
      if (!body) throw new Error(`PDF object ${number} is missing`);
      offsets.set(number, offset);
      write(Buffer.from(`${number} 0 obj\n`, 'latin1'));
      write(body);
      write(Buffer.from('\nendobj\n', 'latin1'));
    }

    const xrefOffset = offset;
    write(Buffer.from(`xref\n0 ${maxNumber + 1}\n`, 'latin1'));
    write(Buffer.from('0000000000 65535 f \n', 'latin1'));
    for (let number = 1; number <= maxNumber; number += 1) {
      write(Buffer.from(`${String(offsets.get(number) ?? 0).padStart(10, '0')} 00000 n \n`, 'latin1'));
    }
    write(
      Buffer.from(
        `trailer\n<< /Size ${maxNumber + 1} /Root 1 0 R /Info ${infoNumber} 0 R >>\n` +
          `startxref\n${xrefOffset}\n%%EOF\n`,
        'latin1',
      ),
    );

    return Buffer.concat(chunks);
  }
}

function drawCover(pdf: PdfBook, sections: BookSections, shareUrl?: string) {
  pdf.rect(0, 0, PAGE_W, PAGE_H, ACCENT);
  pdf.circle(PAGE_W - 40, 110, 160, [0.37, 0.35, 0.93]);
  pdf.circle(30, PAGE_H - 50, 120, [0.25, 0.23, 0.79]);

  pdf.text('S T O R Y B O O K   ·   F A M I L Y   E D I T I O N', MARGIN, 110, {
    size: 8,
    font: 'F2',
    color: [0.83, 0.85, 1],
  });

  pdf.y = 190;
  pdf.paragraph(sections.title, {
    size: 40,
    lineHeight: 45,
    font: 'F2',
    color: WHITE,
    after: 16,
  });

  if (sections.subtitle) {
    pdf.paragraph(sections.subtitle, {
      size: 14,
      lineHeight: 21,
      color: [0.88, 0.9, 1],
      after: 20,
    });
  }

  if (shareUrl) {
    const cardSize = 98;
    const cardLeft = PAGE_W - MARGIN - cardSize;
    const cardTop = PAGE_H - 268;
    pdf.rect(cardLeft, cardTop, cardSize, cardSize, WHITE);
    pdf.qr(shareUrl, cardLeft + 9, cardTop + 9, cardSize - 18, WHITE, INK);
    pdf.text('Scan for voices & audio', cardLeft + cardSize / 2, cardTop + cardSize + 13, {
      size: 8,
      font: 'F2',
      color: [0.88, 0.9, 1],
      align: 'center',
    });
  }

  pdf.line(MARGIN, PAGE_H - 150, MARGIN + 72, PAGE_H - 150, 2.2, WHITE);
  pdf.text(sections.familyName, MARGIN, PAGE_H - 122, { size: 12.5, font: 'F2', color: WHITE });
  pdf.text(sections.generatedAt, MARGIN, PAGE_H - 103, { size: 10, color: [0.83, 0.85, 1] });
  pdf.text('Made with StoryBook', PAGE_W - MARGIN, PAGE_H - 103, {
    size: 10,
    color: [0.83, 0.85, 1],
    align: 'right',
  });

  pdf.addPage();
}

function drawForeword(pdf: PdfBook, sections: BookSections, shareUrl?: string) {
  pdf.y = MARGIN + 34;
  pdf.text('A NOTE BEFORE YOU BEGIN', MARGIN, pdf.y, { size: 9, font: 'F2', color: ACCENT });
  pdf.y += 18;

  pdf.paragraph(sections.foreword, {
    size: 13,
    lineHeight: 21,
    color: INK,
    after: 18,
  });

  const statsTop = pdf.y + 4;
  pdf.rect(MARGIN, statsTop, CONTENT_W, 76, PANEL);
  const stats = [
    { value: sections.stats.memories, label: sections.stats.memories === 1 ? 'memory' : 'memories' },
    { value: sections.stats.chapters, label: sections.stats.chapters === 1 ? 'chapter' : 'chapters' },
    { value: sections.stats.photos + sections.stats.voiceNotes, label: 'photos & voices' },
  ];
  const column = CONTENT_W / stats.length;
  stats.forEach((item, index) => {
    const center = MARGIN + column * index + column / 2;
    pdf.text(String(item.value), center, statsTop + 34, {
      size: 22,
      font: 'F2',
      color: ACCENT,
      align: 'center',
    });
    pdf.text(item.label, center, statsTop + 56, {
      size: 9,
      font: 'F2',
      color: MUTED,
      align: 'center',
    });
  });
  pdf.y = statsTop + 76 + 26;

  if (sections.members.length) {
    pdf.text('STORYTELLERS', MARGIN, pdf.y, { size: 8.5, font: 'F2', color: SOFT });
    pdf.y += 14;
    pdf.paragraph(sections.members.join('  ·  '), {
      size: 10.5,
      lineHeight: 16,
      color: MUTED,
      after: 10,
    });
  }

  if (sections.aiForeword) {
    pdf.text('Foreword shaped by the family AI assistant', MARGIN, pdf.y, { size: 8, color: SOFT });
  }

  if (shareUrl && (sections.voiceNotes?.length ?? 0) > 0) {
    const cardTop = PAGE_H - 205;
    pdf.rect(MARGIN, cardTop, CONTENT_W, 96, PANEL);
    pdf.qr(shareUrl, MARGIN + 12, cardTop + 10, 76, WHITE, INK);
    pdf.text('Hear the voices in this book', MARGIN + 104, cardTop + 34, { size: 13, font: 'F2', color: ACCENT });
    pdf.text(
      `${sections.voiceNotes.length} ${sections.voiceNotes.length === 1 ? 'voice note is' : 'voice notes are'} woven into these pages.`,
      MARGIN + 104,
      cardTop + 54,
      { size: 10, color: MUTED },
    );
    pdf.text('Scan with your phone camera to listen and read along.', MARGIN + 104, cardTop + 72, {
      size: 9.5,
      color: SOFT,
    });
  }

  pdf.addPage();
}

function drawContents(pdf: PdfBook, sections: BookSections) {
  pdf.y = MARGIN + 22;
  pdf.paragraph('Contents', { size: 30, lineHeight: 38, font: 'F2', color: INK, after: 8 });
  pdf.line(MARGIN, pdf.y, PAGE_W - MARGIN, pdf.y, 1.2, LINE);
  pdf.y += 26;

  sections.chapters.forEach((chapter, index) => {
    pdf.ensure(34);
    pdf.text(String(index + 1).padStart(2, '0'), MARGIN, pdf.y, { size: 10, font: 'F2', color: ACCENT });
    pdf.text(chapter.title, MARGIN + 36, pdf.y, { size: 13, font: 'F2', color: PAPER });
    pdf.text(chapter.subtitle, PAGE_W - MARGIN, pdf.y, { size: 9, color: SOFT, align: 'right' });
    pdf.y += 28;
  });

  if (sections.questions.length) {
    pdf.ensure(34);
    pdf.text('Q&A', MARGIN, pdf.y, { size: 10, font: 'F2', color: ACCENT });
    pdf.text('Questions & Answers', MARGIN + 36, pdf.y, { size: 13, font: 'F2', color: PAPER });
    pdf.text(`${sections.questions.length} answers`, PAGE_W - MARGIN, pdf.y, {
      size: 9,
      color: SOFT,
      align: 'right',
    });
    pdf.y += 28;
  }

  if (sections.voiceNotes?.length) {
    pdf.ensure(34);
    pdf.text('VOICE', MARGIN, pdf.y, { size: 10, font: 'F2', color: ACCENT });
    pdf.text('The voices', MARGIN + 36, pdf.y, { size: 13, font: 'F2', color: PAPER });
    pdf.text(`${sections.voiceNotes.length} recordings`, PAGE_W - MARGIN, pdf.y, {
      size: 9,
      color: SOFT,
      align: 'right',
    });
    pdf.y += 28;
  }

  if (sections.lovedOnes.length) {
    pdf.ensure(34);
    pdf.text('HEART', MARGIN, pdf.y, { size: 10, font: 'F2', color: ACCENT });
    pdf.text('Loved ones', MARGIN + 36, pdf.y, { size: 13, font: 'F2', color: PAPER });
    pdf.text(`${sections.lovedOnes.length} people`, PAGE_W - MARGIN, pdf.y, {
      size: 9,
      color: SOFT,
      align: 'right',
    });
    pdf.y += 28;
  }

  pdf.addPage();
}

function drawMemory(pdf: PdfBook, memory: BookMemory) {
  pdf.ensure(100);
  pdf.paragraph(memory.title, { size: 15.5, lineHeight: 21, font: 'F2', color: PAPER, after: 3 });

  const meta = [memory.author, memory.date].filter(Boolean).join('  ·  ');
  if (meta) {
    pdf.text(meta, MARGIN, pdf.y, { size: 8.8, color: SOFT });
    pdf.y += 17;
  }

  pdf.paragraph(memory.body, { size: 10.8, lineHeight: 16.4, color: [0.17, 0.2, 0.27], after: 8 });

  for (const photo of memory.photos.slice(0, 2)) {
    const height = pdf.image(photo, CONTENT_W, 185);
    if (height) {
      pdf.y += height + 10;
    }
  }

  pdf.y += 4;
  pdf.line(MARGIN, pdf.y, PAGE_W - MARGIN, pdf.y, 0.7, [0.9, 0.91, 0.94]);
  pdf.y += 18;
}

function drawChapter(pdf: PdfBook, chapter: BookChapter, index: number, shareUrl?: string) {
  pdf.addPage();
  pdf.y = MARGIN + 20;
  pdf.text(`CHAPTER ${String(index + 1).padStart(2, '0')}`, MARGIN, pdf.y, {
    size: 9,
    font: 'F2',
    color: ACCENT,
  });
  pdf.y += 18;

  const hasQr = Boolean(shareUrl);
  const textWidth = hasQr ? CONTENT_W - 78 : CONTENT_W;
  if (shareUrl) {
    const qrTop = MARGIN + 26;
    pdf.qr(`${shareUrl}#chapter-${index}`, PAGE_W - MARGIN - 64, qrTop, 64, WHITE, INK);
    pdf.text('Listen here', PAGE_W - MARGIN - 32, qrTop + 76, {
      size: 7.5,
      font: 'F2',
      color: SOFT,
      align: 'center',
    });
  }

  pdf.paragraph(chapter.title, { size: 30, lineHeight: 36, font: 'F2', color: INK, after: 10, width: textWidth });
  pdf.paragraph(chapter.intro, { size: 12.2, lineHeight: 19.5, font: 'F3', color: MUTED, after: 6, width: textWidth });

  if (chapter.aiIntro) {
    pdf.text('Introduced by the family AI assistant', MARGIN, pdf.y, { size: 8, color: SOFT });
    pdf.y += 12;
  }

  if (hasQr) pdf.ensure(36);
  pdf.y += 8;
  pdf.line(MARGIN, pdf.y, PAGE_W - MARGIN, pdf.y, 1, LINE);
  pdf.y += 24;

  chapter.memories.forEach((memory) => drawMemory(pdf, memory));
}

function drawVoiceNotes(pdf: PdfBook, voiceNotes: BookVoiceNote[], shareUrl?: string) {
  pdf.addPage();
  pdf.y = MARGIN + 20;
  pdf.text('HEARD IN THEIR OWN WORDS', MARGIN, pdf.y, { size: 9, font: 'F2', color: ACCENT });
  pdf.y += 18;
  pdf.paragraph('The voices', { size: 30, lineHeight: 36, font: 'F2', color: INK, after: 10 });
  pdf.paragraph(
    'Some stories are best heard. Scan a code with a phone camera to listen to the recording while you read along.',
    { size: 12, lineHeight: 19, font: 'F3', color: MUTED, after: 20 },
  );

  for (const note of voiceNotes) {
    pdf.ensure(150);
    const top = pdf.y;
    if (shareUrl) {
      pdf.qr(`${shareUrl}#voice-${note.id}`, PAGE_W - MARGIN - 70, top, 70, WHITE, INK);
      pdf.text('Scan to listen', PAGE_W - MARGIN - 35, top + 82, {
        size: 7.5,
        font: 'F2',
        color: SOFT,
        align: 'center',
      });
    }
    pdf.paragraph(note.title, { size: 14.5, lineHeight: 20, font: 'F2', color: PAPER, after: 2, width: CONTENT_W - 86 });
    const meta = [note.speaker, note.date].filter(Boolean).join('  ·  ');
    if (meta) {
      pdf.text(meta, MARGIN, pdf.y, { size: 8.8, color: SOFT });
      pdf.y += 16;
    }
    pdf.paragraph(note.transcript.slice(0, 1400), {
      size: 10.6,
      lineHeight: 16,
      color: [0.17, 0.2, 0.27],
      after: 8,
      width: CONTENT_W - 86,
    });
    pdf.line(MARGIN, pdf.y, PAGE_W - MARGIN, pdf.y, 0.7, [0.9, 0.91, 0.94]);
    pdf.y += 20;
  }
}

function drawQuestions(pdf: PdfBook, sections: BookSections) {
  pdf.addPage();
  pdf.y = MARGIN + 20;
  pdf.text('FROM THE QUESTION BOX', MARGIN, pdf.y, { size: 9, font: 'F2', color: ACCENT });
  pdf.y += 18;
  pdf.paragraph('Questions & Answers', { size: 30, lineHeight: 36, font: 'F2', color: INK, after: 10 });
  pdf.paragraph(
    'Sometimes the smallest question opens the best story. These are the answers the family gave in their own words.',
    { size: 12, lineHeight: 19, font: 'F3', color: MUTED, after: 18 },
  );

  sections.questions.forEach((question) => {
    pdf.ensure(90);
    pdf.paragraph(question.prompt, { size: 12.5, lineHeight: 18, font: 'F2', color: PAPER, after: 4 });
    pdf.paragraph(question.answer, { size: 10.8, lineHeight: 16.4, color: [0.17, 0.2, 0.27], after: 4 });
    const byline = [question.answeredBy, question.date].filter(Boolean).join('  ·  ');
    if (byline) {
      pdf.text(`— ${byline}`, MARGIN, pdf.y, { size: 8.8, color: SOFT });
      pdf.y += 14;
    }
    pdf.line(MARGIN, pdf.y, PAGE_W - MARGIN, pdf.y, 0.7, [0.9, 0.91, 0.94]);
    pdf.y += 18;
  });
}

function drawPerson(pdf: PdfBook, person: BookPerson) {
  pdf.ensure(150);
  pdf.paragraph(person.name, { size: 18, lineHeight: 24, font: 'F2', color: PAPER, after: 3 });

  const dates = [person.birthDate, person.deathDate].filter(Boolean).join('  –  ');
  const meta = [person.relationship, dates].filter(Boolean).join('  ·  ');
  if (meta) {
    pdf.text(meta, MARGIN, pdf.y, { size: 9, color: SOFT });
    pdf.y += 16;
  }

  if (person.photo) {
    const height = pdf.image(person.photo, 300, 170);
    if (height) pdf.y += height + 12;
  }

  const sections: Array<[string, string]> = [
    ['Who they are', person.whoTheyAre],
    ['Early years', person.earlyYears],
  ];

  for (const [label, value] of sections) {
    if (!value) continue;
    pdf.ensure(48);
    pdf.text(label.toUpperCase(), MARGIN, pdf.y, { size: 8, font: 'F2', color: ACCENT });
    pdf.y += 13;
    pdf.paragraph(value, { size: 10.8, lineHeight: 16.4, color: [0.17, 0.2, 0.27], after: 8 });
  }

  pdf.line(MARGIN, pdf.y, PAGE_W - MARGIN, pdf.y, 0.7, [0.9, 0.91, 0.94]);
  pdf.y += 20;
}

function drawLovedOnes(pdf: PdfBook, sections: BookSections) {
  pdf.addPage();
  pdf.y = MARGIN + 20;
  pdf.text('THE PEOPLE BEHIND THE STORIES', MARGIN, pdf.y, { size: 9, font: 'F2', color: ACCENT });
  pdf.y += 18;
  pdf.paragraph('Loved ones', { size: 30, lineHeight: 36, font: 'F2', color: INK, after: 10 });
  pdf.paragraph(
    'The people who shaped the family, remembered here in a few of the details that matter.',
    { size: 12, lineHeight: 19, font: 'F3', color: MUTED, after: 18 },
  );

  sections.lovedOnes.forEach((person) => drawPerson(pdf, person));
}

function drawClosing(pdf: PdfBook, sections: BookSections, shareUrl?: string) {
  pdf.addPage();
  pdf.circle(PAGE_W / 2, PAGE_H / 2 - 40, 120, [0.94, 0.95, 1]);
  pdf.text('Kept with love by the', PAGE_W / 2, PAGE_H / 2 - 20, {
    size: 13,
    font: 'F3',
    color: MUTED,
    align: 'center',
  });
  pdf.text(sections.familyName, PAGE_W / 2, PAGE_H / 2 + 20, {
    size: 28,
    font: 'F2',
    color: ACCENT,
    align: 'center',
  });
  pdf.text(sections.generatedAt, PAGE_W / 2, PAGE_H / 2 + 48, {
    size: 10,
    color: SOFT,
    align: 'center',
  });
  if (shareUrl) {
    pdf.qr(shareUrl, PAGE_W / 2 - 40, PAGE_H / 2 + 88, 80, WHITE, INK);
    pdf.text('Scan to open the audio edition', PAGE_W / 2, PAGE_H / 2 + 186, {
      size: 9,
      font: 'F2',
      color: MUTED,
      align: 'center',
    });
  }
  pdf.text('Made with StoryBook', PAGE_W / 2, PAGE_H - MARGIN - 10, {
    size: 9,
    font: 'F2',
    color: SOFT,
    align: 'center',
  });
}

export function renderBookPdf(sections: BookSections, options: { shareUrl?: string } = {}): { buffer: Buffer; pages: number } {
  const pdf = new PdfBook();
  const shareUrl = options.shareUrl;

  drawCover(pdf, sections, shareUrl);
  drawForeword(pdf, sections, shareUrl);
  drawContents(pdf, sections);
  sections.chapters.forEach((chapter, index) => drawChapter(pdf, chapter, index, shareUrl));
  if (sections.voiceNotes?.length) drawVoiceNotes(pdf, sections.voiceNotes, shareUrl);
  if (sections.questions.length) drawQuestions(pdf, sections);
  if (sections.lovedOnes.length) drawLovedOnes(pdf, sections);
  drawClosing(pdf, sections, shareUrl);

  pdf.finalize();
  return { buffer: pdf.build(sections), pages: pdf.pageCount };
}

/** Small KPI report PDF used by scheduled admin reports. */
export function renderKpiPdf(input: { title: string; subtitle?: string; generatedAt: string; rows: Array<{ label: string; value: string }> }): Buffer {
  const pdf = new PdfBook();
  pdf.rect(0, 0, PAGE_W, 150, ACCENT);
  pdf.text('S T O R Y B O O K   ·   P L A T F O R M   R E P O R T', MARGIN, 62, { size: 8, font: 'F2', color: [0.83, 0.85, 1] });
  pdf.text(input.title, MARGIN, 100, { size: 24, font: 'F2', color: WHITE });
  pdf.text(input.generatedAt, MARGIN, 126, { size: 10, color: [0.88, 0.9, 1] });
  pdf.y = 186;
  if (input.subtitle) {
    pdf.paragraph(input.subtitle, { size: 11.5, lineHeight: 18, color: MUTED, after: 16 });
  }
  const columns = 2;
  const gap = 18;
  const cardW = (CONTENT_W - gap) / columns;
  const cardH = 62;
  for (let index = 0; index < input.rows.length; index += columns) {
    pdf.ensure(cardH + 12);
    const top = pdf.y;
    for (let col = 0; col < columns; col += 1) {
      const row = input.rows[index + col];
      if (!row) continue;
      const x = MARGIN + col * (cardW + gap);
      pdf.rect(x, top, cardW, cardH, PANEL);
      pdf.rect(x, top, 4, cardH, ACCENT);
      pdf.text(row.label.toUpperCase(), x + 16, top + 20, { size: 7.5, font: 'F2', color: MUTED });
      pdf.text(row.value, x + 16, top + 44, { size: 17, font: 'F2', color: INK });
    }
    pdf.y = top + cardH + 14;
  }
  pdf.ensure(34);
  pdf.text('Generated by StoryBook admin', PAGE_W - MARGIN, PAGE_H - MARGIN, { size: 8, color: SOFT, align: 'right' });
  pdf.finalize();
  return pdf.build({ title: input.title, familyName: 'StoryBook' } as BookSections);
}

export type TreePdfNode = {
  id: string;
  name: string;
  relation: string;
  memories: number;
  voiceNotes: number;
  isOwner: boolean;
};

export type TreePdfEdge = { from: string; to: string; label: string };

export function renderTreePdf(data: {
  title: string;
  familyName: string;
  generatedAt: string;
  nodes: TreePdfNode[];
  edges: TreePdfEdge[];
}): Buffer {
  const pdf = new PdfBook();
  const owner = data.nodes.find((node) => node.isOwner) ?? data.nodes[0];
  const others = data.nodes.filter((node) => node.id !== owner?.id);

  pdf.rect(0, 0, PAGE_W, PAGE_H, ACCENT);
  pdf.circle(PAGE_W - 50, 120, 150, [0.37, 0.35, 0.93]);
  pdf.text('S T O R Y B O O K   ·   F A M I L Y   T R E E', MARGIN, 110, { size: 8, font: 'F2', color: [0.83, 0.85, 1] });
  pdf.y = 170;
  pdf.paragraph(data.title, { size: 34, lineHeight: 40, font: 'F2', color: WHITE, after: 14, width: CONTENT_W - 80 });
  pdf.paragraph(`${data.nodes.length} family members · Generated ${data.generatedAt}`, {
    size: 12,
    lineHeight: 18,
    color: [0.88, 0.9, 1],
    after: 8,
  });
  pdf.addPage();

  pdf.y = MARGIN + 20;
  pdf.text('HEAD OF THE FAMILY', MARGIN, pdf.y, { size: 9, font: 'F2', color: ACCENT });
  pdf.y += 16;

  if (owner) {
    const boxW = 260;
    const boxLeft = (PAGE_W - boxW) / 2;
    pdf.rect(boxLeft, pdf.y, boxW, 74, [0.94, 0.95, 1]);
    pdf.text(owner.name, PAGE_W / 2, pdf.y + 30, { size: 18, font: 'F2', color: ACCENT, align: 'center' });
    pdf.text(`${owner.relation} · ${owner.memories} memories · ${owner.voiceNotes} voice notes`, PAGE_W / 2, pdf.y + 52, {
      size: 9.5,
      color: MUTED,
      align: 'center',
    });
    pdf.y += 96;
  }

  pdf.text('BRANCHES', MARGIN, pdf.y, { size: 9, font: 'F2', color: ACCENT });
  pdf.y += 16;

  const columns = 2;
  const gap = 16;
  const cardW = (CONTENT_W - gap) / columns;
  const cardH = 68;
  const startX = MARGIN;

  for (let index = 0; index < others.length; index += columns) {
    pdf.ensure(cardH + 14);
    const rowTop = pdf.y;
    for (let col = 0; col < columns; col += 1) {
      const node = others[index + col];
      if (!node) continue;
      const x = startX + col * (cardW + gap);
      pdf.rect(x, rowTop, cardW, cardH, PANEL);
      pdf.rect(x, rowTop, 4, cardH, ACCENT);
      pdf.text(node.name, x + 16, rowTop + 24, { size: 13, font: 'F2', color: PAPER });
      pdf.text(node.relation, x + 16, rowTop + 42, { size: 9, font: 'F2', color: ACCENT });
      pdf.text(`${node.memories} memories · ${node.voiceNotes} voice notes`, x + 16, rowTop + 57, {
        size: 8.5,
        color: SOFT,
      });
      // Connector line up towards the head of the family.
      pdf.line(x + cardW / 2, rowTop - 8, x + cardW / 2, rowTop, 1, LINE);
    }
    pdf.y = rowTop + cardH + 16;
  }

  pdf.ensure(40);
  pdf.y += 8;
  pdf.line(MARGIN, pdf.y, PAGE_W - MARGIN, pdf.y, 0.7, LINE);
  pdf.y += 16;
  pdf.text('Kept with love by the', MARGIN, pdf.y, { size: 9.5, font: 'F3', color: MUTED });
  pdf.text(data.familyName, MARGIN, pdf.y + 20, { size: 14, font: 'F2', color: ACCENT });
  pdf.text('Made with StoryBook', PAGE_W - MARGIN, pdf.y + 20, { size: 9, font: 'F2', color: SOFT, align: 'right' });

  pdf.finalize();
  return pdf.build({ title: data.title, familyName: data.familyName } as BookSections);
}
