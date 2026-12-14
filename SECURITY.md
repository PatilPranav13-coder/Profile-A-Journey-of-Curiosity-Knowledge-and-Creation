# Security Notes

## Scope

The Pranav Experience is a static, client-side personal profile game. It has no application server, authentication, payments, backend API, secrets, or privileged user data.

Progress is stored in each visitor's browser with LocalStorage. Visitors can modify or delete it. It must never be treated as proof of identity, authentication, entitlement, or server-side authorisation.

Do not commit secrets, API keys, access tokens, credentials, private personal data or private project material to this public repository.

## Implemented controls

- A restrictive Content Security Policy limits scripts to the same origin and the two pinned Three.js URLs (`three.module.js` and `three.core.js`), styles to same-origin CSS, connections to the same origin, and disables objects and frames.
- Three.js is pinned to version 0.187.0 on jsDelivr.
- Google Fonts have been removed to reduce third-party requests.
- Project links are checked against an exact GitHub owner and public-repository allowlist. Private repositories are excluded.
- External links use `noopener noreferrer` and `no-referrer`.
- Profile and project content is written as text. The game does not use unsafe HTML injection APIs.
- Saved progress has a maximum payload size, strict JSON parsing, a contiguous sequence of known task IDs, bounded star counts and unique known obstacle IDs.
- GitHub Actions are pinned to full commit SHAs, have read-only repository permissions and do not persist the checkout token.
- Automated tests cover malformed saves, progression tampering, link validation, CSP requirements, unsafe DOM sinks and dependency pinning.
- Dependabot checks GitHub Actions dependencies weekly.

## Static-hosting limitations

GitHub Pages does not let this repository set arbitrary HTTP response headers. The meta CSP provides useful defence-in-depth, but it cannot replace header-only controls such as:

- `Strict-Transport-Security` (HSTS)
- `X-Content-Type-Options: nosniff`
- CSP `frame-ancestors` or `X-Frame-Options`
- A full Permissions Policy
- CSP report endpoints

Configure those through hosting response headers when moving to a host or reverse proxy that supports them.

## Third-party dependency

Three.js is pinned on jsDelivr. Pinning prevents accidental version drift but does not remove CDN or supply-chain risk. For a higher-assurance deployment, vendor the reviewed module, serve it from the same origin and remove the external CDN from the CSP.

## Vulnerability reporting

Report security concerns privately to the repository owner through GitHub rather than publishing exploit details in a public issue. Include affected files, impact, reproduction steps and suggested mitigation.
