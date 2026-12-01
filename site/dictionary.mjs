import { categories, entries } from './catalog.mjs';
import { draw } from './charts.mjs';

const entryById = new Map(entries.map((entry) => [entry.id, entry]));
const categoryById = new Map(categories.map((category) => [category.id, category]));

const fold = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const searchText = (entry) => {
  const category = categoryById.get(entry.category);
  return fold([
    entry.name,
    ...(entry.aliases ?? []),
    entry.summary,
    category?.label,
    category?.question,
  ].join(' '));
};

export function searchEntries(query, list = entries) {
  const tokens = fold(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return list.slice();
  return list.filter((entry) => tokens.every((token) => searchText(entry).includes(token)));
}

export function relatedEntries(entry) {
  return (entry.related ?? [])
    .map((value) => entryById.get(typeof value === 'string' ? value : value?.id))
    .filter(Boolean);
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ESCAPES[character]);

const chartHref = (id) => `#chart-${encodeURIComponent(id)}`;

function datasetMarkup(entry) {
  const columns = entry.columns ?? [];
  const rows = entry.rows ?? [];
  const head = columns.map((column) => `<th scope="col">${esc(column)}</th>`).join('');
  const body = rows
    .map((row) => {
      const cells = columns
        .map((column, index) => {
          const value = Array.isArray(row) ? row[index] : row?.[column];
          return index === 0
            ? `<th scope="row">${esc(value)}</th>`
            : `<td>${esc(value)}</td>`;
        })
        .join('');
      return `<tr>${cells}</tr>`;
    })
    .join('');

  return `<details class="dataset">
    <summary>Exact dataset (${rows.length} rows &times; ${columns.length} columns)</summary>
    <div class="table-wrap">
      <table>
        <caption>${esc(entry.name)}: the exact values behind the illustration.</caption>
        <thead><tr>${head}</tr></thead>
        <tbody>${body}</tbody>
      </table>
    </div>
  </details>`;
}

function relatedMarkup(entry) {
  const related = relatedEntries(entry);
  if (!related.length) return '';

  const items = related
    .map((item) => {
      const category = categoryById.get(item.category);
      const label = category ? ` <span class="related-category">${esc(category.label)}</span>` : '';
      return `<li><a href="${chartHref(item.id)}">${esc(item.name)}</a>${label}</li>`;
    })
    .join('');

  return `<nav class="related" aria-label="Related charts">
    <h3>Related charts</h3>
    <ul>${items}</ul>
  </nav>`;
}

function entryMarkup(entry) {
  const category = categoryById.get(entry.category);
  const rules = [
    ['When to use', entry.use],
    ['Avoid when', entry.avoid],
    ['Encoding', entry.encoding],
  ]
    .filter(([, text]) => text)
    .map(([term, text]) => `<dt>${term}</dt><dd>${esc(text)}</dd>`)
    .join('');

  const categoryLine = category
    ? `${esc(category.label)}${category.question ? ` — ${esc(category.question)}` : ''}`
    : esc(entry.category);

  return `<div class="entry-heading">
      <h2 id="detail-title" tabindex="-1">${esc(entry.name)}</h2>
      <p class="entry-category">${categoryLine}</p>
    </div>
    <p class="entry-summary">${esc(entry.summary)}</p>
    <figure class="specimen" aria-labelledby="figure-title" aria-describedby="figure-description">
      <figcaption>
        <div class="figure-title" id="figure-title">${esc(entry.title)}</div>
        <div class="figure-subtitle">${esc(entry.subtitle)}</div>
      </figcaption>
      ${draw(entry)}
      <div class="figure-notes" id="figure-description"><p>${esc(entry.description)}</p>${entry.note ? `<p>${esc(entry.note)}</p>` : ''}</div>
    </figure>
    <div class="entry-rules"><dl>${rules}</dl></div>
    ${datasetMarkup(entry)}
    ${relatedMarkup(entry)}
    <footer class="entry-source">
      <p>Original illustration drawn from the exact dataset above. Part of the <a href="./style-guide.html">dataviz style guide</a>.</p>
    </footer>`;
}

const emptyMarkup = `<div class="empty-state">
    <h2 id="detail-title" tabindex="-1">Choose a chart</h2>
    <p>Browse the index or search by the question you need to answer.</p>
  </div>`;

function init() {
  const indexNav = document.getElementById('chart-index');
  const detail = document.getElementById('chart-detail');
  const search = document.getElementById('chart-search');
  const count = document.getElementById('chart-count');
  const empty = document.getElementById('chart-empty');
  const indexPanel = document.querySelector('.index-panel');
  const narrow = matchMedia('(width < 56rem)');
  if (!indexNav || !detail || !search || !indexPanel) return;

  const fragment = document.createDocumentFragment();

  for (const category of categories) {
    const groupEntries = entries.filter((entry) => entry.category === category.id);
    if (!groupEntries.length) continue;

    const group = document.createElement('section');
    group.className = 'index-group';
    group.dataset.category = category.id;

    const heading = document.createElement('h2');
    heading.textContent = category.label;

    const question = document.createElement('p');
    question.className = 'index-question';
    question.textContent = category.question;

    const list = document.createElement('ul');
    for (const entry of groupEntries) {
      const item = document.createElement('li');
      item.dataset.id = entry.id;

      const link = document.createElement('a');
      link.className = 'index-link';
      link.href = chartHref(entry.id);
      link.dataset.id = entry.id;
      link.textContent = entry.name;
      if (entry.aliases?.length) link.title = entry.aliases.join(', ');

      item.append(link);
      list.append(item);
    }

    group.append(heading, question, list);
    fragment.append(group);
  }

  indexNav.append(fragment);

  function applyFilter() {
    const matches = new Set(searchEntries(search.value).map((entry) => entry.id));
    let shown = 0;

    for (const group of indexNav.querySelectorAll('.index-group')) {
      let groupShown = 0;
      for (const item of group.querySelectorAll('li')) {
        const match = matches.has(item.dataset.id);
        item.hidden = !match;
        if (match) groupShown += 1;
      }
      group.hidden = groupShown === 0;
      shown += groupShown;
    }

    empty.hidden = shown > 0;
    empty.textContent = shown > 0 ? '' : `No charts match “${search.value.trim()}”.`;
    count.textContent = search.value.trim()
      ? `${shown} of ${entries.length} charts`
      : `${entries.length} chart${entries.length === 1 ? '' : 's'}`;
  }

  function setCurrent(id) {
    for (const link of indexNav.querySelectorAll('.index-link')) {
      if (link.dataset.id === id) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  function show(id, { focus = false } = {}) {
    const entry = id ? entryById.get(id) : undefined;

    if (entry) {
      detail.innerHTML = entryMarkup(entry);
      document.title = `${entry.name} · Dataviz Dictionary`;
    } else {
      detail.innerHTML = emptyMarkup;
      document.title = 'Dataviz Dictionary';
    }

    setCurrent(entry?.id ?? null);
    if (focus) {
      if (narrow.matches && entry) indexPanel.open = false;
      detail.querySelector('#detail-title')?.focus();
    }
  }

  function route({ focus = true, initial = false } = {}) {
    const hash = location.hash;
    if (hash.startsWith('#chart-')) show(hash.slice(7), { focus });
    else if (!hash || initial) {
      show(entries[0].id, { focus });
      document.title = 'Dataviz Dictionary';
    }
  }

  search.addEventListener('input', applyFilter);
  search.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && search.value) {
      search.value = '';
      applyFilter();
    }
  });
  search.form?.addEventListener('submit', (event) => {
    event.preventDefault();
    applyFilter();
  });

  window.addEventListener('hashchange', () => route());
  narrow.addEventListener('change', () => { indexPanel.open = !narrow.matches; });
  indexPanel.open = !narrow.matches;
  indexNav.addEventListener('click', (event) => {
    const link = event.target.closest('.index-link');
    if (link?.getAttribute('href') === location.hash && narrow.matches &&
        !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      show(link.dataset.id, { focus: true });
    }
  });
  applyFilter();
  route({ focus: false, initial: true });
  if (location.hash.startsWith('#chart-')) detail.scrollIntoView({ block: 'start' });
}

if (typeof document !== 'undefined') init();
