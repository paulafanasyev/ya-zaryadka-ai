# REG.RU VPS deployment

Target: new REG.RU VPS `159.200.2.168`. This workflow is deliberately separate from `deploy-regru.yml`, which targets the legacy shared-hosting document root. It does not change DNS, Nginx virtual hosts, TLS, or the old server.

## One-time prerequisites on the VPS

1. Confirm Ubuntu 24.04 and install Docker Engine + Compose plugin from Docker's official apt repository.
2. Create `/opt/ya-zaryadka-ai/.env` with mode 600. Use a newly generated strong POSTGRES_PASSWORD and set:
   - `POSTGRES_PASSWORD`
   - `YZ_ADMIN_EMAILS`
   - `YZ_PUBLIC_APP_URL=https://я-зарядка.рф`
   - `YZ_API_PUBLIC_URL=https://я-зарядка.рф`
   - `YZ_ALLOWED_ORIGINS=https://я-зарядка.рф,https://www.я-зарядка.рф,capacitor://localhost,https://localhost,http://localhost`
   - `YZ_DATA_LOCATION_CONFIRMED=false`
   - `YZ_CLOUD_ENABLED=false`
   - `YZ_PAYMENTS_ENABLED=false`
   - `YZ_FISCALIZATION_CONFIRMED=false`
   Keep all T-Bank/AI credentials empty until separately approved and configured.
3. Add GitHub Actions environment `regru-vps-production` secrets:
   - `REGRU_VPS_SSH_KEY`: dedicated deployment private key authorized for root on this VPS (prefer a dedicated non-root deploy account after bootstrap).
   - `REGRU_VPS_KNOWN_HOSTS`: verified host key line for `159.200.2.168` (obtain from the VPS console and verify against REG.RU; do not blindly trust ssh-keyscan output).
4. Dispatch workflow `Deploy Ya-Zaryadka to REG.RU VPS` with confirmation `DEPLOY_VPS_1592002168`.

## Safety behavior

- No DNS changes or old-server deletion.
- Deployment stops if the server .env, Docker, or Compose is missing.
- Database migrations use `IF NOT EXISTS`; an existing database is dumped before migration.
- API is bound to loopback port 3100 by Compose; do not expose PostgreSQL publicly.
- Cloud features, payments, and fiscalization stay disabled by default.
- Nginx site configuration, TLS issuance, external health checks, and DNS cutover remain separate gated steps.
