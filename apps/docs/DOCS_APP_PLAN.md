# Fluxery Docs App Plan

## Purpose

Build `apps/docs` into the canonical public documentation site for Fluxery. The site should explain how the published packages fit together, help new adopters get productive quickly, give integrators exact install and wiring guidance, and stay synchronized with code changes across the monorepo.

The current app already provides a functioning Nextra shell with a catch-all MDX route, shared layout, and initial content pages. The work now is to turn the scaffold into a complete documentation system with clear information architecture, source-of-truth rules, validation, and maintenance workflows.

## Current State

- Platform: Next.js App Router with Nextra 4 and `nextra-theme-docs`
- App entry: `apps/docs/src/app/layout.tsx`
- MDX route: `apps/docs/src/app/[[...mdxPath]]/page.tsx`
- Content root: `apps/docs/src/content`
- Seeded pages:
  - `index.mdx`
  - `getting-started.mdx`
  - `architecture.mdx`
  - package overviews under `packages/`
- Current scope bias: package-level documentation only

This is a strong base, but it does not yet cover the full product story, installation matrix, integration guides, operational concerns, or disciplined docs maintenance.

## Success Criteria

The docs app is complete when it does all of the following:

- Explains Fluxery from the perspective of a new adopter, not only a repo contributor
- Covers all public packages and their relationships
- Includes a working quickstart that uses published package names and current install requirements
- Separates concept pages, package references, guides, and recipes cleanly
- Shows exact integration patterns for the consumer app boundary, especially CSS and peer dependencies
- Documents public exports, supported subpaths, and important peer dependencies without inventing API surface
- Explains when to use `core`, `ui`, `schemas`, `plugins`, `inngest`, and `design-system`
- Includes contributor-facing rules for how docs are authored and updated
- Can be kept current by a repeatable diff-based workflow

## Target Audience

The content should explicitly serve four audiences:

1. Evaluators
   - Need a fast understanding of what Fluxery is and how the packages compose
2. Integrators
   - Need install commands, dependency requirements, CSS import rules, and minimal working examples
3. Product engineers
   - Need package-level reference, public exports, extension points, and recipes
4. Contributors and maintainers
   - Need authoring rules, information architecture, validation steps, and update workflows

## Information Architecture

The docs should grow from the current package-centric shape into the following structure:

```text
apps/docs/src/content
├── index.mdx
├── getting-started.mdx
├── architecture.mdx
├── concepts/
│   ├── index.mdx
│   ├── workflows.mdx
│   ├── node-schemas.mdx
│   ├── editor-runtime-boundary.mdx
│   ├── plugins-and-subpaths.mdx
│   └── css-and-design-system.mdx
├── guides/
│   ├── index.mdx
│   ├── install-fluxery.mdx
│   ├── build-your-first-editor.mdx
│   ├── add-schema-packs.mdx
│   ├── enable-plugins.mdx
│   ├── wire-backend-execution.mdx
│   └── publish-and-versioning.mdx
├── packages/
│   ├── index.mdx
│   ├── design-system.mdx
│   ├── core.mdx
│   ├── ui.mdx
│   ├── schemas.mdx
│   ├── plugins.mdx
│   └── inngest.mdx
├── recipes/
│   ├── index.mdx
│   ├── nextjs-consumer-app.mdx
│   ├── custom-node-schema.mdx
│   ├── custom-sidebar-panel.mdx
│   ├── plugin-composition.mdx
│   └── styling-and-theming.mdx
├── reference/
│   ├── index.mdx
│   ├── package-matrix.mdx
│   ├── peer-dependencies.mdx
│   ├── export-map.mdx
│   └── compatibility.mdx
└── contributing/
    ├── index.mdx
    ├── docs-authoring.mdx
    ├── docs-update-workflow.mdx
    └── release-docs-checklist.mdx
```

## Content Model

Every page should belong to one of these page types:

- Overview
  - Explains a domain or section at a high level
- Concept
  - Defines how Fluxery works and why parts exist
- Guide
  - Teaches a user to accomplish a task from start to finish
- Recipe
  - Solves a narrowly scoped integration problem quickly
- Package Reference
  - Describes a published package, install requirements, exports, and composition rules
- Contributor Doc
  - Documents authoring, maintenance, validation, and release workflows

Each page type should have a stable structure so pages feel coherent across authors.

## Source of Truth Rules

Documentation must not outrun the code. Every page should derive claims from one or more of the following:

- `package.json` names, versions, exports, scripts, peer dependencies, and publish configuration
- Public source entrypoints under `src/index.ts`, documented subpath entrypoints, and consumer-facing components
- Existing consumer examples in `apps/web` or other working apps
- Published package install behavior and release scripts

When a behavior is not proven by code, docs should frame it as planned or recommended, not current fact.

## Package-Specific Coverage Requirements

### `@fluxery/design-system`

- Installation
- Peer dependencies
- Exported component paths
- CSS import rules
- Required consumer pattern for importing package CSS directly from the app entrypoint or root layout
- Relationship to `@fluxery/ui` and `@fluxery/schemas`

### `@fluxery/core`

- Runtime responsibility
- Public exports:
  - root
  - `./utils`
  - `./node-runtime`
- Validation and runtime role in workflow data
- Boundaries between runtime code and UI code

### `@fluxery/ui`

- Required peers
- Exported entrypoints:
  - root
  - `./flow-editor`
  - `./styles.css`
  - `./internal/*`
- Provider expectations
- Editor shell composition
- Styling dependency on `@fluxery/design-system`

### `@fluxery/schemas`

- Relationship to `core` and `ui`
- What a schema pack provides
- Peer dependency expectations
- Recommended usage pattern for bootstrapping a visible editor quickly

### `@fluxery/plugins`

- Subpath export map
- Which modules are optional
- Which modules are UI-only versus integration-sensitive
- Styling entrypoint
- Optional AI peers and what changes when those peers are absent

### `@fluxery/inngest`

- Backend adapter role
- Peer dependency on `inngest`
- Where it belongs in a deployment architecture
- What it does not provide on its own

## App-Level Workstreams

### 1. Foundation and Shell

- Finalize site branding and metadata in `apps/docs/src/app/layout.tsx`
- Replace placeholder banner copy with release-aware messaging
- Ensure navbar labels and footer links reflect the Fluxery package site, not internal scaffolding
- Add a top-level landing page that explains the product in one screen
- Add a package matrix page for quick comparison

### 2. Navigation and Taxonomy

- Expand `_meta.tsx` files to match the target information architecture
- Group content by audience and intent, not only by package name
- Keep package pages in `packages/`, but add `concepts/`, `guides/`, `recipes/`, `reference/`, and `contributing/`
- Keep sidebar labels short and scan-friendly

### 3. Consumer Onboarding

- Build a first-run path:
  - What Fluxery is
  - Which packages to install
  - How to start a Next.js consumer app
  - How to import CSS correctly
  - How to seed an editor with schemas
- Include exact install commands with current package names
- Include a minimal example that matches the published beta package topology

### 4. Package Reference Completion

- Expand every package page into a durable reference page with:
  - purpose
  - install
  - peer dependencies
  - public exports
  - how it composes with sibling packages
  - one real example
  - common pitfalls

### 5. Guides and Recipes

- Create end-to-end guides that mirror actual adoption steps
- Prefer one task per page
- Use recipes for sharp, practical problems such as:
  - importing Fluxery CSS into Next.js correctly
  - wiring custom node schemas
  - enabling plugins selectively
  - using `@fluxery/inngest` on the server boundary

### 6. Reference Surfaces

- Add matrix pages generated or maintained from package metadata:
  - package names
  - peer dependency matrix
  - public export matrix
  - CSS entrypoints
  - optional versus required runtime pieces
- Keep reference pages terse and factual

### 7. Docs Quality Tooling

- Add a docs lint workflow:
  - broken link detection
  - MDX validation
  - frontmatter validation
  - package export verification against `package.json`
- Add a pre-release docs checklist
- Add a diff-based maintenance workflow for every code change that affects consumers

### 8. Contributor Documentation

- Document how pages are structured
- Document required evidence for claims
- Document when to add a guide versus a recipe versus a package reference update
- Document the exact CSS guidance that consumer examples must follow

## Proposed Milestones

### Milestone 1: Stabilize the shell

- Finalize metadata and site framing
- Define navigation hierarchy
- Replace placeholder copy
- Add package matrix and consumer quickstart entry

### Milestone 2: Complete package pages

- Finish `design-system`, `core`, `ui`, `schemas`, `plugins`, and `inngest`
- Add install, peer dependency, exports, and one real example to each

### Milestone 3: Add concept pages

- Explain architecture and package boundaries
- Add CSS and design-system guidance
- Explain plugin layering and backend boundaries

### Milestone 4: Add end-to-end guides

- Next.js setup
- first editor
- schema registration
- plugin composition
- backend execution wiring

### Milestone 5: Add reference and contributor pages

- export map
- package matrix
- compatibility matrix
- contributor docs
- release docs checklist

### Milestone 6: Validation and maintenance

- add automated checks
- define ownership expectations
- connect documentation updates to code diffs and releases

## Writing Standards for the Site

- Use exact published package names
- Use current import paths taken from public exports only
- Prefer short paragraphs and high signal headings
- Use real code snippets, not pseudocode, when showing user-facing integration steps
- Avoid documenting private internals unless the package explicitly publishes them
- Distinguish clearly between required peers, optional peers, and workspace-only dependencies
- Explain boundaries and non-goals so readers do not infer unsupported behavior
- Keep examples minimal but runnable in principle
- Cross-link related packages when a page depends on them

## Validation Requirements

Every meaningful docs update should pass these checks:

- `pnpm --filter docs lint`
- `pnpm --filter docs typecheck`
- `pnpm --filter docs build`

For package-facing documentation changes, the author should also verify:

- package names
- export maps
- install commands
- peer dependency lists
- CSS entrypoint usage

## Recommended Immediate Backlog

1. Add `packages/design-system.mdx`
2. Expand `packages/core.mdx`
3. Expand `packages/ui.mdx`
4. Expand `packages/schemas.mdx`
5. Expand `packages/plugins.mdx`
6. Expand `packages/inngest.mdx`
7. Add `reference/package-matrix.mdx`
8. Add `concepts/css-and-design-system.mdx`
9. Add `guides/install-fluxery.mdx`
10. Add `guides/build-your-first-editor.mdx`
11. Add `contributing/docs-authoring.mdx`
12. Add `contributing/docs-update-workflow.mdx`

## Non-Goals

The docs app should not become:

- an internal design notebook
- a speculative roadmap masquerading as shipped behavior
- a dump of source code with no teaching narrative
- a mirror of every internal helper that is not part of the supported package contract

## Operating Principle

Treat the docs app as a product surface with the same quality bar as the published packages. If a user can make a mistake by following the docs, that is a docs bug, not just missing polish.
