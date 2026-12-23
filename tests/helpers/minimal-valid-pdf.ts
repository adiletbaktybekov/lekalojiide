/**
 * Minimal valid single-page PDF buffer generator for tests.
 *
 * Extracted out of the (now-removed) constructor module's PdfPatternGenerator
 * so instruction/dictionary/storage tests that only need "some valid PDF
 * buffer with a correct xref table" don't depend on pattern-drafting code.
 */
export function generateMinimalValidPdf(options: { widthPt?: number; heightPt?: number } = {}): Buffer {
  const widthPt = options.widthPt ?? 595.28; // A4
  const heightPt = options.heightPt ?? 841.89;

  const objects: string[] = [];
  objects[1] = `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj`;
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj`;
  objects[3] = `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${widthPt} ${heightPt}] /Contents 4 0 R >>\nendobj`;
  const stream = "q\n0.5 w\n50 50 100 100 re\nS\nQ\n";
  objects[4] = `4 0 obj\n<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}endstream\nendobj`;
  const objCount = 4;
  const catalogNum = 1;

  let pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const offsets: number[] = [];
  for (let i = 1; i <= objCount; i++) {
    offsets[i] = Buffer.byteLength(pdf, "utf8");
    pdf += objects[i] + "\n";
  }

  const startXref = Buffer.byteLength(pdf, "utf8");
  pdf += "xref\n";
  pdf += `0 ${objCount + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objCount; i++) {
    pdf += `${offsets[i].toString().padStart(10, "0")} 00000 n \n`;
  }
  pdf += "trailer\n";
  pdf += `<< /Size ${objCount + 1} /Root ${catalogNum} 0 R >>\n`;
  pdf += "startxref\n";
  pdf += `${startXref}\n`;
  pdf += "%%EOF\n";

  return Buffer.from(pdf, "utf8");
}
