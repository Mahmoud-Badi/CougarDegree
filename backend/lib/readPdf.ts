/** The text of a PDF, line by line, read in the browser. The file is not sent anywhere. */
export async function readPdf(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  const pdf = await task.promise;
  const lines: string[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const { items } = await (await pdf.getPage(n)).getTextContent();
    const rows: { y: number; words: { x: number; text: string }[] }[] = [];
    for (const item of items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const [, , , , x, y] = item.transform as number[];
      const row = rows.find(other => Math.abs(other.y - y) < 3);
      if (row) row.words.push({ x, text: item.str });
      else rows.push({ y, words: [{ x, text: item.str }] });
    }
    rows.sort((a, b) => b.y - a.y);
    lines.push(...rows.map(row => row.words.sort((a, b) => a.x - b.x).map(word => word.text).join(' ')));
  }
  await task.destroy();
  return lines.join('\n');
}
