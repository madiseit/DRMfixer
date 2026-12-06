# Contributing

Thanks for your interest in improving DRMfixer.

## Run locally

Install dependencies with `pnpm install`, then use:

```sh
pnpm dev:ui
pnpm dev
pnpm test
```

## Guidelines

- Keep the core in `packages/core` free of side effects. Route I/O and other effects through `Deps`.
- DRMfixer does not remove or bypass DRM or retrieve keys. Contributions requesting DRM circumvention will not be accepted.
- Open a GitHub issue for questions, bug reports, or feature ideas.
