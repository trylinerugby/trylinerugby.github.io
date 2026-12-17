# Tryline Rugby Sevens: the website

https://trylinerugby.github.io/ serves the web game at `/play/`, and a page for each club to share or put on a poster.

- **Club pages:** `clubs.json`. `slug` is the address (`/farnham`), `name` is the club exactly as the game names it, `kit` and `trim` are its colours. Add a club there and the next publish gives it a page.
- **App Store button:** set `appStore` in `clubs.json` to the app's link once the app is on sale. Every page then shows Get the iPhone App.
- **The game:** copied from the game's own repository on every publish: each push here, every morning, or by hand (Actions, Publish the site, Run workflow). Never edit the game here.
- **QR codes:** `qr/`. Each holds its club page's address, so the page can change without printing again. Keep the addresses working once a poster is up.

To build it on a computer: `node build.mjs <path to the trylinerugby folder> _site`
