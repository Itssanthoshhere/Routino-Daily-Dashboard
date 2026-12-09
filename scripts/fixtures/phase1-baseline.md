# Immutable Phase 1 measurement baseline

`phase1-baseline-user-data-route.ts.fixture` is a byte-for-byte copy of `app/api/user-data/route.ts` from commit `850d1e47e83f0fcfe23af59df6b726c08bd597b7`. It is test input, not application code.

- Git blob: `9ba7ad43cdddad05d500a6405c5bffa8908b37d8`
- SHA-256: `e35f85a8c6137ed5d2d5b43cdf7d94e6ef582f73336b115141b388a1be237ffe`

The transfer regression checks the pinned SHA-256 before executing this historical route against the same synthetic workspace and mocked storage as the current route. It retains before/after request, byte and backup-preparation assertions. The shared database save implementation is unchanged by this CI fix. No Git history or network access is needed at test time; GitHub Actions may keep its default shallow checkout.

To independently verify provenance in a full checkout, compare `git show 850d1e47e83f0fcfe23af59df6b726c08bd597b7:app/api/user-data/route.ts` with this file and recompute SHA-256. Do not regenerate this fixture from current source or update it when current behavior changes. A different comparison baseline requires a separate fixture and explicit provenance.
