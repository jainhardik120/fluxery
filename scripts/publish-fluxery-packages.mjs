import { spawnSync } from 'node:child_process';

const isDryRun = process.argv.includes('--dry-run');
const tagFlagIndex = process.argv.indexOf('--tag');
const publishTag =
  tagFlagIndex >= 0 && process.argv[tagFlagIndex + 1] ? process.argv[tagFlagIndex + 1] : 'latest';
const otpFlagIndex = process.argv.indexOf('--otp');
const publishOtp =
  otpFlagIndex >= 0 && process.argv[otpFlagIndex + 1]
    ? process.argv[otpFlagIndex + 1]
    : process.env.NPM_PUBLISH_OTP;

const packages = [
  { name: '@fluxery/design-system', dir: 'packages/ui' },
  { name: '@fluxery/core', dir: 'packages/workflow-editor-core' },
  { name: '@fluxery/ui', dir: 'packages/workflow-editor-ui' },
  { name: '@fluxery/schemas', dir: 'packages/workflow-editor-schemas' },
  { name: '@fluxery/plugins', dir: 'packages/workflow-editor-plugins' },
  { name: '@fluxery/inngest', dir: 'packages/workflow-editor-inngest-backend' },
];

function run(command, args, cwd) {
  const label = [command, ...args].join(' ');
  console.log(`\n> ${cwd}$ ${label}`);

  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    env: process.env,
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

if (!isDryRun) {
  run('npm', ['whoami'], process.cwd());
}

for (const pkg of packages) {
  run('pnpm', ['run', 'build'], pkg.dir);
}

for (const pkg of packages) {
  const publishArgs = ['publish', '--access', 'public', '--no-git-checks', '--tag', publishTag];

  if (publishOtp) {
    publishArgs.push('--otp', publishOtp);
  }

  if (isDryRun) {
    publishArgs.push('--dry-run');
  }

  run('pnpm', publishArgs, pkg.dir);
}

console.log(
  `\nFluxery package release ${isDryRun ? 'dry-run' : 'publish'} completed with npm tag "${publishTag}".`,
);
