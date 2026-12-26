// Shared by both page parsers
const CATALOG_YEAR = '2026-2027';

// Collapse spaces, remove spaces before punctuation, and drop empty lines
function clean(text) {
  return text
    .split('\n')
    .map(line => line.replace(/\s+/g, ' ').replace(/ ([,;.])/g, '$1').trim())
    .filter(Boolean)
    .join('\n');
}

// Every course code in a text, without repeats
const courseCodesIn = (text) => [...new Set(text.match(/\b[A-Z]{3,4} \d{4}\b/g))];

module.exports = { CATALOG_YEAR, clean, courseCodesIn };
