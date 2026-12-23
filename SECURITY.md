# Security

Wash N' Go is a static portfolio demo. It has no server runtime, no accounts, and no payment flow.

## Reporting

Report a security issue through `site/.well-known/security.txt`.

Contact: founder@mitchellmanelius.studio

Please include the affected path, a short description, and steps to reproduce. Do not include personal data that is not needed to explain the issue.

## Scope

In scope:

- The static files under `site/`
- Header policy in `site/_headers`
- The test suite and CI workflow in this repository

Out of scope:

- The fictional laundromat story, prices, and sample machine board
- Third-party sites linked only as the studio return destination

## Demo guarantees

- Pages are marked `noindex, nofollow`.
- Forms and checkout controls are disabled and send no data.
- Scripts stay on this origin and do not call the network.
- The Content Security Policy starts from `default-src 'none'`.
