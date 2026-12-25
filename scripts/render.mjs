// The profile, drawn as a Figma file: layers are repos, the design panel holds the season and the
// career (as version history), and the canvas has the hero, the game's cover, the activity map,
// the season as an easing curve and the stat tiles. One SVG, no script: every move is CSS, so it plays inside an <img> on GitHub.
import { readFileSync } from 'node:fs';
import path from 'node:path';

const C = { bg: '#1E1E1E', panel: '#2C2C2C', line: '#3D3D3D', input: '#383838', t1: '#FFFFFF', t2: '#B3B3B3', t3: '#7A7A7A', blue: '#0D99FF', claude: '#D97757', orange: '#ED7044', cream: '#F5EFE6', navy: '#152B3C', card: '#141414', cardLine: '#2E2E2E', purple: '#B58CFF' };
const GREEN = ['#242424', '#0E4429', '#006D32', '#26A641', '#39D353'];
const W = 880, H = 1180;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const r = n => +(+n).toFixed(2);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fmt = n => Number(n).toLocaleString('en-US');
const dayLabel = (iso, dow) => { const d = new Date(`${iso}T00:00:00Z`); return `${dow ? DOW[d.getUTCDay()] + ' ' : ''}${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };

export function render({ root, config, season, now }) {
  const M = JSON.parse(readFileSync(path.join(root, 'fonts', 'metrics.json'), 'utf8'));
  const uri = (f, mime) => `data:${mime};base64,${readFileSync(path.join(root, f)).toString('base64')}`;
  const defs = [];
  let n = 0; const id = p => `${p}${++n}`;
  const met = (f, w) => M[f][w] || M[f][400];
  const tw = (s, size, f = 'inter', w = 400, ls = 0) => [...s].reduce((a, ch) => a + ((met(f, w).adv[ch] ?? .6) + ls / 100) * size, 0);
  const cls = (f, w) => (f === 'jaro' ? 'j' : (f === 'mono' ? 'm' : 'i') + w / 100);
  const baseOf = (y, size, f, w, lh) => { const m = met(f, w); return y + (lh ? (lh - (m.asc + m.desc) * size) / 2 : 0) + m.asc * size; };
  const sty = o => { const s = []; if (o.d != null) s.push(`--d:${r(o.d)}s`); if (o.style) s.push(o.style); return s.length ? ` style="${s.join(';')}"` : ''; };
  const A = (k, d, inner) => `<g class="a ${k}" style="--d:${r(d)}s">${inner}</g>`;
  const at = (x, y, inner) => `<g transform="translate(${r(x)},${r(y)})">${inner}</g>`;

  // Text. y is the top of the line, as Figma has it. Arrows are drawn: the font subset has none.
  function T(str, x, y, size, fill, o = {}) {
    const f = o.f || 'inter', w = o.w || 400, base = baseOf(y, size, f, w, o.lh);
    const ls = o.ls ? ` letter-spacing="${r(o.ls / 100 * size)}"` : '';
    const attrs = `font-size="${size}" fill="${fill}"${ls}`;
    if (!/[→↗]/.test(str)) {
      const anc = o.anchor ? ` text-anchor="${o.anchor}"` : '';
      return `<text x="${r(x)}" y="${r(base)}" class="${cls(f, w)}${o.a ? ` a ${o.a}` : ''}" ${attrs}${anc}${sty(o)}>${esc(str)}</text>`;
    }
    const parts = str.split(/([→↗])/).filter(Boolean);
    const wOf = p => (p === '→' ? size : p === '↗' ? size * .72 : tw(p, size, f, w, o.ls || 0));
    const total = parts.reduce((a, p) => a + wOf(p), 0);
    let cx = o.anchor === 'end' ? x - total : o.anchor === 'middle' ? x - total / 2 : x, s = '';
    const pen = `stroke="${fill}" stroke-width="${r(Math.max(1, size * (w >= 600 ? .11 : .09)))}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
    for (const p of parts) {
      if (p === '→') { const m = base - size * .36, a = cx + size * .14, b = cx + size * .86, h = size * .26; s += `<path d="M${r(a)} ${r(m)}H${r(b)}M${r(b - h)} ${r(m - h)}L${r(b)} ${r(m)}L${r(b - h)} ${r(m + h)}" ${pen}/>`; }
      else if (p === '↗') { const a = cx + size * .14, b = cx + size * .6, t = base - size * .62, bt = base - size * .16; s += `<path d="M${r(a)} ${r(bt)}L${r(b)} ${r(t)}M${r(a + size * .1)} ${r(t)}H${r(b)}V${r(bt - size * .1)}" ${pen}/>`; }
      else s += `<text x="${r(cx)}" y="${r(base)}" class="${cls(f, w)}" ${attrs}>${esc(p)}</text>`;
      cx += wOf(p);
    }
    return `<g${o.a ? ` class="a ${o.a}"` : ''}${sty(o)}>${s}</g>`;
  }

  // A number that rolls into place, digit by digit. At rest (and with motion off) it is the number.
  function OD(str, x, y, size, fill, o = {}) {
    const f = o.f || 'inter', w = o.w || 400, m = met(f, w), ls = (o.ls || 0) / 100;
    const base = baseOf(y, size, f, w), step = r(size * 1.15);
    const dw = Math.max(...[...'0123456789'].map(ch => m.adv[ch]));
    const cells = [...String(str)].map(ch => ({ ch, w: ((/\d/.test(ch) ? dw : m.adv[ch] ?? .3) + ls) * size }));
    const total = cells.reduce((a, c) => a + c.w, 0);
    let cx = o.anchor === 'end' ? x - total : o.anchor === 'middle' ? x - total / 2 : x;
    const cid = id('o');
    defs.push(`<clipPath id="${cid}"><rect x="${r(cx - 2)}" y="${r(base - size * .9)}" width="${r(total + 4)}" height="${r(size * 1.1)}"/></clipPath>`);
    const count = cells.filter(c => /\d/.test(c.ch)).length;
    let s = '', k = 0;
    for (const c of cells) {
      if (/\d/.test(c.ch)) {
        const d = +c.ch, mid = r(cx + c.w / 2);
        const strip = [...Array(7)].map((_, i) => `<tspan x="${mid}" ${i ? `dy="${step}"` : `y="${r(base)}"`}>${(d + 5 + i) % 10}</tspan>`).join('');
        s += `<g class="a od" style="--d:${r((o.d || 0) + (count - 1 - k) * .08)}s;--t:${r(1 + k * .14)}s;transform:translateY(${r(-5 * step)}px)"><text class="${cls(f, w)}" font-size="${size}" fill="${fill}" text-anchor="middle">${strip}</text></g>`;
        k++;
      } else s += `<text x="${r(cx)}" y="${r(base)}" class="${cls(f, w)}" font-size="${size}" fill="${fill}">${esc(c.ch)}</text>`;
      cx += c.w;
    }
    return `<g class="a fade" style="--d:${r(o.d || 0)}s" clip-path="url(#${cid})">${s}</g>`;
  }

  const rect = (x, y, w, h, rx, fill, extra = '') => `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}"${rx ? ` rx="${rx}"` : ''} fill="${fill}" ${extra}/>`;
  const card = (w, h, rx, fill = C.card, line = C.cardLine) => `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${rx - .5}" fill="${fill}" stroke="${line}"/>`;
  const frameIcon = (x, y, c) => at(x, y, `<path d="M3.5 1v10M8.5 1v10M1 3.5h10M1 8.5h10" stroke="${c}" fill="none"/>`);
  const me = (cx, cy, rad, ring) => { const cid = id('c'); defs.push(`<clipPath id="${cid}"><circle cx="${cx}" cy="${cy}" r="${rad}"/></clipPath>`);
    return `<g clip-path="url(#${cid})"><use href="#me" transform="translate(${r(cx - rad)},${r(cy - rad)}) scale(${r(rad * 2 / 144)})"/></g>${ring ? `<circle cx="${cx}" cy="${cy}" r="${rad - .75}" fill="none" ${ring}/>` : ''}`; };
  const letter = (cx, cy, rad, fill, ch, ring) => `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${fill}"${ring ? ` stroke="${ring}" stroke-width="2.5"` : ''}/>${T(ch, cx, cy - (rad > 12 ? 7.5 : 7), rad > 12 ? 12 : 11, '#FFFFFF', { w: 600, anchor: 'middle' })}`;
  const name = config.name, partner = config.partner.name, year = config.season;
  const out = [];

  // ── Left panel: the file, and the repos as its layers ────────────────────
  {
    const p = [`<rect x=".5" y=".5" width="207" height="635" rx="12.5" fill="${C.panel}" stroke="${C.line}" filter="url(#sh)"/>`];
    p.push(at(14, 19, `<rect x="1" y="1" width="6" height="6" rx="1.5" fill="${C.orange}"/><rect x="9" y="1" width="6" height="6" rx="1.5" fill="${C.t2}"/><rect x="1" y="9" width="6" height="6" rx="1.5" fill="${C.t2}"/><rect x="9" y="9" width="6" height="6" rx="1.5" fill="${C.t2}"/>`));
    p.push(T(`Season ${year}`, 40, 11, 13, C.t1, { w: 600 }), T(config.username, 40, 29, 11, C.t3));
    p.push(at(180, 20, `<rect x="1.5" y="2.5" width="11" height="9" rx="2" stroke="${C.t3}" fill="none"/><path d="M5.5 2.5v9" stroke="${C.t3}"/>`));
    p.push(rect(0, 54, 208, 1, 0, C.line), T('File', 14, 66, 12, C.t1, { w: 600 }), T('Assets', 50, 66, 12, C.t3, { w: 500 }));
    p.push(at(182, 68, `<circle cx="5" cy="5" r="3.5" stroke="${C.t3}" fill="none"/><path d="M8 8l3 3" stroke="${C.t3}"/>`), rect(0, 92, 208, 1, 0, C.line));
    const first = (config.career.at(-1)?.years || '').slice(0, 4);
    p.push(A('up', .55, T('Pages', 14, 104, 11, C.t2, { w: 600 }) + T('+', 184, 100, 15, C.t3) + rect(8, 126, 192, 28, 5, '#3A3A3A')
      + at(16, 134, `<path d="M2.5 6.5l2.5 2.5 4.5-5.5" stroke="#FFFFFF" stroke-width="1.3" fill="none"/>`) + T(`Season ${year}`, 36, 133, 12, C.t1, { w: 500 })
      + T(`Career ${first}–${String(year).slice(2)}`, 36, 161, 12, C.t2)));
    p.push(rect(0, 190, 208, 1, 0, C.line), A('up', .7, T('Layers', 14, 202, 11, C.t2, { w: 600 }) + T('commits', 194, 203, 10, C.t3, { f: 'mono', anchor: 'end' })));
    const top = season.repos[0], rows = [];
    if (top) {
      rows.push({ n: top.label, v: top.commits, c: C.t1, w: 600, hi: true });
      if (top.merges) rows.push({ n: `${fmt(top.merges)} PRs merged`, lvl: 1 });
      if (top.topFile) rows.push({ n: `${path.basename(top.topFile[0])}, edited ${fmt(top.topFile[1])}×`, lvl: 1 });
      for (const q of season.repos.slice(1, 1 + 6 - rows.length)) rows.push({ n: q.label, v: q.commits, c: q.out ? C.t3 : C.t1, w: q.out ? 400 : 500 });
    }
    rows.forEach((q, i) => { const y = 224 + i * 28, d = .8 + i * .08, lvl = q.lvl || 0, c = q.c || C.t2;
      p.push(A('inL', d, (q.hi ? rect(8, y, 192, 28, 5, C.blue, 'fill-opacity=".24"') : '') + frameIcon(16 + lvl * 18, y + 8, lvl ? C.t3 : c)
        + T(q.n, 36 + lvl * 18, y + 7, lvl ? 11 : 12, c, { w: q.w || 400 })) + (q.v != null ? OD(fmt(q.v), 192, y + 8, 11, c, { f: 'mono', w: 500, anchor: 'end', d: d + .1 }) : '')); });
    p.push(rect(0, 404, 208, 1, 0, C.line), A('up', 1.3, T('Libraries', 14, 416, 11, C.t2, { w: 600 })));
    config.libraries.slice(0, 4).forEach(([l, c], i) => { const y = 440 + i * 26; p.push(A('inL', 1.38 + i * .07, rect(16, y + 3, 10, 10, 2.5, c) + T(l, 36, y, 12, C.t2))); });
    p.push(rect(0, 556, 208, 1, 0, C.line), A('up', 1.6, T('TOTAL COMMITS', 14, 570, 9, C.t3, { f: 'mono', ls: 8 }) + T(`${season.repos.length} repos`, 194, 600, 10, C.t3, { f: 'mono', anchor: 'end' })));
    p.push(OD(fmt(season.total), 14, 584, 30, C.t1, { w: 700, ls: -2, d: 1.7 }));
    out.push(at(12, 12, A('fromL', .1, p.join(''))));
  }

  // ── Right panel: the season as properties, the career as version history ──
  {
    const p = [`<rect x=".5" y=".5" width="219" height="635" rx="12.5" fill="${C.panel}" stroke="${C.line}" filter="url(#sh)"/>`];
    p.push(me(26, 27, 12, `stroke="${C.blue}" stroke-width="1.5"`), letter(49, 27, 12, C.claude, partner[0], C.panel));
    p.push(at(128, 21, `<path d="M3 1.5l7 4.5-7 4.5z" stroke="${C.t2}" fill="none" stroke-linejoin="round"/>`), rect(152, 14, 54, 26, 6, C.blue), T('Share', 179, 20, 11, '#FFFFFF', { w: 600, anchor: 'middle' }));
    p.push(rect(0, 54, 220, 1, 0, C.line), T('Design', 14, 66, 12, C.t1, { w: 600 }), T('Prototype', 66, 66, 12, C.t3, { w: 500 }), T('100%', 206, 67, 11, C.t2, { anchor: 'end' }), rect(0, 92, 220, 1, 0, C.line));
    p.push(frameIcon(14, 106, '#FFFFFF'), T(name, 34, 103, 12, C.t1, { w: 600 }), T('Frame', 206, 104, 11, C.t3, { anchor: 'end' }), rect(0, 130, 220, 1, 0, C.line));
    p.push(A('up', .65, T(`Season ${year}`, 14, 142, 11, C.t1, { w: 600 })));
    [['C', season.total, 'commits'], ['D', season.active, 'active days'], ['PR', season.merges, 'PRs merged'], ['R', season.repos.length, 'repos']].forEach(([k, v, cap], i) => {
      const x = 14 + (i % 2) * 100, y = 164 + Math.floor(i / 2) * 52, d = .75 + i * .08;
      p.push(A('pop', d, rect(x, y, 92, 28, 5, C.input) + T(k, x + 8, y + 7, 11, C.t3) + T(cap, x + 1, y + 32, 10, C.t3)), OD(fmt(v), x + 30, y + 7, 11, C.t1, { w: 500, d: d + .15 })); });
    p.push(rect(0, 274, 220, 1, 0, C.line), A('up', 1.15, T('Version history', 14, 286, 11, C.t1, { w: 600 }) + T('career', 206, 287, 10, C.t3, { f: 'mono', anchor: 'end' })));
    p.push(`<rect class="a growY" style="--d:1.3s" x="18" y="316" width="1" height="208" fill="#4A4A4A"/>`);
    const dot = (y, on, small) => { const s = small ? 2.5 : 4.5; return on
      ? `<circle class="ping" cx="18.5" cy="${y + s}" r="${s}" fill="${C.blue}"/><circle cx="18.5" cy="${y + s}" r="${s}" fill="${C.blue}"/>`
      : `<circle cx="18.5" cy="${y + s}" r="${s - .75}" fill="${C.panel}" stroke="#8C8C8C" stroke-width="1.5"/>`; };
    let y = 308;
    config.career.slice(0, 4).forEach((v, i) => { const on = i === 0, d = 1.3 + i * .2;
      p.push(A('pop', d, dot(y + 3, on)), A('inR', d + .05, T(v.company, 34, y, 12, C.t1, { w: 600 }) + T(v.years, 206, y + 2, 10, on ? C.blue : C.t2, { f: 'mono', anchor: 'end' })
        + T(v.role, 34, y + 17, 11, C.t2) + (v.note ? T(v.note, 34, y + 33, 10, C.t3) : '')));
      y += v.note ? 60 : 44; });
    if (config.before) p.push(A('pop', 2.15, dot(520, false, true)), A('inR', 2.2, T(config.before, 34, 516, 10, C.t3)));
    p.push(rect(0, 544, 220, 1, 0, C.line), A('up', 2.3, T('Export', 14, 556, 11, C.t1, { w: 600 }) + T('find me', 206, 557, 10, C.t3, { f: 'mono', anchor: 'end' })));
    config.links.slice(0, 4).forEach((l, i) => { const x = 14 + (i % 2) * 100, yy = 578 + Math.floor(i / 2) * 28;
      p.push(A('pop', 2.4 + i * .07, `<rect x="${x + .5}" y="${yy + .5}" width="91" height="21" rx="4.5" fill="none" stroke="#4F4F4F"/>` + T(`${l} ↗`, x + 46, yy + 4, 11, C.t2, { w: 500, anchor: 'middle' }))); });
    out.push(at(648, 12, A('fromR', .2, p.join(''))));
  }

  // ── Hero: the selected frame ─────────────────────────────────────────────
  {
    defs.push(`<clipPath id="heroc"><rect width="388" height="250" rx="12"/></clipPath>`);
    const p = [`<g class="a sel" style="--d:.83s"><rect width="388" height="250" rx="12" fill="${C.card}"/></g>`];
    p.push(`<g clip-path="url(#heroc)">${A('fade', 1.7, `<circle class="breathe" cx="360" cy="0" r="210" fill="url(#glow)"/>`)}</g>`);
    p.push(A('pop', 1.75, me(58, 60, 34, 'stroke="#FFFFFF" stroke-opacity=".18" stroke-width="1.5"')));
    p.push(T('Hey, I’m', 108, 31, 12, C.t2, { a: 'up', d: 1.85 }));
    let cx = 106; const nb = baseOf(44, 40, 'inter', 700);
    for (const [i, ch] of [...name].entries()) { p.push(`<text class="i7 a rise" style="--d:${r(1.9 + i * .045)}s" x="${r(cx)}" y="${r(nb)}" font-size="40" fill="${C.cream}">${esc(ch)}</text>`); cx += (met('inter', 700).adv[ch] - .035) * 40; }
    const role = config.role.toUpperCase(), rw = tw(role, 9.5, 'mono', 500, 7);
    p.push(A('fade', 2.3, T(role, 24, 118, 9.5, C.orange, { f: 'mono', w: 500, ls: 7 })), `<rect class="a type" style="--d:2.3s;transform:scaleX(0)" x="23" y="116" width="${r(rw + 4)}" height="15" fill="${C.card}"/>`);
    p.push(`<g class="a caret" style="--d:2.3s;--w:${r(-rw - 2)}px"><rect class="blink" x="${r(26 + rw)}" y="119" width="5" height="10" fill="${C.orange}"/></g>`);
    config.bio.forEach((l, i) => p.push(T(l, 24, 138 + i * 20, 13, C.t2, { lh: 20, a: 'up', d: 2.75 + i * .09 })));
    const sw = tw(config.status, 10.5, 'inter', 500) + 36;
    p.push(A('pop', 3.05, `<rect x="24.5" y="200.5" width="${r(sw - 1)}" height="23" rx="11.5" fill="#1F1F1F" stroke="#383838"/><circle class="ping" cx="37" cy="212" r="3" fill="#39D353"/><circle cx="37" cy="212" r="3" fill="#39D353"/>` + T(config.status, 46, 206, 10.5, '#D6D6D6', { w: 500 })));
    out.push(T('Hero', 240, 27, 11, C.blue, { a: 'fade', d: 1.55 }), at(240, 44, p.join('')));
    out.push(at(240, 44, `<g class="a sel" style="--d:.83s"><rect width="388" height="250" fill="none" stroke="${C.blue}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></g>`));
    out.push(A('fade', 1.6, [[240, 44], [628, 44], [240, 294], [628, 294]].map(([x, y]) => `<rect x="${x - 3}" y="${y - 3}" width="6" height="6" fill="#FFFFFF" stroke="${C.blue}"/>`).join('')));
    out.push(A('pop', 1.68, rect(403, 300, 62, 16, 3, C.blue) + T('388 × 250', 434, 302, 10, '#FFFFFF', { w: 500, anchor: 'middle' })));
  }

  // ── The game: its own cover as a prototype frame, and where PLAY goes ─────
  {
    const g = config.game;
    defs.push(`<clipPath id="phc"><rect width="170" height="298" rx="18"/></clipPath>`, `<clipPath id="facec"><rect x="14" y="257" width="142" height="23" rx="7"/></clipPath>`);
    out.push(A('fade', 1.5, rect(240, 322, 58, 17, 4, C.blue) + T('Flow 1', 247, 324, 10, '#FFFFFF', { w: 600 }) + at(285, 327, `<path d="M1.5 1l5 3-5 3z" fill="#FFFFFF"/>`) + T('Cover', 304, 324, 11, C.t2) + T('About', 426, 324, 11, C.t2)));
    const chev = x => `<path d="M${x} 257h9l8 11.5-8 11.5h-9l8-11.5z" fill="#E9582B" fill-opacity=".2"/>`;
    const phone = `<g clip-path="url(#phc)"><rect width="170" height="298" fill="${C.navy}"/><g class="kb"><image href="${uri('img/poster.jpg', 'image/jpeg')}" x="0" y="-2" width="170" height="302.4" preserveAspectRatio="xMidYMid slice"/></g><rect y="170" width="170" height="128" fill="url(#fade)"/></g>`
      + `<rect x=".5" y=".5" width="169" height="297" rx="17.5" fill="none" stroke="#3F3F3F"/>`
      + A('drop', 1.95, `<image href="${uri('img/logo.webp', 'image/webp')}" x="16" y="12" width="138" height="50.2"/>`)
      + A('pop', 2.2, `<rect x="12" y="259" width="146" height="28" rx="9" fill="#E9582B"/><g class="press"><rect x="12" y="255" width="146" height="28" rx="9" fill="url(#rim)"/><rect x="14" y="257" width="142" height="23" rx="7" fill="url(#face)"/>`
        + `<g clip-path="url(#facec)"><g class="chev">${chev(-30)}${chev(-14)}</g></g>` + T('PLAY', 85.7, 260, 14, C.navy, { f: 'jaro', ls: 10, anchor: 'middle' }) + `</g>`);
    out.push(at(240, 344, A('up2', 1.3, phone)));
    const about = card(202, 226, 12) + T('NOW SHIPPING', 16, 16, 9, C.orange, { f: 'mono', w: 500, ls: 8, a: 'up', d: 1.75 }) + T(g.title, 16, 32, 20, C.cream, { w: 700, ls: -2, a: 'up', d: 1.82 })
      + A('up', 1.9, g.about.map((l, i) => T(l, 16, 64 + i * 17, 12, C.t2, { lh: 17 })).join('')) + T(g.facts, 16, 160, 10, C.t3, { f: 'mono', a: 'up', d: 2 })
      + A('up', 2.08, g.credit.map((l, i) => T(l, 16, 182 + i * 15, 11, C.t2, { lh: 15 })).join(''));
    out.push(at(426, 344, A('up2', 1.45, about)));
    out.push(T('On tap · Open link', 452, 580, 10, C.blue, { w: 500, a: 'fade', d: 3.1 }));
    out.push(`<path class="a draw" style="--d:2.7s" d="M400 615H444" pathLength="1" stroke="${C.blue}" stroke-width="1.5" fill="none"/>`, A('fade', 3.1, `<path d="M440 611l5 4-5 4" stroke="${C.blue}" stroke-width="1.5" fill="none"/>`));
    out.push(A('pop', 2.6, `<circle cx="400" cy="615" r="4" fill="#FFFFFF" stroke="${C.blue}" stroke-width="1.5"/>`), `<circle class="travel" cx="400" cy="615" r="3" fill="#7CC8FF" opacity="0"/>`);
    out.push(A('pop', 3.1, `<g class="flash"><rect class="flashfill" x="452.75" y="598.75" width="174.5" height="32.5" rx="7.25" fill="${C.blue}" fill-opacity=".14" stroke="${C.blue}" stroke-width="1.5"/>${T(`${g.url} ↗`, 540, 607, 12, '#7CC8FF', { w: 600, anchor: 'middle' })}</g>`));
    out.push(`<circle class="ripple" cx="350" cy="612" r="16" fill="none" stroke="#FFFFFF" stroke-width="1.5" opacity="0"/>`);
  }

  // ── Activity: the year, a square a day ───────────────────────────────────
  let todayAt = null;
  {
    const off = new Date(Date.UTC(year, 0, 1)).getUTCDay(), days = Math.round((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400e3);
    const cols = Math.ceil((days + off) / 7), P = Math.min(14.5, 772 / cols), CS = P - 3, GX = 60, GY = 72;
    const iso = i => new Date(Date.UTC(year, 0, 1 + i)).toISOString().slice(0, 10);
    const todayIso = new Date(now.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
    const today = todayIso.slice(0, 4) == year ? Math.round((new Date(`${todayIso}T00:00:00Z`) - Date.UTC(year, 0, 1)) / 86400e3) : (todayIso.slice(0, 4) > year ? days : -1);
    const pos = i => [GX + Math.floor((i + off) / 7) * P, GY + ((i + off) % 7) * P];
    const level = c => (!c ? 0 : c < 4 ? 1 : c < 10 ? 2 : c < 20 ? 3 : 4);
    let cells = '', lit = '';
    for (let i = 0; i < days; i++) { const [x, y] = pos(i), d = r(2 + Math.floor((i + off) / 7) * .022 + ((i + off) % 7) * .018), lv = level(season.perDay[iso(i)]);
      if (i > today) cells += `<rect class="a c" style="--d:${d}s" x="${r(x + .5)}" y="${r(y + .5)}" width="${r(CS - 1)}" height="${r(CS - 1)}" rx="2.5" fill="none" stroke="#2C2C2C"/>`;
      else { cells += `<rect class="a c" style="--d:${d}s" x="${r(x)}" y="${r(y)}" width="${r(CS)}" height="${r(CS)}" rx="2.5" fill="${GREEN[lv]}"/>`; if (lv) lit += `<rect x="${r(x)}" y="${r(y)}" width="${r(CS)}" height="${r(CS)}" rx="2.5"/>`; } }
    defs.push(`<clipPath id="lit">${lit}</clipPath>`);
    const p = [card(856, 216, 14), T('Activity', 24, 20, 16, C.t1, { w: 600 }), T(String(year), 94, 24, 12, C.t3, { f: 'mono' })];
    p.push(T('More', 832, 23, 9, C.t3, { f: 'mono', anchor: 'end' }), GREEN.map((c, i) => rect(832 - 30 - (5 - i) * 14, 23, 11, 11, 2.5, c)).join(''), T('Less', 832 - 30 - 5 * 14 - 6, 23, 9, C.t3, { f: 'mono', anchor: 'end' }));
    MON.forEach((m, i) => { const d0 = Math.round((Date.UTC(year, i, 1) - Date.UTC(year, 0, 1)) / 86400e3); p.push(T(m, GX + Math.floor((d0 + off + 6) / 7) * P, 54, 9, C.t3, { f: 'mono' })); });
    [['Mon', 1], ['Wed', 3], ['Fri', 5]].forEach(([l, row]) => p.push(T(l, 24, GY + row * P, 9, C.t3, { f: 'mono' })));
    p.push(cells, `<g clip-path="url(#lit)"><g transform="skewX(-18)"><rect class="shine" x="${GX - 110}" y="${GY - 10}" width="80" height="${r(7 * P + 20)}" fill="url(#shg)" opacity="0"/></g></g>`);
    if (season.days.length) p.push(T(`Debut on ${dayLabel(season.days[0])}.${season.notOut ? ' Not out since.' : ''}`, 24, 186, 12, C.t2, { a: 'fade', d: 3.4 }));
    p.push(T(`${fmt(season.active)} active days · ${season.streak.len}-day streak`, 832, 188, 10, C.t3, { f: 'mono', anchor: 'end', a: 'fade', d: 3.4 }));
    if (today >= 0 && today < days) { const [tx, ty] = pos(today); todayAt = [12 + tx + CS / 2, 694 + ty + CS / 2];
      const left = tx + CS + 5 + 38 > 836, gx = left ? tx - 5 - 38 : tx + CS + 5;
      p.push(at(tx, ty, `<rect class="bump" width="${r(CS)}" height="${r(CS)}" rx="2.5" fill="${GREEN[4]}" opacity="0"/>`));
      p.push(A('pop', 3.45, `<rect class="pulse" x="${r(tx - 1.25)}" y="${r(ty - 1.25)}" width="${r(CS + 2.5)}" height="${r(CS + 2.5)}" rx="4" fill="none" stroke="${C.blue}" stroke-width="1.5"/>`));
      p.push(A('pop', 3.55, rect(gx, ty - 2, 38, 15, 3, C.blue) + T('Today', gx + 19, ty, 9, '#FFFFFF', { w: 600, anchor: 'middle' })));
      p.push(`<text class="m5 plus" x="${r(tx + CS / 2)}" y="${r(ty - 5)}" font-size="10" fill="${GREEN[4]}" text-anchor="middle" opacity="0">+1</text>`); }
    const bi = season.best.date ? Math.round((new Date(`${season.best.date}T00:00:00Z`) - Date.UTC(year, 0, 1)) / 86400e3) : -1;
    if (bi >= 0) { const [bx, by] = pos(bi), flip = bx - 204 < 16, cxm = flip ? bx + CS + 4 : bx - 204, cym = by + CS + 2;
      p.push(A('pop', 3.6, `<rect class="pulse" x="${r(bx - 1.25)}" y="${r(by - 1.25)}" width="${r(CS + 2.5)}" height="${r(CS + 2.5)}" rx="4" fill="none" stroke="${C.orange}" stroke-width="1.5"/>`));
      const bubble = flip ? 'M2 .5h184a13.5 13.5 0 0 1 13.5 13.5v18a13.5 13.5 0 0 1-13.5 13.5h-172a13.5 13.5 0 0 1-13.5-13.5v-30a1.5 1.5 0 0 1 1.5-1.5z' : 'M14 .5h184a1.5 1.5 0 0 1 1.5 1.5v30a13.5 13.5 0 0 1-13.5 13.5h-172a13.5 13.5 0 0 1-13.5-13.5v-18a13.5 13.5 0 0 1 13.5-13.5z';
      p.push(at(cxm, cym, A(flip ? 'popTL' : 'popTR', 3.85, `<path d="${bubble}" fill="${C.panel}" stroke="#4A4A4A" filter="url(#sh)"/>` + me(23, 23, 12, `stroke="${C.blue}" stroke-width="1.5"`)
        + T(name, 44, 8, 11, C.t1, { w: 600 }) + T(dayLabel(season.best.date, true), 44 + tw(name, 11, 'inter', 600) + 6, 9, 10, C.t3) + T(`${fmt(season.best.commits)} commits. Best day.`, 44, 24, 11, C.t2)))); }
    out.push(T(`Activity / ${year}`, 12, 676, 11, C.t2, { a: 'fade', d: 1.65 }), at(12, 694, A('up2', 1.55, p.join(''))));
  }

  // ── Motion: the season as an easing curve, and a ball that moves by it ───
  const { worm, bezier } = season.easing, GW = 112, GH = 92, TRACK = 156;
  const ease = `cubic-bezier(${bezier.join(',')})`;
  {
    const [x1, y1, x2, y2] = bezier, X = v => r(v * GW), Y = v => r(GH - v * GH);
    const p = [card(404, 152, 14), `<rect x="16.5" y="16.5" width="131" height="119" rx="7.5" fill="#1B1B1B" stroke="${C.cardLine}"/>`];
    const grid = [0, .25, .5, .75, 1].map(v => `M${X(v)} 0V${GH}M0 ${Y(v)}H${GW}`).join('');
    const line = worm.map(([x, y]) => `L${X(x)} ${Y(y)}`).join('').slice(1);
    const g = [`<path d="${grid}" stroke="#2A2A2A"/>`, A('fade', 2.3, `<path d="M${line}V${GH}H0z" fill="${GREEN[4]}" fill-opacity=".16"/><path d="M${line}" stroke="${GREEN[4]}" stroke-opacity=".6" fill="none"/>`)];
    g.push(`<path class="a draw" style="--d:2.6s" d="M0 ${GH}C${X(x1)} ${Y(y1)} ${X(x2)} ${Y(y2)} ${GW} 0" pathLength="1" stroke="${C.blue}" stroke-width="2" fill="none"/>`);
    g.push(A('fade', 3, `<path d="M0 ${GH}L${X(x1)} ${Y(y1)}M${GW} 0L${X(x2)} ${Y(y2)}" stroke="${C.t2}" stroke-opacity=".7"/>`));
    [[x1, y1], [x2, y2]].forEach(([x, y], i) => g.push(A('pop', 3.1 + i * .1, `<circle cx="${X(x)}" cy="${Y(y)}" r="3.5" fill="#FFFFFF" stroke="${C.blue}" stroke-width="1.5"/>`)));
    // Across at an even pace, up by the easing: together that is the curve.
    g.push(A('pop', 3.2, `<g class="mv gx"><g class="mv gy"><circle cx="${GW}" cy="0" r="4" fill="${C.orange}" stroke="#1B1B1B" stroke-width="1.5"/></g></g>`));
    p.push(at(26, 30, g.join('')));
    const mid = worm.findIndex(([x]) => x >= .5), half = (worm[mid - 1][1] + worm[mid][1]) / 2, kind = half < .35 ? 'an ease-in' : half > .65 ? 'an ease-out' : 'a steady run';
    p.push(T(`${year} is ${kind}`, 168, 16, 16, C.t1, { w: 600, a: 'up', d: 2.2 }), T(`${fmt(season.total)} commits, drawn as one curve.`, 168, 38, 11, C.t3, { a: 'up', d: 2.28 }));
    const css3 = v => String(v).replace(/^0\./, '.');
    p.push(A('pop', 2.5, rect(168, 60, 216, 24, 5, C.input) + T(`cubic-bezier(${bezier.map(css3).join(', ')})`, 176, 65, 10, C.t1, { f: 'mono', w: 500 })));
    [['Linear', 105, 'lin', C.t3], [String(year), 128, 'eased', C.t1]].forEach(([l, y, k, c], i) => {
      const ball = i ? `<g class="mv roll"><circle cx="377" cy="${y}" r="7" fill="${C.orange}"/><path d="M375 ${y - 6.4}q3 6.4 0 12.8M379 ${y - 6.4}q-3 6.4 0 12.8" stroke="${C.cream}" stroke-width=".9" fill="none"/></g>` : `<circle cx="377" cy="${y}" r="6.25" fill="${C.card}" stroke="${C.t3}" stroke-width="1.5"/>`;
      p.push(A('fade', 2.6 + i * .1, T(l, 168, y - 6, 10, c, { w: 500 }) + `<path d="M${377 - TRACK} ${y}H377" stroke="#333333"/>`), A('pop', 2.8 + i * .1, `<g class="mv ${k}">${ball}</g>`)); });
    out.push(T('Motion', 12, 934, 11, C.t2, { a: 'fade', d: 1.95 }), at(12, 952, A('up2', 1.85, p.join(''))));
  }

  // ── Stat tiles, as a component set ───────────────────────────────────────
  {
    const st = season.streak, tiles = [
      ['BEST DAY', season.best.commits, ['commits on', season.best.date ? dayLabel(season.best.date, true) : ''], '#F5B83D'],
      ['LONGEST STREAK', st.len, ['days in a row,', st.len ? `${dayLabel(st.from)} to ${dayLabel(st.to)}` : ''], '#39D353'],
      ['AFTER MIDNIGHT', season.night, ['commits between', '12 and 5 am'], '#A78BFA']];
    out.push(A('fade', 2.05, at(432, 936, `<path d="M5 .5L9.5 5 5 9.5.5 5z" fill="${C.purple}"/>`) + T('Stat tile', 446, 934, 11, C.purple)));
    const p = [A('fade', 2.05, `<rect class="ants" x=".75" y=".75" width="434.5" height="150.5" rx="5.25" fill="none" stroke="#9747FF" stroke-width="1.5" stroke-dasharray="6 4"/>`)];
    tiles.forEach(([cap, num, sub, c], i) => { const d = 2.2 + i * .13;
      p.push(at(12 + i * 141, 12, A('pop', d, card(130, 128, 10) + T(cap, 14, 14, 8.5, C.t3, { f: 'mono', w: 500, ls: 8 }) + sub.map((l, j) => T(l, 14, 86 + j * 15, 11, C.t2, { lh: 15 })).join('')) + OD(fmt(num), 12, 30, 42, c, { w: 700, ls: -3, d: d + .25 }))); });
    out.push(at(432, 952, p.join('')));
  }

  // ── Toolbar and footer ───────────────────────────────────────────────────
  {
    const ic = [`<path d="M4 2.5l9 5-4 1-1.6 4z" fill="#fff"/>`, `<path d="M5 2v12M11 2v12M2 5h12M2 11h12" stroke="#fff" stroke-width="1.2" fill="none"/>`, `<rect x="3" y="3" width="10" height="10" rx="1.5" stroke="#fff" stroke-width="1.2" fill="none"/>`,
      `<path d="M3 13l1.5-5L11 2.5 13.5 5 8 11.5z" stroke="#fff" stroke-width="1.2" fill="none" stroke-linejoin="round"/>`, `<path d="M3.5 4V3h9v1M8 3v10M6.5 13h3" stroke="#fff" stroke-width="1.2" fill="none"/>`, `<path d="M2.5 3.5h11v7.5h-6l-3 2.5v-2.5h-2z" stroke="#fff" stroke-width="1.2" fill="none" stroke-linejoin="round"/>`];
    const tb = `<rect x=".5" y=".5" width="291" height="43" rx="11.5" fill="${C.panel}" stroke="${C.line}" filter="url(#sh)"/>` + rect(6, 6, 32, 32, 8, C.blue) + ic.map((q, i) => at(14 + i * 38, 14, q)).join('')
      + rect(236, 10, 1, 24, 0, C.line) + at(252, 14, `<path d="M8 4L3.5 8 8 12M16 4l4.5 4-4.5 4M13.5 3l-3 10" stroke="${C.t2}" stroke-width="1.2" fill="none"/>`);
    out.push(at(294, 1122, A('rise2', 2.6, tb)));
    out.push(T(`Made by ${name} & ${partner} Code`, 24, 1140, 9.5, C.t3, { f: 'mono', a: 'fade', d: 3 }), T('Refreshed every 30 minutes', 856, 1140, 9.5, C.t3, { f: 'mono', anchor: 'end', a: 'fade', d: 3 }));
  }

  // ── The two cursors, over everything ─────────────────────────────────────
  const cursor = (c, label) => { const lw = tw(label, 10.5, 'inter', 500) + 12;
    return `<path d="M1.5 1.5l12 6.4-5.3 1.4-2.5 4.9z" fill="${c}" stroke="#FFFFFF" stroke-linejoin="round"/>` + rect(13, 14, lw, 19, 4, c) + T(label, 19, 17, 10.5, '#FFFFFF', { w: 500 }); };
  out.push(at(540, 234, `<g class="c1in"><g class="c1loop"><g class="tap t1">${cursor(C.blue, name)}</g></g></g>`));
  const [qx, qy] = todayAt ? [todayAt[0] - 707.5, todayAt[1] - 839.5] : [60, -40];
  out.push(at(706, 838, `<g class="a pop" style="--d:3.3s"><g class="c2loop"><g class="tap t2">${cursor(C.claude, partner)}</g></g></g>`));

  const css = `
@font-face{font-family:PI;src:url(${uri('fonts/inter.woff2', 'font/woff2')}) format('woff2');font-weight:100 900}
@font-face{font-family:PM;src:url(${uri('fonts/geist-mono.woff2', 'font/woff2')}) format('woff2');font-weight:100 900}
@font-face{font-family:PJ;src:url(${uri('fonts/jaro.woff2', 'font/woff2')}) format('woff2')}
text{font-family:PI,Inter,system-ui,sans-serif;white-space:pre}
.i4{font-weight:400}.i5{font-weight:500}.i6{font-weight:600}.i7{font-weight:700}
.m4,.m5{font-family:PM,ui-monospace,Menlo,monospace}.m4{font-weight:400}.m5{font-weight:500}
.j{font-family:PJ,Impact,sans-serif}
.a{animation-delay:var(--d,0s);animation-fill-mode:both;transform-box:fill-box;transform-origin:50% 50%}
.up{animation-name:up;animation-duration:.6s;animation-timing-function:cubic-bezier(.2,.9,.25,1)}
.up2{animation-name:up2;animation-duration:.8s;animation-timing-function:cubic-bezier(.2,1.1,.3,1)}
.fade{animation-name:fade;animation-duration:.5s;animation-timing-function:ease-out}
.pop{animation-name:pop;animation-duration:.55s;animation-timing-function:cubic-bezier(.3,1.5,.5,1)}
.popTR{animation-name:pop;animation-duration:.5s;animation-timing-function:cubic-bezier(.3,1.5,.5,1);transform-origin:100% 0}
.popTL{animation-name:pop;animation-duration:.5s;animation-timing-function:cubic-bezier(.3,1.5,.5,1);transform-origin:0 0}
.inL{animation-name:inL;animation-duration:.5s;animation-timing-function:cubic-bezier(.2,.9,.25,1)}
.inR{animation-name:inR;animation-duration:.5s;animation-timing-function:cubic-bezier(.2,.9,.25,1)}
.fromL{animation-name:fromL;animation-duration:.8s;animation-timing-function:cubic-bezier(.2,1,.3,1)}
.fromR{animation-name:fromR;animation-duration:.8s;animation-timing-function:cubic-bezier(.2,1,.3,1)}
.rise{animation-name:rise;animation-duration:.6s;animation-timing-function:cubic-bezier(.2,1.3,.4,1);transform-origin:0 100%}
.rise2{animation-name:rise2;animation-duration:.8s;animation-timing-function:cubic-bezier(.3,1.5,.5,1)}
.drop{animation-name:drop;animation-duration:.7s;animation-timing-function:cubic-bezier(.3,1.6,.5,1)}
.sel{animation-name:sel;animation-duration:.75s;animation-timing-function:cubic-bezier(.4,0,.2,1);transform-origin:0 0}
.growY{animation-name:growY;animation-duration:1s;animation-timing-function:cubic-bezier(.4,0,.2,1);transform-origin:50% 0}
.draw{stroke-dasharray:1;animation-name:draw;animation-duration:.5s;animation-timing-function:ease-out}
.type{animation-name:type;animation-duration:1s;animation-timing-function:steps(24,end);transform-origin:100% 50%}
.caret{animation-name:caret;animation-duration:1s;animation-timing-function:steps(24,end)}
.c{animation-name:cell;animation-duration:.4s;animation-timing-function:cubic-bezier(.3,1.6,.5,1)}
.od{animation-name:od;animation-duration:var(--t,1.2s);animation-timing-function:cubic-bezier(.2,1.12,.3,1)}
@keyframes up{from{opacity:0;transform:translateY(8px)}}
@keyframes up2{from{opacity:0;transform:translateY(22px) scale(.97)}}
@keyframes fade{from{opacity:0}}
@keyframes pop{0%{opacity:0;transform:scale(.4)}50%{opacity:1}}
@keyframes inL{from{opacity:0;transform:translateX(-10px)}}
@keyframes inR{from{opacity:0;transform:translateX(10px)}}
@keyframes fromL{from{opacity:0;transform:translateX(-40px)}}
@keyframes fromR{from{opacity:0;transform:translateX(40px)}}
@keyframes rise{from{opacity:0;transform:translateY(55%) rotate(9deg)}}
@keyframes rise2{from{opacity:0;transform:translateY(46px)}}
@keyframes drop{from{opacity:0;transform:translateY(-26px) scale(.7)}}
@keyframes sel{0%{opacity:0;transform:scale(.001)}5%{opacity:1}}
@keyframes growY{from{transform:scaleY(0)}}
@keyframes draw{from{stroke-dashoffset:1}}
@keyframes type{from{transform:scaleX(1)}}
@keyframes caret{0%{opacity:0;transform:translateX(var(--w))}3%{opacity:1}}
@keyframes cell{from{opacity:0;transform:scale(.2)}}
@keyframes od{from{transform:translateY(0)}}
.ping,.pulse,.breathe,.kb,.tap,.flash,.bump{transform-box:fill-box;transform-origin:50% 50%}
.ping{animation:ping 2.4s cubic-bezier(.2,.6,.3,1) 3.4s infinite}
.pulse{animation:pulse 2.2s ease-in-out infinite}
.breathe{animation:breathe 6s ease-in-out infinite alternate}
.blink{animation:blink 1.1s steps(1) infinite}
.kb{transform-origin:50% 38%;animation:kb 18s ease-in-out infinite alternate}
.ants{animation:ants 1.4s linear infinite}
.chev{animation:chev 3.8s cubic-bezier(.5,0,.3,1) 3s infinite}
.shine{animation:shine 8s linear 5s infinite}
.c1in{animation:c1in 1.6s cubic-bezier(.4,0,.2,1) .7s both}
.c1loop{animation:c1loop 12s cubic-bezier(.5,0,.2,1) 5.5s infinite}
.tap{transform-origin:0 0}
.t1{animation:tap1 12s linear 5.5s infinite}
.press{animation:press 12s linear 5.5s infinite}
.ripple{transform-box:fill-box;transform-origin:50% 50%;animation:ripple 12s ease-out 5.5s infinite}
.travel{animation:travel 12s linear 5.5s infinite}
.flash{animation:flash 12s ease-out 5.5s infinite}
.flashfill{animation:flashfill 12s ease-out 5.5s infinite}
.c2loop{animation:c2loop 14s cubic-bezier(.5,0,.2,1) 4.6s infinite}
.t2{animation:tap2 14s linear 4.6s infinite}
.bump{animation:bump 14s ease-out 4.6s infinite}
.plus{animation:plus 14s ease-out 4.6s infinite}
@keyframes ping{0%{transform:scale(1);opacity:.7}70%,100%{transform:scale(3);opacity:0}}
@keyframes pulse{50%{opacity:.45}}
@keyframes breathe{from{opacity:.55}to{opacity:1}}
@keyframes blink{50%{opacity:0}}
@keyframes kb{from{transform:scale(1)}to{transform:scale(1.08) translateY(-1.5%)}}
@keyframes ants{to{stroke-dashoffset:-20}}
@keyframes chev{0%{transform:translateX(0)}45%,100%{transform:translateX(200px)}}
@keyframes shine{0%{opacity:1;transform:translateX(0)}30%{opacity:1;transform:translateX(1020px)}30.1%,100%{opacity:0;transform:translateX(1020px)}}
@keyframes c1in{0%{opacity:0;transform:translate(-300px,-190px)}8%{opacity:1;transform:translate(-300px,-190px)}55%{transform:translate(88px,60px)}68%{transform:translate(88px,60px)}100%{transform:translate(0,0)}}
@keyframes c1loop{0%,6%{transform:translate(0,0)}20%,34%{transform:translate(-191.5px,376.5px)}48%,100%{transform:translate(0,0)}}
@keyframes tap1{0%,22.5%{transform:scale(1)}23.5%{transform:scale(.82)}25.5%,100%{transform:scale(1)}}
@keyframes press{0%,22.8%{transform:translateY(0)}23.8%{transform:translateY(3.5px)}26.5%,100%{transform:translateY(0)}}
@keyframes ripple{0%,23.4%{opacity:0;transform:scale(.2)}23.5%{opacity:.7;transform:scale(.2)}30%,100%{opacity:0;transform:scale(1.25)}}
@keyframes travel{0%,25.9%{opacity:0;transform:translateX(0)}26%{opacity:1;transform:translateX(0)}30.5%{opacity:1;transform:translateX(44px)}31%,100%{opacity:0;transform:translateX(44px)}}
@keyframes flash{0%,30.5%{transform:scale(1)}32.5%{transform:scale(1.06)}37%,100%{transform:scale(1)}}
@keyframes flashfill{0%,30.5%{fill-opacity:.14}32.5%{fill-opacity:.55}42%,100%{fill-opacity:.14}}
@keyframes c2loop{0%,4%{transform:translate(0,0)}16%,26%{transform:translate(-64px,-36px)}42%,58%{transform:translate(${r(qx)}px,${r(qy)}px)}74%,100%{transform:translate(0,0)}}
@keyframes tap2{0%,44.5%{transform:scale(1)}45.5%{transform:scale(.82)}47.5%,100%{transform:scale(1)}}
@keyframes bump{0%,45.4%{opacity:0;transform:scale(1)}45.5%{opacity:1;transform:scale(1)}48%{opacity:1;transform:scale(1.7)}54%,100%{opacity:0;transform:scale(1)}}
@keyframes plus{0%,45.4%{opacity:0;transform:translateY(0)}46%{opacity:1;transform:translateY(0)}56%,100%{opacity:0;transform:translateY(-18px)}}
/* The season's easing, played: everything rests at the finish, so a still picture shows it done. */
.mv{animation:4.5s linear 3.8s infinite both}
.gx{animation-name:gx,hide}.gy{animation-name:gy}.lin{animation-name:run,hide}.eased{animation-name:runE,hide}.roll{animation-name:roll;transform-box:fill-box;transform-origin:50% 50%}
@keyframes gx{0%,6%{transform:translateX(${-GW}px)}66%,100%{transform:translateX(0)}}
@keyframes gy{0%,6%{transform:translateY(${GH}px);animation-timing-function:${ease}}66%,100%{transform:translateY(0)}}
@keyframes run{0%,6%{transform:translateX(${-TRACK}px)}66%,100%{transform:translateX(0)}}
@keyframes runE{0%,6%{transform:translateX(${-TRACK}px);animation-timing-function:${ease}}66%,100%{transform:translateX(0)}}
@keyframes roll{0%,6%{transform:rotate(${r(-TRACK / 7 * 180 / Math.PI)}deg);animation-timing-function:${ease}}66%,100%{transform:rotate(0deg)}}
@keyframes hide{0%{opacity:0}5%,92%{opacity:1}98%,100%{opacity:0}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

  const head = `<defs><style>${css}</style>
<pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse"><rect x="10" y="10" width="1" height="1" fill="#343434"/></pattern>
<filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="6" stdDeviation="9" flood-color="#000" flood-opacity=".4"/></filter>
<radialGradient id="glow"><stop offset="0" stop-color="${C.orange}" stop-opacity=".34"/><stop offset="1" stop-color="${C.orange}" stop-opacity="0"/></radialGradient>
<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0A0F16" stop-opacity="0"/><stop offset="1" stop-color="#0A0F16" stop-opacity=".96"/></linearGradient>
<linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF764B"/><stop offset="1" stop-color="#C74821"/></linearGradient>
<linearGradient id="face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFC2AF"/></linearGradient>
<linearGradient id="shg"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<image id="me" href="${uri('img/profile.jpg', 'image/jpeg')}" width="144" height="144"/>
${defs.join('')}</defs>`;
  const label = `${name}, ${config.role}. ${fmt(season.total)} commits across ${season.repos.length} repos in ${year}, on ${season.active} days.`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title>
${head}
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="15.5" fill="${C.bg}" stroke="#383838"/>
<rect class="a fade" width="${W}" height="${H}" rx="16" fill="url(#dots)"/>
${out.join('\n')}
</svg>
`;
}
