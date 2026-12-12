import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// The search bar counts the rows the store holds. A windowed table holds a few of millions,
// so that count is hidden there (0.6.12 showed "6 matches" where sqlite3 counted 632).
test('the search bar states no match count on a windowed table', () => {
  const source = readFileSync(new URL('../../src/shared/notion-database-sys/src/components/topBar/SearchBar.tsx', import.meta.url), 'utf8');
  assert.match(source, /liveWindowRegistry\.get\(databaseId\)/);
  assert.match(source, /s\.searchQuery && !windowed \? s\.getPagesForView\(viewId\)\.length : null/);
});
