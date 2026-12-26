const cheerio = require('cheerio');
const { CATALOG_YEAR, clean, courseCodesIn } = require('./text');

// Turns a saved UH program page (a major or minor) into chunks:
// one for the overview and one per requirement section.
function parseProgram(html) {
  const poid = html.match(/preview_program\.php\?catoid=63&(?:amp;)?poid=(\d+)/)?.[1];
  const $ = cheerio.load(html);
  if (!poid || $('.program_description').length === 0) return [];

  const program = clean($('h1').first().text());
  const pageUrl = `https://publications.uh.edu/preview_program.php?catoid=63&poid=${poid}`;

  $('script, style, .acalog-export-remove').remove();
  $('p, li, br, div').after('\n'); // keep line breaks, .text() drops tags

  const chunks = [];
  const addChunk = (heading, body, url) => {
    if (!body) return; // some sections are only a heading
    const section = `${program}: ${heading}`;
    const content = `${section}\n${body}`; // the heading gives the course list its meaning
    chunks.push({
      id: `program-${section.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}`,
      courseCode: null,
      title: program,
      section,
      catalogYear: CATALOG_YEAR,
      url,
      mentions: courseCodesIn(content),
      content
    });
  };

  addChunk('Overview', clean($('.program_description').text()), pageUrl);

  let parent = '';
  $('.acalog-core').each((_, element) => {
    const heading = $(element).children('h2, h3').first();
    const name = clean(heading.text()).replace(/:$/, '');
    const anchor = heading.find('a[name]').attr('name');
    const isTopLevel = heading.is('h2');
    if (isTopLevel) parent = name;

    heading.remove();
    addChunk(
      isTopLevel ? name : `${parent} > ${name}`,
      clean($(element).text()),
      anchor ? `${pageUrl}#${anchor}` : pageUrl
    );
  });
  return chunks;
}

module.exports = parseProgram;
