'use strict';

const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const { rateLimit } = require('express-rate-limit');

const config = require('./config');
const { sites, resolveSite, crossSiteUrl } = require('./sites');
const seo = require('./seo');
const contact = require('./contact');

const ROOT = path.join(__dirname, '..');

function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.set('view engine', 'ejs');
  app.set('views', path.join(ROOT, 'views'));
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'"],
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: config.isProduction ? [] : null,
        },
      },
    })
  );
  app.use(compression());

  // Bare domain -> hub host (www.), so search engines see one canonical host.
  app.use((req, res, next) => {
    if (config.canonicalRedirects && req.hostname === config.baseDomain && config.hosts.hub !== config.baseDomain) {
      return res.redirect(301, `${config.protocol}://${config.hosts.hub}${req.originalUrl}`);
    }
    next();
  });

  const staticOpts = { maxAge: config.isProduction ? '7d' : 0 };
  app.use(express.static(path.join(ROOT, 'public'), { ...staticOpts, dotfiles: 'allow' }));
  app.use('/fonts', express.static(path.join(ROOT, 'node_modules/@fontsource/oswald/files'), { maxAge: '365d', immutable: true }));

  // Attach the current site and shared view helpers.
  app.use((req, res, next) => {
    const site = resolveSite(req.hostname);
    req.site = site;
    res.locals.site = site;
    res.locals.sites = sites;
    res.locals.path = req.path;
    res.locals.year = new Date().getFullYear();
    res.locals.crossSiteUrl = (id, p) => crossSiteUrl(id, req, p);
    res.locals.canonical = `${site.origin}${req.path === '/' ? '/' : req.path.replace(/\/$/, '')}`;
    res.locals.jsonLd = (data) => seo.serialize(data);
    next();
  });

  // Old single-site URLs.
  const legacy = { '/home': '/', '/craft': '/work', '/index.html': '/' };
  app.get(Object.keys(legacy), (req, res) => {
    if (req.site.id === 'hub' && req.path === '/craft') return res.redirect(301, '/');
    res.redirect(301, legacy[req.path]);
  });

  const render = (res, view, locals) => res.render(view, locals);

  app.get('/', (req, res) => {
    const site = req.site;
    if (site.id === 'hub') {
      return render(res, 'pages/hub', { title: site.brand.name, description: site.brand.description, ld: seo.forPage(site, 'home') });
    }
    render(res, 'pages/home', {
      title: `${site.brand.name}: ${site.brand.tagline}`,
      description: site.brand.description,
      featured: site.work ? site.work.items.slice(0, 3) : [],
      ld: seo.forPage(site, 'home'),
    });
  });

  // Everything below is per-subdomain. Send hub visitors to the tech side,
  // which is the primary focus, for links like /contact from the old site.
  const subOnly = (req, res, next) => {
    if (req.site.id !== 'hub') return next();
    res.redirect(301, crossSiteUrl('tech', req, req.originalUrl));
  };

  app.get('/services', subOnly, (req, res) => {
    const site = req.site;
    render(res, 'pages/services', {
      title: `Services | ${site.brand.name}`,
      description: `${site.services.map((s) => s.name).join(', ')}.`,
      ld: seo.forPage(site, 'services'),
    });
  });

  // The About page lives on the hub; the studios link to it.
  app.get('/about', (req, res, next) => {
    const site = req.site;
    if (!site.about || !site.about.person) {
      return sites.hub.about ? res.redirect(301, crossSiteUrl('hub', req, '/about')) : next();
    }
    render(res, 'pages/about', {
      title: `About | ${site.brand.name}`,
      description: site.about.paragraphs[0],
      ogImage: site.about.person.photo.src,
      ld: seo.forPage(site, 'about'),
    });
  });

  // Sites without a portfolio (tech) fold work into the services page.
  const needsWork = (req, res, next) => (req.site.work ? next() : res.redirect(301, '/services'));

  app.get('/work', subOnly, needsWork, (req, res) => {
    const site = req.site;
    render(res, 'pages/work', {
      title: `${site.work.title} | ${site.brand.name}`,
      description: site.work.intro,
      ld: seo.forPage(site, 'work'),
    });
  });

  app.get('/work/:slug', subOnly, needsWork, (req, res, next) => {
    const site = req.site;
    const item = site.work.items.find((i) => i.slug === req.params.slug && i.hasPage);
    if (!item) return next();
    render(res, 'pages/work-item', {
      title: `${item.title} | ${site.brand.name}`,
      description: item.summary,
      ogImage: item.image.src,
      item,
      ld: seo.forPage(site, 'work-item', { item }),
    });
  });

  const contactLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) => renderContact(req, res, { status: 429, formError: 'Too many messages from your connection. Please try again in 15 minutes.' }),
  });

  function renderContact(req, res, { status = 200, values = {}, errors = {}, formError = '' } = {}) {
    const site = req.site;
    res.status(status);
    render(res, 'pages/contact', {
      title: `${errors && Object.keys(errors).length ? 'Error: ' : ''}${site.contact.title} | ${site.brand.name}`,
      description: site.contact.intro,
      values,
      errors,
      formError,
      ld: seo.forPage(site, 'contact'),
    });
  }

  app.get('/contact', subOnly, (req, res) => renderContact(req, res));

  app.post('/contact', subOnly, contactLimiter, express.urlencoded({ extended: false, limit: '20kb' }), async (req, res, next) => {
    const site = req.site;
    const body = req.body || {};
    if (contact.isSpam(body)) return res.redirect(303, '/contact/thanks');
    const { values, errors } = contact.validate(body, site.contact.reasons);
    if (Object.keys(errors).length) return renderContact(req, res, { status: 422, values, errors });
    try {
      await contact.deliver(site, values);
      res.redirect(303, '/contact/thanks');
    } catch (err) {
      console.error('[contact] send failed', err);
      renderContact(req, res, {
        status: 502,
        values,
        formError: 'Sorry, your message could not be sent right now. Please try again later.',
      });
    }
  });

  app.get('/contact/thanks', subOnly, (req, res) => {
    render(res, 'pages/thanks', { nextHref: req.site.work ? '/work' : '/services', title: `Message sent | ${req.site.brand.name}`, description: req.site.contact.intro, noindex: true });
  });

  app.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(`User-agent: *\nAllow: /\n\nSitemap: ${req.site.origin}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const site = req.site;
    const paths = site.id === 'hub' ? ['/'] : ['/', '/services', '/contact'];
    if (site.about && site.about.person) paths.push('/about');
    if (site.work) paths.push('/work', ...site.work.items.filter((i) => i.hasPage).map((i) => `/work/${i.slug}`));
    const urls = paths.map((p) => `  <url><loc>${site.origin}${p}</loc></url>`).join('\n');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  });

  app.use((req, res) => {
    res.status(404);
    render(res, 'pages/404', { title: `Page not found | ${req.site.brand.name}`, description: 'Page not found', noindex: true });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).type('text/plain').send('Something went wrong.');
  });

  return app;
}

module.exports = { createApp };
