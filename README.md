# Cultivating Craft

One Express app that serves three sites by hostname:

| Host | Site | Content file |
| --- | --- | --- |
| `www.cultivating-craft.com` | Hub: pick Tech or Art | `content/hub.json` |
| `tech.cultivating-craft.com` | Web development, e-commerce, accessibility | `content/tech.json` |
| `art.cultivating-craft.com` | Logos, print, flyers, cards | `content/art.json` |

Each subdomain has Home, Services, Work (portfolio tiles with a list view) and Contact.
Pages are rendered on the server (EJS) with semantic HTML, canonical URLs, Open Graph tags,
schema.org JSON-LD, and a per-site `sitemap.xml` and `robots.txt`.

## Editing content

Everything you'd normally change lives in `content/*.json`: no code changes needed.

- **Brand / DBA:** edit the `brand` block (`name`, `shortName`, `badge`, `logo`, `tagline`).
  When the tech DBA is chosen, change `content/tech.json` → `brand` and drop a new logo in `public/images/`.
- **Services:** `services[]`.
- **Portfolio:** `work.items[]`. An item with a `summary` gets its own page at `/work/<slug>`;
  items without one appear only on the grid. Always write `image.alt` describing what the image shows.
- **Clients:** `clients.items[]` (hidden when empty).
- **Contact reasons:** `contact.reasons[]`.

## Local development

Requires Node 20+.

```sh
npm install
cp .env.example .env   # optional; leave SMTP_HOST empty to log messages instead of emailing
npm run dev
```

Then open http://localhost:8080 (hub), http://tech.localhost:8080 and http://art.localhost:8080.
`*.localhost` resolves to your machine in modern browsers. Or set `SITE=tech` to force one site.

```sh
npm test         # builds CSS and runs the test suite
npm run watch:css
```

## Accessibility

Targets WCAG 2.2 AA: skip link, landmarks, one `h1` per page, visible focus, `aria-current` navigation,
a keyboard-operable menu button, accessible form errors (error summary that takes focus,
`aria-invalid`, `aria-describedby`), reduced-motion and forced-colors support, and color pairs
checked for 4.5:1 contrast. Brand green `#669933` is only used on black or behind black text;
links on white use `#4a7323`.

## Deploying

See [docs/DEPLOY.md](docs/DEPLOY.md) for Heroku and GoDaddy DNS steps.
