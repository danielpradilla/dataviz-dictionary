import test from 'node:test';
import assert from 'node:assert/strict';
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
