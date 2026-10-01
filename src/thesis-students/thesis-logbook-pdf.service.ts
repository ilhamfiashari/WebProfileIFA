import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { createHash } from 'crypto';
import { existsSync, promises as fs } from 'fs';
import { tmpdir } from 'os';
import { basename, join, resolve } from 'path';
import { promisify } from 'util';
import { execFile } from 'child_process';
import QRCode from 'qrcode';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { cleanPdfTemplateSource } from '../common/pdf-template-source';

const execFileAsync = promisify(execFile);
const TEMPLATE_FILE = 'KARTU KENDALI BIMBINGAN TUGAS AKHIR.docx';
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
    const templatePath =
      process.env.LOGBOOK_TEMPLATE_PATH?.trim() ||
      resolve(
        process.cwd(),
        '..',
        'WebProfileIFA-FrontEnd',
        'public',
        'templates',
        TEMPLATE_FILE,
      );
    // macOS Homebrew does not always expose /opt/homebrew/bin to the service
    // manager PATH; Linux deployments use the ordinary `soffice` command.
    const soffice =
      process.env.LOGBOOK_SOFFICE_PATH?.trim() ||
      (existsSync('/opt/homebrew/bin/soffice')
        ? '/opt/homebrew/bin/soffice'
        : 'soffice');
    if (!existsSync(templatePath)) {
      throw new InternalServerErrorException(
        'Template kartu kendali logbook tidak ditemukan.',
      );
    }

    const outputDir = await fs.mkdtemp(join(tmpdir(), 'ifa-logbook-'));
    try {
      const cleanTemplatePath = join(outputDir, basename(templatePath));
      await fs.writeFile(
        cleanTemplatePath,
        await cleanPdfTemplateSource(
          await fs.readFile(templatePath),
          'logbook',
        ),
      );
      // execFile never invokes a shell: both binary and arguments are fixed,
      // so a configured path cannot turn student data into command input.
      await execFileAsync(
        soffice,
        [
          '--headless',
          // A private LibreOffice profile prevents a running desktop or a
          // parallel download from holding the global profile lock.
          `-env:UserInstallation=file://${outputDir}/profile`,
          '--convert-to',
          'pdf',
          '--outdir',
          outputDir,
          cleanTemplatePath,
        ],
        { timeout: 30_000, maxBuffer: 1024 * 1024 },
      );
      const outputPath = join(
        outputDir,
        `${basename(templatePath, '.docx')}.pdf`,
      );
      return await fs.readFile(outputPath);
    } catch {
      throw new InternalServerErrorException(
        'Template logbook tidak dapat dikonversi ke PDF.',
      );
    } finally {
      await fs.rm(outputDir, { recursive: true, force: true });
    }
  }

  async render(
    snapshot: LogbookSnapshot,
    verificationUrl: string,
  ): Promise<Buffer> {
    const source = await this.getTemplatePdf();
    const document = await PDFDocument.load(source);
    const regular = await document.embedFont(StandardFonts.TimesRoman);
    const bold = await document.embedFont(StandardFonts.TimesRomanBold);
    const tableBodyHeight = 413;
    const activityLinesFor = (session: LogbookSnapshot['sessions'][number]) =>
      lines(
        session.activity || 'Bimbingan tugas akhir',
        10,
        220,
        (value) => regular.widthOfTextAtSize(value, 1),
        5,
      );
    const dateLinesFor = (session: LogbookSnapshot['sessions'][number]) =>
      lines(
        formatDate(session.date),
        8.2,
        76,
        (value) => regular.widthOfTextAtSize(value, 1),
        3,
      );
    const rowHeightFor = (session: LogbookSnapshot['sessions'][number]) =>
      Math.max(
        59,
        22 +
          Math.max(
            activityLinesFor(session).length * 12,
            dateLinesFor(session).length * 10,
          ),
      );
    const pageRows: {
      session: LogbookSnapshot['sessions'][number];
      height: number;
    }[][] = [];
    let currentPage: {
      session: LogbookSnapshot['sessions'][number];
      height: number;
    }[] = [];
    let usedHeight = 0;
    for (const session of snapshot.sessions) {
      const height = rowHeightFor(session);
      if (currentPage.length > 0 && usedHeight + height > tableBodyHeight) {
        pageRows.push(currentPage);
        currentPage = [];
        usedHeight = 0;
      }
      currentPage.push({ session, height });
      usedHeight += height;
    }
    if (currentPage.length > 0) pageRows.push(currentPage);
    if (pageRows.length === 0) pageRows.push([]);

    const qrDataUrl = await QRCode.toDataURL(verificationUrl, {
      errorCorrectionLevel: 'M',
      margin: 0,
      width: 240,
      type: 'image/png',
    });
    const qr = await document.embedPng(
      Buffer.from(qrDataUrl.split(',')[1], 'base64'),
    );
    const pageCount = pageRows.length;
    for (let index = 1; index < pageCount; index += 1) {
      // Clone the already-loaded first page. Copying from a separate PDF
      // instance loses some LibreOffice page resources in certain templates,
      // which can produce an incomplete continuation page.
      const [copy] = await document.copyPages(document, [0]);
      document.addPage(copy);
    }

    const pages = document.getPages();
    let sessionOffset = 0;
    pages.forEach((page, pageIndex) => {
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
      const drawCentered = (
        text: string,
        left: number,
        width: number,
        bottom: number,
        fontSize: number,
        font = regular,
      ) => {
        const textWidth = font.widthOfTextAtSize(text, size(fontSize));
        const cellWidth = x(width);
        draw(
          text,
          left + Math.max(0, (cellWidth - textWidth) / 2) / scaleX,
          bottom,
          fontSize,
          font,
        );
      };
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

      // Remove the red Word placeholders completely. On continuation pages
      // this leaves the identity section intentionally empty as requested.
      // Three narrow strips avoid touching the title immediately above the
      // identity section while removing every red label/placeholder.
      erase(74, 661, 470, 22);
      erase(74, 639, 470, 22);
      // Keep this clear of the template's table-top border at y=617.
      erase(74, 621, 470, 18);
      if (pageIndex === 0) {
        draw('Nama', 84, 674, 12, bold);
        draw(':', 145, 674, 12, bold);
        draw('NIM', 84, 652, 12, bold);
        draw(':', 145, 652, 12, bold);
        draw('Judul TA', 84, 630, 12, bold);
        draw(':', 145, 630, 12, bold);
        // Identity fields intentionally stay left-aligned like the source
        // template; only table content is centered in its cells.
        draw(fit(snapshot.student.name || '-', 48), 180, 674, 13, bold);
        draw(fit(snapshot.student.nim || '-', 30), 180, 652, 13, bold);
        draw(fit(snapshot.student.thesisTitle || '-', 62), 180, 630, 12, bold);
      }

      const rows = pageRows[pageIndex];
      // The stock template has fixed-height rows. Clear and redraw only the
      // table body, preserving its header, footer and institutional layout.
      // Long notes can now use taller rows without crossing a grid line.
      erase(72, 162, 454, tableBodyHeight);
      const tableLeft = 72;
      const tableRight = 526;
      const tableTop = 575;
      const tableBottom = 162;
      const verticals = [72, 91, 171, 397, 526];
      for (const vertical of verticals) {
        page.drawLine({
          start: { x: x(vertical), y: y(tableBottom) },
          end: { x: x(vertical), y: y(tableTop) },
          thickness: 0.7,
          color: rgb(0, 0, 0),
        });
      }
      page.drawLine({
        start: { x: x(tableLeft), y: y(tableTop) },
        end: { x: x(tableRight), y: y(tableTop) },
        thickness: 0.7,
        color: rgb(0, 0, 0),
      });
      let rowTop = tableTop;
      rows.forEach(({ session, height }, rowIndex) => {
        const rowBottom = rowTop - height;
        const center = (rowTop + rowBottom) / 2;
        const dateLines = dateLinesFor(session);
        dateLines.forEach((line, lineIndex) =>
          drawCentered(
            line,
            93,
            76,
            center + (dateLines.length - 1) * 5 - lineIndex * 10 - 3,
            8.2,
          ),
        );
        const activityLines = activityLinesFor(session);
        activityLines.forEach((line, lineIndex) =>
          drawCentered(
            line,
            174,
            220,
            center + (activityLines.length - 1) * 6 - lineIndex * 12 - 4,
            10,
          ),
        );
        // Replace the printed template number too, so continuation pages
        // continue at 8 rather than restarting at 1.
        drawCentered(
          `${sessionOffset + rowIndex + 1}.`,
          72,
          19,
          center - 5,
          12,
          regular,
        );
        page.drawImage(qr, {
          x: x(458),
          y: y(center - 19),
          width: x(38),
          height: y(38),
        });
        drawCentered('QR tervalidasi', 405, 114, center - 29, 7.5, bold);
        page.drawLine({
          start: { x: x(tableLeft), y: y(rowBottom) },
          end: { x: x(tableRight), y: y(rowBottom) },
          thickness: 0.7,
          color: rgb(0, 0, 0),
        });
        rowTop = rowBottom;
      });
      if (rowTop > tableBottom) {
        page.drawLine({
          start: { x: x(tableLeft), y: y(tableBottom) },
          end: { x: x(tableRight), y: y(tableBottom) },
          thickness: 0.7,
          color: rgb(0, 0, 0),
        });
      }
      sessionOffset += rows.length;
      draw(
        `Dokumen tervalidasi digital · halaman ${pageIndex + 1}/${pageCount}`,
        150,
        70,
        7,
        regular,
      );
    });
    return Buffer.from(await document.save());
  }

  static snapshotHash(snapshot: LogbookSnapshot): string {
    return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
  }
}
