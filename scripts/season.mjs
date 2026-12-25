// The season's figures, read out of git. Every branch counts (`--all`), and so does every author:
// GitHub's own graph only counts commits you authored on the default branch, which here is a
// quarter of the work.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const IST = 5.5 * 3600e3;
export const istDay = d => new Date(new Date(d).getTime() + IST).toISOString().slice(0, 10);
const git = (dir, a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });

function repoDir(root, config, name, reposDir) {
  if (reposDir) {
    const d = [path.join(reposDir, name), path.join(reposDir, name.toLowerCase())].find(existsSync);
    if (d) return d;
  }
  const d = path.join(root, '.cache', name);
  try {
    if (!existsSync(d)) {
      mkdirSync(path.join(root, '.cache'), { recursive: true });
      // A private repo needs a token that can read it; public ones clone with none.
      const token = process.env.PROFILE_TOKEN;
      const url = `https://${token ? `x-access-token:${token}@` : ''}github.com/${config.username}/${name}.git`;
      execFileSync('git', ['clone', '-q', '--filter=blob:none', '--no-checkout', url, d], { stdio: ['ignore', 'ignore', 'ignore'] });
    } else {
      execFileSync('git', ['-C', d, 'fetch', '-q', '--all', '--prune'], { stdio: ['ignore', 'ignore', 'ignore'] });
    }
    return d;
  } catch {
    return null;
  }
}

function repoOf(dir, r, config) {
  const Y = config.season, since = `${Y}-01-01T00:00:00+05:30`, until = `${Y}-12-31T23:59:59+05:30`;
  const lines = git(dir, ['log', '--all', `--since=${since}`, `--until=${until}`, '--format=%aI%x09%s']).trim().split('\n').filter(Boolean);
  const perDay = {};
  let merges = 0, night = 0;
  for (const l of lines) {
    const [iso, subject = ''] = l.split('\t');
    const ist = new Date(new Date(iso).getTime() + IST).toISOString();
    const day = ist.slice(0, 10);
    perDay[day] = (perDay[day] || 0) + 1;
    if (/^Merge pull request/.test(subject)) merges++;
    if (+ist.slice(11, 13) < 5) night++;
  }
  const files = {};
  for (const f of git(dir, ['log', '--all', `--since=${since}`, `--until=${until}`, '--format=', '--name-only']).split('\n')) if (f) files[f] = (files[f] || 0) + 1;
  const topFile = Object.entries(files).sort((a, b) => b[1] - a[1])[0] || null;
  return { name: r.name, label: r.label, commits: lines.length, perDay, merges, night, topFile };
}

export function seasonOf({ root, config, reposDir, now }) {
  const savedAt = path.join(root, 'data', 'season.json');
  const saved = existsSync(savedAt) ? JSON.parse(readFileSync(savedAt, 'utf8')) : null;
  const kept = name => (saved?.season === config.season ? saved.repos.find(r => r.name === name) : null);
  const repos = [];
  for (const r of config.repos) {
    const dir = repoDir(root, config, r.name, reposDir);
    // A repo that could not be read this time (private, no token, GitHub down) keeps what it had.
    const got = dir ? repoOf(dir, r, config) : kept(r.name);
    if (!dir) console.warn(`Could not read ${r.name}; ${got ? 'kept its last figures' : 'left it out'}.`);
    if (got && got.commits > 0) repos.push(got);
  }
  mkdirSync(path.dirname(savedAt), { recursive: true });
  writeFileSync(savedAt, JSON.stringify({ season: config.season, repos }) + '\n');
  return tally(repos, config, now);
}

// The season as an easing: its running total from 1 January to today (cricket's "worm"), scaled to
// 0..1 both ways, and the CSS cubic-bezier that fits it closest.
export function easingOf(perDay, year, now) {
  const from = Date.UTC(year, 0, 1), end = Math.min(Date.parse(istDay(now)), Date.UTC(year, 11, 31));
  const n = Math.max(1, Math.round((end - from) / 86400e3) + 1);
  let sum = 0;
  const pts = [[0, 0]];
  for (let i = 0; i < n; i++) pts.push([(i + 1) / n, sum += perDay[new Date(from + i * 86400e3).toISOString().slice(0, 10)] || 0]);
  if (!sum) return { worm: [[0, 0], [1, 1]], bezier: [0, 0, 1, 1] };
  for (const p of pts) p[1] /= sum;
  const at = (a, b, t) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
  const miss = ([x1, y1, x2, y2]) => pts.reduce((e, [x, y]) => {
    let lo = 0, hi = 1;
    for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (at(x1, x2, m) < x) lo = m; else hi = m; }
    return e + (at(y1, y2, lo) - y) ** 2;
  }, 0);
  // Nudge one handle at a time while it helps, in smaller and smaller steps. CSS wants x in 0..1.
  let best = [.4, .4, .6, .6], err = miss(best);
  for (const step of [.2, .1, .05, .02, .01]) for (let moved = true; moved;) {
    moved = false;
    for (let i = 0; i < 4; i++) for (const by of [-step, step]) {
      const next = best.with(i, +Math.min(1, Math.max(0, best[i] + by)).toFixed(2)), e = miss(next);
      if (e < err - 1e-9) { best = next; err = e; moved = true; }
    }
  }
  return { worm: pts.filter((_, i) => i % 6 === 0 || i === n), bezier: best };
}

export function tally(list, config, now) {
  const repos = list.map(r => {
    const days = Object.keys(r.perDay).sort(), last = days.at(-1);
    const quiet = (now - new Date(`${last}T23:59:59+05:30`)) / 86400e3;
    return { ...r, days, last, out: quiet > config.outAfterDays };
  }).sort((a, b) => b.commits - a.commits);
  const perDay = {};
  for (const r of repos) for (const [d, c] of Object.entries(r.perDay)) perDay[d] = (perDay[d] || 0) + c;
  const days = Object.keys(perDay).sort();
  let streak = { len: 0 }, run = 0, start = null;
  days.forEach((d, i) => {
    const gap = i ? Math.round((new Date(d) - new Date(days[i - 1])) / 86400e3) : 99;
    if (gap === 1) run++; else { run = 1; start = d; }
    if (run > streak.len) streak = { len: run, from: start, to: d };
  });
  const best = days.reduce((a, d) => (perDay[d] > (perDay[a] ?? -1) ? d : a), days[0]);
  const sum = k => repos.reduce((a, r) => a + r[k], 0);
  const total = sum('commits');
  const quietFor = days.length ? (now - new Date(`${days.at(-1)}T23:59:59+05:30`)) / 86400e3 : Infinity;
  return {
    repos, perDay, days, total, active: days.length, streak,
    best: { date: best, commits: perDay[best] || 0 }, night: sum('night'), merges: sum('merges'), notOut: quietFor <= 7,
    easing: easingOf(perDay, config.season, now),
  };
}
