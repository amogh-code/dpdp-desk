# DPDP Desk

**[Stamp yes or no](https://amogh-code.github.io/dpdp-desk/)**

[![Three files tied in red tape, two rubber stamps and a tea shop](demo/cover.png)](https://amogh-code.github.io/dpdp-desk/)

A free WordPress plugin that makes trackers wait for a yes, built around India's data protection law.

- `plugin/dpdp-desk` is the plugin. `dpdp-desk.zip` is the same code, ready to install.
- `index.html` is the start page, `play.html` the hands-on desk. `product.html`, `about.html` and `made.html` cover what it does, what it can't do and how it's made.
- `shop.html` is the pretend shop with the plugin, `unasked.html` the same shop without it. `demo` holds their parts. The shop runs the plugin's own banner code against a pretend server.
- `blueprint.json` opens the plugin in WordPress Playground.
- `test/page.js` and `test/pages.js` check the desk and the pages: `npm i playwright && npx playwright install chromium && node test/page.js && node test/pages.js`
- `node tools/stamp.mjs` after changing any script or style, so returning browsers never mix old and new files. `tools/pictures.mjs` retakes the screenshots.

It is a tool, not legal advice, and it can't make a business compliant.

Built by Amogh Sai Krishnan. [All my cool projects](https://amogh-code.github.io/)

GPL-2.0-or-later. Fonts: Rozha One and Courier Prime, SIL Open Font License.
