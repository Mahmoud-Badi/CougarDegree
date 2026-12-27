export type Word = { x: number; y: number; text: string };

/** Words on the same height are one line, read from left to right */
function rowsOf(words: Word[]): string[] {
  const rows: { y: number; words: Word[] }[] = [];
  for (const word of words) {
    const row = rows.find(other => Math.abs(other.y - word.y) < 3);
    if (row) row.words.push(word);
    else rows.push({ y: word.y, words: [word] });
  }
  return rows.sort((a, b) => b.y - a.y).map(row => row.words.sort((a, b) => a.x - b.x).map(word => word.text.trim()).join(' '));
}

const COURSE = /^[A-Z]{3,4}\b(?:\s*\d{4}\b|$)/;

/**
 * The lines of a page. Some transcripts print two columns side by side. The left one is read to the
 * bottom first, so each course stays under its own semester.
 */
export function linesOf(words: Word[], width: number): string[] {
  const right = words.filter(word => word.x > width * .45 && COURSE.test(word.text.trim()));
  const left = words.filter(word => word.x < width * .3 && COURSE.test(word.text.trim()));
  if (right.length < 2 || left.length < 2) return rowsOf(words);
  const edge = Math.min(...right.map(word => word.x)) - 6;
  return [...rowsOf(words.filter(word => word.x < edge)), ...rowsOf(words.filter(word => word.x >= edge))];
}
