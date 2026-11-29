const { test } = require('node:test');
const assert = require('node:assert/strict');
const update = require('../scripts/update-contributions.cjs');
const readme = 'Intro\n<!-- RECENT_MERGES_START -->\nold\n<!-- RECENT_MERGES_END -->\nFooter';
function pr(number, overrides = {}) {
  return { number, title: `Fix ${number}`, merged_at: `2026-11-${String(number % 28 + 1).padStart(2, '0')}T00:00:00Z`,
    user: { login: 'smg99' }, base: { repo: { full_name: 'upstream/project', private: false, owner: { login: 'upstream' } } }, ...overrides };
}
function client(prs, incomplete = false) {
  const pages = [];
  return { pages, rest: {
    search: { issuesAndPullRequests: async ({ page, q }) => {
      assert.match(q, /is:public.*author:smg99.*-user:smg99/);
      pages.push(page);
      return { data: { total_count: prs.length, incomplete_results: incomplete,
        items: prs.slice((page - 1) * 100, page * 100).map(p => ({ number: p.number, repository_url: 'https://api.github.com/repos/upstream/project' })) } };
    } },
    pulls: { get: async ({ pull_number }) => ({ data: prs.find(p => p.number === pull_number) }) }
  } };
}
test('paginates, verifies merges, and orders by actual merge date', async () => {
  const github = client(Array.from({ length: 101 }, (_, i) => pr(i + 1)));
  const entries = await update.collect(github, 'smg99');
  assert.deepEqual(github.pages, [1, 2]);
  assert.equal(entries.length, 101);
  assert.ok(entries.every((entry, i) => i === 0 || entries[i - 1].mergedAt >= entry.mergedAt));
});
test('excludes unmerged, private, self-owned, and other-author PRs', async () => {
  const entries = await update.collect(client([pr(1), pr(2, { merged_at: null }),
    pr(3, { user: { login: 'other' } }),
    pr(4, { base: { repo: { private: true, owner: { login: 'upstream' } } } }),
    pr(5, { base: { repo: { private: false, owner: { login: 'SMG99' } } } })]), 'smg99');
  assert.deepEqual(entries.map(p => p.number), [1]);
});
test('keeps ten recent entries, all archive entries, and escapes PR titles', async () => {
  const entries = await update.collect(client(Array.from({ length: 12 }, (_, i) => pr(i + 1, { title: '<img> | [bad]\n*text*' }))), 'smg99');
  const output = update.render(readme, entries);
  assert.equal((output.readme.match(/\/pull\//g) || []).length, 10);
  assert.equal((output.archive.match(/\/pull\//g) || []).length, 12);
  assert.ok(output.readme.startsWith('Intro\n'));
  assert.ok(output.readme.endsWith('\nFooter'));
  assert.ok(output.readme.includes('&lt;img&gt; &#124; &#91;bad&#93; &#42;text&#42;'));
  assert.deepEqual(update.render(output.readme, entries), output);
});
test('API failure or incomplete search cannot erase published history', async () => {
  let writes = 0;
  const fileSystem = { readFileSync: () => readme, writeFileSync: () => writes++ };
  await assert.rejects(update({ github: client([pr(1)], true), owner: 'smg99', fileSystem }), /incomplete/);
  assert.equal(writes, 0);
  await assert.rejects(update({ github: { rest: { search: { issuesAndPullRequests: async () => { throw Error('API unavailable'); } } } }, owner: 'smg99', fileSystem }), /API unavailable/);
  assert.equal(writes, 0);
});
test('missing or duplicate markers fail before writes', () => {
  assert.throws(() => update.render('no markers', []), /markers/);
  assert.throws(() => update.render(readme + '<!-- RECENT_MERGES_START -->', []), /markers/);
});
