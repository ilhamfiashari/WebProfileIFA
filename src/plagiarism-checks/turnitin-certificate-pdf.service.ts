import { execFile } from 'child_process';
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { existsSync, promises as fs } from 'fs';
import { tmpdir } from 'os';
import { basename, join, resolve } from 'path';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, PDFFont, rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import { promisify } from 'util';
import { cleanPdfTemplateSource } from '../common/pdf-template-source';

const execFileAsync = promisify(execFile);
const TEMPLATE_FILE = 'Surat Keterangan Cek Turnitin TA Mahasiwa.docx';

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

function fit(value: string, max: number) {
  const normalized = value.replace(/\s+/g, ' ').trim();
  return normalized.length <= max
    ? normalized
    : `${normalized.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

function wrapText(
  value: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
  maxLines = 4,
) {
  const words = value.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const output: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth || !line) {
      line = candidate;
    } else {
      output.push(line);
      line = word;
    }
  }
  if (line) output.push(line);
  if (output.length <= maxLines) return output;
  const visible = output.slice(0, maxLines);
  visible[maxLines - 1] = `${visible[maxLines - 1].trimEnd()}…`;
  return visible;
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
    const templatePath =
      process.env.TURNITIN_CERTIFICATE_TEMPLATE_PATH?.trim() ||
      resolve(
        process.cwd(),
        '..',
        'WebProfileIFA-FrontEnd',
        'public',
        'templates',
        TEMPLATE_FILE,
      );
    const soffice =
      process.env.LOGBOOK_SOFFICE_PATH?.trim() ||
      (existsSync('/opt/homebrew/bin/soffice')
        ? '/opt/homebrew/bin/soffice'
        : 'soffice');
    if (!existsSync(templatePath)) {
      throw new InternalServerErrorException(
        'Template surat keterangan cek Turnitin tidak ditemukan.',
      );
    }
    const outputDir = await fs.mkdtemp(join(tmpdir(), 'ifa-turnitin-'));
    try {
      const cleanTemplatePath = join(outputDir, basename(templatePath));
      await fs.writeFile(
        cleanTemplatePath,
        await cleanPdfTemplateSource(
          await fs.readFile(templatePath),
          'turnitin',
        ),
      );
      await execFileAsync(
        soffice,
        [
          '--headless',
          `-env:UserInstallation=file://${outputDir}/profile`,
          '--convert-to',
          'pdf',
          '--outdir',
          outputDir,
          cleanTemplatePath,
        ],
        { timeout: 30_000, maxBuffer: 1024 * 1024 },
      );
      return await fs.readFile(
        join(outputDir, `${basename(templatePath, '.docx')}.pdf`),
      );
    } catch {
      throw new InternalServerErrorException(
        'Template surat Turnitin tidak dapat dikonversi ke PDF.',
      );
    } finally {
      await fs.rm(outputDir, { recursive: true, force: true });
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
      ].find((path) => existsSync(path));
    const boldPath =
      process.env.TURNITIN_TNR_BOLD_FONT_PATH?.trim() ||
      [
        '/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf',
        '/usr/share/fonts/truetype/msttcorefonts/Times_New_Roman_Bold.ttf',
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
    erase(72, 313, 451, 92);
    const tableLeft = 72;
    const tableRight = 523;
    const tableTop = 405;
    const tableBottom = 313;
    const columns = [72, 100, 177, 342, 449, 523];
    for (const column of columns) {
      page.drawLine({
        start: { x: x(column), y: y(tableBottom) },
        end: { x: x(column), y: y(tableTop) },
        thickness: 0.65,
        color: rgb(0, 0, 0),
      });
    }
    for (const line of [tableTop, tableBottom]) {
      page.drawLine({
        start: { x: x(tableLeft), y: y(line) },
        end: { x: x(tableRight), y: y(line) },
        thickness: 0.65,
        color: rgb(0, 0, 0),
      });
    }
    const drawLines = (
      lines: string[],
      left: number,
      center: number,
      lineHeight = 14,
    ) => {
      const first = center + ((lines.length - 1) * lineHeight) / 2 - 4;
      lines.forEach((line, index) =>
        draw(line, left, first - index * lineHeight, 12, regular),
      );
    };
    draw('1', 82, 355, 12, bold);
    // Only the student's name belongs in this column. NIM is intentionally
    // excluded from the official letter table.
    drawLines(
      wrapText(snapshot.student.name, regular, 12, x(66) / scaleX, 3),
      107,
      359,
    );
    // The title is independent from the exam date; no date is appended in
    // this cell. It wraps in place instead of crossing the border.
    drawLines(
      wrapText(snapshot.student.thesisTitle, regular, 12, x(152) / scaleX, 4),
      185,
      359,
    );
    drawLines(
      wrapText(
        snapshot.reviewer || 'Pembimbing Utama',
        regular,
        12,
        x(95) / scaleX,
        3,
      ),
      348,
      359,
    );
    draw(`${snapshot.similarityPercent}%`, 472, 355, 12, bold);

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
