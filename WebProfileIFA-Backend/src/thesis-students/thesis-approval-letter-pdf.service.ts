import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { createHash } from 'crypto';
import QRCode from 'qrcode';
import { PDFDocument, PDFFont, StandardFonts, rgb } from 'pdf-lib';
import { loadPdfTemplate } from '../common/pdf-template-loader';
import { toWinAnsiText } from '../common/pdf-winansi';

// Measured with `pdftotext -bbox` against the cleaned template (page
// 595.303937 x 841.889764pt). Each entry is the right-hand edge of the
// field's label/colon, converted to pdf-lib's bottom-up y.
const BASE_WIDTH = 595.303937;
const BASE_HEIGHT = 841.889764;
const FIELD_SIZE = 12;
const LABEL_X = 72.1;
const COLON_X = 252.1;
const FIELD_X = 262;
// The field column runs from FIELD_X to the page's right margin (~520.33,
// the same edge "Menyatakan" is set against) — long values wrap inside it
// rather than running off the page.
const FIELD_MAX_WIDTH = 258;
// The right signature column shares the right margin (520.33) and clears
// the dosen's signature column (~262) cleanly up to ~325.
const SIGNATURE_MAX_WIDTH = 195;
const FIELDS = {
  name: 459.8,
  nim: 439.1,
  thesisTitle: 418.4,
} as const;
const ADVISOR_ROW_STEP = 20.7;
const ADVISOR_ONE_NAME = 'Ilham Firman Ashari, S.Kom., M.T.';
// Floor above "Lampung Selatan," (baseline 318.4, top ~328.2) so wrapped
// titles + advisor lines never collide with the footer date row.
const ADVISOR_TWO_MIN_Y = 342;
// Both "Lampung Selatan," occurrences already end with the text below; the
// date is appended right after. pdf-lib's standard (non-embedded) Times-Bold
// sits a little lower than the template's own embedded bold at the same
// nominal baseline, so these are nudged up a few points to read level with
// "Lampung Selatan," rather than visibly sagging below it.
const DATE_HEADER = { x: 421, y: 670.3 };
const DATE_FOOTER = { x: 450, y: 318.4 };
// The right-hand signature column is right-justified against "Menyatakan"
// above it (measured right edge 520.33 / .35 — effectively the same margin).
const SIGNATURE_NAME = { rightEdge: 520.33, y: 196.65 };
const SIGNATURE_NIM = { rightEdge: 520.35, y: 172.65 };
// The dosen's signature line sits blank between "Pembimbing Utama /
// Pendamping" (bottom edge ~270.2) and the printed "(Ilham Firman Ashari…)"
// (top edge ~209.9) — a ~60pt gap meant for a wet-ink signature. The QR
// standing in for the dosen's digital approval goes there, not in the
// footer, so it visibly replaces that signature rather than floating
// disconnected from it. Sized to read as a real seal rather than a token
// icon, with the caption beside it (not below) so it still clears the gap.
const SIGNATURE_QR = { x: 72, y: 214, size: 52 };
const SIGNATURE_QR_CAPTION_X = 130;
// The student's own signature line has the same kind of blank gap as the
// dosen's, between the right column's "Menyatakan" row (bottom edge ~294.2)
// and the printed "(Student Name)" (top edge ~209.9) — the uploaded image is
// fitted into this box, preserving its aspect ratio, and right-aligned
// against the same margin as "(Student Name)"/"NIM." below it, rather than
// stretched or centered.
const SIGNATURE_IMAGE_BOX = { left: 360, right: 520.33, bottom: 212, top: 275 };

export type ApprovalLetterType = 'proposal' | 'sidang';

export type ApprovalLetterSnapshot = {
  student: { name: string; nim: string; thesisTitle: string };
  type: ApprovalLetterType;
  issuedDate: string;
};

function formatLongDate(date: string): string {
  return new Intl.DateTimeFormat('id-ID', {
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

/** Shrinks to a minimum readable size before truncating with an ellipsis. */
function fitWidth(
  value: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): { text: string; fontSize: number } {
  const normalized = value.replace(/\s+/g, ' ').trim();
  for (const size of [fontSize, fontSize - 1, fontSize - 2, fontSize - 3]) {
    if (size >= 9 && font.widthOfTextAtSize(normalized, size) <= maxWidth) {
      return { text: normalized, fontSize: size };
    }
  }
  const minSize = Math.max(9, fontSize - 3);
  let truncated = normalized;
  while (
    truncated.length > 0 &&
    font.widthOfTextAtSize(`${truncated}…`, minSize) > maxWidth
  ) {
    truncated = truncated.slice(0, -1).trimEnd();
  }
  return { text: `${truncated}…`, fontSize: minSize };
}

/** Word-wraps `value` to stay inside `maxWidth` at `fontSize`, breaking
 * ultra-long unbroken tokens by character so nothing overflows the margin. */
function wrapLines(
  value: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string[] {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (!normalized) return ['-'];
  const result: string[] = [];
  let current = '';

  const pushWord = (word: string) => {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
      return;
    }
    if (current) {
      result.push(current);
      current = '';
    }
    if (font.widthOfTextAtSize(word, fontSize) <= maxWidth) {
      current = word;
      return;
    }
    let slice = '';
    for (const ch of word) {
      if (font.widthOfTextAtSize(slice + ch, fontSize) <= maxWidth || !slice) {
        slice += ch;
      } else {
        result.push(slice);
        slice = ch;
      }
    }
    current = slice;
  };

  for (const word of normalized.split(' ')) {
    pushWord(word);
  }
  if (current) result.push(current);
  return result;
}

/** Lays out the thesis title across wrapped lines and chooses a compact font
 * size / line step when a title is very long so it + the two advisor rows
 * fit cleanly above the footer date row without truncation. */
export function layoutThesisTitle(
  rawTitle: string,
  font: PDFFont,
  maxWidth: number,
): {
  lines: string[];
  fontSize: number;
  lineHeight: number;
  advisorStep: number;
} {
  const presets = [
    {
      fontSize: 12,
      lineHeight: 14.5,
      advisorStep: ADVISOR_ROW_STEP,
      maxLines: 2,
    },
    { fontSize: 11, lineHeight: 13.5, advisorStep: 18, maxLines: 3 },
    { fontSize: 10, lineHeight: 12.2, advisorStep: 16.5, maxLines: 4 },
    { fontSize: 9.5, lineHeight: 11.2, advisorStep: 15, maxLines: 5 },
  ];
  for (const preset of presets) {
    const lines = wrapLines(rawTitle, font, preset.fontSize, maxWidth);
    if (lines.length <= preset.maxLines) {
      return {
        lines,
        fontSize: preset.fontSize,
        lineHeight: preset.lineHeight,
        advisorStep: preset.advisorStep,
      };
    }
  }
  const last = presets[presets.length - 1];
  const lines = wrapLines(rawTitle, font, last.fontSize, maxWidth);
  const availableForTitle =
    FIELDS.thesisTitle - ADVISOR_TWO_MIN_Y - last.advisorStep * 2;
  const maxFitLines = Math.max(
    1,
    1 + Math.floor(availableForTitle / last.lineHeight),
  );
  if (lines.length <= maxFitLines) {
    return { lines, ...last };
  }
  const visible = lines.slice(0, maxFitLines);
  let tail = visible[maxFitLines - 1];
  while (
    tail.length > 0 &&
    font.widthOfTextAtSize(`${tail}…`, last.fontSize) > maxWidth
  ) {
    tail = tail.slice(0, -1).trimEnd();
  }
  visible[maxFitLines - 1] = `${tail}…`;
  return { lines: visible, ...last };
}

@Injectable()
export class ThesisApprovalLetterPdfService {
  private templatePdf: Promise<Buffer> | null = null;

  /** The Word letter is preserved as the source PDF, then only student data,
   * dates, and a QR validation seal are overlaid — identical approach to
   * ThesisLogbookPdfService, for the same reason: keep the institutional
   * letterhead and layout byte-identical to the supplied document. */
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
      return await loadPdfTemplate('persetujuan');
    } catch {
      throw new InternalServerErrorException(
        'Template surat persetujuan tidak dapat dimuat.',
      );
    }
  }

  /** `verificationUrl: null` renders an unissued preview: no QR (there is no
   * verification code yet, since nothing has been persisted), and a plainly
   * visible notice in its place so a preview can never be mistaken for the
   * final, validated document. `signature` is the student's own uploaded
   * image (current at render time, not frozen into the snapshot — see
   * ThesisStudentsService.saveSignature); omitted entirely if none exists. */
  async render(
    snapshot: ApprovalLetterSnapshot,
    verificationUrl: string | null,
    signature?: { buffer: Buffer; mimetype: string } | null,
  ): Promise<Buffer> {
    const document = await PDFDocument.load(await this.getTemplatePdf());
    const regular = await document.embedFont(StandardFonts.TimesRoman);
    const bold = await document.embedFont(StandardFonts.TimesRomanBold);
    const [page] = document.getPages();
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
      page.drawText(toWinAnsiText(text, font), {
        x: x(left),
        y: y(bottom),
        size: size(fontSize),
        font,
        color: rgb(0, 0, 0),
      });
    const drawRightAligned = (
      text: string,
      rightEdge: number,
      bottom: number,
      fontSize: number,
      font = regular,
    ) => {
      const safeText = toWinAnsiText(text, font);
      const textWidth = font.widthOfTextAtSize(safeText, size(fontSize));
      draw(
        safeText,
        (x(rightEdge) - textWidth) / scaleX,
        bottom,
        fontSize,
        font,
      );
    };

    const safeName =
      toWinAnsiText(snapshot.student.name || '-', regular) || '-';
    const fittedName = fitWidth(safeName, regular, FIELD_SIZE, FIELD_MAX_WIDTH);
    draw(fittedName.text, FIELD_X, FIELDS.name, fittedName.fontSize);
    draw(
      fit(toWinAnsiText(snapshot.student.nim || '-', regular) || '-', 30),
      FIELD_X,
      FIELDS.nim,
      FIELD_SIZE,
    );

    const titleLayout = layoutThesisTitle(
      toWinAnsiText(snapshot.student.thesisTitle || '-', regular) || '-',
      regular,
      FIELD_MAX_WIDTH,
    );
    titleLayout.lines.forEach((line, index) => {
      draw(
        line,
        FIELD_X,
        FIELDS.thesisTitle - index * titleLayout.lineHeight,
        titleLayout.fontSize,
      );
    });
    const lastTitleY =
      FIELDS.thesisTitle -
      (titleLayout.lines.length - 1) * titleLayout.lineHeight;
    const advisorOneY = Math.max(
      ADVISOR_TWO_MIN_Y + titleLayout.advisorStep,
      lastTitleY - titleLayout.advisorStep,
    );
    const advisorTwoY = advisorOneY - titleLayout.advisorStep;

    draw('Pembimbing Tugas Akhir I', LABEL_X, advisorOneY, FIELD_SIZE);
    draw(':', COLON_X, advisorOneY, FIELD_SIZE);
    draw(ADVISOR_ONE_NAME, FIELD_X, advisorOneY, FIELD_SIZE);
    draw('Pembimbing Tugas Akhir II', LABEL_X, advisorTwoY, FIELD_SIZE);
    draw(':', COLON_X, advisorTwoY, FIELD_SIZE);

    const issuedDate = formatLongDate(snapshot.issuedDate);
    draw(issuedDate, DATE_HEADER.x, DATE_HEADER.y, FIELD_SIZE, bold);
    draw(issuedDate, DATE_FOOTER.x, DATE_FOOTER.y, FIELD_SIZE, bold);

    const fittedSignatureName = fitWidth(
      `(${(snapshot.student.name || '-').replace(/\s+/g, ' ').trim()})`,
      bold,
      FIELD_SIZE,
      SIGNATURE_MAX_WIDTH,
    );
    drawRightAligned(
      fittedSignatureName.text,
      SIGNATURE_NAME.rightEdge,
      SIGNATURE_NAME.y,
      fittedSignatureName.fontSize,
      bold,
    );
    drawRightAligned(
      `NIM. ${fit(snapshot.student.nim || '-', 30)}`,
      SIGNATURE_NIM.rightEdge,
      SIGNATURE_NIM.y,
      FIELD_SIZE,
    );

    if (signature) {
      const image =
        signature.mimetype === 'image/png'
          ? await document.embedPng(signature.buffer)
          : await document.embedJpg(signature.buffer);
      const boxWidth = SIGNATURE_IMAGE_BOX.right - SIGNATURE_IMAGE_BOX.left;
      const boxHeight = SIGNATURE_IMAGE_BOX.top - SIGNATURE_IMAGE_BOX.bottom;
      const scale = Math.min(boxWidth / image.width, boxHeight / image.height);
      const drawWidth = image.width * scale;
      const drawHeight = image.height * scale;
      // Right-aligned against the same margin as "(Student Name)" and "NIM."
      // below it, not centered — so it sits in the same vertical line they do.
      const left = SIGNATURE_IMAGE_BOX.right - drawWidth;
      const bottom = SIGNATURE_IMAGE_BOX.bottom + (boxHeight - drawHeight) / 2;
      page.drawImage(image, {
        x: x(left),
        y: y(bottom),
        width: x(drawWidth),
        height: y(drawHeight),
      });
    }

    if (verificationUrl) {
      const qrDataUrl = await QRCode.toDataURL(verificationUrl, {
        errorCorrectionLevel: 'M',
        margin: 0,
        width: 240,
        type: 'image/png',
      });
      const qr = await document.embedPng(
        Buffer.from(qrDataUrl.split(',')[1], 'base64'),
      );
      page.drawImage(qr, {
        x: x(SIGNATURE_QR.x),
        y: y(SIGNATURE_QR.y),
        width: x(SIGNATURE_QR.size),
        height: y(SIGNATURE_QR.size),
      });
      draw('Disetujui & ditandatangani', SIGNATURE_QR_CAPTION_X, 248, 7, bold);
      draw('secara digital oleh pembimbing.', SIGNATURE_QR_CAPTION_X, 239, 7);
      draw('Pindai untuk memverifikasi.', SIGNATURE_QR_CAPTION_X, 230, 7);
    } else {
      // A preview has no verification code yet, but the QR's box is still
      // drawn (dashed, with a few corner marks hinting at a QR's finder
      // pattern) so nothing visibly disappears from the layout between the
      // preview and the final, approved document — only the caption changes.
      page.drawRectangle({
        x: x(SIGNATURE_QR.x),
        y: y(SIGNATURE_QR.y),
        width: x(SIGNATURE_QR.size),
        height: y(SIGNATURE_QR.size),
        color: rgb(0.97, 0.97, 0.97),
        borderColor: rgb(0.6, 0.6, 0.6),
        borderWidth: 1,
        borderDashArray: [3, 2],
      });
      const markerSize = SIGNATURE_QR.size * 0.22;
      const markerInset = SIGNATURE_QR.size * 0.12;
      const markerCorners: [number, number][] = [
        [
          SIGNATURE_QR.x + markerInset,
          SIGNATURE_QR.y + SIGNATURE_QR.size - markerInset - markerSize,
        ],
        [
          SIGNATURE_QR.x + SIGNATURE_QR.size - markerInset - markerSize,
          SIGNATURE_QR.y + SIGNATURE_QR.size - markerInset - markerSize,
        ],
        [SIGNATURE_QR.x + markerInset, SIGNATURE_QR.y + markerInset],
      ];
      for (const [cx, cy] of markerCorners) {
        page.drawRectangle({
          x: x(cx),
          y: y(cy),
          width: x(markerSize),
          height: y(markerSize),
          borderColor: rgb(0.6, 0.6, 0.6),
          borderWidth: 1,
        });
      }
      draw('PRATINJAU — QR kode akan', SIGNATURE_QR_CAPTION_X, 248, 7.5, bold);
      draw('tampil di sini setelah', SIGNATURE_QR_CAPTION_X, 239, 7.5, bold);
      draw(
        'disetujui dosen pembimbing.',
        SIGNATURE_QR_CAPTION_X,
        230,
        7.5,
        bold,
      );
    }

    return Buffer.from(await document.save());
  }

  static snapshotHash(snapshot: ApprovalLetterSnapshot): string {
    return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
  }
}
