#!/usr/bin/env node

import { access, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';

import { Codex } from '@openai/codex-sdk';

const DEFAULT_ROUNDS = 5;
const DEFAULT_PACKAGE_CONCURRENCY = 3;
const DEFAULT_STATE_DIR = '.codex/documentation-orchestrator';
const DEFAULT_SANDBOX_MODE = 'workspace-write';
const DEFAULT_APPROVAL_POLICY = 'never';
const DEFAULT_REASONING_EFFORT = 'high';
const DOCS_PLAN_PATH = 'apps/docs/DOCS_APP_PLAN.md';
const DOCS_CONTENT_ROOT = 'apps/docs/src/content/packages';
const PUBLIC_PACKAGE_PREFIX = '@fluxery/';

const ROLE_ORDER = [
  {
    id: 'jsdoc-writer',
    title: 'JSDoc Writer',
    kind: 'writer',
    area: 'jsdoc',
    scope: 'package source files and package README only',
  },
  {
    id: 'docs-writer',
    title: 'Docs Writer',
    kind: 'writer',
    area: 'docs',
    scope: 'docs app targets for this package only',
  },
  {
    id: 'jsdoc-reviewer',
    title: 'JSDoc Reviewer',
    kind: 'reviewer',
    area: 'jsdoc',
    scope: 'shared guidance file only',
  },
  {
    id: 'docs-reviewer',
    title: 'Docs Reviewer',
    kind: 'reviewer',
    area: 'docs',
    scope: 'shared guidance file only',
  },
];

const TURN_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    status: {
      type: 'string',
      enum: ['completed', 'partial', 'blocked'],
    },
    summary: { type: 'string' },
    guidance_updates: {
      type: 'array',
      items: { type: 'string' },
    },
    files_touched: {
      type: 'array',
      items: { type: 'string' },
    },
    review_findings: {
      type: 'array',
      items: { type: 'string' },
    },
    next_focus: {
      type: 'array',
      items: { type: 'string' },
    },
    blockers: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'status',
    'summary',
    'guidance_updates',
    'files_touched',
    'review_findings',
    'next_focus',
    'blockers',
  ],
};

async function main() {
  const rootDir = process.cwd();
  const options = parseArgs(process.argv.slice(2));

  if (options.help) {
    printHelp();
    return;
  }

  const codexPath = resolveCodexPath(options.codexPath);
  if (!codexPath) {
    throw new Error(
      'Unable to find the `codex` CLI. Install Codex or pass --codex-path=/absolute/path/to/codex.',
    );
  }

  const stateRoot = path.resolve(rootDir, options.stateDir);
  await mkdir(stateRoot, { recursive: true });

  const packages = await discoverFluxeryPackages(rootDir, options.packageFilter);
  if (packages.length === 0) {
    throw new Error('No public @fluxery packages were found under packages/*.');
  }

  const codex = new Codex({
    codexPathOverride: codexPath,
  });

  console.log(
    [
      `Starting Codex documentation orchestrator`,
      `root=${rootDir}`,
      `packages=${packages.map((entry) => entry.slug).join(',')}`,
      `rounds=${options.rounds}`,
      `packageConcurrency=${options.packageConcurrency}`,
      `stateDir=${stateRoot}`,
    ].join(' | '),
  );

  const failures = [];
  await mapLimit(packages, options.packageConcurrency, async (pkg) => {
    try {
      await runPackageLane({
        codex,
        options,
        pkg,
        rootDir,
        stateRoot,
      });
    } catch (error) {
      failures.push({
        package: pkg.name,
        error: error instanceof Error ? error.message : String(error),
      });
      console.error(`[${pkg.slug}] failed: ${failures[failures.length - 1].error}`);
    }
  });

  if (failures.length > 0) {
    const failurePath = path.join(stateRoot, 'failures.json');
    await writeJson(failurePath, {
      generatedAt: new Date().toISOString(),
      failures,
    });
    throw new Error(
      `Documentation orchestrator completed with ${failures.length} package failure(s). See ${failurePath}.`,
    );
  }

  console.log(`Finished without package-level failures. Reports are under ${stateRoot}.`);
}

async function runPackageLane({ codex, options, pkg, rootDir, stateRoot }) {
  const packageStateDir = path.join(stateRoot, pkg.slug);
  const reportsDir = path.join(packageStateDir, 'reports');
  const sharedGuidancePath = path.join(packageStateDir, 'shared-guidance.md');
  const statePath = path.join(packageStateDir, 'state.json');

  await mkdir(reportsDir, { recursive: true });
  await ensureSharedGuidanceFile(pkg, sharedGuidancePath, rootDir);

  const state = await loadPackageState(statePath, pkg, sharedGuidancePath);
  let stateChanged = false;

  for (let round = 1; round <= options.rounds; round += 1) {
    for (const role of ROLE_ORDER) {
      const turnKey = `${round}:${role.id}`;
      if (state.completedTurns.includes(turnKey)) {
        continue;
      }

      console.log(`[${pkg.slug}] round ${round}/${options.rounds} | ${role.id} starting`);

      const thread = state.threads[role.id]
        ? codex.resumeThread(state.threads[role.id], buildThreadOptions(rootDir, options))
        : codex.startThread(buildThreadOptions(rootDir, options));

      const turn = await thread.run(
        buildTurnPrompt({
          options,
          pkg,
          role,
          round,
          rootDir,
          sharedGuidancePath,
        }),
        { outputSchema: TURN_OUTPUT_SCHEMA },
      );

      if (thread.id && state.threads[role.id] !== thread.id) {
        state.threads[role.id] = thread.id;
        stateChanged = true;
      }

      const parsed = parseStructuredTurn(turn.finalResponse);
      const reportPath = path.join(
        reportsDir,
        `round-${String(round).padStart(2, '0')}-${role.id}.json`,
      );
      await writeJson(reportPath, {
        generatedAt: new Date().toISOString(),
        package: {
          name: pkg.name,
          slug: pkg.slug,
          rootDir: pkg.rootDir,
          docsTargets: pkg.docsTargets,
        },
        role,
        round,
        threadId: thread.id,
        usage: turn.usage,
        structuredResult: parsed,
        rawFinalResponse: turn.finalResponse,
      });

      state.completedTurns.push(turnKey);
      state.turnReports[turnKey] = path.relative(rootDir, reportPath);
      stateChanged = true;
      await writeJson(statePath, state);

      console.log(
        `[${pkg.slug}] round ${round}/${options.rounds} | ${role.id} ${parsed.status}: ${parsed.summary}`,
      );
    }
  }

  if (stateChanged) {
    await writeJson(statePath, state);
  }
}

function buildThreadOptions(rootDir, options) {
  return {
    workingDirectory: rootDir,
    approvalPolicy: options.approvalPolicy,
    sandboxMode: options.sandboxMode,
    networkAccessEnabled: options.networkAccessEnabled,
    webSearchMode: options.webSearchMode,
    modelReasoningEffort: options.reasoningEffort,
    model: options.model,
  };
}

function buildTurnPrompt({ options, pkg, role, round, rootDir, sharedGuidancePath }) {
  const relativePackageRoot = path.relative(rootDir, pkg.rootDir);
  const relativeReadme = path.relative(rootDir, pkg.readmePath);
  const relativeGuidance = path.relative(rootDir, sharedGuidancePath);
  const relativeDocsPlan = path.relative(rootDir, path.join(rootDir, DOCS_PLAN_PATH));
  const docsTargets = pkg.docsTargets.map((target) => path.relative(rootDir, target));

  const commonInstructions = [
    `You are the ${role.title} lane for ${pkg.name} in a coordinated Fluxery documentation improvement program.`,
    `This package lane is one of several package lanes running in parallel. You own only ${pkg.name}.`,
    `Primary package root: ${relativePackageRoot}`,
    `Primary source root: ${path.relative(rootDir, pkg.sourceDir)}`,
    `Package README: ${relativeReadme}`,
    `Shared guidance baton file: ${relativeGuidance}`,
    `Docs app plan for context: ${relativeDocsPlan}`,
    docsTargets.length > 0
      ? `Docs targets for this package: ${docsTargets.join(', ')}`
      : `Docs target for this package does not exist yet. Create it at ${path.join(DOCS_CONTENT_ROOT, `${pkg.slug}.mdx`)}`,
    `Current round: ${round} of ${options.rounds}`,
    `You must read ${relativeGuidance} first, improve it first, and then perform your assigned work.`,
    `The guidance file is the baton between writers and reviewers. Keep it concise, cumulative, and actionable.`,
    `Use the codebase as the source of truth. Ground claims in package.json exports, README content, entrypoints, public APIs, and working integrations.`,
    `Do not stop at planning. Make concrete edits within your lane.`,
    `If you find cross-package or shared-site work, record it in ${relativeGuidance} instead of editing shared files.`,
    `Stay within this scope: ${role.scope}.`,
    `Before you finish, update ${relativeGuidance} again with what changed, unresolved risks, and what the next lane should inspect.`,
    `Return raw JSON only. Do not wrap it in Markdown fences.`,
  ];

  if (role.id === 'jsdoc-writer') {
    return [
      ...commonInstructions,
      '',
      'Lane mission:',
      '- Improve code comments in JSDoc or TSDoc format for the package source.',
      '- Prioritize exported APIs, entrypoints, runtime contracts, invariants, side effects, and integration-sensitive helpers.',
      '- Prefer fewer high-signal comments over superficial file-wide churn.',
      '- Avoid tests, generated artifacts, obvious one-liners, and low-value noise comments.',
      '- You may make small README corrections if they are necessary to keep code-level documentation consistent, but do not edit docs app files in this lane.',
      '',
      'Round behavior:',
      '- Resolve the highest-value open findings already captured in the shared guidance file before expanding to new areas.',
      '- Leave the package in a strictly better documented state than you found it.',
    ].join('\n');
  }

  if (role.id === 'docs-writer') {
    return [
      ...commonInstructions,
      '',
      'Lane mission:',
      '- Improve the docs app content for this package only.',
      '- Focus on install guidance, peer dependencies, public exports or subpaths, package boundaries, minimal examples, composition rules, and pitfalls.',
      '- Keep docs precise and code-backed. If a claim is not proven by the code, remove it or soften it.',
      '- Do not edit shared navigation, package index pages, or other package pages unless the target page is entirely missing and needs to be created locally.',
      '',
      'Round behavior:',
      '- Review open findings from the shared guidance file first and resolve the most important ones.',
      '- Strengthen examples and package boundary explanations before adding more prose.',
    ].join('\n');
  }

  if (role.id === 'jsdoc-reviewer') {
    return [
      ...commonInstructions,
      '',
      'Lane mission:',
      '- Review the code comment coverage and quality for this package.',
      '- Do not fix the source files in this lane. Update only the shared guidance file.',
      '- Record concrete, actionable shortcomings: undocumented exports, weak parameter or return docs, missing invariants, misleading comments, or areas with poor integration guidance.',
      '- Prioritize findings that would materially improve maintainability or package adoption.',
      '',
      'Round behavior:',
      '- Verify whether prior review findings have been addressed.',
      '- Keep the guidance file focused on actionable gaps, not long narratives.',
    ].join('\n');
  }

  return [
    ...commonInstructions,
    '',
    'Lane mission:',
    '- Review the docs app coverage and accuracy for this package.',
    '- Do not fix docs app files in this lane. Update only the shared guidance file.',
    '- Record concrete shortcomings: inaccurate claims, missing install or peer dependency guidance, weak examples, fuzzy package boundaries, missing pitfalls, or missing cross-links.',
    '- Prioritize findings that would matter to adopters integrating the published package.',
    '',
    'Round behavior:',
    '- Verify whether the docs writer resolved prior findings before adding new ones.',
    '- Keep recommendations package-specific and directly actionable by the docs writer.',
  ].join('\n');
}

async function discoverFluxeryPackages(rootDir, filter) {
  const packagesDir = path.join(rootDir, 'packages');
  const entries = await readdir(packagesDir, { withFileTypes: true });
  const filters = filter
    ? new Set(
        filter
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      )
    : null;
  const discovered = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    const packageRoot = path.join(packagesDir, entry.name);
    const packageJsonPath = path.join(packageRoot, 'package.json');
    if (!(await exists(packageJsonPath))) {
      continue;
    }

    const manifest = JSON.parse(await readFile(packageJsonPath, 'utf8'));
    if (typeof manifest.name !== 'string' || !manifest.name.startsWith(PUBLIC_PACKAGE_PREFIX)) {
      continue;
    }

    const slug = manifest.name.slice(PUBLIC_PACKAGE_PREFIX.length);
    if (filters && !filters.has(slug) && !filters.has(manifest.name)) {
      continue;
    }

    discovered.push({
      name: manifest.name,
      slug,
      rootDir: packageRoot,
      sourceDir: path.join(packageRoot, 'src'),
      readmePath: path.join(packageRoot, 'README.md'),
      docsTargets: [path.join(rootDir, DOCS_CONTENT_ROOT, `${slug}.mdx`)],
    });
  }

  discovered.sort((left, right) => left.slug.localeCompare(right.slug));
  return discovered;
}

async function ensureSharedGuidanceFile(pkg, sharedGuidancePath, rootDir) {
  if (await exists(sharedGuidancePath)) {
    return;
  }

  const docsTargetLines = pkg.docsTargets.length
    ? pkg.docsTargets.map((target) => `- ${path.relative(rootDir, target)}`).join('\n')
    : `- ${path.join(DOCS_CONTENT_ROOT, `${pkg.slug}.mdx`)}`;

  const template = [
    `# Shared Guidance for ${pkg.name}`,
    '',
    'This file is the baton between the package-specific JSDoc writer, docs writer, and their reviewers.',
    '',
    '## Package Facts',
    `- Package: ${pkg.name}`,
    `- Package root: ${path.relative(rootDir, pkg.rootDir)}`,
    `- Source root: ${path.relative(rootDir, pkg.sourceDir)}`,
    `- Package README: ${path.relative(rootDir, pkg.readmePath)}`,
    `- Docs app plan: ${DOCS_PLAN_PATH}`,
    '- Docs targets:',
    docsTargetLines,
    '',
    '## Stable Standards',
    '- Ground every claim in package.json, exported entrypoints, public APIs, or working app integrations.',
    '- Prefer high-signal JSDoc or TSDoc for exported APIs and non-obvious internals.',
    '- Keep docs app content package-specific to avoid cross-package merge churn.',
    '- Record cross-package concerns here instead of editing shared navigation or unrelated docs pages.',
    '- Writers should resolve open review findings before broadening scope.',
    '',
    '## Open Review Findings',
    '- None yet.',
    '',
    '## Decisions and Conventions',
    '- Keep examples minimal, runnable, and aligned with the published package surface.',
    '',
    '## Handoff Log',
    '- Bootstrap: coordinator created this file. The first writer should replace generic notes with package-specific guidance.',
    '',
  ].join('\n');

  await writeFile(sharedGuidancePath, template, 'utf8');
}

async function loadPackageState(statePath, pkg, sharedGuidancePath) {
  if (await exists(statePath)) {
    return JSON.parse(await readFile(statePath, 'utf8'));
  }

  return {
    package: {
      name: pkg.name,
      slug: pkg.slug,
      rootDir: pkg.rootDir,
      sharedGuidancePath,
      docsTargets: pkg.docsTargets,
    },
    threads: Object.fromEntries(ROLE_ORDER.map((role) => [role.id, null])),
    completedTurns: [],
    turnReports: {},
  };
}

function parseStructuredTurn(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return {
      status: 'partial',
      summary: raw.trim().slice(0, 400) || 'Turn completed without parseable structured output.',
      guidance_updates: [],
      files_touched: [],
      review_findings: [],
      next_focus: [],
      blockers: [
        'Failed to parse agent JSON response. Inspect rawFinalResponse in the saved report.',
      ],
    };
  }
}

function parseArgs(argv) {
  const options = {
    rounds: DEFAULT_ROUNDS,
    packageConcurrency: DEFAULT_PACKAGE_CONCURRENCY,
    stateDir: DEFAULT_STATE_DIR,
    sandboxMode: DEFAULT_SANDBOX_MODE,
    approvalPolicy: DEFAULT_APPROVAL_POLICY,
    reasoningEffort: DEFAULT_REASONING_EFFORT,
    networkAccessEnabled: false,
    webSearchMode: 'disabled',
    model: undefined,
    codexPath: undefined,
    packageFilter: undefined,
    help: false,
  };

  for (const argument of argv) {
    if (argument === '--') {
      continue;
    }

    if (argument === '--help' || argument === '-h') {
      options.help = true;
      continue;
    }

    const [flag, rawValue] = argument.split('=', 2);
    const value = rawValue ?? '';

    switch (flag) {
      case '--rounds':
        options.rounds = parsePositiveInt(value, '--rounds');
        break;
      case '--package-concurrency':
        options.packageConcurrency = parsePositiveInt(value, '--package-concurrency');
        break;
      case '--state-dir':
        options.stateDir = value || DEFAULT_STATE_DIR;
        break;
      case '--packages':
        options.packageFilter = value;
        break;
      case '--model':
        options.model = value || undefined;
        break;
      case '--reasoning-effort':
        options.reasoningEffort = value || DEFAULT_REASONING_EFFORT;
        break;
      case '--sandbox':
        options.sandboxMode = value || DEFAULT_SANDBOX_MODE;
        break;
      case '--approval':
        options.approvalPolicy = value || DEFAULT_APPROVAL_POLICY;
        break;
      case '--codex-path':
        options.codexPath = value || undefined;
        break;
      case '--network':
        options.networkAccessEnabled = parseBoolean(value, '--network');
        break;
      case '--web-search':
        options.webSearchMode = value || 'disabled';
        break;
      default:
        throw new Error(`Unknown argument: ${argument}`);
    }
  }

  return options;
}

function printHelp() {
  const lines = [
    'Codex documentation orchestrator',
    '',
    'Usage:',
    '  node scripts/codex-documentation-orchestrator.mjs [options]',
    '',
    'Options:',
    `  --rounds=<n>                 Number of write-review cycles per package (default: ${DEFAULT_ROUNDS})`,
    `  --package-concurrency=<n>    Number of package lanes to process in parallel (default: ${DEFAULT_PACKAGE_CONCURRENCY})`,
    `  --packages=core,ui           Limit execution to a comma-separated package slug or full package name list`,
    `  --state-dir=<path>           Coordinator state directory (default: ${DEFAULT_STATE_DIR})`,
    '  --model=<name>               Optional Codex model override',
    `  --reasoning-effort=<level>   Codex reasoning effort (default: ${DEFAULT_REASONING_EFFORT})`,
    `  --sandbox=<mode>             Codex sandbox mode (default: ${DEFAULT_SANDBOX_MODE})`,
    `  --approval=<mode>            Codex approval policy (default: ${DEFAULT_APPROVAL_POLICY})`,
    '  --codex-path=<path>          Absolute path to the codex binary',
    '  --network=<true|false>       Allow network access for Codex threads (default: false)',
    '  --web-search=<mode>          Web search mode: disabled, cached, or live (default: disabled)',
    '  --help                       Show this message',
  ];

  console.log(lines.join('\n'));
}

function resolveCodexPath(override) {
  if (override) {
    return path.resolve(override);
  }

  const locator = process.platform === 'win32' ? 'where' : 'which';
  const result = spawnSync(locator, ['codex'], {
    encoding: 'utf8',
  });

  if (result.status !== 0) {
    return null;
  }

  const candidate = result.stdout
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .find(Boolean);

  return candidate ?? null;
}

async function mapLimit(items, limit, iterator) {
  const executing = new Set();

  for (const item of items) {
    const task = Promise.resolve().then(() => iterator(item));
    executing.add(task);
    const cleanup = () => executing.delete(task);
    task.then(cleanup, cleanup);

    if (executing.size >= limit) {
      await Promise.race(executing);
    }
  }

  await Promise.all(executing);
}

function parsePositiveInt(value, flagName) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${flagName} must be a positive integer.`);
  }
  return parsed;
}

function parseBoolean(value, flagName) {
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }
  throw new Error(`${flagName} must be true or false.`);
}

async function exists(targetPath) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function writeJson(targetPath, value) {
  await writeFile(targetPath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

main().catch((error) => {
  console.error(error instanceof Error ? (error.stack ?? error.message) : String(error));
  process.exitCode = 1;
});
