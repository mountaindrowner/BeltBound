# Security

## Reporting

Report suspected vulnerabilities or exposed credentials privately to the repository owner (for example through GitHub's private vulnerability reporting on this repository, if enabled). Do not open a public issue containing secrets or exploit details.

## Secret handling

- The game is offline-first and ships with no API keys, accounts or telemetry.
- Never commit `.env` files, signing keys, keystores, provisioning profiles or tokens; `.gitignore` and `npm run validate:repo` guard the common cases, but they are not a substitute for care.
- Build, test, art compilation and CI need no secrets. External generators (e.g. PixelLab) are used only with explicit owner approval and are never called from scripts or CI.
- If a secret is exposed: stop distribution, tell the owner, rotate or revoke the credential. Rewriting history needs separate approval.

## Supply chain

Dependencies are pinned exactly in `package.json` with a committed lockfile and no install lifecycle scripts of our own. CI actions are pinned to full commit SHAs and run with `contents: read` only.
