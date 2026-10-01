import JSZip from 'jszip';

type TemplateKind = 'logbook' | 'turnitin';

/**
 * Remove example text from the supplied Word templates before converting them
 * to PDF. Painting a white rectangle over a PDF does not remove its text from
 * copy/search/accessibility output; retaining the Word runs and table rows
 * preserves the original page geometry while removing their sample content.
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

  archive.file('word/document.xml', xml);
  return archive.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
