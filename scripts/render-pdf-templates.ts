/**
 * Rebuilds assets/pdf-templates/*.pdf from the Word templates in the
 * frontend's public/templates folder. Run after changing a .docx (needs
 * LibreOffice locally), then commit the regenerated PDFs:
 *
 *   npm run render:pdf-templates
 */
import { mkdirSync, writeFileSync } from 'fs';
import { dirname } from 'path';
import {
  type PdfTemplateKind,
  convertDocxTemplate,
  pdfTemplateAssetPath,
} from '../src/common/pdf-template-loader';

async function main() {
  for (const kind of [
    'logbook',
    'turnitin',
    'persetujuan',
  ] as PdfTemplateKind[]) {
    const output = pdfTemplateAssetPath(kind);
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, await convertDocxTemplate(kind));
    console.log(`Rendered ${kind} → ${output}`);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
