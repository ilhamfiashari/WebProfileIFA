import JSZip from 'jszip';

type TemplateKind = 'logbook' | 'turnitin' | 'persetujuan';

/**
 * Remove example text from the supplied Word templates before converting them
 * to PDF. Painting a white rectangle over a PDF does not remove its text from
 * copy/search/accessibility output; retaining the Word runs (and, for the
 * row-per-entry templates, the table rows) preserves the original page
 * geometry while removing their sample content.
 */
export async function cleanPdfTemplateSource(
  source: Buffer,
  kind: TemplateKind,
): Promise<Buffer> {
  const archive = await JSZip.loadAsync(source);
  const documentFile = archive.file('word/document.xml');
  if (!documentFile) throw new Error('Word template document.xml is missing');
  let xml = await documentFile.async('string');
  const clearText = (fragment: string) =>
    fragment.replace(/(<w:t\b[^>]*>)[\s\S]*?(<\/w:t>)/g, '$1$2');

  if (kind === 'persetujuan') {
    xml = clearApprovalLetterPlaceholders(xml);
  } else {
    xml = cleanRowTemplate(xml, kind, clearText);
  }

  archive.file('word/document.xml', xml);
  return archive.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

/** logbook and turnitin: a heading/identity block followed by a table whose
 * first row is headings and every other row is sample or blank data, cleared
 * row-wise so a variable number of entries can be drawn into the same grid. */
function cleanRowTemplate(
  xml: string,
  kind: 'logbook' | 'turnitin',
  clearText: (fragment: string) => string,
): string {
  if (kind === 'logbook') {
    const firstTable = xml.indexOf('<w:tbl>');
    if (firstTable < 0) throw new Error('Logbook template table is missing');
    let paragraphIndex = 0;
    const headingAndIdentity = xml
      .slice(0, firstTable)
      .replace(/<w:p\b[^>]*>[\s\S]*?<\/w:p>/g, (paragraph) => {
        paragraphIndex += 1;
        return paragraphIndex >= 2 && paragraphIndex <= 4
          ? clearText(paragraph)
          : paragraph;
      });
    if (paragraphIndex !== 4) {
      throw new Error('Unexpected logbook identity structure');
    }
    xml = headingAndIdentity + xml.slice(firstTable);
  } else {
    // Correct a typo in the supplied certificate heading.
    if (!xml.includes('<w:t>TA Mahasiwa</w:t>')) {
      throw new Error('Unexpected Turnitin certificate heading');
    }
    xml = xml.replace('<w:t>TA Mahasiwa</w:t>', '<w:t>TA Mahasiswa</w:t>');
  }

  let rowIndex = 0;
  xml = xml.replace(/<w:tr\b[^>]*>[\s\S]*?<\/w:tr>/g, (row) => {
    rowIndex += 1;
    // The first row contains the table headings. Remaining rows are examples
    // or blank signature cells that are populated from the review snapshot.
    return rowIndex === 1 ? row : clearText(row);
  });
  if (rowIndex < 2) throw new Error('Unexpected Word template table structure');
  return xml;
}

/** persetujuan: a single fixed page, not a repeating grid. "Nama:" / "NIM:" /
 * "Judul Tugas Akhir:" already have nothing after their colon in the supplied
 * template — only the two date placeholders, the student's signature line,
 * the NIM line next to it, and the two "Pembimbing Tugas Akhir" lines (cleared
 * so a wrapped thesis title can push them down dynamically) carry text that
 * needs clearing. Each placeholder is targeted by its exact literal markup
 * while retaining the paragraph nodes so LibreOffice preserves the page
 * geometry below them. */
function clearApprovalLetterPlaceholders(xml: string): string {
  const replacements: [string, string][] = [
    ['<w:t>tanggal bulan tahun</w:t>', '<w:t></w:t>'],
    ['<w:t>tgl</w:t>', '<w:t></w:t>'],
    ['<w:t>bln tahun</w:t>', '<w:t></w:t>'],
    ['<w:t>(Nama Mahasiswa)</w:t>', '<w:t></w:t>'],
    ['<w:t>NIM.</w:t>', '<w:t></w:t>'],
  ];
  for (const [find, replace] of replacements) {
    const count = xml.split(find).length - 1;
    if (count !== 1) {
      throw new Error(
        `Unexpected approval letter template structure (expected exactly one "${find}")`,
      );
    }
    xml = xml.split(find).join(replace);
  }
  let clearedAdvisors = 0;
  xml = xml.replace(
    /<w:p\b[^>]*>(?:(?!<\/w:p>)[\s\S])*?Pembimbing Tugas Akhir (?:I|II)<\/w:t>[\s\S]*?<\/w:p>/g,
    (paragraph) => {
      clearedAdvisors += 1;
      return paragraph.replace(/(<w:t\b[^>]*>)[\s\S]*?(<\/w:t>)/g, '$1$2');
    },
  );
  if (clearedAdvisors !== 2) {
    throw new Error(
      `Unexpected approval letter template structure (expected 2 advisor rows, found ${clearedAdvisors})`,
    );
  }
  return xml;
}
