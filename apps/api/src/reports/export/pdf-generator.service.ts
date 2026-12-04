import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { ExportDocument } from './export-document';

// WX-092/093/094: generador de PDF genérico y reutilizable.
// Igual que ExcelGeneratorService, recibe un ExportDocument y no conoce
// nada específico de reportes — Sprint 7 (facturación) puede reutilizarlo
// para generar el PDF de una factura armando su propio ExportDocument.
@Injectable()
export class PdfGeneratorService {
  async generate(doc: ExportDocument): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const pdf = new PDFDocument({ margin: 40, size: 'A4' });
      const chunks: Buffer[] = [];

      pdf.on('data', (chunk: Buffer) => chunks.push(chunk));
      pdf.on('end', () => resolve(Buffer.concat(chunks)));
      pdf.on('error', reject);

      pdf.fontSize(18).font('Helvetica-Bold').text(doc.title);
      if (doc.subtitle) {
        pdf.fontSize(11).font('Helvetica').text(doc.subtitle);
      }
      pdf
        .fontSize(9)
        .fillColor('#6B7280')
        .text(`Generado: ${doc.generatedAt.toISOString()}`);
      pdf.fillColor('#000000');
      pdf.moveDown(1);

      for (const section of doc.sections) {
        this.renderSection(pdf, section.heading, section.table.columns, section.table.rows);
        pdf.moveDown(1);
      }

      pdf.end();
    });
  }

  private renderSection(
    pdf: PDFKit.PDFDocument,
    heading: string,
    columns: string[],
    rows: Array<Array<string | number>>,
  ) {
    pdf.fontSize(13).font('Helvetica-Bold').text(heading);
    pdf.moveDown(0.3);

    const startX = pdf.page.margins.left;
    const usableWidth = pdf.page.width - pdf.page.margins.left - pdf.page.margins.right;
    const colWidth = usableWidth / Math.max(columns.length, 1);

    pdf.fontSize(10).font('Helvetica-Bold');
    let y = pdf.y;
    columns.forEach((col, i) => {
      pdf.text(String(col), startX + i * colWidth, y, { width: colWidth });
    });
    pdf.moveDown(0.5);

    pdf.font('Helvetica');
    for (const row of rows) {
      if (pdf.y > pdf.page.height - pdf.page.margins.bottom - 30) {
        pdf.addPage();
      }
      y = pdf.y;
      row.forEach((cell, i) => {
        pdf.text(String(cell), startX + i * colWidth, y, { width: colWidth });
      });
      pdf.moveDown(0.4);
    }
  }
}
