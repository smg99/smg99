const fs = require('node:fs');

function cell(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\r?\n/g, ' ').replace(/\|/g, '&#124;').replace(/\[/g, '&#91;').replace(/\]/g, '&#93;')
    .replace(/`/g, '&#96;').replace(/\*/g, '&#42;').replace(/_/g, '&#95;').replace(/\\/g, '&#92;');
}

async function collect(github, owner) {
  const items = [];
  let total;
  for (let page = 1; ; page++) {
    const { data } = await github.rest.search.issuesAndPullRequests({
      q: `is:pr is:merged is:public author:${owner} -user:${owner}`,
      sort: 'created', order: 'asc', per_page: 100, page
    });
    if (data.incomplete_results || data.total_count > 1000) {
      throw new Error('Contribution search is incomplete; leaving published history unchanged.');
    }
    if (total !== undefined && total !== data.total_count) throw new Error('Search changed during pagination; retry the run.');
    total = data.total_count;
    items.push(...data.items);
    if (items.length >= total) break;
    if (!data.items.length) throw new Error('Contribution search ended early.');
  }
  const entries = new Map();
  for (const item of items) {
    const match = /^https:\/\/api\.github\.com\/repos\/([^/]+)\/([^/]+)$/.exec(item.repository_url);
    if (!match) throw new Error('Unexpected repository URL.');
    const { data: pr } = await github.rest.pulls.get({owner: match[1], repo: match[2], pull_number: item.number});
    if (!pr.merged_at || pr.user.login.toLowerCase() !== owner.toLowerCase() ||
        pr.base.repo.private || pr.base.repo.owner.login.toLowerCase() === owner.toLowerCase()) continue;
    const repo = pr.base.repo.full_name;
    const url = `https://github.com/${repo}/pull/${pr.number}`;
    entries.set(url, { repo, number: pr.number, title: pr.title, url, mergedAt: pr.merged_at });
  }
  return [...entries.values()].sort((a, b) => b.mergedAt.localeCompare(a.mergedAt) || a.url.localeCompare(b.url));
}

function table(entries) {
  return ['| Project | Merged contribution | Date (UTC) |', '| --- | --- | --- |',
    ...entries.map(pr => `| ${cell(pr.repo)} | [${cell(pr.title)} (#${pr.number})](${pr.url}) | ${pr.mergedAt.slice(0, 10)} |`)].join('\n');
}

function render(readme, entries) {
  const start = '<!-- RECENT_MERGES_START -->';
  const end = '<!-- RECENT_MERGES_END -->';
  if (readme.split(start).length !== 2 || readme.split(end).length !== 2 || readme.indexOf(start) > readme.indexOf(end)) {
    throw new Error('Expected exactly one ordered pair of recent-merge markers.');
  }
  const block = [start, entries.length ? table(entries.slice(0, 10)) : 'No public merged contributions found.',
    '', '[Full contribution history](CONTRIBUTIONS.md) · Updated daily from GitHub.', end].join('\n');
  return {
    readme: readme.slice(0, readme.indexOf(start)) + block + readme.slice(readme.indexOf(end) + end.length),
    archive: ['# Merged open source contributions', '',
      'Public pull requests authored by [smg99](https://github.com/smg99) and merged into external repositories. Listed by merge date; private and self-owned repositories are excluded.', '',
      `${entries.length} merged pull requests across ${new Set(entries.map(pr => pr.repo)).size} repositories.`, '',
      entries.length ? table(entries) : 'No public merged contributions found.', '',
      '[Back to profile](README.md)', ''].join('\n')
  };
}

module.exports = async ({ github, owner, directory = '.', fileSystem = fs }) => {
  const readme = fileSystem.readFileSync(`${directory}/README.md`, 'utf8');
  const entries = await collect(github, owner);
  // Render and validate everything before touching either output file.
  const output = render(readme, entries);
  fileSystem.writeFileSync(`${directory}/README.md`, output.readme);
  fileSystem.writeFileSync(`${directory}/CONTRIBUTIONS.md`, output.archive);
  return entries;
};
module.exports.collect = collect;
module.exports.render = render;
