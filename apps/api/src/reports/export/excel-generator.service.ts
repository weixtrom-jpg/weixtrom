import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { ExportDocument } from './export-document';

// WX-092/093/094: generador de Excel genérico y reutilizable.
// Recibe un ExportDocument (ver export-document.ts) y produce un Buffer
// .xlsx. No conoce nada de "reportes", "talleres" ni "facturas": cualquier
// módulo futuro (p. ej. facturación en Sprint 7) puede reutilizarlo armando
// su propio ExportDocument.
@Injectable()
export class ExcelGeneratorService {
  async generate(doc: ExportDocument): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'WEIXTROM';
    workbook.created = doc.generatedAt;

    for (const section of doc.sections) {
      // Nombre de hoja: Excel no permite ciertos caracteres ni más de 31 chars
      const sheetName = section.heading.replace(/[*?:/\\[\]]/g, '').slice(0, 31) || 'Hoja';
      const sheet = workbook.addWorksheet(sheetName);

      sheet.addRow([doc.title]).font = { bold: true, size: 14 };
      if (doc.subtitle) sheet.addRow([doc.subtitle]);
      sheet.addRow([`Generado: ${doc.generatedAt.toISOString()}`]);
      sheet.addRow([]);

      const headerRow = sheet.addRow(section.table.columns);
      headerRow.font = { bold: true };
      headerRow.eachCell((cell) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFE5E7EB' },
        };
      });

      for (const row of section.table.rows) {
        sheet.addRow(row);
      }

      sheet.columns.forEach((column) => {
        let maxLength = 10;
        column.eachCell?.({ includeEmpty: true }, (cell) => {
          const length = cell.value ? String(cell.value).length : 0;
          if (length > maxLength) maxLength = length;
        });
        column.width = Math.min(maxLength + 2, 50);
      });
    }

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }
}
