import { readFile, writeFile, mkdir } from 'node:fs/promises';

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('No GITHUB_TOKEN: skipping fetch (cards will use sample or previously fetched data).');
  process.exit(0);
}
const { username } = JSON.parse(await readFile(new URL('config.json', import.meta.url)));

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(JSON.stringify(body.errors ?? body));
  return body.data.user;
}

const user = await gql(`query($login:String!){ user(login:$login){
  followers{totalCount} pullRequests{totalCount} issues{totalCount}
  contributionsCollection{ totalCommitContributions
    contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount contributionLevel weekday } } } }
}}`, { login: username });

let after = null, stars = 0, repos = 0;
const languages = {};
do {
  const { repositories: r } = await gql(`query($login:String!,$after:String){ user(login:$login){
    repositories(first:100, after:$after, ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC){
      totalCount pageInfo{hasNextPage endCursor}
      nodes{ stargazerCount languages(first:20){ edges{ size node{name color} } } } } } }`, { login: username, after });
  repos = r.totalCount;
  for (const n of r.nodes) {
    stars += n.stargazerCount;
    for (const { size, node } of n.languages.edges) {
      languages[node.name] ??= { name: node.name, color: node.color, size: 0 };
      languages[node.name].size += size;
    }
  }
  after = r.pageInfo.hasNextPage ? r.pageInfo.endCursor : null;
} while (after);

const c = user.contributionsCollection;
const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const data = {
  commits: c.totalCommitContributions,
  prs: user.pullRequests.totalCount,
  issues: user.issues.totalCount,
  stars, repos,
  followers: user.followers.totalCount,
  total: c.contributionCalendar.totalContributions,
  weeks: c.contributionCalendar.weeks.map(w => w.contributionDays.map(d =>
    ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel], weekday: d.weekday }))),
  languages: Object.values(languages).sort((a, b) => b.size - a.size),
};
await mkdir(new URL('data/', import.meta.url), { recursive: true });
await writeFile(new URL('data/github.json', import.meta.url), JSON.stringify(data));
console.log('Saved profile/data/github.json');
