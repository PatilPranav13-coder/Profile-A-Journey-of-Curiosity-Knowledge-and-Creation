# Security Notes

## Scope and data model

This is a static, client-side personal profile game. It has no application server, authentication, payment flow, backend API, secrets, or privileged user data. Progress is stored locally in the visitor's browser and is not trusted as proof of identity, access rights, or any server-side entitlement.

Do not put secrets, private personal data, tokens, or credentials in this repository or in browser storage.

## Controls implemented

- A restrictive Content Security Policy is delivered by a meta policy. It limits scripts to the site itself and the exact pinned Three.js module URL, restricts styles to same-origin CSS, disallows objects and frames, and limits connections.
- Three.js is pinned to release 0.187.0 rather than an unversioned CDN alias.
- Google Fonts have been removed to reduce third-party requests.
- Project links are checked against an exact GitHub owner and repository allowlist before becoming clickable. External links use `noopener noreferrer` and `no-referrer`.
- Project descriptions and saved game data are inserted as text, not parsed as HTML.
- No `eval`, `new Function`, `innerHTML`, or `document.write` is used by the game.
- Saved progress has a small input-size limit, strict JSON parsing, known chapter IDs only, de-duplication and strict boolean validation.
- GitHub Actions dependencies are pinned to full commit SHAs and the validation workflow uses read-only repository permissions.
- Automated tests cover progress tampering, invalid save payloads, URL validation, CSP configuration, unsafe DOM sinks and dependency pinning.

## Remaining deployment limitations

GitHub Pages serves this as a static site and does not let this repository set arbitrary HTTP response headers. The meta CSP therefore cannot provide header-only protections such as `frame-ancestors`, HSTS, `X-Content-Type-Options`, or a full Permissions Policy. If the project moves to a host that supports response headers, configure those there. Do not treat the client-side progress record as secure or tamper-proof.

The pinned Three.js module is still downloaded from jsDelivr. Pinning removes accidental version drift, but it does not eliminate third-party CDN or supply-chain risk. For a higher-assurance deployment, vendor the exact reviewed dependency into the repository and serve it from the same origin.

## Reporting a vulnerability

Please report security issues privately to the repository owner through GitHub rather than posting exploit details in a public issue. Include the affected path, impact, reproduction steps and any suggested mitigation.
