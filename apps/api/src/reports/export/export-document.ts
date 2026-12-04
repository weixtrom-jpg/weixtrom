// WX-092/093/094: contrato genérico de "documento exportable".
//
// Tanto el generador de Excel como el de PDF reciben exactamente el mismo
// ExportDocument, construido UNA sola vez a partir de la misma consulta que
// arma el JSON de /reports/summary. Así garantizamos que las cifras nunca
// diverjan entre JSON, xlsx y pdf para el mismo filtro: no hay una segunda
// query ni una segunda fuente de verdad, solo una segunda representación.
//
// Se mantiene deliberadamente genérico (título + secciones con tabla) para
// que Sprint 7 (facturación) pueda reutilizar ExcelGeneratorService y
// PdfGeneratorService con sus propios documentos sin tocar este módulo.

export interface ExportTable {
  columns: string[];
  rows: Array<Array<string | number>>;
}

export interface ExportSection {
  heading: string;
  table: ExportTable;
}

export interface ExportDocument {
  title: string;
  subtitle?: string;
  generatedAt: Date;
  sections: ExportSection[];
}
