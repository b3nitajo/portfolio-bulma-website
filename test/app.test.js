'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../src/app');

let server;
let base;

before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

// fetch() can't override Host, so use node:http to simulate each subdomain.
function get(path, host, { method = 'GET', body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(base + path, { method, headers: { host, ...headers } }, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (c) => (data += c));
      res.on('end', () =>
        resolve({ status: res.statusCode, headers: { get: (h) => res.headers[h.toLowerCase()] }, text: async () => data })
      );
    });
    req.on('error', reject);
    req.end(body ? String(body) : undefined);
  });
}

test('subdomains render their own site', async () => {
  const tech = await (await get('/', 'tech.cultivating-craft.com')).text();
  const art = await (await get('/', 'art.cultivating-craft.com')).text();
  const hub = await (await get('/', 'www.cultivating-craft.com')).text();
  assert.match(tech, /<title>Cultivating Craft Tech/);
  assert.match(art, /<title>Cultivating Craft Art/);
  assert.match(hub, /tech\.cultivating-craft\.com/);
  assert.match(hub, /art\.cultivating-craft\.com/);
});

test('every page has one h1, a skip link and a main landmark', async () => {
  for (const [host, path] of [['tech.x', '/'], ['tech.x', '/services'], ['tech.x', '/contact'], ['x', '/about'], ['art.x', '/work'], ['x', '/']]) {
    const html = await (await get(path, host)).text();
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${host}${path} h1 count`);
    assert.match(html, /class="skip-link" href="#main"/);
    assert.match(html, /<main id="main"/);
    assert.match(html, /<html lang="en"/);
    assert.match(html, /application\/ld\+json/);
  }
});

test('portfolio is server-rendered as a list for SEO', async () => {
  const html = await (await get('/work', 'art.cultivating-craft.com')).text();
  assert.match(html, /<ul class="tile-grid" role="list"/);
  assert.match(html, /<article class="tile-card/);
  assert.match(html, /"@type":"ItemList"/);
});

test('www and legacy paths redirect', async () => {
  const apex = await get('/craft', 'cultivating-craft.com');
  assert.equal(apex.status, 301);
  assert.equal(apex.headers.get('location'), 'https://www.cultivating-craft.com/craft');
  const wwwCraft = await get('/craft', 'www.cultivating-craft.com');
  assert.equal(wwwCraft.headers.get('location'), '/');
  const craft = await get('/craft', 'art.cultivating-craft.com');
  assert.equal(craft.headers.get('location'), '/work');
  const contact = await get('/contact', 'www.cultivating-craft.com');
  assert.equal(contact.headers.get('location'), 'https://tech.cultivating-craft.com/contact');
});

test('tech folds work into services', async () => {
  const work = await get('/work', 'tech.cultivating-craft.com');
  assert.equal(work.status, 301);
  assert.equal(work.headers.get('location'), '/services');
  const item = await get('/work/deja-brew', 'tech.cultivating-craft.com');
  assert.equal(item.headers.get('location'), '/services');
  const html = await (await get('/services', 'tech.cultivating-craft.com')).text();
  assert.match(html, /Four51/);
  assert.match(html, /id="stack"/);
  const sm = await (await get('/sitemap.xml', 'tech.cultivating-craft.com')).text();
  assert.doesNotMatch(sm, /\/work/);
  const techAbout = await get('/about', 'tech.cultivating-craft.com');
  assert.equal(techAbout.headers.get('location'), 'https://www.cultivating-craft.com/about');
  const hubSm = await (await get('/sitemap.xml', 'www.cultivating-craft.com')).text();
  assert.match(hubSm, /www\.cultivating-craft\.com\/about/);
  const home = await (await get('/', 'tech.cultivating-craft.com')).text();
  assert.match(home, /href="https:\/\/www\.cultivating-craft\.com\/about"/);
});

test('sitemap and robots are per site', async () => {
  const sm = await (await get('/sitemap.xml', 'art.cultivating-craft.com')).text();
  assert.match(sm, /https:\/\/art\.cultivating-craft\.com\/work/);
  const robots = await (await get('/robots.txt', 'tech.cultivating-craft.com')).text();
  assert.match(robots, /Sitemap: https:\/\/tech\.cultivating-craft\.com\/sitemap\.xml/);
});

const post = (body, host = 'tech.cultivating-craft.com') =>
  get('/contact', host, { method: 'POST', body: new URLSearchParams(body), headers: { 'content-type': 'application/x-www-form-urlencoded' } });

test('contact form shows accessible errors', async () => {
  const res = await post({ name: '', email: 'nope', reason: 'x', message: '' });
  assert.equal(res.status, 422);
  const html = await res.text();
  assert.match(html, /<title>Error: /);
  assert.match(html, /aria-invalid="true"/);
  assert.match(html, /aria-describedby="email-hint email-error"/);
  assert.match(html, /href="#email"/);
});

test('contact form escapes input and accepts valid messages', async () => {
  const bad = await (await post({ name: '<script>x</script>', email: '', reason: '', message: '' })).text();
  assert.doesNotMatch(bad, /<script>x<\/script>/);
  const ok = await post({ name: 'Ada', email: 'ada@example.com', reason: 'Accessibility audit', message: 'Please audit my site.' });
  assert.equal(ok.status, 303);
  assert.equal(ok.headers.get('location'), '/contact/thanks');
});

test('honeypot submissions are dropped silently', async () => {
  const res = await post({ name: 'Bot', email: 'b@b.co', reason: 'Accessibility audit', message: 'spam spam spam', website: 'http://spam' });
  assert.equal(res.status, 303);
});
