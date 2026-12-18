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
const head = (title, description, { css = 'club.css', theme = '#0b130e', image = 'play/icons/icon-512.png' } = {}) => `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="${theme}">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}${image}">
<link rel="icon" href="/play/icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/play/icons/apple-touch-icon.png">
<link rel="stylesheet" href="/play/fonts/fonts.css">
<link rel="stylesheet" href="/${css}">
</head>
`;
const app = appStore ? `<a class="btn" href="${esc(appStore)}">Get the iPhone App</a>\n` : '';
const links = '<a href="/play/privacy.html">Privacy</a> <a href="/play/support.html">Support</a>';
/* A club with its own artwork (art in clubs.json: site/art/<art>-640.webp, -960.webp and -share.jpg) gets a microsite instead of the plain page. */
/* What the training was checked against, and no more: the age groups against the RFU's age-grade rules, the technique against World Rugby's coaching guidance. */
const TRAINING = "The training is designed around the RFU's age-grade rules and World Rugby's coaching guidance, to improve understanding and technique. Neither has endorsed it.";
function microsite(c) {
  if (!c.line || !c.artAlt || c.artSize?.length !== 2) throw new Error(`${c.name} has art, so it also needs line, artAlt and artSize in clubs.json.`);
  for (const f of ['640.webp', '960.webp', 'share.jpg']) fs.accessSync(path.join(here, `site/art/${c.art}-${f}`));
  fs.mkdirSync(path.join(out, c.slug), { recursive:true });
  fs.copyFileSync(path.join(here, `qr/${c.slug}.svg`), path.join(out, c.slug, 'qr.svg'));
  write(`${c.slug}/index.html`, head(`Play as ${c.name} · Tryline Rugby`, `Try the game here. Play as ${c.name}.`, { css:'microsite.css', theme:c.trim, image:`art/${c.art}-share.jpg` }) + `<body style="--dark:${c.kit};--light:${c.trim};--letters:${[...c.name].length}">
<header class="players">
<p class="game">Tryline Rugby</p>
<img src="/art/${c.art}-960.webp" srcset="/art/${c.art}-640.webp 640w, /art/${c.art}-960.webp 960w" sizes="(min-width:760px) 46vw, 112vw" width="${c.artSize[0]}" height="${c.artSize[1]}" alt="${esc(c.artAlt)}">
</header>
<main class="shirt">
<div class="hoop dark name"><h1>${esc(c.name)}</h1></div>
<div class="hoop"><h2>Try the game here</h2><p>${esc(c.line)}</p></div>
<div class="hoop dark play">
<a class="btn" href="/play/#club=${encodeURIComponent(c.name)}">Play as ${esc(c.name)}</a>
${appStore ? `<a class="btn app" href="${esc(appStore)}">Get the iPhone App</a>\n` : ''}</div>
<div class="hoop"><h2>Rugby, tournaments, training</h2><p>Play as Minis, Juniors or Adults.</p><p>${esc(TRAINING)}</p></div>
<div class="hoop dark pass"><img src="qr.svg" width="132" height="132" alt="QR code for this page"><div><h2>Pass it on</h2><p>Point a phone's camera at the code to open this page.</p></div></div>
<footer class="hoop foot"><p>An independent game, not run by the club.<br>${links}</p></footer>
</main>
</body>
</html>
`);
}
for (const c of clubs) {
  if (!/^[a-z0-9-]+$/.test(c.slug) || c.slug === 'play') throw new Error('Not a usable address: ' + c.slug);
  if (![c.kit, c.trim].every(v => /^#[0-9a-f]{6}$/i.test(v))) throw new Error('Not a colour: ' + c.name);
  if (!after.includes(`name:'${c.name.replace(/'/g, "\\'")}'`)) throw new Error('The game has no club called ' + c.name);
  if (c.art) { microsite(c); continue; }
  write(`${c.slug}/index.html`, head(`Play as ${c.name} · Tryline Rugby Sevens`, `Quick rugby sevens on your phone, as ${c.name}.`) + `<body style="--kit:${c.kit};--trim:${c.trim}">
<div class="shirt ${c.hoops ? 'hoops' : 'plain'}" aria-hidden="true"></div>
<main class="page">
<p class="game">Tryline Rugby Sevens</p>
<h1>Play as ${esc(c.name)}</h1>
<p>Quick rugby sevens on your phone.</p>
<a class="btn main" href="/play/#club=${encodeURIComponent(c.name)}">Play Now</a>
${app}<p class="turn">Turn your phone sideways to play.</p>
<p class="foot">An independent game, not run by the club.<br>${links}</p>
</main>
</body>
</html>
`);
}
write('index.html', head('Tryline Rugby Sevens', 'Quick rugby sevens on your phone.') + `<body style="--kit:#0f3b24;--trim:#f1eee4">
<div class="shirt plain" aria-hidden="true"></div>
<main class="page">
<h1>Tryline Rugby Sevens</h1>
<p>Quick rugby sevens on your phone.</p>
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
for (const f of ['club.css', 'microsite.css']) fs.copyFileSync(path.join(here, 'site', f), path.join(out, f));
fs.cpSync(path.join(here, 'site/art'), path.join(out, 'art'), { recursive:true });
write('.nojekyll', '');
console.log(`Built ${clubs.length} club pages and the game into ${out}`);

// Unlisted team review only. The Pages workflow checks out Games beside the web game.
const reviewSlug = 'farnham-ccf043f66c7f';
const reviewDir = path.resolve(game, '..', reviewSlug);
if (fs.existsSync(path.join(reviewDir, 'index.html'))) {
  const route = 'review/' + reviewSlug;
  const target = path.join(out, route);
  fs.mkdirSync(target, { recursive:true });
  fs.cpSync(path.join(reviewDir, 'play'), path.join(target, 'play'), { recursive:true });
  fs.copyFileSync(path.join(reviewDir, 'farnham-960.webp'), path.join(target, 'farnham-960.webp'));
  // QR version 5-M, 37 x 37 modules. https://trylinerugby.github.io/review/farnham-ccf043f66c7f/play/
  const modules = Buffer.from('/q+cc/wTKo0QboLxoLt1cFDl266+Ma7BcChFB/qqqq/gFhG2AIucmAfNpeOW75S41WwI6y/6SuumxOBj/oTSvmJajwZ3mhIeYHQW3jOea0ekw4+n9bqdCdnkzVxnuP1YclZ24J7C3wS+x4goc5P2S/SIkmRBQbfsAY1Md6Bgw/0Cbbgm+PqARNakQ/vHJCoQR49VH7rsI4/10NbsOG6OK+GBBLTKQW/qlfoTgA==', 'base64');
  let d = '';
  for (let i = 0; i < 37*37; i++) {
    if (modules[i >> 3] & (128 >> (i & 7))) d += 'M' + (i % 37 + 4) + ' ' + (Math.floor(i / 37) + 4) + 'h1v1h-1z';
  }
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" viewBox="0 0 45 45" shape-rendering="crispEdges"><rect width="45" height="45" fill="#fff"/><path d="' + d + '"/></svg>';
  const reviewPage = fs.readFileSync(path.join(reviewDir, 'index.html'), 'utf8');
  write(route + '/index.html', reviewPage.replace(/(<img\b[^>]*class="qr"[^>]*src=")[^"]+"/g,
    (_, prefix) => prefix + 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') + '"'));
}
