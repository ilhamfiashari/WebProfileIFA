import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { existsSync, promises as fs } from 'fs';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, PDFFont, rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import { loadPdfTemplate } from '../common/pdf-template-loader';

export type TurnitinCertificateSnapshot = {
  student: { name: string; nim: string; thesisTitle: string };
  examDate: string;
  similarityPercent: number;
  status: 'Disetujui' | 'Perlu Revisi';
  dosenNotes: string | null;
  reviewedAt: string;
  reviewer: string;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(value));
}

const BASE_WIDTH = 595.28;
const BASE_HEIGHT = 841.89;
const TABLE_LEFT = 72;
const TABLE_RIGHT = 523;
const TABLE_TOP = 405;
const DEFAULT_TABLE_BOTTOM = 313;
const MIN_EXPANDED_TABLE_BOTTOM = 278;
const CELL_PAD_Y = 6;
const COLUMNS = [72, 100, 177, 342, 449, 523] as const;

function sanitizeText(value: string) {
  return value
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function fit(value: string, max: number) {
  const normalized = sanitizeText(value);
  return normalized.length <= max
    ? normalized
    : `${normalized.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

export type CellTextLayout = {
  lines: string[];
  fontSize: number;
  lineHeight: number;
  blockHeight: number;
};

export function wrapText(
  value: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
) {
  const normalized = sanitizeText(value);
  if (!normalized) return ['-'];
  const words = normalized.split(' ').filter(Boolean);
  const output: string[] = [];
  let line = '';

  const pushWord = (word: string) => {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      line = candidate;
      return;
    }
    if (line) {
      output.push(line);
      line = '';
    }
    if (font.widthOfTextAtSize(word, fontSize) <= maxWidth) {
      line = word;
      return;
    }
    let slice = '';
    for (const ch of word) {
      if (font.widthOfTextAtSize(slice + ch, fontSize) <= maxWidth || !slice) {
        slice += ch;
      } else {
        output.push(slice);
        slice = ch;
      }
    }
    line = slice;
  };

  for (const word of words) {
    pushWord(word);
  }
  if (line) output.push(line);
  return output;
}

export function fitCellText(
  value: string,
  font: PDFFont,
  maxWidth: number,
  maxHeight: number,
  fontSizes: readonly number[] = [12, 11, 10.5, 10, 9.5, 9, 8.5, 8],
): CellTextLayout {
  let fallback: CellTextLayout | null = null;
  for (const fontSize of fontSizes) {
    const lineHeight = Number((fontSize * 1.15).toFixed(2));
    const lines = wrapText(value, font, fontSize, maxWidth);
    const blockHeight = (lines.length - 1) * lineHeight + fontSize * 0.96;
    const candidate = { lines, fontSize, lineHeight, blockHeight };
    fallback = candidate;
    if (blockHeight <= maxHeight) {
      return candidate;
    }
  }
  return fallback!;
}

export function clampCellLayout(
  layout: CellTextLayout,
  font: PDFFont,
  maxWidth: number,
  maxHeight: number,
): CellTextLayout {
  if (layout.blockHeight <= maxHeight) return layout;
  const maxLines = Math.max(
    1,
    1 + Math.floor((maxHeight - layout.fontSize * 0.96) / layout.lineHeight),
  );
  if (layout.lines.length <= maxLines) return layout;
  const visible = layout.lines.slice(0, maxLines);
  let tail = visible[maxLines - 1];
  while (
    tail.length > 0 &&
    font.widthOfTextAtSize(`${tail}…`, layout.fontSize) > maxWidth
  ) {
    tail = tail.slice(0, -1).trimEnd();
  }
  visible[maxLines - 1] = `${tail}…`;
  return {
    ...layout,
    lines: visible,
    blockHeight:
      (visible.length - 1) * layout.lineHeight + layout.fontSize * 0.96,
  };
}

@Injectable()
export class TurnitinCertificatePdfService {
  private templatePdf: Promise<Buffer> | null = null;

  private async getTemplatePdf() {
    if (this.templatePdf) return this.templatePdf;
    this.templatePdf = this.convertTemplate();
    try {
      return await this.templatePdf;
    } catch (error) {
      this.templatePdf = null;
      throw error;
    }
  }

  private async convertTemplate(): Promise<Buffer> {
    try {
      return await loadPdfTemplate('turnitin');
    } catch {
      throw new InternalServerErrorException(
        'Template surat keterangan cek Turnitin tidak dapat dimuat.',
      );
    }
  }

  async render(
    snapshot: TurnitinCertificateSnapshot,
    verificationUrl: string,
  ): Promise<Buffer> {
    const document = await PDFDocument.load(await this.getTemplatePdf());
    const page = document.getPages()[0];
    const regularPath =
      process.env.TURNITIN_TNR_REGULAR_FONT_PATH?.trim() ||
      [
        '/System/Library/Fonts/Supplemental/Times New Roman.ttf',
        '/usr/share/fonts/truetype/msttcorefonts/Times_New_Roman.ttf',
        '/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf',
        '/usr/share/fonts/truetype/liberation2/LiberationSerif-Regular.ttf',
      ].find((path) => existsSync(path));
    const boldPath =
      process.env.TURNITIN_TNR_BOLD_FONT_PATH?.trim() ||
      [
        '/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf',
        '/usr/share/fonts/truetype/msttcorefonts/Times_New_Roman_Bold.ttf',
        '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf',
        '/usr/share/fonts/truetype/liberation2/LiberationSerif-Bold.ttf',
      ].find((path) => existsSync(path));
    // Embed Times New Roman directly so browser/OS font availability never
    // changes the certificate typography. Do not silently fall back to Times:
    // an operator must configure the paths if their server lacks the font.
    if (!regularPath || !boldPath) {
      throw new InternalServerErrorException(
        'Font Times New Roman untuk surat Turnitin tidak ditemukan.',
      );
    }
    document.registerFontkit(fontkit);
    const regular: PDFFont = await document.embedFont(
      await fs.readFile(regularPath),
      { subset: true },
    );
    const bold: PDFFont = await document.embedFont(
      await fs.readFile(boldPath),
      { subset: true },
    );
    const scaleX = page.getWidth() / BASE_WIDTH;
    const scaleY = page.getHeight() / BASE_HEIGHT;
    const x = (value: number) => value * scaleX;
    const y = (value: number) => value * scaleY;
    const size = (value: number) => value * scaleY;
    const draw = (
      text: string,
      left: number,
      bottom: number,
      fontSize: number,
      font = regular,
    ) =>
      page.drawText(text, {
        x: x(left),
        y: y(bottom),
        size: size(fontSize),
        font,
        color: rgb(0, 0, 0),
      });
    const erase = (
      left: number,
      bottom: number,
      width: number,
      height: number,
    ) =>
      page.drawRectangle({
        x: x(left),
        y: y(bottom),
        width: x(width),
        height: y(height),
        color: rgb(1, 1, 1),
      });

    // The supplied Word template remains the letterhead and legal wording.
    // Only its sample row and wet-signature area are replaced with immutable,
    // reviewed data and a QR verification seal.
    // The converted source is A4 with a 5-column table. Clear only the
    // sample row (not its header) so the institutional layout stays intact.
    const defaultUsableHeight =
      TABLE_TOP - DEFAULT_TABLE_BOTTOM - CELL_PAD_Y * 2;
    const titleMaxWidth = (153 * scaleX) / scaleY;
    let titleLayout = fitCellText(
      snapshot.student.thesisTitle || '-',
      regular,
      titleMaxWidth,
      defaultUsableHeight,
      [12, 11, 10.5, 10, 9.5, 9, 8.5, 8],
    );
    let tableBottom = DEFAULT_TABLE_BOTTOM;
    if (titleLayout.blockHeight > defaultUsableHeight) {
      const expandedUsableHeight =
        TABLE_TOP - MIN_EXPANDED_TABLE_BOTTOM - CELL_PAD_Y * 2;
      titleLayout = fitCellText(
        snapshot.student.thesisTitle || '-',
        regular,
        titleMaxWidth,
        expandedUsableHeight,
        [8, 7.5, 7],
      );
      titleLayout = clampCellLayout(
        titleLayout,
        regular,
        titleMaxWidth,
        expandedUsableHeight,
      );
      tableBottom = Math.max(
        MIN_EXPANDED_TABLE_BOTTOM,
        Math.floor(TABLE_TOP - (titleLayout.blockHeight + CELL_PAD_Y * 2)),
      );
    }

    if (tableBottom < DEFAULT_TABLE_BOTTOM) {
      // Shift the closing sentence down slightly so an expanded row never collides with it.
      erase(70, 278, 456, 26);
      draw(
        'Demikian Surat keterangan ini dibuat, untuk dapat digunakan sebagaimana semestinya.',
        72.1,
        tableBottom - 19,
        12,
        regular,
      );
    }

    erase(
      TABLE_LEFT,
      tableBottom,
      TABLE_RIGHT - TABLE_LEFT,
      TABLE_TOP - tableBottom,
    );
    for (const column of COLUMNS) {
      page.drawLine({
        start: { x: x(column), y: y(tableBottom) },
        end: { x: x(column), y: y(TABLE_TOP) },
        thickness: 0.65,
        color: rgb(0, 0, 0),
      });
    }
    for (const line of [TABLE_TOP, tableBottom]) {
      page.drawLine({
        start: { x: x(TABLE_LEFT), y: y(line) },
        end: { x: x(TABLE_RIGHT), y: y(line) },
        thickness: 0.65,
        color: rgb(0, 0, 0),
      });
    }

    const tableCenter = (tableBottom + TABLE_TOP) / 2;
    const cellUsableHeight = TABLE_TOP - tableBottom - CELL_PAD_Y * 2;
    const drawCellLayout = (layout: CellTextLayout, left: number) => {
      const first =
        tableCenter +
        ((layout.lines.length - 1) * layout.lineHeight) / 2 -
        layout.fontSize * 0.24;
      layout.lines.forEach((line, index) =>
        draw(
          line,
          left,
          first - index * layout.lineHeight,
          layout.fontSize,
          regular,
        ),
      );
    };

    draw('1', 82, tableCenter - 3.5, 12, bold);
    // Only the student's name belongs in this column. NIM is intentionally
    // excluded from the official letter table.
    const nameLayout = clampCellLayout(
      fitCellText(
        snapshot.student.name || '-',
        regular,
        (65 * scaleX) / scaleY,
        cellUsableHeight,
        [12, 11, 10, 9, 8],
      ),
      regular,
      (65 * scaleX) / scaleY,
      cellUsableHeight,
    );
    drawCellLayout(nameLayout, 106);
    // The title is independent from the exam date; no date is appended in
    // this cell. It wraps and scales cleanly inside the cell bounds.
    drawCellLayout(titleLayout, 183);
    const reviewerLayout = clampCellLayout(
      fitCellText(
        snapshot.reviewer || 'Pembimbing Utama',
        regular,
        (95 * scaleX) / scaleY,
        cellUsableHeight,
        [12, 11, 10, 9, 8],
      ),
      regular,
      (95 * scaleX) / scaleY,
      cellUsableHeight,
    );
    drawCellLayout(reviewerLayout, 348);
    draw(`${snapshot.similarityPercent}%`, 472, tableCenter - 3.5, 12, bold);

    // The template has signer metadata and an issuance date intentionally
    // blank; fill them from the server-side review snapshot.
    const signerNip =
      process.env.TURNITIN_SIGNER_NIP?.trim() || '199303142019031018';
    draw(
      fit(snapshot.reviewer || 'Pembimbing Utama', 58),
      157,
      588,
      12,
      regular,
    );
    draw(signerNip, 157, 568, 12, regular);
    draw(
      process.env.TURNITIN_SIGNER_POSITION?.trim() || 'Pembimbing Utama',
      157,
      548,
      12,
      regular,
    );
    draw(formatDate(snapshot.reviewedAt), 150, 470, 12, regular);

    // This replaces the template's static signer/date. The QR contains an
    // opaque high-entropy code; no student data or internal identifier is
    // embedded in it.
    erase(280, 231, 210, 20);
    draw(
      `Lampung Selatan, ${formatDate(snapshot.reviewedAt)}`,
      283,
      242,
      12,
      bold,
    );
    erase(280, 212, 112, 20);
    draw(
      process.env.TURNITIN_SIGNER_POSITION?.trim() || 'Pembimbing Utama',
      283,
      224,
      12,
      bold,
    );
    const qrDataUrl = await QRCode.toDataURL(verificationUrl, {
      errorCorrectionLevel: 'M',
      margin: 0,
      width: 300,
      type: 'image/png',
    });
    const qr = await document.embedPng(
      Buffer.from(qrDataUrl.split(',')[1], 'base64'),
    );
    // QR starts on the same left edge as the printed signer name below it.
    page.drawImage(qr, { x: x(283), y: y(167), width: x(54), height: y(54) });
    erase(278, 124, 236, 42);
    draw(fit(snapshot.reviewer || 'Pembimbing Utama', 38), 283, 153, 12, bold);
    draw(`NIP. ${signerNip}`, 283, 138, 12, bold);
    return Buffer.from(await document.save());
  }
}
