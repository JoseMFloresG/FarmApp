# Cloudflare Tunnel Deployment

Target deployment for the NUC Ubuntu Server:

- `https://farm.fgjose.com` -> frontend PWA
- `https://api.fgjose.com` -> backend API

No router ports need to be opened when Cloudflare Tunnel is running on the NUC.

## Copy Repo To The NUC

From your workstation:

```bash
scp -r farm-irrigation user@nuc:/opt/ifarm
```

Or clone from Git on the NUC:

```bash
sudo mkdir -p /opt/ifarm
sudo chown "$USER":"$USER" /opt/ifarm
git clone <your-repo-url> /opt/ifarm
```

## Backend Production Env

Create the production env file:

```bash
cd /opt/ifarm
cp deployment/backend.prod.env.example deployment/backend.prod.env
```

Generate a bcrypt password hash. Do not store the plain password.

```bash
cd backend
npm install
node -e "const bcrypt=require('bcrypt'); bcrypt.hash('your-admin-password', 12).then(console.log)"
```

Edit `deployment/backend.prod.env`:

```env
NODE_ENV=production
PORT=3000
PUBLIC_APP_URL=https://farm.fgjose.com
PUBLIC_API_URL=https://api.fgjose.com
DEVICE_MODE=demo
DEVICE_BASE=http://localhost:4000
JWT_SECRET=replace-this-with-a-long-random-secret
ADMIN_USERNAME=admin
ADMIN_PASSWORD_HASH=replace-with-bcrypt-hash
```

Use `DEVICE_MODE=demo` until simulator or hardware is intentionally connected.

## Frontend Environment

For production builds, `frontend/.env.production` should contain:

```env
VITE_API_BASE=https://api.fgjose.com
```

## Docker Compose

From the repo root on the NUC:

```bash
docker compose -f deployment/docker-compose.prod.yml up -d --build
```

Check status:

```bash
docker compose -f deployment/docker-compose.prod.yml ps
docker compose -f deployment/docker-compose.prod.yml logs -f backend
```

Local health check:

```bash
curl http://localhost:3000/api/health
```

## Cloudflare Tunnel Routing

Configure two public hostnames in Cloudflare Zero Trust:

```text
farm.fgjose.com -> http://localhost:5173
api.fgjose.com  -> http://localhost:3000
```

## Verify From iPhone

Turn off Wi-Fi so the iPhone uses mobile data, then open:

```text
https://farm.fgjose.com
```

Login with the admin username and password. Then verify the public backend:

```text
https://api.fgjose.com/api/health
```
