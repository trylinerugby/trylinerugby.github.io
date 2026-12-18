#!/usr/bin/env node
// Builds the whole site into a folder: the game at /play/, a page for each club in clubs.json at /<slug>/, and the front page.
//   node build.mjs <the game's folder (trylinerugby)> <output folder>
// The game is the published web game, copied file for file, with one change: its own web address, which is this site's here.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [gameArg, outArg] = process.argv.slice(2);
if (!gameArg || !outArg) throw new Error('Usage: node build.mjs <game folder> <output folder>');
const here = path.dirname(fileURLToPath(import.meta.url)), game = path.resolve(gameArg), out = path.resolve(outArg), play = path.join(out, 'play');
const SITE = 'https://trylinerugby.github.io/', OLD = /https:\/\/[a-z0-9-]+\.github\.io\/games\/trylinerugby\//g;
const { appStore, clubs } = JSON.parse(fs.readFileSync(path.join(here, 'clubs.json'), 'utf8'));
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' })[c]);
/* Words the site's own pages never use, checked on every page it writes, tags and attributes included (titles, link previews, alt
   text): the game is never called free (a free kick is rugby), no dash or arrow, and a purchase is never called giving. */
const NEVER = /\bfree\b(?![\s-]+kicks?\b)|[\u2012-\u2015\u2190-\u21ff\u27f0-\u27ff\u2794-\u27bf]|donat|charit|fundrais/i;
const write = (file, text) => {
  const bad = /\.html$/.test(file) && NEVER.exec(text.replace(/&amp;/g, '&'));
  if (bad) throw new Error(`${file} says something the site never should: ${bad[0]}`);
  fs.mkdirSync(path.dirname(path.join(out, file)), { recursive:true }); fs.writeFileSync(path.join(out, file), text);
};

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
const TRAINING = "The training is designed around the RFU's age-grade rules and World Rugby's coaching guidance, to improve understanding and technique. Neither has endorsed it, and it won't replace your coach.";
/* Super Fan clubs, read from the game itself (FAN_CLUBS in its src/store.js: plain literals, as tools/listing.mjs reads them). A club's
   page shows its Super Fan hoop, with its share, only when the game has that club agreed: the same rule as the game's own offer and
   its superfan.html, so a share is never published before the club has confirmed it in writing. */
const fanList = /const FAN_CLUBS\s*=\s*(\[[\s\S]*?\n\]);/.exec(after);
if (!fanList) throw new Error('The game no longer has FAN_CLUBS where this build expects it.');
const FAN_CLUBS = vm.runInNewContext(fanList[1], Object.create(null), { timeout:100 });
function fanOffer(c) {
  if (!c.fan) return null;
  const f = FAN_CLUBS.find(x => x && x.key === c.fan);
  if (!f) throw new Error(`${c.name}'s fan key ${c.fan} is not in the game's FAN_CLUBS.`);
  if (f.agreed !== true) return null;
  /* The game's own test (storeShareOk, src/store.js): an agreed club with a share it would not offer fails the build, never a quiet gap. */
  if (!(typeof f.share === 'number' && Number.isFinite(f.share) && f.share > 0 && f.share <= 100)) throw new Error(`${c.name} is agreed in the game but its share is not usable: ${f.share}`);
  return f;
}
function microsite(c) {
  if (!c.line || !c.artAlt || c.artSize?.length !== 2) throw new Error(`${c.name} has art, so it also needs line, artAlt and artSize in clubs.json.`);
  for (const f of ['640.webp', '960.webp', 'share.jpg']) fs.accessSync(path.join(here, `site/art/${c.art}-${f}`));
  fs.mkdirSync(path.join(out, c.slug), { recursive:true });
  fs.copyFileSync(path.join(here, `qr/${c.slug}.svg`), path.join(out, c.slug, 'qr.svg'));
  const n = esc(c.name), fan = fanOffer(c);
  /* The hoops alternate dark and light down the shirt; the Super Fan hoop, when there is one, is a dark one, so the two after it swap. */
  const tone = dark => (dark ? 'hoop dark' : 'hoop');
  const club = fan ? `<div class="hoop dark club"><h2>Back ${n}</h2>
<p>Super Fan is a one-off £3.99 in the iPhone app. ${n} gets ${fan.share}% of what Apple pays us for every one, after Apple's commission and VAT, paid every three months.</p>
<p>You get:</p>
<ul><li>Everything in the Full Game</li><li>${n}'s colours on the game's home screen</li><li>The club's name on your Super Fan badge</li><li>A gold Super Fan trophy for ${n}</li><li>${n} first in Career and Championship</li></ul>
<p>We don't learn who bought it, and nor does the club. Grown-up Super Fans (18 and over) can ask for their name to go on the ${n} Supporters' Wall, on <a href="/play/superfan.html">our Super Fan page</a>.</p>
${appStore ? `<a class="btn" href="${esc(appStore)}">Get Super Fan in the iPhone App</a>` : '<p class="soon">The iPhone app is still in the changing room, not on the App Store yet.</p>'}
</div>
` : '';
  const page = head(`Play as ${c.name} in Tryline Rugby`, fan ? `Pull on the ${c.name} shirt and play proper rugby on your phone. Learn the game, and back the club with Super Fan.` : `Pull on the ${c.name} shirt and play proper rugby on your phone, and learn the game as you go.`, { css:'microsite.css', theme:c.trim, image:`art/${c.art}-share.jpg` }) + `<body style="--dark:${c.kit};--light:${c.trim};--letters:${[...c.name].length}">
<header class="players">
<p class="game">Tryline Rugby</p>
<img src="/art/${c.art}-960.webp" srcset="/art/${c.art}-640.webp 640w, /art/${c.art}-960.webp 960w" sizes="(min-width:760px) 46vw, 112vw" width="${c.artSize[0]}" height="${c.artSize[1]}" alt="${esc(c.artAlt)}">
</header>
<main class="shirt">
<div class="hoop dark name"><h1>${n}</h1></div>
<div class="hoop"><h2>Picked first, at last</h2><p>${esc(c.line)}</p></div>
<div class="hoop dark play">
<a class="btn" href="/play/#club=${encodeURIComponent(c.name)}">Play as ${n}</a>
${appStore ? `<a class="btn app" href="${esc(appStore)}">Get the iPhone App</a>\n` : ''}</div>
<div class="hoop learn"><h2>Learn it on the sofa</h2><p>Play as Minis, Juniors or Adults: proper rugby at every age, made easier for the Minis. In the training games the youngest play tag, with the contact games switched off.</p><p>${esc(TRAINING)}</p></div>
${club}<div class="${tone(!fan)} pass"><img src="qr.svg" width="132" height="132" alt="QR code for this page"><div><h2>Offload to a mate</h2><p>Hold your phone up and let a teammate scan the code. It's the cleanest pass you'll make all weekend.</p></div></div>
<footer class="${tone(!!fan)} foot"><p>An independent game, not run by the club.<br>${links}</p></footer>
</main>
</body>
</html>
`;
  write(`${c.slug}/index.html`, page);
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
