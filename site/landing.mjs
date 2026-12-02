import { categories, entries } from './catalog.mjs';
import { tileMarkup, alignNames } from './tiles.mjs';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ESCAPES[character]);
const href = (id) => `./dictionary.html#chart-${encodeURIComponent(id)}`;

const groups = categories
  .map((category) => ({ category, list: entries.filter((entry) => entry.category === category.id) }))
  .filter(({ list }) => list.length);

const tile = (entry) => tileMarkup(entry, href(entry.id));

const tiles = (list) => `<ul class="tiles">${list.map(tile).join('')}</ul>`;

function groupMarkup({ category, list }) {
  return `<section class="group" id="group-${esc(category.id)}" aria-labelledby="group-${esc(category.id)}-title">
    <div class="group-head"><h3 id="group-${esc(category.id)}-title">${esc(category.label)}</h3><p>${esc(category.question)}</p></div>
    <div class="group-body">${tiles(list)}</div>
  </section>`;
}

document.getElementById('chart-groups').innerHTML = groups.map(groupMarkup).join('');


alignNames();
new ResizeObserver(alignNames).observe(document.getElementById('chart-groups'));

