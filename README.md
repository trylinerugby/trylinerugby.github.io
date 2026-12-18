# Tryline Rugby Sevens: the website

https://trylinerugby.github.io/ serves the web game at `/play/`, and a page for each club to share or put on a poster.

- **Club pages:** `clubs.json`. `slug` is the address (`/farnham`), and can be anything short; `name` is the club exactly as the game names it, `kit` and `trim` are its colours. Add a club there and the next publish gives it a page.
- **Microsites:** a club with `art` in `clubs.json` gets the fuller page in its own hoops (`site/microsite.css`) instead of the plain one. It needs `site/art/<art>-640.webp`, `-960.webp` and `-share.jpg` (1200 x 630, the picture a shared link shows), `artSize`, `artAlt`, a one-sentence `line` (the hook under "Picked first, at last"), and `qr/<slug>.svg`. Keep the kit to the club's colours: no crest, sponsor or maker's logo.
- **Farnham's artwork** was made with an AI image generator (gpt-image-2.5 through ElevenLabs) on 17 December 2026. The players are invented. The stripes it drew on the boots were painted out, so they look like nobody's brand.
- **Super Fan hoop:** a club with `fan` in `clubs.json` (its key in the game's `FAN_CLUBS`, `src/store.js`) gets a Back the club hoop with its share, but only once the game has that club `agreed:true`. The share and the agreement are read from the game, so the page never shows a share before the club has confirmed it in writing, nor a different one from the app's. The price and the list of what Super Fan includes are written in `build.mjs`: keep them in step with the game's `superfan.html`. Until the club is agreed the page simply has no such hoop. Before setting a club to `agreed:true` in the game, make sure the game's `superfan.html` and `support.html` list Add Your Team under the Full Game, not Super Fan (gordonlindsay/games pull request 57), so the page and the page it links to agree.
- **App Store button:** set `appStore` in `clubs.json` to the app's link once the app is on sale. Every page then shows Get the iPhone App.
- **The game:** copied from the game's own repository on every publish: each push here, every morning, or by hand (Actions, Publish the site, Run workflow). Never edit the game here.
- **QR codes:** `qr/`. Each holds its club page's address, so the page can change without printing again. Keep the addresses working once a poster is up.

To build it on a computer: `node build.mjs <path to the trylinerugby folder> _site`
