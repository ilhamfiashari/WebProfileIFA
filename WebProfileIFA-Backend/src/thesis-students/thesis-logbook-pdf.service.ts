import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { createHash } from 'crypto';
import QRCode from 'qrcode';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { loadPdfTemplate } from '../common/pdf-template-loader';
import { toWinAnsiText } from '../common/pdf-winansi';

// The template's body-row borders, measured from the rendered card (PDF
// points from the bottom, A4) — its seven rows aren't quite equal in height.
const ROW_LINES = [574.5, 517, 459.5, 402.25, 344.75, 287.25, 228.5, 169.75];
const ROWS_PER_PAGE = ROW_LINES.length - 1;

export type LogbookSnapshot = {
  student: { name: string; nim: string; thesisTitle: string };
  sessions: { date: string; activity: string }[];
};

function formatDate(date: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(date));
}

function fit(value: string, max: number): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  return normalized.length <= max
    ? normalized
    : `${normalized.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

function lines(
  value: string,
  size: number,
  maxWidth: number,
  widthOf: (text: string) => number,
  maxLines = 3,
) {
  const result: string[] = [];
  let current = '';
  for (const word of value.split(/\s+/)) {
    const candidate = current ? `${current} ${word}` : word;
    if (widthOf(candidate) * size <= maxWidth || !current) current = candidate;
    else {
      result.push(current);
      current = word;
    }
  }
  if (current) result.push(current);
  if (result.length <= maxLines) return result;
  const visible = result.slice(0, maxLines);
  visible[maxLines - 1] = `${visible[maxLines - 1].trimEnd()}…`;
  return visible;
}

@Injectable()
export class ThesisLogbookPdfService {
  private templatePdf: Promise<Buffer> | null = null;

  /** The Word card is preserved as the source PDF, then only student data and
   * a QR validation seal are overlaid. This keeps institutional letterhead,
   * table geometry, and notes identical to the supplied document. */
  private async getTemplatePdf(): Promise<Buffer> {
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
      return await loadPdfTemplate('logbook');
    } catch {
      throw new InternalServerErrorException(
        'Template kartu kendali logbook tidak dapat dimuat.',
      );
    }
  }

  async render(
    snapshot: LogbookSnapshot,
    verificationUrl: string,
  ): Promise<Buffer> {
    const document = await PDFDocument.load(await this.getTemplatePdf());
    const regular = await document.embedFont(StandardFonts.TimesRoman);
    const bold = await document.embedFont(StandardFonts.TimesRomanBold);
    const widthOf = (value: string) =>
      regular.widthOfTextAtSize(toWinAnsiText(value, regular), 1);

    // One card per ROWS_PER_PAGE sessions — the template's own grid, with
    // further cards continuing the numbering.
    const pageCount = Math.max(
      1,
      Math.ceil(snapshot.sessions.length / ROWS_PER_PAGE),
    );
    for (let index = 1; index < pageCount; index += 1) {
      // Clone the already-loaded first page. Copying from a separate PDF
      // instance loses some LibreOffice page resources in certain templates.
      const [copy] = await document.copyPages(document, [0]);
      document.addPage(copy);
    }

    const qrDataUrl = await QRCode.toDataURL(verificationUrl, {
      errorCorrectionLevel: 'M',
      margin: 0,
      width: 240,
      type: 'image/png',
    });
    const qr = await document.embedPng(
      Buffer.from(qrDataUrl.split(',')[1], 'base64'),
    );

    document.getPages().forEach((page, pageIndex) => {
      const scaleX = page.getWidth() / 595.28;
      const scaleY = page.getHeight() / 841.89;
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
        page.drawText(toWinAnsiText(text, font), {
          x: x(left),
          y: y(bottom),
          size: size(fontSize),
          font,
          color: rgb(0, 0, 0),
        });
      const drawCentered = (
        text: string,
        left: number,
        width: number,
        bottom: number,
        fontSize: number,
        font = regular,
      ) => {
        const safeText = toWinAnsiText(text, font);
        const textWidth = font.widthOfTextAtSize(safeText, size(fontSize));
        draw(
          safeText,
          left + Math.max(0, (x(width) - textWidth) / 2) / scaleX,
          bottom,
          fontSize,
          font,
        );
      };

      // The identity block mirrors the template's "Nama / NIM / Judul TA"
      // rows; continuation cards leave it empty like a fresh printed card.
      if (pageIndex === 0) {
        const labels: [string, number][] = [
          ['Nama', 674],
          ['NIM', 652],
          ['Judul TA', 630],
        ];
        for (const [label, bottom] of labels) {
          draw(label, 84, bottom, 12, bold);
          draw(':', 145, bottom, 12, bold);
        }
        draw(
          fit(toWinAnsiText(snapshot.student.name || '-', bold) || '-', 60),
          160,
          674,
          12,
          bold,
        );
        draw(
          fit(toWinAnsiText(snapshot.student.nim || '-', bold) || '-', 30),
          160,
          652,
          12,
          bold,
        );
        // A long title wraps onto a second, smaller line instead of being
        // cut: the card is an official record of what the thesis is.
        const title =
          toWinAnsiText(snapshot.student.thesisTitle || '-', bold) || '-';
        const titleWidth = 366;
        if (bold.widthOfTextAtSize(title, 12) <= titleWidth) {
          draw(title, 160, 630, 12, bold);
        } else {
          lines(
            title,
            9.5,
            titleWidth,
            (value) => bold.widthOfTextAtSize(toWinAnsiText(value, bold), 1),
            2,
          ).forEach((line, lineIndex) =>
            draw(line, 160, 634 - lineIndex * 11, 9.5, bold),
          );
        }
      }

      for (let slot = 0; slot < ROWS_PER_PAGE; slot += 1) {
        const sessionIndex = pageIndex * ROWS_PER_PAGE + slot;
        const session = snapshot.sessions[sessionIndex];
        const rowTop = ROW_LINES[slot];
        const center = (rowTop + ROW_LINES[slot + 1]) / 2;
        // Like the printed card: rows 1–6 are always numbered, the 7th row
        // (and every row of a continuation card) only once it is used.
        if (session || (pageIndex === 0 && slot < ROWS_PER_PAGE - 1)) {
          drawCentered(`${sessionIndex + 1}.`, 72, 19, center - 4, 12);
        }
        if (!session) continue;

        const dateLines = lines(formatDate(session.date), 8.5, 74, widthOf, 3);
        dateLines.forEach((line, lineIndex) =>
          drawCentered(
            line,
            93,
            76,
            center + (dateLines.length - 1) * 5 - lineIndex * 10 - 3,
            8.5,
          ),
        );
        const activityLines = lines(
          toWinAnsiText(session.activity || 'Bimbingan tugas akhir', regular) ||
            'Bimbingan tugas akhir',
          10,
          216,
          widthOf,
          4,
        );
        activityLines.forEach((line, lineIndex) =>
          drawCentered(
            line,
            174,
            220,
            center + (activityLines.length - 1) * 6 - lineIndex * 12 - 4,
            10,
          ),
        );
        page.drawImage(qr, {
          x: x(444),
          y: y(rowTop - 40),
          width: x(35),
          height: y(35),
        });
        drawCentered('QR tervalidasi', 397, 129, rowTop - 49, 7, bold);
      }

      draw(
        `Dokumen tervalidasi digital · halaman ${pageIndex + 1}/${pageCount}`,
        150,
        70,
        7,
      );
    });
    return Buffer.from(await document.save());
  }

  static snapshotHash(snapshot: LogbookSnapshot): string {
    return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
  }
}
