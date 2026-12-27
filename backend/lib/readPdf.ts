import { linesOf } from './pdfLines';

/** The text of a PDF, line by line, read in the browser. The file is not sent anywhere. */
export async function readPdf(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  const pdf = await task.promise;
  const lines: string[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const { items } = await page.getTextContent();
    const words = items.flatMap(item => 'str' in item && item.str.trim() ? [{ x: item.transform[4] as number, y: item.transform[5] as number, text: item.str }] : []);
    lines.push(...linesOf(words, page.view[2] - page.view[0]));
  }
  await task.destroy();
  return lines.join('\n');
}
