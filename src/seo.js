'use strict';

// Builders for schema.org JSON-LD. Rendered into <script type="application/ld+json">.

function founder(site) {
  const person = site.about && site.about.person;
  const node = { '@type': 'Person', name: person ? person.name : 'Benita Jones' };
  if (person) {
    node.jobTitle = person.title;
    node.image = `${site.origin}${person.photo.src}`;
  }
  return node;
}

function organization(site) {
  return {
    '@type': 'ProfessionalService',
    '@id': `${site.origin}/#org`,
    name: site.brand.name,
    legalName: site.brand.legalName,
    description: site.brand.description,
    url: `${site.origin}/`,
    logo: `${site.origin}${site.brand.logo.src}`,
    founder: founder(site),
  };
}

function absolute(site, src) {
  return src.startsWith('http') ? src : `${site.origin}${src}`;
}

function workItem(site, item) {
  const node = {
    '@type': site.id === 'tech' ? 'SoftwareSourceCode' : 'VisualArtwork',
    name: item.title,
    image: absolute(site, item.image.src),
    creator: { '@id': `${site.origin}/#org` },
  };
  if (item.summary) node.description = item.summary;
  if (item.hasPage) node.url = `${site.origin}/work/${item.slug}`;
  if (item.repo) node.codeRepository = item.repo;
  if (item.tags) node.keywords = item.tags.join(', ');
  if (site.id === 'art') node.artform = item.category;
  return node;
}

function graph(nodes) {
  return { '@context': 'https://schema.org', '@graph': nodes };
}

function forPage(site, page, extra = {}) {
  const nodes = [organization(site)];
  if (page === 'services') {
    nodes.push({
      '@type': 'ItemList',
      name: `${site.brand.name} services`,
      itemListElement: site.services.map((s, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: {
          '@type': 'Service',
          name: s.name,
          description: s.summary,
          provider: { '@id': `${site.origin}/#org` },
          ...(s.stack ? { keywords: s.stack.join(', ') } : {}),
        },
      })),
    });
  }
  if (page === 'work') {
    nodes.push({
      '@type': 'ItemList',
      name: site.work.title,
      itemListElement: site.work.items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, item: workItem(site, item) })),
    });
  }
  if (page === 'work-item') nodes.push(workItem(site, extra.item));
  if (page === 'about') {
    nodes.push({ '@type': 'AboutPage', name: `About ${site.brand.name}`, url: `${site.origin}/about`, mainEntity: founder(site) });
  }
  if (page === 'contact') nodes.push({ '@type': 'ContactPage', name: site.contact.title, url: `${site.origin}/contact` });
  return graph(nodes);
}

/** Serialize JSON-LD safely for inline <script> (no "</script>" breakouts). */
function serialize(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

module.exports = { forPage, serialize };
