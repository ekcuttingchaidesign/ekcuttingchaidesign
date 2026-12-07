// Draws assets/profile.svg: the profile as a Figma file, from the season's figures in git.
//   node scripts/build.mjs                 clone or fetch the repos in profile.config.json, then draw
//   node scripts/build.mjs --repos=<dir>   read repos already cloned under <dir>
//   node scripts/build.mjs --now=<iso>     draw it as it would be at that moment
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seasonOf } from './season.mjs';
import { render } from './render.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v = true] = a.replace(/^--/, '').split('='); return [k, v]; }));
const config = JSON.parse(readFileSync(path.join(root, 'profile.config.json'), 'utf8'));
const now = args.now ? new Date(args.now) : new Date();
const season = seasonOf({ root, config, reposDir: args.repos, now });
const svg = render({ root, config, season, now });
mkdirSync(path.join(root, 'assets'), { recursive: true });
writeFileSync(path.join(root, 'assets', 'profile.svg'), svg);
console.log(`${season.total} commits, ${season.active} days, ${season.repos.length} repos → assets/profile.svg (${(svg.length / 1024).toFixed(0)} KB)`);
