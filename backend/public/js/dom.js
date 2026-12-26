// Creates an element. Text is always set as text, never HTML, so replies from the AI cannot run as code.
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key === 'style') Object.entries(value).forEach(([name, v]) => node.style.setProperty(name, v));
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key.includes('-') || key === 'role') node.setAttribute(key, value);
    else node[key] = value;
  }
  node.append(...children.filter(Boolean));
  return node;
}

// Replaces everything inside a node, skipping empty children
export function fill(node, ...children) {
  node.replaceChildren(...children.filter(Boolean));
}

export async function api(path, body) {
  const response = await fetch(`/api/${path}`, body && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const reply = await response.json();
  if (!reply.success) throw new Error(reply.error);
  return reply.data;
}

// Animates a change with the View Transitions API where the browser has it
export function transition(change) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || still) return change();
  // a newer transition cancels this one, which is fine: the change itself still happens
  document.startViewTransition(change).ready.catch(() => {});
}
