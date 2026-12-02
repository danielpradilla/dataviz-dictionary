import { draw } from './charts.mjs';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ESCAPES[character]);

// draw() returns trusted SVG markup computed from the catalog rows
export const tileMarkup = (entry, href) => {
  const art = draw(entry);
  return `<li><a class="tile" href="${href}"><span class="thumb" aria-hidden="true">${art.startsWith('<svg') ? art : ''}</span><span class="tile-name">${esc(entry.name)}</span></a></li>`;
};

// Each plot reserves its own hidden-label margin, so line each name up with the leftmost drawn mark instead.
export function alignNames(root = document) {
  for (const link of root.querySelectorAll('.tile')) {
    const name = link.querySelector('.tile-name');
    const marks = [...link.querySelectorAll('svg path, svg line, svg rect, svg circle, svg polygon')]
      .map((mark) => mark.getBoundingClientRect())
      .filter((box) => box.width || box.height);
    if (!name || !marks.length) continue;
    const left = Math.min(...marks.map((box) => box.left));
    name.style.paddingLeft = `${Math.max(0, left - link.getBoundingClientRect().left)}px`;
  }
}
