# REG.RU deployment setup — Я-Зарядка

This workflow publishes only the Я-Зарядка document root. It does not configure or touch any other domain.

## Confirmed hosting constraints
REG.RU documentation says SSH/SFTP is available on virtual-hosting plans except Host-Light. On Hosting Linux, SSH access is available only under the primary hosting login; a separate SSH user cannot be created. SSH keys can be added through the hosting control panel. See:
- https://help.reg.ru/support/hosting/dostupy-i-podklyucheniye-panel-upravleniya-ftp-ssh/rabota-po-ssh-na-virtualnom-hostinge
- https://www.reg.ru/hosting/

Therefore, use a dedicated key pair for GitHub Actions, but the login remains the main hosting account. The key is not a separate restricted account. The workflow hard-checks the exact target directory to limit its own upload destination.

## Workflow
GitHub Actions → **Deploy Я-Зарядка to REG.RU** → Run workflow.
Required confirmation input: `DEPLOY_YA_ZARYADKA`. Manual-only; pushes to main never publish automatically.

## Required repository secrets
Create these in GitHub → Settings → Secrets and variables → Actions:

| Secret | Value |
|---|---|
| `REGRU_SFTP_HOST` | SSH/SFTP server address from REG.RU hosting service → Accesses |
| `REGRU_SFTP_PORT` | SSH/SFTP port shown in the hosting service |
| `REGRU_SFTP_USER` | Main hosting login (not ISPmanager panel login) |
| `REGRU_SSH_PRIVATE_KEY` | Private half of the dedicated deploy key; never commit or send it in chat |
| `REGRU_SSH_KNOWN_HOSTS` | Verified known_hosts entry for exact host and port |
| `REGRU_REMOTE_PATH` | Exactly `/var/www/u3590869/data/www/xn----8sbapnu4bzhe.xn--p1ai` |

Do not use the REG.RU control-panel password or API password. Do not paste credentials into chat.

## Hosting-side setup
1. Open REG.RU → Hosting service → **Accesses**.
2. Confirm SSH/SFTP access is enabled and obtain the exact server address, port and main hosting login.
3. Generate a dedicated Ed25519 key pair for this deployment. Add only its public key in the hosting panel's SSH keys section (or follow the panel's documented key-import flow).
4. Obtain the server host-key fingerprint from REG.RU support or trusted hosting documentation, then construct the known_hosts entry. Do not blindly trust an unverified `ssh-keyscan` result.
5. Add the six GitHub Actions secrets listed above.

Because REG.RU's shared-hosting SSH login is the main hosting account, this key has the permissions of that account. Protect it as a production credential. If REG.RU offers no key-based authentication for this specific service, stop and ask support for the supported secure CI/SFTP method; do not put the hosting password in GitHub.

## Safety and scope
- Manual-only deployment; explicit confirmation string required.
- The remote path is hard-checked against the Я-Зарядка document root.
- Upload uses native SFTP and does not issue remote delete commands.
- No database migrations, API activation, DNS changes, SSL changes, or other-domain changes are performed.
- After upload, the workflow checks the remote `DEPLOY_STAMP.txt`.
- A successful workflow proves file transfer and stamp verification, not full production functional testing.
