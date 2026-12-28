# REG.RU deployment setup — Я-Зарядка

This workflow publishes only the Я-Зарядка document root. It does not configure or touch any other domain.

## Workflow
GitHub Actions → **Deploy Я-Зарядка to REG.RU** → Run workflow.
The required confirmation input is `DEPLOY_YA_ZARYADKA`. The workflow is manual-only; pushes to main never publish automatically.

## Required repository secrets
Create these in GitHub → Settings → Secrets and variables → Actions:

| Secret | Value |
|---|---|
| `REGRU_SFTP_HOST` | Actual SSH/SFTP hostname shown by REG.RU for this hosting account |
| `REGRU_SFTP_PORT` | SSH port shown by REG.RU (usually 22; verify in panel) |
| `REGRU_SFTP_USER` | Dedicated deployment account username |
| `REGRU_SSH_PRIVATE_KEY` | Private key for that dedicated account; do not commit it |
| `REGRU_SSH_KNOWN_HOSTS` | Verified host-key line for the exact hostname and port |
| `REGRU_REMOTE_PATH` | Must be exactly `/var/www/u3590869/data/www/xn----8sbapnu4bzhe.xn--p1ai` |

Do not use the REG.RU control-panel password or API password. Do not paste credentials into chat.

## Hosting-side setup
In ISPmanager, create a separate SSH/SFTP deployment account restricted to the Я-Зарядка site directory if the hosting plan supports that restriction. Install the matching public key for that account. Confirm that SSH/SFTP access is enabled for the hosting service. Obtain the hostname, port, and server host-key fingerprint from REG.RU support/panel; do not trust an unverified `ssh-keyscan` result.

If the hosting plan does not permit SSH key authentication or restricted deployment users, stop here and use REG.RU-supported SFTP with a dedicated account after adapting the workflow. Never grant this workflow access to the whole hosting account if a site-scoped account is available.

## Safety
- Manual-only deployment; explicit confirmation string required.
- The remote path is hard-checked against the Я-Зарядка document root.
- Upload uses rsync without `--delete`; it will not delete remote files.
- No database migrations, API activation, DNS changes, SSL changes, or other-domain changes are performed.
- After upload, the workflow checks the remote `DEPLOY_STAMP.txt` against the published commit.
- A successful workflow proves file transfer and stamp verification, not full production functional testing.
