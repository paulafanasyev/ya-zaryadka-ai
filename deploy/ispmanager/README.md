# Deploy Я-Зарядка AI on REG.RU / ISPmanager

Production is hosted on REG.RU. Vercel is preview-only.

## Hostnames

- Website: https://xn----8sbapnu4bzhe.xn--p1ai
- API: https://api.xn----8sbapnu4bzhe.xn--p1ai
- Existing ISPmanager website document root recorded during setup: www/xn----8sbapnu4bzhe.xn--p1ai

The API subdomain is the production convention prepared in the repository. Create its DNS record only after confirming the REG.RU server's public IP. Do not change the existing website A/AAAA records.

## ISPmanager setup

1. Confirm in the REG.RU account that the actual server/database region is in Russia. Keep `YZ_DATA_LOCATION_CONFIRMED=false` until verified.
2. Add DNS A record `api.xn----8sbapnu4bzhe.xn--p1ai` pointing to the same REG.RU server. Preserve the existing website DNS.
3. Issue SSL for the API subdomain in ISPmanager.
4. Create a PostgreSQL database and dedicated user in ISPmanager. Do not expose PostgreSQL to the public internet.
5. Create a Node.js application in ISPmanager:
   - Node.js version: 22
   - application directory: repository root (the full repository must be present because the API imports the existing `api/` Pico/video handlers)
   - startup file: `backend/server.js`
   - install dependencies from repository root: `npm install --omit=dev`
   - start command from repository root: `npm start`
   - port: the port assigned by ISPmanager; the app reads `PORT` from the environment.
6. Configure environment variables in ISPmanager, not in Git:
   - `NODE_ENV=production`
   - `YZ_DATA_REGION=ru`
   - `YZ_DATA_LOCATION_CONFIRMED=false` pending region verification
   - `YZ_CLOUD_ENABLED=false` pending privacy/consent/security readiness
   - `YZ_PUBLIC_APP_URL=https://xn----8sbapnu4bzhe.xn--p1ai`
   - `YZ_API_PUBLIC_URL=https://api.xn----8sbapnu4bzhe.xn--p1ai`
   - `YZ_ALLOWED_ORIGINS=https://xn----8sbapnu4bzhe.xn--p1ai,https://www.xn----8sbapnu4bzhe.xn--p1ai,capacitor://localhost,https://localhost,http://localhost`
   - `DATABASE_URL` using the host, database, user and password generated in ISPmanager
   - `YZ_ADMIN_EMAILS` set to the actual administrator login email
   - `YZ_PAYMENTS_ENABLED=false`
   - `YZ_FISCALIZATION_CONFIRMED=false`
7. Apply `backend/migrations/001_stream_platform.sql` to the REG.RU PostgreSQL database using ISPmanager's database manager/console.
8. Configure ISPmanager's Node.js reverse proxy / website binding so HTTPS requests for `api.xn----8sbapnu4bzhe.xn--p1ai` reach the Node.js app. Do not expose its internal port directly.
9. Verify `https://api.xn----8sbapnu4bzhe.xn--p1ai/health`. Expect HTTP 200 and `{"ok":true,"service":"ya-zaryadka-api","dataRegion":"ru"}`.
10. Only after region, privacy policy, parental consent, access/deletion process and security checks are approved, set `YZ_DATA_LOCATION_CONFIRMED=true` and `YZ_CLOUD_ENABLED=true`.
11. Publish the static website files into the existing REG.RU document root. Parent, admin and stream pages are configured to use the REG.RU API.
12. Keep acquiring disabled until T-Bank and Alfa-Bank merchant credentials, callback URLs, sandbox tests, merchant contract and 54-FZ fiscalization are verified. Enable both payment flags only after that.

## Production boundaries

- REG.RU: website, API, PostgreSQL, parent/child profiles, statistics, stream attendance and payment state.
- Vercel: UI previews only; no production data, credentials or production database connection.
- GitHub Actions: code validation and build artifacts only; no GitHub Pages production publishing.
- Never commit filled `.env`, bank credentials, database passwords or user tokens.

## Stream limitation

The current stream module manages schedules, opens an external HTTPS stream and records explicit attendance. It does not host video or prove actual watch duration. Embedded live video and verified watch-time require a separate video platform integration.
