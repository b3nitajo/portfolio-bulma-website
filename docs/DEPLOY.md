# Deploying and DNS

The site runs on Heroku today: `www.cultivating-craft.com` is a CNAME to a `*.herokudns.com` target,
and GoDaddy forwards the bare domain to `www`. The new app keeps that setup and adds two subdomains
to the **same** Heroku app. No new app or extra dyno is needed.

## 1. Heroku config (one time)

The old app used `EMAIL_PASS` and `JAWSDB_URL`. The new app no longer uses a database
(contact messages are emailed only), and reads these instead. `EMAIL_PASS` still works as a fallback
for `SMTP_PASS`.

```sh
heroku config:set -a <your-app> \
  NODE_ENV=production \
  SMTP_HOST=smtp.office365.com SMTP_PORT=587 \
  SMTP_USER=benitajones@cultivating-craft.com \
  MAIL_FROM=benitajones@cultivating-craft.com \
  CONTACT_TO=benitajones@cultivating-craft.com
# If EMAIL_PASS is already set you can leave it; otherwise:
heroku config:set -a <your-app> SMTP_PASS=...
```

> Microsoft is retiring basic-auth SMTP for Exchange Online. If sends start failing with an
> authentication error, either enable "Authenticated SMTP" for the mailbox in the Microsoft 365 admin
> center, or switch `SMTP_*` to a transactional provider (Postmark, SendGrid, Resend, etc.).

After confirming the new site works you can remove the JawsDB add-on to save cost
(`heroku addons:destroy jawsdb -a <your-app>`). Export old submissions first if you want them.

## 2. Add the subdomains to Heroku

```sh
heroku domains:add tech.cultivating-craft.com -a <your-app>
heroku domains:add art.cultivating-craft.com -a <your-app>
heroku domains -a <your-app>
```

The last command prints a **DNS Target** for each domain, something like
`random-words-abc123.herokudns.com`. Each subdomain gets its own target. Copy them for step 3.
(Dashboard alternative: app → Settings → Domains → Add domain.)

## 3. Add the records in GoDaddy

GoDaddy → My Products → cultivating-craft.com → DNS → **Add New Record**, twice:

| Type | Name | Value | TTL |
| --- | --- | --- | --- |
| CNAME | `tech` | the DNS target Heroku showed for tech.cultivating-craft.com | 1 hour |
| CNAME | `art` | the DNS target Heroku showed for art.cultivating-craft.com | 1 hour |

Don't change the existing `www` CNAME or the domain forwarding for the bare domain.
Don't add a trailing dot in GoDaddy; it adds one for you.

## 4. HTTPS

Heroku's Automated Certificate Management (ACM) issues certificates for the new domains on its own
once DNS resolves, usually within an hour. Check with `heroku certs:auto -a <your-app>`.
If ACM is off: `heroku certs:auto:enable -a <your-app>`.

## 5. Deploy

Heroku runs `npm run build` (compiles Sass) automatically, then `npm start` via the `Procfile`.
Merge the pull request and deploy the way you do today (GitHub auto-deploy or `git push heroku main`).

## 6. After launch

- Submit `https://tech.cultivating-craft.com/sitemap.xml` and `https://art.cultivating-craft.com/sitemap.xml`
  in Google Search Console (add each subdomain as a property, or use a Domain property).
- Old links (`/home`, `/craft`, `/contact`) redirect to the new pages with 301s.
