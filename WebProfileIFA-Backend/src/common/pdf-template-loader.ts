import { execFile } from 'child_process';
import { existsSync, promises as fs } from 'fs';
import { tmpdir } from 'os';
import { basename, join, resolve } from 'path';
import { promisify } from 'util';
import { cleanPdfTemplateSource } from './pdf-template-source';

const execFileAsync = promisify(execFile);

export type PdfTemplateKind = 'logbook' | 'turnitin' | 'persetujuan';

const TEMPLATES: Record<
  PdfTemplateKind,
  { docx: string; asset: string; pathEnv: string }
> = {
  logbook: {
    docx: 'KARTU KENDALI BIMBINGAN TUGAS AKHIR.docx',
    asset: 'kartu-kendali-bimbingan.pdf',
    pathEnv: 'LOGBOOK_TEMPLATE_PATH',
  },
  turnitin: {
    docx: 'Surat Keterangan Cek Turnitin TA Mahasiwa.docx',
    asset: 'surat-keterangan-turnitin.pdf',
    pathEnv: 'TURNITIN_CERTIFICATE_TEMPLATE_PATH',
  },
  persetujuan: {
    docx: 'FORM PERSETUJUAN SIDANG PROPOSAL DAN AKHIR.docx',
    asset: 'form-persetujuan-sidang.pdf',
    pathEnv: 'APPROVAL_LETTER_TEMPLATE_PATH',
  },
};

export function pdfTemplateAssetPath(kind: PdfTemplateKind): string {
  return resolve(
    process.cwd(),
    'assets',
    'pdf-templates',
    TEMPLATES[kind].asset,
  );
}

function docxTemplatePath(kind: PdfTemplateKind): string {
  return (
    process.env[TEMPLATES[kind].pathEnv]?.trim() ||
    resolve(
      process.cwd(),
      '..',
      'WebProfileIFA-FrontEnd',
      'public',
      'templates',
      TEMPLATES[kind].docx,
    )
  );
}

/** Word → PDF with LibreOffice, after stripping the template's sample text.
 * Only needed to (re)build the committed PDF — scripts/render-pdf-templates.ts
 * — or when a deployment points at its own .docx through the env path. */
export async function convertDocxTemplate(
  kind: PdfTemplateKind,
): Promise<Buffer> {
  const templatePath = docxTemplatePath(kind);
  if (!existsSync(templatePath)) {
    throw new Error(`Word template not found: ${templatePath}`);
  }
  // macOS Homebrew does not always expose /opt/homebrew/bin to the service
  // manager PATH; Linux uses the ordinary `soffice` command.
  const soffice =
    process.env.LOGBOOK_SOFFICE_PATH?.trim() ||
    (existsSync('/opt/homebrew/bin/soffice')
      ? '/opt/homebrew/bin/soffice'
      : 'soffice');
  const outputDir = await fs.mkdtemp(join(tmpdir(), `ifa-${kind}-`));
  try {
    const cleanTemplatePath = join(outputDir, basename(templatePath));
    await fs.writeFile(
      cleanTemplatePath,
      await cleanPdfTemplateSource(await fs.readFile(templatePath), kind),
    );
    // execFile never invokes a shell: binary and arguments are fixed, so a
    // configured path cannot turn into command input.
    await execFileAsync(
      soffice,
      [
        '--headless',
        // A private profile keeps a running desktop LibreOffice (or a
        // parallel conversion) from holding the global profile lock.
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
  } finally {
    await fs.rm(outputDir, { recursive: true, force: true });
  }
}

/**
 * The template page every generated PDF is drawn onto. Normally the PDF
 * pre-rendered from the supplied Word file and committed under
 * assets/pdf-templates — so production needs neither LibreOffice nor the
 * frontend's copy of the .docx. A deployment that sets the template's env
 * path gets its own Word file converted instead.
 */
export async function loadPdfTemplate(kind: PdfTemplateKind): Promise<Buffer> {
  if (!process.env[TEMPLATES[kind].pathEnv]?.trim()) {
    const asset = pdfTemplateAssetPath(kind);
    if (existsSync(asset)) return fs.readFile(asset);
  }
  return convertDocxTemplate(kind);
}
