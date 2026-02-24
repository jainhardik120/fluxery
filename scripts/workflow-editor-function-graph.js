#!/usr/bin/env node
// Generates an interactive function/method dependency graph for packages/workflow-editor-core/src
// Usage: node scripts/workflow-editor-function-graph.js [output.html]

'use strict';

const ts = require('typescript');
const path = require('path');
const fs = require('fs');

// ── Config ──────────────────────────────────────────────────────────────────
const SRC_ROOT = path.resolve(__dirname, '../packages/workflow-editor-core/src');
const OUT_FILE = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(__dirname, '../workflow-editor-graph.html');

const EXCLUDE_DIRS = ['_tests', 'node_modules'];

// ── Collect source files ─────────────────────────────────────────────────────
function walkDir(dir, files = []) {
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      if (!EXCLUDE_DIRS.includes(entry)) walkDir(full, files);
    } else if (/\.(tsx?|jsx?)$/.test(entry) && !entry.endsWith('.d.ts')) {
      files.push(full);
    }
  }
  return files;
}

const sourceFiles = walkDir(SRC_ROOT);
console.log(`Analysing ${sourceFiles.length} source files…`);

// ── TypeScript program ────────────────────────────────────────────────────────
const compilerOptions = {
  allowJs: true,
  jsx: ts.JsxEmit.ReactJSX,
  target: ts.ScriptTarget.ESNext,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  skipLibCheck: true,
  noEmit: true,
  allowImportingTsExtensions: true,
};

const host = ts.createCompilerHost(compilerOptions);
const program = ts.createProgram(sourceFiles, compilerOptions, host);
const checker = program.getTypeChecker();

// ── Helpers ──────────────────────────────────────────────────────────────────
function relPath(absPath) {
  return path.relative(SRC_ROOT, absPath).replace(/\\/g, '/');
}

function nodeId(filePath, name) {
  return `${relPath(filePath)}::${name}`;
}

function getContainingFunctionName(node) {
  let cur = node.parent;
  while (cur) {
    if (
      ts.isFunctionDeclaration(cur) ||
      ts.isArrowFunction(cur) ||
      ts.isFunctionExpression(cur) ||
      ts.isMethodDeclaration(cur)
    ) {
      return cur.__graphName || null;
    }
    cur = cur.parent;
  }
  return null;
}

// ── Graph data structures ─────────────────────────────────────────────────────
// nodeMap: id → { id, label, file, group }
// edges  : Set of "fromId||toId"
const nodeMap = new Map();
const edgeSet = new Set();

// Map from ts.Symbol → nodeId (for call resolution)
const symbolToNodeId = new Map();

// ── Pass 1: collect all function/method definitions ──────────────────────────
function registerFunction(filePath, name, tsSymbol) {
  const id = nodeId(filePath, name);
  const file = relPath(filePath);
  const group = file.split('/')[0]; // top-level folder as group
  if (!nodeMap.has(id)) {
    nodeMap.set(id, { id, label: name, file, group });
  }
  if (tsSymbol) {
    symbolToNodeId.set(tsSymbol, id);
  }
  return id;
}

for (const filePath of sourceFiles) {
  const sf = program.getSourceFile(filePath);
  if (!sf) continue;

  function visitForDefs(node) {
    // Named function declarations: export function foo() {}
    if (ts.isFunctionDeclaration(node) && node.name) {
      const name = node.name.text;
      node.__graphName = name;
      const sym = checker.getSymbolAtLocation(node.name);
      registerFunction(filePath, name, sym);
    }

    // Const/let arrow functions: const foo = () => {}
    if (ts.isVariableDeclaration(node) && node.name && ts.isIdentifier(node.name)) {
      const init = node.initializer;
      if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
        const name = node.name.text;
        init.__graphName = name;
        const sym = checker.getSymbolAtLocation(node.name);
        registerFunction(filePath, name, sym);
      }
      // Wrapped components: const Foo = forwardRef((props, ref) => { … })
      //                      const Foo = memo(() => { … })
      //                      const Foo = React.forwardRef(…) etc.
      if (init && ts.isCallExpression(init)) {
        // Determine the callee name — accept only known React HOC wrappers
        const REACT_WRAPPERS = new Set(['forwardRef', 'memo', 'lazy']);
        let calleeName = '';
        if (ts.isIdentifier(init.expression)) {
          calleeName = init.expression.text;
        } else if (
          ts.isPropertyAccessExpression(init.expression) &&
          ts.isIdentifier(init.expression.name)
        ) {
          calleeName = init.expression.name.text;
        }
        if (REACT_WRAPPERS.has(calleeName)) {
          const firstArg = init.arguments[0];
          if (firstArg && (ts.isArrowFunction(firstArg) || ts.isFunctionExpression(firstArg))) {
            const name = node.name.text;
            firstArg.__graphName = name;
            const sym = checker.getSymbolAtLocation(node.name);
            registerFunction(filePath, name, sym);
          }
        }
      }
    }

    // Class methods: class Foo { bar() {} }
    if (ts.isMethodDeclaration(node) && node.name) {
      let methodName = '';
      if (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) {
        methodName = node.name.text;
      }
      if (methodName) {
        // Qualify with class name if available
        const classNode = node.parent;
        let className = '';
        if (ts.isClassDeclaration(classNode) && classNode.name) {
          className = classNode.name.text + '.';
        }
        const name = className + methodName;
        node.__graphName = name;
        const sym = checker.getSymbolAtLocation(node.name);
        registerFunction(filePath, name, sym);
      }
    }

    ts.forEachChild(node, visitForDefs);
  }

  visitForDefs(sf);
}

console.log(`Found ${nodeMap.size} functions/methods.`);

// ── Pass 2: collect call edges ────────────────────────────────────────────────
for (const filePath of sourceFiles) {
  const sf = program.getSourceFile(filePath);
  if (!sf) continue;

  function resolveEdge(callerFilePath, callerName, symExpr) {
    const callerId = nodeId(callerFilePath, callerName);
    if (!nodeMap.has(callerId)) return;
    try {
      const sym = checker.getSymbolAtLocation(symExpr);
      const resolved = sym
        ? sym.flags & ts.SymbolFlags.Alias
          ? checker.getAliasedSymbol(sym)
          : sym
        : null;
      if (resolved) {
        const calleeId = symbolToNodeId.get(resolved);
        if (calleeId && calleeId !== callerId) {
          edgeSet.add(`${callerId}||${calleeId}`);
        }
      }
    } catch (_) {}
  }

  function visitForCalls(node) {
    // ── Regular call expressions ──────────────────────────────────────────
    if (ts.isCallExpression(node)) {
      const callerName = getContainingFunctionName(node);
      if (callerName) {
        let expr = node.expression;
        // foo.bar() → resolve 'bar'
        if (ts.isPropertyAccessExpression(expr)) expr = expr.name;
        resolveEdge(filePath, callerName, expr);
      }
    }

    // ── JSX element usage: <MyComponent /> or <MyComponent> ───────────────
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const callerName = getContainingFunctionName(node);
      if (callerName) {
        let tagExpr = node.tagName;
        // <Ctx.Provider> → walk down to the root identifier (Ctx)
        while (ts.isPropertyAccessExpression(tagExpr)) {
          tagExpr = tagExpr.expression;
        }
        if (ts.isIdentifier(tagExpr)) {
          resolveEdge(filePath, callerName, tagExpr);
        }
      }
    }

    ts.forEachChild(node, visitForCalls);
  }

  visitForCalls(sf);
}

console.log(`Found ${edgeSet.size} call edges.`);

// ── Also add import-level edges for files with no direct call resolution ──────
// (lightweight: if a file imports a function, add a weaker "uses" edge at file level)
// We skip this to keep the graph focused on actual calls.

// ── Build vis-network data ────────────────────────────────────────────────────
// Assign a colour per top-level folder group
const groups = [...new Set([...nodeMap.values()].map((n) => n.group))].sort();
const PALETTE = [
  '#4e79a7',
  '#f28e2b',
  '#e15759',
  '#76b7b2',
  '#59a14f',
  '#edc948',
  '#b07aa1',
  '#ff9da7',
  '#9c755f',
  '#bab0ac',
  '#d37295',
  '#fabfd2',
];
const groupColor = Object.fromEntries(groups.map((g, i) => [g, PALETTE[i % PALETTE.length]]));

const visNodes = [...nodeMap.values()].map((n) => ({
  id: n.id,
  label: n.label,
  title: `<b>${n.label}</b><br/><small>${n.file}</small>`,
  color: { background: groupColor[n.group] || '#aaa', border: '#333' },
  font: { color: '#fff', size: 11 },
  shape: 'box',
  group: n.group,
}));

const visEdges = [...edgeSet].map((e, i) => {
  const [from, to] = e.split('||');
  return { id: i, from, to, arrows: 'to', color: { color: '#888', opacity: 0.6 } };
});

// ── Legend entries ────────────────────────────────────────────────────────────
const legendRows = groups
  .map(
    (g) => `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:12px;">
      <span style="width:12px;height:12px;background:${groupColor[g]};border-radius:2px;display:inline-block;"></span>${g}
    </span>`,
  )
  .join('');

// ── Generate HTML ─────────────────────────────────────────────────────────────
const html = /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <title>workflow-editor — function graph</title>
  <script src="https://unpkg.com/vis-network@9.1.9/dist/vis-network.min.js"></script>
  <link rel="stylesheet" href="https://unpkg.com/vis-network@9.1.9/dist/dist/vis-network.min.css"/>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: system-ui, sans-serif; background: #1a1a2e; color: #eee; display: flex; flex-direction: column; height: 100vh; overflow: hidden; }
    #toolbar { padding: 10px 16px; background: #16213e; display: flex; align-items: center; gap: 12px; flex-shrink: 0; border-bottom: 1px solid #0f3460; flex-wrap: wrap; }
    #toolbar h1 { font-size: 14px; font-weight: 600; color: #a3c4f3; white-space: nowrap; }
    #search { padding: 5px 10px; border-radius: 6px; border: 1px solid #0f3460; background: #0f3460; color: #eee; font-size: 13px; width: 220px; }
    #search::placeholder { color: #888; }
    .btn { padding: 5px 12px; border-radius: 6px; border: 1px solid #0f3460; background: #0f3460; color: #eee; font-size: 12px; cursor: pointer; }
    .btn:hover { background: #1a3a6e; }
    #legend { font-size: 11px; color: #bbb; }
    #stats { font-size: 11px; color: #777; white-space: nowrap; }
    #container { flex: 1; overflow: hidden; }
    #tooltip { position: fixed; background: rgba(0,0,0,.85); color: #eee; font-size: 12px; padding: 8px 12px; border-radius: 6px; pointer-events: none; display: none; max-width: 300px; line-height: 1.5; z-index: 999; }
  </style>
</head>
<body>
  <div id="toolbar">
    <h1>⬡ workflow-editor / function graph</h1>
    <input id="search" placeholder="Search function…" autocomplete="off"/>
    <button class="btn" id="btnFit">Fit</button>
    <button class="btn" id="btnPhysics">Physics off</button>
    <button class="btn" id="btnHideOrphans">Hide orphans</button>
    <span id="legend">${legendRows}</span>
    <span id="stats">${visNodes.length} nodes · ${visEdges.length} edges</span>
  </div>
  <div id="container"></div>
  <div id="tooltip"></div>

  <script>
    const rawNodes = ${JSON.stringify(visNodes)};
    const rawEdges = ${JSON.stringify(visEdges)};

    const nodes = new vis.DataSet(rawNodes);
    const edges = new vis.DataSet(rawEdges);

    const options = {
      layout: { improvedLayout: false },
      physics: {
        enabled: true,
        solver: 'forceAtlas2Based',
        forceAtlas2Based: { gravitationalConstant: -50, centralGravity: 0.005, springLength: 120, springConstant: 0.08, damping: 0.6 },
        stabilization: { iterations: 300 },
      },
      interaction: { tooltipDelay: 0, hideEdgesOnDrag: true, multiselect: true },
      edges: { smooth: { type: 'continuous', roundness: 0.3 }, width: 1 },
      nodes: { borderWidth: 1 },
    };

    const network = new vis.Network(
      document.getElementById('container'),
      { nodes, edges },
      options
    );

    // ── Tooltip ────────────────────────────────────────────────────────────
    const tip = document.getElementById('tooltip');
    network.on('hoverNode', ({ node, pointer }) => {
      const n = nodes.get(node);
      if (!n) return;
      tip.innerHTML = n.title || n.label;
      tip.style.display = 'block';
    });
    network.on('blurNode', () => { tip.style.display = 'none'; });
    document.addEventListener('mousemove', e => {
      tip.style.left = (e.clientX + 14) + 'px';
      tip.style.top  = (e.clientY + 14) + 'px';
    });

    // ── Highlight on click ─────────────────────────────────────────────────
    network.on('click', ({ nodes: sel }) => {
      if (!sel.length) { resetHighlight(); return; }
      const connected = new Set(sel);
      edges.get().forEach(e => {
        if (sel.includes(e.from)) connected.add(e.to);
        if (sel.includes(e.to))   connected.add(e.from);
      });
      nodes.get().forEach(n => {
        nodes.update({ id: n.id, opacity: connected.has(n.id) ? 1 : 0.15 });
      });
      edges.get().forEach(e => {
        const hi = sel.includes(e.from) || sel.includes(e.to);
        edges.update({ id: e.id, color: hi ? { color: '#f0c040', opacity: 1 } : { color: '#888', opacity: 0.15 } });
      });
    });

    function resetHighlight() {
      nodes.get().forEach(n => nodes.update({ id: n.id, opacity: 1 }));
      edges.get().forEach(e => edges.update({ id: e.id, color: { color: '#888', opacity: 0.6 } }));
    }

    // ── Toolbar buttons ────────────────────────────────────────────────────
    document.getElementById('btnFit').onclick = () => network.fit({ animation: true });

    let physicsOn = true;
    document.getElementById('btnPhysics').onclick = function() {
      physicsOn = !physicsOn;
      network.setOptions({ physics: { enabled: physicsOn } });
      this.textContent = physicsOn ? 'Physics off' : 'Physics on';
    };

    let orphansHidden = false;
    const connectedIds = new Set();
    rawEdges.forEach(e => { connectedIds.add(e.from); connectedIds.add(e.to); });
    document.getElementById('btnHideOrphans').onclick = function() {
      orphansHidden = !orphansHidden;
      rawNodes.forEach(n => {
        if (!connectedIds.has(n.id)) {
          nodes.update({ id: n.id, hidden: orphansHidden });
        }
      });
      this.textContent = orphansHidden ? 'Show orphans' : 'Hide orphans';
    };

    // ── Search ─────────────────────────────────────────────────────────────
    let lastSearch = '';
    document.getElementById('search').addEventListener('input', function() {
      const q = this.value.trim().toLowerCase();
      if (q === lastSearch) return;
      lastSearch = q;
      if (!q) { resetHighlight(); return; }
      const matched = rawNodes.filter(n => n.label.toLowerCase().includes(q)).map(n => n.id);
      nodes.get().forEach(n => nodes.update({ id: n.id, opacity: matched.includes(n.id) ? 1 : 0.08 }));
      edges.get().forEach(e => {
        const hi = matched.includes(e.from) && matched.includes(e.to);
        edges.update({ id: e.id, color: { color: '#888', opacity: hi ? 0.6 : 0.05 } });
      });
      if (matched.length) network.focus(matched[0], { scale: 1.2, animation: true });
    });
  </script>
</body>
</html>`;

fs.writeFileSync(OUT_FILE, html, 'utf8');
console.log(`\n✓ Graph written to: ${OUT_FILE}`);
console.log(`  Open in browser: open "${OUT_FILE}"`);
