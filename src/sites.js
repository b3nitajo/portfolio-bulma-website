'use strict';

const path = require('node:path');
const fs = require('node:fs');
const config = require('./config');

const CONTENT_DIR = path.join(__dirname, '..', 'content');
const SITE_IDS = ['hub', 'tech', 'art'];

function loadSite(id) {
  const file = path.join(CONTENT_DIR, `${id}.json`);
  const site = JSON.parse(fs.readFileSync(file, 'utf8'));
  site.id = id;
  site.host = config.hosts[id];
  site.origin = `${config.protocol}://${site.host}`;
  if (site.work) {
    const slugs = new Set();
    for (const item of site.work.items) {
      if (slugs.has(item.slug)) throw new Error(`Duplicate work slug "${item.slug}" in ${id}.json`);
      slugs.add(item.slug);
      // Only items with a written summary get their own page; image-only
      // pieces live on the portfolio grid.
      item.hasPage = Boolean(item.summary);
    }
    site.work.categories = [...new Set(site.work.items.map((i) => i.category))];
  }
  return site;
}

const sites = Object.fromEntries(SITE_IDS.map((id) => [id, loadSite(id)]));

/**
 * Pick the site for a request hostname.
 * tech.<anything> -> tech, art.<anything> -> art, everything else -> hub.
 * Matching on the first label means tech.localhost, tech.staging.example.com
 * and the production host all work without extra config.
 */
function resolveSite(hostname = '') {
  if (config.forceSite && sites[config.forceSite]) return sites[config.forceSite];
  const host = hostname.toLowerCase();
  for (const id of ['tech', 'art']) {
    if (host === config.hosts[id] || host.startsWith(`${id}.`)) return sites[id];
  }
  return sites.hub;
}

/** Absolute URL to another site, keeping the current dev host/port when local. */
function crossSiteUrl(targetId, req, pathname = '/') {
  const host = req.hostname || '';
  if (host.endsWith('localhost')) {
    const port = req.socket?.localPort ? `:${req.socket.localPort}` : '';
    const sub = targetId === 'hub' ? '' : `${targetId}.`;
    return `http://${sub}localhost${port}${pathname}`;
  }
  return `${sites[targetId].origin}${pathname}`;
}

module.exports = { sites, resolveSite, crossSiteUrl, SITE_IDS };
