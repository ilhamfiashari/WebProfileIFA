import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { createHash } from 'crypto';
import QRCode from 'qrcode';
import { PDFDocument, PDFFont, StandardFonts, rgb } from 'pdf-lib';
import { loadPdfTemplate } from '../common/pdf-template-loader';

// Measured with `pdftotext -bbox` against the cleaned template (page
// 595.303937 x 841.889764pt). Each entry is the right-hand edge of the
// field's label/colon, converted to pdf-lib's bottom-up y.
const BASE_WIDTH = 595.303937;
const BASE_HEIGHT = 841.889764;
const FIELD_SIZE = 12;
const FIELD_X = 262;
// The field column runs from FIELD_X to the page's right margin (~520.33,
// the same edge "Menyatakan" is set against) — long values must stay inside
// it rather than running off the page.
const FIELD_MAX_WIDTH = 248;
// The right signature column is narrower: it starts around the second
// "Lampung Selatan," (~360) and shares the same right margin.
const SIGNATURE_MAX_WIDTH = 150;
const FIELDS = {
  name: 459.8,
  nim: 439.1,
  thesisTitle: 418.4,
  advisorTwo: 377,
} as const;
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

/** Truncates to the field's actual drawable width rather than a character
 * count — names and thesis titles vary too much in character width for a
 * fixed count to reliably stay inside a single printed line. */
function fitWidth(
  value: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (font.widthOfTextAtSize(normalized, fontSize) <= maxWidth) {
    return normalized;
  }
  let truncated = normalized;
  while (
    truncated.length > 0 &&
    font.widthOfTextAtSize(`${truncated}…`, fontSize) > maxWidth
  ) {
    truncated = truncated.slice(0, -1).trimEnd();
  }
  return `${truncated}…`;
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
      page.drawText(text, {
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
      const textWidth = font.widthOfTextAtSize(text, size(fontSize));
      draw(text, (x(rightEdge) - textWidth) / scaleX, bottom, fontSize, font);
    };

    draw(
      fitWidth(
        snapshot.student.name || '-',
        regular,
        FIELD_SIZE,
        FIELD_MAX_WIDTH,
      ),
      FIELD_X,
      FIELDS.name,
      FIELD_SIZE,
    );
    draw(fit(snapshot.student.nim || '-', 30), FIELD_X, FIELDS.nim, FIELD_SIZE);
    draw(
      fitWidth(
        snapshot.student.thesisTitle || '-',
        regular,
        FIELD_SIZE,
        FIELD_MAX_WIDTH,
      ),
      FIELD_X,
      FIELDS.thesisTitle,
      FIELD_SIZE,
    );
    // Pembimbing Tugas Akhir II is left blank: this is a single-advisor
    // system and the field has no backing data to draw.
    void FIELDS.advisorTwo;

    const issuedDate = formatLongDate(snapshot.issuedDate);
    draw(issuedDate, DATE_HEADER.x, DATE_HEADER.y, FIELD_SIZE, bold);
    draw(issuedDate, DATE_FOOTER.x, DATE_FOOTER.y, FIELD_SIZE, bold);

    drawRightAligned(
      `(${fitWidth(snapshot.student.name || '-', bold, FIELD_SIZE, SIGNATURE_MAX_WIDTH - bold.widthOfTextAtSize('()', FIELD_SIZE))})`,
      SIGNATURE_NAME.rightEdge,
      SIGNATURE_NAME.y,
      FIELD_SIZE,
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
