import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { categories, entries } from '../site/catalog.mjs';
import { draw } from '../site/charts.mjs';
import { searchEntries, relatedEntries } from '../site/dictionary.mjs';

const categoryIds = new Set(categories.map((category) => category.id));

test('example tables have a unique route and a value for every column', () => {
  const visited = new Set();
  for (const entry of entries) {
    assert.match(entry.id, /^[a-z0-9-]+$/);
    assert.ok(!visited.has(entry.id), `duplicate route: ${entry.id}`);
    visited.add(entry.id);
    assert.ok(categoryIds.has(entry.category), `${entry.id}: missing category`);
    for (const row of entry.rows) {
      assert.equal(row.length, entry.columns.length, `${entry.id}: misaligned data table`);
    }
  }
});

test('all examples render without non-finite chart coordinates', () => {
  for (const entry of entries) {
    const svg = draw(entry);
    assert.match(svg, /<svg\b[^>]+viewBox=/, entry.id);
    assert.doesNotMatch(svg, /\b(?:NaN|Infinity|undefined)\b/, entry.id);
  }
});

test('search matches name, alias, and category question', () => {
  const entry = entries[0];
  assert.ok(searchEntries(entry.name).includes(entry));

  const withAlias = entries.find((item) => item.aliases.length > 0);
  if (withAlias) assert.ok(searchEntries(withAlias.aliases[0]).includes(withAlias));

  const category = categories.find((item) => item.id === entry.category);
  assert.ok(searchEntries(category.question).includes(entry));
  assert.deepEqual(searchEntries('zzz-no-such-chart-zzz'), []);
});

test('related ids resolve to real entries', () => {
  for (const entry of entries) {
    assert.equal(relatedEntries(entry).length, entry.related.length, `${entry.id}: related ids`);
  }
});

test('every landing link opens a real chart and every group is represented', async () => {
  const html = await readFile(new URL('../site/index.html', import.meta.url), 'utf8');
  const ids = Array.from(html.matchAll(/href="\.\/dictionary\.html#chart-([a-z0-9-]+)"/g), ([, id]) => id);
  const groups = new Set(ids.map((id) => {
    const entry = entries.find((candidate) => candidate.id === id);
    assert.ok(entry, `landing link points to an unknown chart: ${id}`);
    return entry.category;
  }));
  assert.deepEqual([...groups].sort(), [...categoryIds].sort());
});

test('advanced entries are flagged and render', () => {
  for (const id of ['treemap-holdings', 'sunburst-holdings', 'marimekko-format-branch', 'sankey-transfers', 'upset-services', 'bump-rank', 'horizon-branches', 'ridgeline-hours', 'bullet-target']) {
    const entry = entries.find((candidate) => candidate.id === id);
    assert.ok(entry, `missing ${id}`);
    assert.equal(entry.level, 'advanced', id);
    assert.match(entry.note, /^Source: synthetic teaching data/, id);
  }
});
