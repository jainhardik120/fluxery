# Flow Editor Monorepo

A Turborepo-powered monorepo for the Flow Editor project.

## What's inside?

This monorepo uses [pnpm](https://pnpm.io) as a package manager and [Turborepo](https://turbo.build/repo) for orchestration.

### Apps and Packages

- `apps/web`: Next.js application for Flow Editor
- `apps/docs`: Nextra-based package documentation app
- `apps/scheduler`: Background scheduler service for cron-based flow triggers

### Getting Started

#### Prerequisites

- Node.js >= 20
- pnpm >= 9.15.4

#### Installation

```bash
pnpm install
```

#### Development

Run all apps in development mode:

```bash
pnpm dev
```

#### Build

Build all apps and packages:

```bash
pnpm build
```

#### Useful Commands

- `pnpm lint` - Lint all packages
- `pnpm typecheck` - Type-check all packages
- `pnpm format` - Format code with Prettier
- `pnpm clean` - Clean build artifacts
- `pnpm db:generate` - Generate database migrations
- `pnpm db:migrate` - Run database migrations

### Turborepo

This project uses Turborepo for:

- **Incremental builds** - Only rebuilds what changed
- **Content-aware hashing** - Never rebuilds the same work twice
- **Parallel execution** - Runs tasks across packages in parallel
- **Remote caching** - Share cache artifacts across machines (optional)

Learn more about [Turborepo](https://turbo.build/repo/docs).

### Remote Caching

Turborepo can use a technique known as [Remote Caching](https://turbo.build/repo/docs/core-concepts/remote-caching) to share cache artifacts across machines, enabling you to share build caches with your team and CI/CD pipelines.

To enable Remote Caching, run:

```bash
pnpm dlx turbo login
pnpm dlx turbo link
```
