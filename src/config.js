'use strict';

// All deployment settings come from environment variables so the same code
// runs locally, on staging and in production. See .env.example.
const env = process.env;

const baseDomain = env.BASE_DOMAIN || 'cultivating-craft.com';
const protocol = env.SITE_PROTOCOL || 'https';

module.exports = {
  port: Number(env.PORT) || 8080,
  isProduction: env.NODE_ENV === 'production',
  baseDomain,
  protocol,
  // Force a single site (useful for local dev without subdomains): tech | art | hub
  forceSite: env.SITE || '',
  hosts: {
    // www. is the hub because GoDaddy forwards the bare domain to www.
    hub: env.HUB_HOST || `www.${baseDomain}`,
    tech: env.TECH_HOST || `tech.${baseDomain}`,
    art: env.ART_HOST || `art.${baseDomain}`,
  },
  // Redirect old paths, and the bare domain to the hub host, when true.
  canonicalRedirects: env.CANONICAL_REDIRECTS !== 'false',
  mail: {
    host: env.SMTP_HOST || '',
    port: Number(env.SMTP_PORT) || 587,
    secure: env.SMTP_SECURE === 'true',
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || env.EMAIL_PASS || '',
    from: env.MAIL_FROM || env.SMTP_USER || '',
    to: env.CONTACT_TO || env.SMTP_USER || '',
  },
};
