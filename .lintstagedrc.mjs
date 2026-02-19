import path from 'node:path';

const toRepoRelative = (file) => {
  const relative = path.isAbsolute(file) ? path.relative(process.cwd(), file) : file;
  return relative.split(path.sep).join('/');
};

const quote = (value) => `'${value.replace(/'/g, `'\\''`)}'`;

const makeCommand = (base, files) => {
  if (files.length === 0) {
    return null;
  }

  return `${base} ${files.map(quote).join(' ')}`;
};

const uniq = (files) => [...new Set(files)];

const stripWorkspacePrefix = (files, workspacePath) => {
  const prefix = `${workspacePath}/`;
  return files.filter((file) => file.startsWith(prefix)).map((file) => file.slice(prefix.length));
};

export default {
  '**/*.{ts,tsx,js,jsx,mdx}': (files) => {
    const repoFiles = uniq(files.map(toRepoRelative));
    const command = makeCommand('prettier --write', repoFiles);
    return command ? [command] : [];
  },
  '**/*.{ts,tsx,js,jsx}': (files) => {
    const repoFiles = uniq(files.map(toRepoRelative));
    const webFiles = stripWorkspacePrefix(repoFiles, 'apps/web');
    const uiFiles = stripWorkspacePrefix(repoFiles, 'packages/ui');
    const workflowEditorFiles = stripWorkspacePrefix(repoFiles, 'packages/workflow-editor');

    return [
      makeCommand(
        'pnpm --filter web exec eslint --max-warnings=0 --no-warn-ignored --fix',
        webFiles,
      ),
      makeCommand(
        'pnpm --filter @hardik-jain/ui exec eslint --max-warnings=0 --no-warn-ignored --fix',
        uiFiles,
      ),
      makeCommand(
        'pnpm --filter @hardik-jain/workflow-editor exec eslint --max-warnings=0 --no-warn-ignored --fix',
        workflowEditorFiles,
      ),
    ].filter(Boolean);
  },
};
