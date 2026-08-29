# Production deployment

WebProfileIFA runs on the VPS with this layout:

- NestJS backend: `127.0.0.1:3000`
- Next.js frontend: `127.0.0.1:3001`
- Public entrypoint: Nginx for `ilhamfirmanashari.my.id`
- Application root: `/var/www/WebProfileIFA`

Both Node.js services are bound to loopback. Only Nginx listens on public ports
80 and 443.

Before reloading Nginx, always run:

```bash
nginx -t
```

To provision or replace the TLS certificate, run:

```bash
certbot --nginx \
  -d ilhamfirmanashari.my.id \
  -d www.ilhamfirmanashari.my.id \
  --redirect
```
