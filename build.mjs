#!/usr/bin/env node
// Builds the whole site into a folder: the game at /play/, a page for each club in clubs.json at /<slug>/, and the front page.
//   node build.mjs <the game's folder (trylinerugby)> <output folder>
// The game is the published web game, copied file for file, with one change: its own web address, which is this site's here.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [gameArg, outArg] = process.argv.slice(2);
if (!gameArg || !outArg) throw new Error('Usage: node build.mjs <game folder> <output folder>');
const here = path.dirname(fileURLToPath(import.meta.url)), game = path.resolve(gameArg), out = path.resolve(outArg), play = path.join(out, 'play');
const SITE = 'https://trylinerugby.github.io/', OLD = /https:\/\/[a-z0-9-]+\.github\.io\/games\/trylinerugby\//g;
const { appStore, clubs } = JSON.parse(fs.readFileSync(path.join(here, 'clubs.json'), 'utf8'));
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' })[c]);
const write = (file, text) => { fs.mkdirSync(path.dirname(path.join(out, file)), { recursive:true }); fs.writeFileSync(path.join(out, file), text); };

/* ---------- the game ---------- */
const { shellAssets } = await import(pathToFileURL(path.join(game, 'tools/build.mjs')));
const extras = ['sw.js', 'ratings.json', 'results.json', 'privacy.html', 'support.html', 'superfan.html', 'pages.css', 'fonts/OFL-BigShouldersDisplay.txt', 'fonts/OFL-AtkinsonHyperlegible.txt'];
fs.rmSync(out, { recursive:true, force:true });
for (const file of [...shellAssets, ...extras]) {
  fs.mkdirSync(path.dirname(path.join(play, file)), { recursive:true });
  fs.copyFileSync(path.join(game, file), path.join(play, file));
}
const before = fs.readFileSync(path.join(play, 'game.js'), 'utf8');
if (!OLD.test(before)) throw new Error('The game no longer names its web address where this build expects it.');
const after = before.replace(OLD, SITE + 'play/').replace(/\bGordon(?:'s)?(?=[:,"]| ")/g, 'The owner');
fs.writeFileSync(path.join(play, 'game.js'), after);
/* The offline worker checks every file against its digest, and a new version is how players get an update: both follow game.js. */
let sw = fs.readFileSync(path.join(play, 'sw.js'), 'utf8');
const was = sha(before), version = /const VERSION = '([0-9a-f]+)';/.exec(sw);
if (!sw.includes(`"game.js":"${was}"`) || !version) throw new Error('sw.js does not match game.js, or its layout has changed.');
sw = sw.replace(was, sha(after)).replace(version[0], `const VERSION = '${sha(version[1] + sha(after)).slice(0, version[1].length)}';`);
fs.writeFileSync(path.join(play, 'sw.js'), sw);

/* ---------- the pages ---------- */
const head = (title, description) => `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0b130e">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}play/icons/icon-512.png">
<link rel="icon" href="/play/icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/play/icons/apple-touch-icon.png">
<link rel="stylesheet" href="/play/fonts/fonts.css">
<link rel="stylesheet" href="/club.css">
</head>
`;
const app = appStore ? `<a class="btn" href="${esc(appStore)}">Get the iPhone App</a>\n` : '';
const links = '<a href="/play/privacy.html">Privacy</a> <a href="/play/support.html">Support</a>';
for (const c of clubs) {
  if (!/^[a-z0-9-]+$/.test(c.slug) || c.slug === 'play') throw new Error('Not a usable address: ' + c.slug);
  if (![c.kit, c.trim].every(v => /^#[0-9a-f]{6}$/i.test(v))) throw new Error('Not a colour: ' + c.name);
  if (!after.includes(`name:'${c.name}'`)) throw new Error('The game has no club called ' + c.name);
  write(`${c.slug}/index.html`, head(`Play as ${c.name} · Tryline Rugby Sevens`, `Quick rugby sevens on your phone, as ${c.name}. Free in your browser.`) + `<body style="--kit:${c.kit};--trim:${c.trim}">
<div class="shirt ${c.hoops ? 'hoops' : 'plain'}" aria-hidden="true"></div>
<main class="page">
<p class="game">Tryline Rugby Sevens</p>
<h1>Play as ${esc(c.name)}</h1>
<p>Quick rugby sevens on your phone. Free in your browser, with nothing to install.</p>
<a class="btn main" href="/play/#club=${c.slug}">Play Now</a>
${app}<p class="turn">Turn your phone sideways to play.</p>
<p class="foot">An independent game, not run by the club.<br>${links}</p>
</main>
</body>
</html>
`);
}
write('index.html', head('Tryline Rugby Sevens', 'Quick rugby sevens on your phone. Free in your browser.') + `<body style="--kit:#0f3b24;--trim:#f1eee4">
<div class="shirt plain" aria-hidden="true"></div>
<main class="page">
<h1>Tryline Rugby Sevens</h1>
<p>Quick rugby sevens on your phone. Free in your browser, with nothing to install.</p>
<a class="btn main" href="/play/">Play Now</a>
${app}${clubs.map(c => `<a class="btn" href="/${c.slug}/">Play as ${esc(c.name)}</a>`).join('\n')}
<p class="foot">${links}</p>
</main>
</body>
</html>
`);
/* /Farnham or /FARNHAM, as someone might type it, goes to /farnham/. Anything else unknown gets a way back. */
write('404.html', head('Page Not Found · Tryline Rugby Sevens', 'This page does not exist.') + `<body style="--kit:#0f3b24;--trim:#f1eee4">
<script>
(() => { const slug = location.pathname.replace(/\\/+$/, '').slice(1).toLowerCase(); if (${JSON.stringify(clubs.map(c => c.slug))}.includes(slug)) location.replace('/' + slug + '/'); })();
</script>
<div class="shirt plain" aria-hidden="true"></div>
<main class="page">
<h1>Page Not Found</h1>
<p>That address isn't one of ours. You can still play from the front page.</p>
<a class="btn main" href="/">Go to the Front Page</a>
</main>
</body>
</html>
`);
fs.copyFileSync(path.join(here, 'site/club.css'), path.join(out, 'club.css'));
write('.nojekyll', '');
console.log(`Built ${clubs.length} club pages and the game into ${out}`);
