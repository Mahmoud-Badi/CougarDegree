import { el, api, fill, transition } from './dom.js';

export function setUpAsk() {
  const form = document.getElementById('askForm');
  const input = document.getElementById('askQuestion');
  const button = document.getElementById('askButton');
  const result = document.getElementById('askResult');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || button.disabled) return;

    button.disabled = true;
    result.replaceChildren(el('p', { class: 'searching' }, 'Searching the catalog'));
    let reply;
    try {
      reply = await api('ask', { question });
    } catch (error) {
      console.error('Ask the catalog failed:', error);
      reply = { answer: 'Something went wrong. Please try again in a minute.', citations: [] };
    }
    button.disabled = false;

    transition(() => fill(result,
      el('p', { class: 'answer-text' }, reply.answer),
      reply.citations.length ? el('div', { class: 'sources' },
        el('h3', {}, reply.citations.length === 1 ? 'Source' : 'Sources'),
        el('ul', {}, ...reply.citations.map(({ section, url }) =>
          el('li', {}, el('a', { href: url, target: '_blank', rel: 'noopener' }, section))))) : null
    ));
  });

  document.querySelectorAll('.examples button').forEach(example => {
    example.addEventListener('click', () => {
      input.value = example.textContent;
      form.requestSubmit();
    });
  });
}
