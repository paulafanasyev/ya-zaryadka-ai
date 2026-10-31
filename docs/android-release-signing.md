# Android release signing

The Android release workflow requires one permanent signing identity.

Required GitHub Repository Secrets:

- `YZ_KEYSTORE_B64` — base64 contents of the permanent JKS keystore.
- `YZ_KEYSTORE_PASSWORD` — keystore password.
- `YZ_KEY_ALIAS` — signing key alias.
- `YZ_KEY_PASSWORD` — private-key password.

The workflow intentionally has **no fallback key generation**. A release build fails when any of these secrets is missing.

The keystore itself must never be committed to this repository.

For future releases, preserve the same keystore and passwords. Replacing the keystore creates a different Android signing identity and breaks in-place updates for apps signed with the previous identity.

The current release line is 1.1.3. The Gurny 3D coach release uses versionCode 10103; keep the same permanent signing identity for all future updates. The workflow derives Android versionCode from the semantic version (for example, 1.0.3 -> 10003).

## One-time setup

Using GitHub CLI:

```bash
gh auth login
gh secret set YZ_KEYSTORE_B64 -R paulafanasyev/ya-zaryadka-ai < <(base64 -w0 ya-zaryadka-release.jks)
gh secret set YZ_KEYSTORE_PASSWORD -R paulafanasyev/ya-zaryadka-ai
gh secret set YZ_KEY_ALIAS -R paulafanasyev/ya-zaryadka-ai
gh secret set YZ_KEY_PASSWORD -R paulafanasyev/ya-zaryadka-ai
```

The password prompts above are intentional; do not place secret values in repository files.
