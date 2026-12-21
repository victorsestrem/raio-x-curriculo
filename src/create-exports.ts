import { createExportResume, type ExportResume } from './application/export-resume';
import { createDocxExporter } from './infrastructure/export/docx-exporter';
import { createPdfExporter } from './infrastructure/export/pdf-exporter';

/** The download's part of the composition root, in a module of its own so it can load on demand. */
export function createExports(onUnexpectedError: (error: unknown) => void): ExportResume {
  return createExportResume([createDocxExporter(), createPdfExporter()], onUnexpectedError);
}
