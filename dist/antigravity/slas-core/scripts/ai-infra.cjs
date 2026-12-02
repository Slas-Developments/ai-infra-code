#!/usr/bin/env node
// ai-infra-code CLI: sync de rules, espejo multi-IA, verificación, guardias y git hooks.
// Un solo archivo sin dependencias: se copia a cada proyecto en .ai-infra/bin/ai-infra.cjs.
'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const readline = require('node:readline');
const { execSync, spawnSync, spawn } = require('child_process');

const MARKETPLACE = 'slas-ai-infra-code';
const DEFAULT_TARGETS = ['kiro', 'grok_build', 'cursor', 'copilot', 'factory', 'amp'];
const DEFAULT_PROTECTED = ['main', 'develop'];
const CORE_AGENTS = ['lupa', 'thot', 'hermes'];
const GIT_HOOKS = ['pre-commit', 'prepare-commit-msg', 'commit-msg', 'post-commit', 'post-checkout', 'post-merge', 'pre-rebase', 'post-rewrite', 'pre-push'];
const OWN_GIT_HOOKS = ['pre-commit', 'pre-push'];

function gitHookScript(hook, version) {
  const lines = [
    '#!/bin/sh',
    `# generado por ai-infra-code v${version} — no editar`,
    `local_hook="$(git rev-parse --git-common-dir)/hooks/${hook}"`,
  ];
  if (hook === 'pre-push') {
    // pre-push recibe las refs por stdin: se guardan para pasarlas a los dos hooks.
    lines.push(
      'input=$(cat)',
      `printf '%s\\n' "$input" | node .ai-infra/bin/ai-infra.cjs pre-push "$@" || exit $?`,
      `if [ -x "$local_hook" ]; then printf '%s\\n' "$input" | "$local_hook" "$@" || exit $?; fi`,
    );
  } else if (OWN_GIT_HOOKS.includes(hook)) {
    lines.push(`node .ai-infra/bin/ai-infra.cjs ${hook} "$@" || exit $?`, 'if [ -x "$local_hook" ]; then exec "$local_hook" "$@"; fi');
  } else {
    lines.push('if [ -x "$local_hook" ]; then exec "$local_hook" "$@"; fi');
  }
  lines.push('exit 0', '');
  return lines.join('\n');
}

// ---------- utilidades ----------

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const toPosix = (p) => p.split(path.sep).join('/');
const exists = (p) => { try { fs.accessSync(p); return true; } catch { return false; } };
// Todo texto se lee con saltos LF: con core.autocrlf=true (Windows) git entrega CRLF y el espejo
// se daría por editado a mano en cada clon.
const readUtf8 = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const readText = (p) => (exists(p) ? readUtf8(p) : null);
const readJson = (p, fallback = null) => { try { return JSON.parse(readUtf8(p)); } catch { return fallback; } };
const writeJson = (p, data) => writeText(p, JSON.stringify(data, null, 2) + '\n');

function writeText(p, content) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
}

function walk(dir, filter = () => true) {
  const out = [];
  if (!exists(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, filter));
    else if (filter(full)) out.push(full);
  }
  return out.sort();
}

function sh(cmd, cwd) {
  try { return execSync(cmd, { cwd, stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8' }).trim(); } catch { return ''; }
}

function readStdin() {
  try { return fs.readFileSync(0, 'utf8'); } catch { return ''; }
}

function parseFrontmatter(text) {
  const src = text.replace(/^﻿/, '');
  if (!src.startsWith('---')) return { data: {}, body: src, raw: '' };
  const end = src.indexOf('\n---', 3);
  if (end === -1) return { data: {}, body: src, raw: '' };
  const raw = src.slice(3, end).replace(/^\r?\n/, '');
  const body = src.slice(end + 4).replace(/^[^\n]*\n/, '');
  const data = {};
  let listKey = null;
  for (const line of raw.split(/\r?\n/)) {
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && listKey) { data[listKey].push(unquote(item[1].replace(/\s+#.*$/, ''))); continue; }
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    const [, key, value] = kv;
    if (value === '') { data[key] = []; listKey = key; continue; }
    listKey = null;
    if (/^\[.*\]$/.test(value)) data[key] = value.slice(1, -1).split(',').map((v) => unquote(v.trim())).filter(Boolean);
    else data[key] = unquote(value);
  }
  return { data, body, raw };
}

function unquote(v) {
  const t = v.trim();
  return (t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'")) ? t.slice(1, -1) : t;
}

const asList = (v) => (Array.isArray(v) ? v : v ? String(v).split(',').map((s) => s.trim()).filter(Boolean) : []);
const stripGeneratedComments = (body) => body.replace(/^<!--\s*ai-infra-code:[^>]*-->\s*\r?\n?/gm, '').trim();

// ---------- contexto del proyecto ----------

function findProjectRoot(start) {
  let dir = path.resolve(start || process.env.CLAUDE_PROJECT_DIR || process.cwd());
  for (;;) {
    if (exists(path.join(dir, '.claude', 'ai-infra.json')) || exists(path.join(dir, '.git'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return path.resolve(start || process.cwd());
    dir = parent;
  }
}

function loadProject(root) {
  const config = readJson(path.join(root, '.claude', 'ai-infra.json'), null);
  const settings = readJson(path.join(root, '.claude', 'settings.json'), {});
  const boost = readJson(path.join(root, 'boost.json'), null);
  const enabled = Object.entries(settings.enabledPlugins || {})
    .filter(([key, on]) => on && key.endsWith('@' + MARKETPLACE))
    .map(([key]) => key.split('@')[0]);
  const plugins = config?.distribution === 'native'
    ? STACKS[config.stack]?.plugins || []
    : enabled.length ? enabled : config?.plugins || STACKS[config?.stack]?.plugins || [];
  return { root, config, settings, boost, plugins };
}

function findInfraRoot(project, preferCodex = process.argv[2]?.startsWith('codex-') ||
  (project?.config?.distribution === 'native' && !project.settings?.extraKnownMarketplaces?.[MARKETPLACE])) {
  const candidates = [
    process.env.AI_INFRA_ROOT,
    project && project.config && project.config.infraRoot,
  ];
  let dir = __dirname;
  for (let i = 0; i < 6; i++) { candidates.push(dir); dir = path.dirname(dir); }
  const valid = (root) => root && exists(path.join(root, '.claude-plugin', 'marketplace.json')) && exists(path.join(root, 'plugins', 'slas-core'));
  for (const c of candidates) {
    if (valid(c)) return c;
  }

  const claude = path.join(os.homedir(), '.claude', 'plugins', 'marketplaces', MARKETPLACE);
  if (!preferCodex && valid(claude)) return claude;
  const codex = configuredCodexMarketplace();
  return [codex, claude].find(valid) || null;
}

function configuredCodexMarketplace() {
  const result = spawnSync('codex', ['plugin', 'marketplace', 'list', '--json'], {
    cwd: os.homedir(), encoding: 'utf8', timeout: 10000, windowsHide: true,
  });
  if (result.status !== 0) return null;
  const catalog = safeParse(result.stdout)?.marketplaces?.find((entry) =>
    entry.name === MARKETPLACE && typeof entry.root === 'string' && path.isAbsolute(entry.root));
  return catalog?.root || null;
}

function infraVersion(infraRoot) {
  const core = infraRoot && readJson(path.join(infraRoot, 'plugins', 'slas-core', '.claude-plugin', 'plugin.json'), null);
  if (core?.version) return core.version;
  const local = readJson(path.join(__dirname, '..', '.claude-plugin', 'plugin.json'), null);
  return local?.version || '0.0.0';
}

// La rama de pruebas (testBranch, qa) nunca es protegida: recibe merges y push desde local
// para resolver conflictos ahí, sin ensuciar la rama de trabajo con lo que hay en qa.
function protectedBranches(project) {
  const git = (project && project.config && project.config.git) || {};
  const test = git.testBranch || 'qa';
  return (git.protected || DEFAULT_PROTECTED).filter((b) => b !== test);
}

// ---------- sync de rules-infra ----------

function cmdSync(args) {
  const project = loadProject(findProjectRoot(args.project));
  const infraRoot = findInfraRoot(project);
  if (!infraRoot) return fail('No encuentro el marketplace ai-infra-code. Define AI_INFRA_ROOT o infraRoot en .claude/ai-infra.json.');
  const dest = path.join(project.root, '.claude', 'rules', 'rules-infra');
  const wanted = new Map();
  for (const plugin of project.plugins) {
    const src = path.join(infraRoot, 'plugins', plugin, 'rules');
    for (const file of walk(src, (f) => f.endsWith('.md'))) {
      wanted.set(toPosix(path.relative(src, file)), readUtf8(file));
    }
  }
  const changes = [];
  for (const [rel, content] of wanted) {
    const target = path.join(dest, rel);
    if (readText(target) !== content) {
      changes.push(`${exists(target) ? 'actualizada' : 'nueva'}: rules-infra/${rel}`);
      if (!args.check) writeText(target, content);
    }
  }
  for (const file of walk(dest, (f) => f.endsWith('.md'))) {
    const rel = toPosix(path.relative(dest, file));
    if (!wanted.has(rel)) {
      changes.push(`eliminada: rules-infra/${rel}`);
      if (!args.check) fs.unlinkSync(file);
    }
  }
  if (args.check && changes.length) return fail('rules-infra desactualizadas:\n  ' + changes.join('\n  '));
  if (!args.quiet) console.log(changes.length ? changes.join('\n') : 'rules-infra al día.');
  return changes;
}

// ---------- espejo multi-IA ----------

function collectSources(project, infraRoot) {
  const rules = [];
  const rulesDir = path.join(project.root, '.claude', 'rules');
  for (const file of walk(rulesDir, (f) => f.endsWith('.md') && !/README\.md$/i.test(f))) {
    const rel = toPosix(path.relative(rulesDir, file));
    const { data, body } = parseFrontmatter(readUtf8(file));
    rules.push({
      id: rel.replace(/\.md$/, '').replace(/[\\/]/g, '-'),
      source: `.claude/rules/${rel}`,
      paths: asList(data.paths),
      body: stripGeneratedComments(body),
    });
  }

  const boostSkills = new Set((project.boost && project.boost.skills) || []);
  const skills = new Map();
  const agents = new Map();
  if (infraRoot) {
    for (const plugin of project.plugins) {
      const base = path.join(infraRoot, 'plugins', plugin);
      for (const dir of listDirs(path.join(base, 'skills'))) skills.set(path.basename(dir), { dir, source: `${plugin}:${path.basename(dir)}` });
      for (const file of walk(path.join(base, 'agents'), (f) => f.endsWith('.md'))) agents.set(path.basename(file, '.md'), { file, source: `${plugin}:${path.basename(file, '.md')}` });
    }
  }
  for (const dir of listDirs(path.join(project.root, '.claude', 'skills'))) {
    const name = path.basename(dir);
    if (!boostSkills.has(name)) skills.set(name, { dir, source: `.claude/skills/${name}` });
  }
  for (const file of walk(path.join(project.root, '.claude', 'agents'), (f) => f.endsWith('.md'))) {
    agents.set(path.basename(file, '.md'), { file, source: `.claude/agents/${path.basename(file)}` });
  }
  return { rules, skills, agents };
}

function listDirs(dir) {
  if (!exists(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(dir, e.name)).sort();
}

function targetsOf(project) {
  const fromConfig = project.config && project.config.mirror && project.config.mirror.targets;
  const fromBoost = project.boost && project.boost.agents && project.boost.agents.filter((a) => a !== 'claude_code');
  const targets = project.config?.distribution === 'native' ? (fromConfig || [])
    : fromConfig?.length ? fromConfig : fromBoost?.length ? fromBoost : DEFAULT_TARGETS;
  return targets.filter((target) => !['codex', 'gemini', 'antigravity'].includes(target));
}

function header(version, source) {
  return `<!-- generado por ai-infra-code v${version} desde ${source} — no editar -->`;
}

function codexText(text) {
  return text
    .replace(/\/slas-[a-z]+:([\w-]+)/g, (_, name) => '$' + name)
    .replace(/\bslas-[a-z]+:([\w-]+)/g, '$1')
    .replace(/\$ARGUMENTS\b/g, '<argumentos>')
    .replace(/con la herramienta Skill/g, 'desde las skills disponibles');
}

function renderCodexAgent(name, description, prompt, effort, version, source) {
  return [
    '# generado por ai-infra-code v' + version + ' desde ' + source + ' — no editar',
    'name = ' + JSON.stringify(name),
    'description = ' + JSON.stringify(description),
    ...(['low', 'medium', 'high'].includes(effort) ? ['model_reasoning_effort = ' + JSON.stringify(effort)] : []),
    'developer_instructions = ' + JSON.stringify(codexText(prompt)),
    '',
  ].join('\n');
}

function agentDetails(file) {
  const { data, body } = parseFrontmatter(readUtf8(file));
  const description = String(data.description || data.name).replace(/\s+/g, ' ').trim();
  const skills = asList(data.skills);
  const readOnly = /Write|Edit/.test(String(data.disallowedTools || ''));
  const prompt = [
    body.trim(),
    skills.length ? '\n## Skills que debes leer antes de trabajar\n\n' + skills.map((skill) => '- `' + skill.split(':').pop() + '`').join('\n') : '',
    readOnly ? '\n## Restricción\n\nEres de solo lectura: no edites ni crees archivos.' : '',
  ].join('\n').trim();
  return { data, description, readOnly, prompt };
}

function withHeaderAfterFrontmatter(text, head) {
  const src = text.replace(/^﻿/, '');
  if (!src.startsWith('---')) return `${head}\n${src}`;
  const end = src.indexOf('\n---', 3);
  const close = src.indexOf('\n', end + 4);
  if (close === -1) return `${src}\n${head}\n`;
  return `${src.slice(0, close + 1)}${head}\n${src.slice(close + 1)}`;
}

function buildMirror(project, infraRoot, version) {
  const targets = new Set(targetsOf(project));
  const { rules, skills, agents } = collectSources(project, infraRoot);
  const files = new Map();
  const put = (rel, content) => files.set(toPosix(rel), content);

  const pathRules = rules.filter((r) => r.paths.length);
  const alwaysRules = rules.filter((r) => !r.paths.length);

  for (const r of targets.size ? pathRules : []) {
    put(`.ai-infra/rules/${r.id}.md`, `${header(version, r.source)}\n# ${r.id}\n\nAplica a: ${r.paths.map((p) => `\`${p}\``).join(', ')}\n\n${r.body}\n`);
  }

  const skillTargets = [];
  if (['amp', 'factory', 'cursor', 'copilot'].some((t) => targets.has(t))) skillTargets.push('.agents/skills');
  if (targets.has('kiro')) skillTargets.push('.kiro/skills');
  if (targets.has('grok_build')) skillTargets.push('.grok/skills');
  for (const [name, skill] of skills) {
    for (const file of walk(skill.dir)) {
      const rel = toPosix(path.relative(skill.dir, file));
      let content = readUtf8(file);
      if (rel === 'SKILL.md') content = withHeaderAfterFrontmatter(content, header(version, skill.source));
      for (const t of skillTargets) put(`${t}/${name}/${rel}`, content);
    }
  }

  const agentList = [];
  for (const [name, agent] of agents) {
    const { description, readOnly, prompt } = agentDetails(agent.file);
    agentList.push({ name, description, source: agent.source });
    const head = header(version, agent.source);
    const mdAgent = (extra = '') => `---\nname: ${name}\ndescription: ${JSON.stringify(description)}\n${extra}---\n${head}\n\n${prompt}\n`;
    if (targets.has('kiro')) put(`.kiro/agents/${name}.md`, mdAgent());
    if (targets.has('factory')) put(`.factory/droids/${name}.md`, mdAgent());
    if (targets.has('cursor')) put(`.cursor/agents/${name}.md`, mdAgent(readOnly ? 'readonly: true\n' : ''));
    if (targets.has('grok_build')) put(`.grok/agents/${name}.md`, mdAgent());
    if (targets.has('copilot')) put(`.github/agents/${name}.agent.md`, `---\ndescription: ${JSON.stringify(description)}\n---\n${head}\n\n${prompt}\n`);
  }

  for (const r of pathRules) {
    if (targets.has('kiro')) {
      put(`.kiro/steering/${r.id}.md`, `---\ninclusion: fileMatch\nfileMatchPattern: ${JSON.stringify(r.paths)}\n---\n${header(version, r.source)}\n\n${r.body}\n`);
    }
    if (targets.has('cursor')) {
      put(`.cursor/rules/${r.id}.mdc`, `---\ndescription: ${JSON.stringify(r.id)}\nglobs: ${r.paths.join(',')}\nalwaysApply: false\n---\n${header(version, r.source)}\n\n${r.body}\n`);
    }
    if (targets.has('copilot')) {
      put(`.github/instructions/${r.id}.instructions.md`, `---\napplyTo: ${JSON.stringify(r.paths.join(','))}\n---\n${header(version, r.source)}\n\n${r.body}\n`);
    }
  }

  const guardCmd = 'node .ai-infra/bin/ai-infra.cjs guard';
  const hookConfig = { hooks: { PreToolUse: [{ matcher: '.*', hooks: [{ type: 'command', command: guardCmd }] }] } };
  if (targets.has('factory')) put('.factory/hooks.json', JSON.stringify(hookConfig, null, 2) + '\n');

  put('.ai-infra/bin/ai-infra.cjs', readUtf8(path.join(infraRoot, 'plugins', 'slas-core', 'bin', 'ai-infra.cjs')));
  // core.hooksPath=.githooks desactiva .git/hooks: cada wrapper encadena el hook local de la máquina
  // (p. ej. graphify en post-commit/post-checkout) para no romperlo.
  for (const hook of GIT_HOOKS) put(`.githooks/${hook}`, gitHookScript(hook, version));

  const agentsBlock = !targets.size
    ? buildNativeContext(project, rules)
    : buildAgentsBlock(project, version, alwaysRules, pathRules, agentList, skills, targets);
  return { files, agentsBlock, targets };
}

function buildNativeContext(project, rules) {
  const { config } = project;
  const stack = STACKS[config.stack];
  return [
    '<!-- ai-infra:start — contexto del proyecto generado por ai-infra-code -->',
    '# Desarrollo con SLAS',
    '',
    'Stack: ' + (stack?.label || config.stack) + ' (`' + config.stack + '`). Plugins: ' + project.plugins.map((name) => '`' + name + '`').join(', ') + '.',
    'Desarrollo: `' + (stack?.agent || 'consulta el perfil') + '`. LUPA revisa, THOT redacta y HERMES prepara ramas.',
    'Lee `.claude/ai-infra.json`, `.claude/skills/project-profile/SKILL.md` y `CLAUDE.md` si existe.',
    'Antes de trabajar, lee las reglas de SLAS y de negocio que aplican a las rutas de la tarea:',
    '',
    ...rules.map(({ source, paths }) => '- `' + source + '` — ' + (paths.length ? paths.map((pattern) => '`' + pattern + '`').join(', ') : 'siempre')),
    '',
    '<!-- ai-infra:end -->',
  ].join('\n');
}

function buildAgentsBlock(project, version, alwaysRules, pathRules, agentList, skills, targets) {
  const claudeMd = readText(path.join(project.root, 'CLAUDE.md')) || '';
  const projectInstructions = claudeMd
    .replace(/<laravel-boost-guidelines>[\s\S]*?<\/laravel-boost-guidelines>/g, '')
    .replace(/<!-- ai-infra:start[\s\S]*?<!-- ai-infra:end -->/g, '')
    .trim();
  const parts = [
    `<!-- ai-infra:start — generado por ai-infra-code v${version} desde .claude/ y CLAUDE.md — no editar este bloque -->`,
    '# Instrucciones del proyecto (espejo de Claude Code)',
    '',
    'La fuente de verdad es la configuración de Claude Code de este repo (`CLAUDE.md` y `.claude/`). Este bloque se regenera solo.',
  ];
  if (projectInstructions) parts.push('', '## Instrucciones generales', '', demoteHeadings(projectInstructions));
  if (alwaysRules.length) {
    parts.push('', '## Reglas que aplican siempre');
    for (const r of alwaysRules) parts.push('', demoteHeadings(r.body, 3));
  }
  if (pathRules.length) {
    parts.push('', '## Reglas por ruta', '', 'Antes de crear o editar archivos que coincidan con un patrón, lee la regla indicada:', '', '| Patrón | Regla |', '|---|---|');
    for (const r of pathRules) parts.push(`| ${r.paths.map((p) => `\`${p}\``).join('<br>')} | \`.ai-infra/rules/${r.id}.md\` |`);
  }
  if (agentList.length) {
    parts.push('', '## Agentes especializados', '', '| Agente | Cuándo usarlo |', '|---|---|');
    for (const a of agentList) parts.push(`| \`${a.name}\` | ${shortDescription(a.description).replace(/\|/g, '\\|')} |`);
  }
  if (skills.size) {
    parts.push('', '## Skills', '', `Hay ${skills.size} skills en \`.agents/skills/\`${targets.has('kiro') ? ', `.kiro/skills/`' : ''}${targets.has('grok_build') ? ', `.grok/skills/`' : ''}. Lee la skill que corresponda antes de trabajar en su área.`);
  }
  parts.push('', '<!-- ai-infra:end -->');
  return parts.join('\n');
}

function demoteHeadings(text, minLevel = 3) {
  const levels = (text.match(/^#+(?= )/gm) || []).map((h) => h.length);
  if (!levels.length) return text;
  const shift = Math.max(0, minLevel - Math.min(...levels));
  return text.replace(/^(#+)(?= )/gm, (h) => '#'.repeat(Math.min(6, h.length + shift)));
}

function mergeAgentsMd(existing, block) {
  if (!existing) return block + '\n';
  if (/<!-- ai-infra:start[\s\S]*?<!-- ai-infra:end -->/.test(existing)) {
    return existing.replace(/<!-- ai-infra:start[\s\S]*?<!-- ai-infra:end -->/, () => block);
  }
  return `${block}\n\n${existing.trimStart()}`;
}

function inputsHash(project, version) {
  const parts = [`v${version}`, JSON.stringify(project.plugins), JSON.stringify(targetsOf(project))];
  const add = (p) => { const t = readText(p); if (t !== null) parts.push(toPosix(path.relative(project.root, p)), sha(t)); };
  add(path.join(project.root, 'CLAUDE.md'));
  add(path.join(project.root, '.claude', 'ai-infra.json'));
  for (const sub of ['rules', 'skills', 'agents']) {
    for (const f of walk(path.join(project.root, '.claude', sub))) add(f);
  }
  return sha(parts.join('\n'));
}

function cmdMirror(args) {
  const project = loadProject(findProjectRoot(args.project));
  if (!project.config) return fail('Este proyecto no tiene .claude/ai-infra.json. Ejecuta primero: ai-infra init');
  const lockPath = path.join(project.root, '.ai-infra', 'mirror.lock.json');
  const lock = readJson(lockPath, { files: {} });

  if (args.check) return checkMirror(project, lock);

  const infraRoot = findInfraRoot(project);
  if (!infraRoot) return fail('No encuentro el marketplace ai-infra-code para materializar skills y agentes. Define AI_INFRA_ROOT.');
  const version = infraVersion(infraRoot);
  const { files, agentsBlock } = buildMirror(project, infraRoot, version);
  const written = [];
  const skipped = [];
  const newLock = { version, inputs: inputsHash(project, version), files: {} };

  for (const [rel, content] of files) {
    const abs = path.join(project.root, rel);
    const current = readText(abs);
    if (current !== null && !(rel in lock.files) && current !== content) { skipped.push(rel); continue; }
    if (current !== content) { writeText(abs, content); written.push(rel); }
    if (rel.startsWith('.githooks/')) { try { fs.chmodSync(abs, 0o755); } catch { /* Windows: el bit lo fija pre-commit en el índice */ } }
    newLock.files[rel] = sha(content);
  }
  for (const [rel, expected] of Object.entries(lock.files)) {
    if (!(rel in newLock.files) && rel !== 'AGENTS.md') {
      const abs = path.resolve(project.root, rel);
      const relative = path.relative(project.root, abs);
      if (!relative || path.isAbsolute(relative) || relative === '..' || relative.startsWith('..' + path.sep)) continue;
      if (!exists(abs)) continue;
      const resolved = path.relative(fs.realpathSync(project.root), fs.realpathSync(abs));
      if (!resolved || path.isAbsolute(resolved) || resolved === '..' || resolved.startsWith('..' + path.sep)) continue;
      if (sha(readUtf8(abs)) !== expected) { skipped.push(rel); continue; }
      fs.unlinkSync(abs);
      written.push(`(eliminado) ${rel}`);
      pruneEmptyDirs(path.dirname(abs), project.root);
    }
  }
  const agentsPath = path.join(project.root, 'AGENTS.md');
  const merged = mergeAgentsMd(readText(agentsPath), agentsBlock);
  if (readText(agentsPath) !== merged) { writeText(agentsPath, merged); written.push('AGENTS.md'); }
  newLock.files['AGENTS.md#ai-infra'] = sha(agentsBlock);
  if (Buffer.byteLength(merged) > 32 * 1024) console.warn('Aviso: AGENTS.md supera 32 KiB (límite de Codex). Recorta CLAUDE.md o rules siempre activas.');

  writeJson(lockPath, newLock);
  if (!args.quiet) {
    const scope = targetsOf(project).length ? 'Espejo' : 'Contexto compartido';
    console.log(`${scope} v${version}: ${written.length} cambio(s), ${Object.keys(newLock.files).length} archivo(s) gestionados.`);
    if (skipped.length) console.log('Conservados por ser archivos locales o modificados:\n  ' + skipped.join('\n  '));
  }
  return written;
}

function pruneEmptyDirs(dir, stop) {
  while (dir.startsWith(stop) && dir !== stop) {
    try { if (fs.readdirSync(dir).length) return; fs.rmdirSync(dir); } catch { return; }
    dir = path.dirname(dir);
  }
}

function checkMirror(project, lock) {
  const problems = [];
  if (!lock.version) problems.push('No hay espejo generado (.ai-infra/mirror.lock.json).');
  else {
    if (inputsHash(project, lock.version) !== lock.inputs) problems.push('La configuración de Claude Code cambió y el espejo no se regeneró.');
    for (const [rel, hash] of Object.entries(lock.files)) {
      if (rel === 'AGENTS.md#ai-infra') {
        const m = (readText(path.join(project.root, 'AGENTS.md')) || '').match(/<!-- ai-infra:start[\s\S]*?<!-- ai-infra:end -->/);
        if (!m || sha(m[0]) !== hash) problems.push('El bloque ai-infra de AGENTS.md fue editado a mano o falta.');
        continue;
      }
      const t = readText(path.join(project.root, rel));
      if (t === null) problems.push(`Falta: ${rel}`);
      else if (sha(t) !== hash) problems.push(`Editado a mano: ${rel}`);
    }
  }
  if (problems.length) return fail('Espejo multi-IA desactualizado:\n  ' + problems.join('\n  ') + '\nRegenera con /slas-core:mirror (o ai-infra mirror) y vuelve a intentar.');
  console.log('Espejo multi-IA al día.');
  return [];
}

// ---------- init ----------

function detectStack(root) {
  const composer = readJson(path.join(root, 'composer.json'), null);
  const pkg = readJson(path.join(root, 'package.json'), null);
  const deps = pkg ? { ...pkg.dependencies, ...pkg.devDependencies } : {};
  const req = composer ? { ...composer.require, ...composer['require-dev'] } : {};
  if (req['inertiajs/inertia-laravel']) return 'monolith-inertia';
  if (req['laravel/framework']) return 'laravel-api';
  const pyproject = readText(path.join(root, 'pyproject.toml')) || '';
  const requirements = readText(path.join(root, 'requirements.txt')) || '';
  if (/^\s*fastapi\s*=/mi.test(pyproject) ||
      /["']fastapi(?=[\s[<>=!~;@"'])/i.test(pyproject) ||
      /^\s*fastapi(?=\s|\[|[<>=!~;@]|$)/mi.test(requirements)) return 'fastapi-api';
  if (deps.expo || deps['react-native']) return 'react-native';
  if (deps.react) return 'react-spa';
  return null;
}

const STACKS = {
  'monolith-inertia': { label: 'Monolito Laravel + Inertia + React', agent: 'nexo', plugins: ['slas-core', 'slas-laravel', 'slas-react', 'slas-inertia'] },
  'laravel-api': { label: 'API Laravel', agent: 'atlas', plugins: ['slas-core', 'slas-laravel'] },
  'fastapi-api': { label: 'API FastAPI', agent: 'pyra', plugins: ['slas-core', 'slas-fastapi'] },
  'react-spa': { label: 'Frontend React SPA', agent: 'iris', plugins: ['slas-core', 'slas-react', 'slas-spa'] },
  'react-native': { label: 'Móvil React Native + Expo', agent: 'nova', plugins: ['slas-core', 'slas-mobile'] },
};

const CODEX_PLUGINS_START = '# >>> SLAS: plugins del stack >>>';
const CODEX_PLUGINS_END = '# <<< SLAS: plugins del stack <<<';

function codexProjectConfig(current, selected) {
  const start = current.indexOf(CODEX_PLUGINS_START);
  const end = current.indexOf(CODEX_PLUGINS_END);
  if ((start < 0) !== (end < 0) || (start >= 0 && end < start)) {
    return fail('Bloque de plugins SLAS incompleto en .codex/config.toml. Corrige sus marcadores y vuelve a ejecutar init.');
  }
  const after = end + CODEX_PLUGINS_END.length;
  const custom = start < 0 ? current : current.slice(0, start) + current.slice(after);
  const names = [...new Set(Object.values(STACKS).flatMap(({ plugins }) => plugins))].sort();
  if (custom.includes(CODEX_PLUGINS_START) || custom.includes(CODEX_PLUGINS_END) ||
      names.some((name) => custom.split('\n').some((line) => !line.trimStart().startsWith('#') && line.includes(`${name}@${MARKETPLACE}`)))) {
    return fail('Hay entradas SLAS fuera del bloque administrado en .codex/config.toml. Retira esas entradas para que init pueda aplicar el stack sin duplicarlas.');
  }
  const block = [CODEX_PLUGINS_START, ...names.flatMap((name) => [
    '', `[plugins."${name}@${MARKETPLACE}"]`, `enabled = ${selected.includes(name)}`,
  ]), '', CODEX_PLUGINS_END].join('\n');
  if (start >= 0) return current.slice(0, start) + block + current.slice(after);
  return current + (current ? (current.endsWith('\n') ? '\n' : '\n\n') : '') + block + '\n';
}

function updateCodexPlugins(selected) {
  const run = (args) => {
    const result = spawnSync('codex', ['plugin', ...args], {
      cwd: os.homedir(), encoding: 'utf8', timeout: 120000, windowsHide: true,
    });
    if (result.status !== 0) return fail(`codex plugin ${args.join(' ')}: ${result.stderr?.trim() || result.error?.message || result.stdout?.trim() || 'falló'}`);
    return result.stdout;
  };
  if (!configuredCodexMarketplace()) return fail(`No se pudo localizar ${MARKETPLACE} con codex plugin marketplace list --json.`);
  run(['marketplace', 'upgrade', MARKETPLACE]);
  const list = safeParse(run(['list', '--marketplace', MARKETPLACE, '--json', '--available']));
  if (!Array.isArray(list?.installed) || !Array.isArray(list?.available)) return fail('Codex no devolvió el estado de los plugins del marketplace.');
  for (const name of selected) {
    const id = `${name}@${MARKETPLACE}`;
    if (list.installed.some((plugin) => plugin.pluginId === id && plugin.installed)) continue;
    if (!list.available.some((plugin) => plugin.pluginId === id)) return fail(`El marketplace no ofrece ${id}.`);
    run(['add', id]);
  }
}

// Primera frase (máx. ~160 caracteres): AGENTS.md tiene límite de 32 KiB en Codex; el detalle vive en cada agente espejado.
function shortDescription(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  const sentence = (clean.match(/^.*?[.!?](\s|$)/) || [clean])[0].trim();
  return sentence.length > 160 ? sentence.slice(0, 157).trimEnd() + '…' : sentence;
}

// core.hooksPath vale para todo el repo: si se activa antes de que .githooks/ esté en main, cualquier rama
// sin esa carpeta se queda sin hooks (también los locales, p. ej. graphify). Solo se activa cuando main ya lo tiene.
function activateGitHooks(root) {
  if (sh('git config --get core.hooksPath', root)) return false;
  const prod = sh('git cat-file -e origin/main:.githooks/pre-commit && echo ok', root);
  if (prod !== 'ok' || !exists(path.join(root, '.githooks', 'pre-commit'))) return false;
  sh('git config core.hooksPath .githooks', root);
  return true;
}

async function chooseStack(root) {
  const entries = Object.entries(STACKS);
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    return fail('Indica --stack ' + Object.keys(STACKS).join('|') + ' para inicializar sin una terminal interactiva.');
  }

  const suggested = detectStack(root);
  console.log('Elige el stack de este proyecto:');
  for (const [index, [id, { label }]] of entries.entries()) {
    console.log((index + 1) + '. ' + label + ' (' + id + ')' + (id === suggested ? ' — sugerido' : ''));
  }

  const menu = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: 'Número o ID del stack: ' });
  menu.on('SIGINT', () => menu.close());
  try {
    menu.prompt();
    for await (const line of menu) {
      const answer = line.trim().toLowerCase();
      if (Object.hasOwn(STACKS, answer)) return answer;
      if (/^[1-9]\d*$/.test(answer) && entries[Number(answer) - 1]) return entries[Number(answer) - 1][0];
      console.log('Elige una opción de la lista.');
      menu.prompt();
    }
  } finally {
    menu.close();
  }
  return fail('Selección de stack cancelada.');
}

async function cmdInit(args) {
  if (args['codex-mirror']) return fail('--codex-mirror fue retirado. Usa init --codex y el marketplace nativo.');
  const root = findProjectRoot(args.project);
  const configPath = path.join(root, '.claude', 'ai-infra.json');
  const existing = readJson(configPath, null);
  if (!args.prefix && !exists(configPath)) return fail('Falta --prefix (prefijo de tarea del proyecto, p. ej. FB).');
  const stack = args.stack ?? existing?.stack ?? await chooseStack(root);
  if (!Object.hasOwn(STACKS, stack)) return fail('Stack no reconocido (' + stack + '). Usa --stack ' + Object.keys(STACKS).join('|'));
  if (args['update-plugins'] && !args.codex) return fail('--update-plugins requiere --codex.');
  const codexPath = path.join(root, '.codex', 'config.toml');
  const codexCurrent = readText(codexPath) || '';
  const codexConfig = args.codex || codexCurrent.includes(CODEX_PLUGINS_START)
    ? codexProjectConfig(codexCurrent, STACKS[stack].plugins) : null;
  if (args['update-plugins']) updateCodexPlugins(STACKS[stack].plugins);

  // Rama de integración: develop por defecto; --release o detección de "dev" si develop no existe.
  const hasBranch = (b) => !!sh(`git rev-parse --verify --quiet refs/heads/${b}`, root) || !!sh(`git rev-parse --verify --quiet refs/remotes/origin/${b}`, root);
  const release = args.release || (!hasBranch('develop') && hasBranch('dev') ? 'dev' : 'develop');
  const config = existing || {
    stack,
    github: { owner: args.owner || '', repo: path.basename(root), marketplace: args.marketplace || 'Slas-Developments/ai-infra-code' },
    taskPrefix: args.prefix,
    git: { branchPattern: '{tipo}/{codigo}', sprintBranchPattern: 'feature/sprint-*', testBranch: 'qa', releaseFrom: release, protected: ['main', release], mergePolicy: 'manual', overrides: {} },
    mirror: { targets: [] },
  };
  config.stack = stack;
  if (!existing || args.codex || args.claude || args.antigravity) {
    const targets = existing && args.antigravity ? targetsOf(loadProject(root)) : [];
    config.distribution = 'native';
    config.mirror = { ...config.mirror, targets };
  }
  writeJson(configPath, config);
  if (codexConfig !== null && codexConfig !== codexCurrent) writeText(codexPath, codexConfig);

  const settingsPath = path.join(root, '.claude', 'settings.json');
  const settings = readJson(settingsPath, {});
  const source = { source: 'github', repo: config.github.marketplace };
  if (args.ref) source.ref = args.ref;
  if (args.claude || (!existing && !args.codex && !args.antigravity) || settings.extraKnownMarketplaces?.[MARKETPLACE]) {
    settings.extraKnownMarketplaces = { ...settings.extraKnownMarketplaces, [MARKETPLACE]: { ...settings.extraKnownMarketplaces?.[MARKETPLACE], source: { ...settings.extraKnownMarketplaces?.[MARKETPLACE]?.source, ...source }, autoUpdate: true } };
    settings.enabledPlugins ||= {};
    const slasPlugins = new Set(Object.values(STACKS).flatMap((entry) => entry.plugins));
    for (const name of slasPlugins) {
      const id = name + '@' + MARKETPLACE;
      if (STACKS[stack].plugins.includes(name)) settings.enabledPlugins[id] = true;
      else if (settings.enabledPlugins[id] === true) settings.enabledPlugins[id] = false;
    }
    writeJson(settingsPath, settings);
  }

  const infraRoot = findInfraRoot(loadProject(root));
  if (infraRoot) {
    const profile = path.join(root, '.claude', 'skills', 'project-profile', 'SKILL.md');
    if (!exists(profile)) writeText(profile, readUtf8(path.join(infraRoot, 'templates', 'project-profile', 'SKILL.md')));
    const business = path.join(root, '.claude', 'rules', 'business', 'README.md');
    if (!exists(business)) writeText(business, readUtf8(path.join(infraRoot, 'templates', 'rules', 'business', 'README.md')));
  }
  cmdSync({ ...args, quiet: true });
  cmdMirror({ ...args, quiet: !args.antigravity });
  const hooksNote = activateGitHooks(root) ? 'git hooks activados' : 'git hooks pendientes: se activan solos cuando .githooks/ llegue a origin/main';
  console.log(`ai-infra inicializado: stack ${stack}, plugins ${STACKS[stack].plugins.join(', ')}; ${hooksNote}.`);
}

// ---------- guardias (Claude Code y otras IAs con hooks compatibles) ----------

function deny(reason) {
  if (process.argv[2] === 'antigravity-guard') {
    process.stdout.write(JSON.stringify({ decision: 'deny', reason }));
    process.exit(0);
  }
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }));
  process.exit(0);
}

function ask(reason) {
  if (process.argv[2] === 'antigravity-guard') {
    process.stdout.write(JSON.stringify({ decision: 'force_ask', reason }));
    process.exit(0);
  }
  if (process.argv[2] === 'codex-guard') {
    deny(reason + ' Ejecuta el comando manualmente si corresponde.');
  }
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: reason } }));
  process.exit(0);
}

function cmdGuard() {
  const input = safeParse(readStdin());
  if (!input) process.exit(0);
  const toolInput = input.tool_input || input.toolInput || {};
  const command = toolInput.command || toolInput.cmd || '';
  const filePath = toolInput.file_path || toolInput.path || toolInput.notebook_path || '';
  const project = loadProject(findProjectRoot(input.cwd));
  if (process.argv[2] === 'codex-guard') {
    if (!project.config) return;
    if (input.tool_name === 'apply_patch') {
      for (const file of codexPatchFiles(command)) guardEdit(path.resolve(input.cwd || project.root, file), project);
      return;
    }
  }
  if (command) guardCommand(String(command), project);
  if (filePath && /write|edit/i.test(String(input.tool_name || input.toolName || 'edit'))) guardEdit(String(filePath), project);
  process.exit(0);
}

function antigravityHook(action) {
  const input = safeParse(readStdin());
  const project = input?.cwd && loadProject(findProjectRoot(input.cwd));
  const stack = STACKS[project?.config?.stack];
  const tool = input?.toolCall;
  const file = ['edit_file', 'write_file'].includes(tool?.name) && tool.args?.Path;
  const write = (value) => process.stdout.write(JSON.stringify(value));
  if (action === 'guard') {
    if (stack) {
      if (tool?.name === 'run_command' && tool.args?.CommandLine) guardCommand(tool.args.CommandLine, project);
      if (file) guardEdit(path.resolve(input.cwd, file), project);
    }
    return write({ decision: 'allow' });
  }
  if (stack && action === 'post-edit' && file && !input.error) postEditFiles(project, [path.resolve(input.cwd, file)]);
  if (stack && action === 'session-start') {
    activateGitHooks(project.root);
    return write({ injectSteps: [{ systemMessage: { systemMessage:
      `SLAS: stack ${project.config.stack}; agente ${stack.agent}; plugins ${stack.plugins.join(', ')}. Lee AGENTS.md y el perfil del proyecto. Los PR y merges son manuales.`,
    } }] });
  }
  write({});
}

function codexPatchFiles(patch) {
  return [...String(patch || '').matchAll(/^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+)\r?$/gm)]
    .map((match) => match[1].replace(/\r$/, ''));
}

function safeParse(s) { try { return JSON.parse(s); } catch { return null; } }

function guardCommand(command, project) {
  const prot = protectedBranches(project);
  const protRe = prot.map((b) => b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const merge = 'Los PR y merges son manuales en SLAS. Prepara el texto con /slas-core:comment.';
  if (/\bgh\s+pr\s+(create|merge)\b/.test(command)) deny(merge);
  if (/\bgit\s+push\b[^;&|]*(\s--force\b|\s-f\b|--force-with-lease)/.test(command)) deny('git push --force está prohibido.');
  if (new RegExp(`\\bgit\\s+push\\b[^;&|]*\\s(\\S+:)?(refs/heads/)?(${protRe})(\\s|$)`).test(command)) deny(`Push directo a ramas protegidas (${prot.join(', ')}) prohibido. ${merge}`);
  if (/\bgit\s+reset\s+--hard\b/.test(command)) deny('git reset --hard está prohibido: puede perder trabajo. Usa git stash o pide ayuda a una persona.');
  if (/\bgit\s+(merge|rebase)\b/.test(command)) {
    const current = sh('git branch --show-current', project.root);
    if (prot.includes(current)) deny(`Merge o rebase sobre ${current} prohibido. ${merge}`);
  }
  if (/artisan\s+(migrate:fresh|migrate:reset|db:wipe|migrate:refresh)\b/.test(command) && !/--env[= ]testing/.test(command)) deny('Comando destructivo de base de datos fuera del entorno de testing.');
  if (/artisan\s+migrate(\s|$)(?!.*--env[= ]testing)/.test(command) && !/migrate:status/.test(command)) ask('Vas a ejecutar migraciones sobre la base de datos local. ¿Confirmas?');
}

function guardEdit(filePath, project) {
  const abs = path.resolve(project.root, filePath);
  const rel = toPosix(path.relative(project.root, abs));
  if (path.isAbsolute(rel) || rel === '..' || rel.startsWith('../')) return;
  if (/(^|\/)\.env(\.(?!example$)[^/]*)?$/.test(rel)) deny('Los archivos .env no se editan desde un agente.');
  if (/(^|\/)(vendor|node_modules)\//.test(rel)) deny('vendor/ y node_modules/ no se editan.');
  if (rel.startsWith('.claude/rules/rules-infra/')) deny('Las rules de trabajo se editan en el repo ai-infra-code y se sincronizan con /slas-core:sync.');
  const lock = readJson(path.join(project.root, '.ai-infra', 'mirror.lock.json'), { files: {} });
  if (rel in lock.files && rel !== 'AGENTS.md') deny(`${rel} es parte del espejo multi-IA y se regenera solo. Edita la fuente en .claude/ y ejecuta /slas-core:mirror.`);
  const boostSkills = (project.boost && project.boost.skills) || [];
  if (boostSkills.some((s) => rel.startsWith(`.claude/skills/${s}/`))) deny('Esta skill la gestiona Laravel Boost (se sobrescribe con boost:update). Pon los ajustes en una skill propia o en .claude/rules/business/.');
  if (/^database\/migrations\/.+\.php$/.test(rel) && exists(abs)) {
    const release = (project.config && project.config.git && project.config.git.releaseFrom) || 'develop';
    const merged = sh(`git log --oneline -1 origin/${release} -- "${rel}"`, project.root) || sh(`git log --oneline -1 origin/main -- "${rel}"`, project.root);
    if (merged) ask(`La migración ${rel} ya está mergeada. Editarla rompe otros entornos: crea una migración nueva. ¿Seguro que quieres editarla?`);
  }
}

// ---------- hooks de Claude Code ----------

function cmdSessionStart() {
  const input = safeParse(readStdin()) || {};
  const project = loadProject(findProjectRoot(input.cwd));
  if (!project.config) process.exit(0);
  const notes = [];
  const infraRoot = findInfraRoot(project);
  if (infraRoot) {
    try {
      const synced = cmdSync({ project: project.root, quiet: true }) || [];
      if (synced.length) notes.push(`rules-infra sincronizadas (${synced.length} cambio(s)).`);
      const lock = readJson(path.join(project.root, '.ai-infra', 'mirror.lock.json'), {});
      if (lock.inputs !== inputsHash(project, infraVersion(infraRoot))) {
        cmdMirror({ project: project.root, quiet: true });
        notes.push('Espejo multi-IA regenerado.');
      }
    } catch (e) { notes.push(`No se pudo sincronizar: ${e.message}`); }
  }
  if (activateGitHooks(project.root)) notes.push('Git hooks del proyecto activados (core.hooksPath=.githooks).');
  const c = project.config;
  const branch = sh('git branch --show-current', project.root);
  const agent = STACKS[c.stack]?.agent;
  const lines = [
    `ai-infra-code: stack ${c.stack}; prefijo de tarea ${c.taskPrefix}; rama actual ${branch || 'desconocida'}.`,
    `Desarrollo: agente ${agent}. Review: /slas-core:review (LUPA). Ramas: /slas-core:branch (HERMES). Commits y PR: /slas-core:commit y /slas-core:comment (THOT).`,
    'PR y merges siempre manuales. Perfil técnico en la skill project-profile.',
    ...notes,
  ];
  const context = lines.join('\n');
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'SessionStart',
      additionalContext: process.argv[2] === 'codex-session-start' ? codexText(context) : context,
    },
  }));
}

function cmdPostEdit() {
  const input = safeParse(readStdin()) || {};
  const project = loadProject(findProjectRoot(input.cwd));
  if (process.argv[2] === 'codex-post-edit') {
    if (!project.config) return;
    const cwd = input.cwd || project.root;
    const files = codexPatchFiles(input.tool_input?.command).map((file) => path.resolve(cwd, file));
    return postEditFiles(project, files);
  }
  const filePath = (input.tool_input && (input.tool_input.file_path || input.tool_input.notebook_path)) || '';
  if (filePath) postEditFiles(project, [filePath]);
}

function postEditFiles(project, files) {
  const paths = [...new Set(files.map((file) => toPosix(path.relative(project.root, path.resolve(project.root, file)))))]
    .filter((rel) => rel && !path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('../'));
  const run = (bin, argv) => spawnSync(bin, argv, { cwd: project.root, stdio: 'ignore', shell: process.platform === 'win32', timeout: 60000 });
  const present = paths.filter((rel) => exists(path.join(project.root, rel)));
  const php = present.filter((rel) => rel.endsWith('.php'));
  if (php.length && exists(path.join(project.root, 'vendor', 'bin', 'pint'))) {
    run('php', ['vendor/bin/pint', ...php]);
  }
  const web = present.filter((rel) => /\.(tsx?|jsx?|css)$/.test(rel));
  if (web.length && exists(path.join(project.root, 'node_modules', '.bin', process.platform === 'win32' ? 'prettier.cmd' : 'prettier'))) {
    run(path.join('node_modules', '.bin', 'prettier'), ['--write', ...web]);
  }
  if (paths.some((rel) => /^routes\/.+\.php$/.test(rel)) && exists(path.join(project.root, 'vendor', 'laravel', 'wayfinder'))) {
    run('php', ['artisan', 'wayfinder:generate']);
  }
  if (project.config && paths.some((rel) => (rel === 'CLAUDE.md' || rel.startsWith('.claude/')) && !rel.endsWith('settings.local.json'))) {
    const cli = path.join(project.root, '.ai-infra', 'bin', 'ai-infra.cjs');
    spawn(process.execPath, [exists(cli) ? cli : __filename, 'mirror', '--quiet', '--project', project.root], { detached: true, stdio: 'ignore', cwd: project.root }).unref();
  }
}

function cmdQualityGate() {
  const input = safeParse(readStdin()) || {};
  if (input.stop_hook_active) process.exit(0);
  const project = loadProject(findProjectRoot(input.cwd));
  if (process.argv[2] === 'codex-quality-gate' && !project.config) return;
  const changed = sh('git diff --name-only HEAD', project.root).split('\n')
    .concat(sh('git ls-files --others --exclude-standard', project.root).split('\n'))
    .filter(Boolean);
  if (!changed.length) process.exit(0);
  const errors = [];
  const php = changed.filter((f) => f.endsWith('.php') && exists(path.join(project.root, f)));
  if (php.length && exists(path.join(project.root, 'vendor', 'bin', 'pint'))) {
    const r = spawnSync('php', ['vendor/bin/pint', '--test', ...php], { cwd: project.root, encoding: 'utf8', shell: process.platform === 'win32', timeout: 120000 });
    if (r.status !== 0) errors.push(`Pint no pasó en: ${php.join(', ')}. Ejecuta vendor/bin/pint sobre esos archivos.`);
  }
  const ts = changed.some((f) => /\.(tsx?)$/.test(f));
  const pkg = readJson(path.join(project.root, 'package.json'), {});
  const typeScript = pkg.scripts && (pkg.scripts['types:check'] ? 'types:check' : pkg.scripts.typecheck ? 'typecheck' : null);
  if (ts && typeScript) {
    const r = spawnSync('npm', ['run', typeScript, '--silent'], { cwd: project.root, encoding: 'utf8', shell: process.platform === 'win32', timeout: 300000 });
    if (r.status !== 0) errors.push(`npm run ${typeScript} falla:\n${(r.stderr || r.stdout || r.error?.message || '').split('\n').slice(-15).join('\n')}`);
  }
  if (errors.length) {
    process.stderr.write(`Barrera de calidad ai-infra: corrige antes de terminar.\n${errors.join('\n')}`);
    process.exit(2);
  }
}

// ---------- git hooks ----------

function overrideAllowed() { return process.env.AI_INFRA_ALLOW_PROTECTED === '1'; }

function cmdPrePush() {
  const project = loadProject(findProjectRoot());
  const prot = protectedBranches(project);
  const lines = readStdin().split('\n').filter(Boolean);
  for (const line of lines) {
    const [localRef, localSha, remoteRef, remoteSha] = line.split(/\s+/);
    const branch = (remoteRef || '').replace('refs/heads/', '');
    if (prot.includes(branch) && !overrideAllowed()) {
      return fail(`Push a ${branch} bloqueado: las ramas protegidas (${prot.join(', ')}) solo reciben cambios por PR manual.\nSi eres una persona y es una sincronización intencional: AI_INFRA_ALLOW_PROTECTED=1 git push ...`);
    }
    const zero = /^0+$/;
    if (remoteSha && !zero.test(remoteSha) && localSha && !zero.test(localSha)) {
      const ff = spawnSync('git', ['merge-base', '--is-ancestor', remoteSha, localSha], { cwd: project.root });
      if (ff.status === 1 && !overrideAllowed()) return fail(`Push forzado a ${branch} bloqueado (${localRef} no contiene el historial remoto).`);
    }
  }
}

function cmdPreCommit() {
  const project = loadProject(findProjectRoot());
  const current = sh('git branch --show-current', project.root);
  if (protectedBranches(project).includes(current) && !overrideAllowed()) {
    return fail(`Commit directo en ${current} bloqueado. Crea una rama con /slas-core:branch.`);
  }
  if (project.config && exists(path.join(project.root, '.ai-infra', 'mirror.lock.json'))) {
    const lock = readJson(path.join(project.root, '.ai-infra', 'mirror.lock.json'), { files: {} });
    checkMirror(project, lock);
  }
  // En Windows (core.filemode=false) los hooks entran al índice como 100644 y en macOS/Linux git los ignora.
  const staged = sh('git ls-files -s -- .githooks', project.root).split('\n').filter((l) => l.startsWith('100644 '));
  for (const line of staged) sh(`git update-index --chmod=+x -- "${line.split('\t')[1]}"`, project.root);
}

// ---------- CLI ----------

function fail(message) {
  console.error(message);
  process.exit(1);
}

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) { args[key] = next; i++; } else args[key] = true;
    } else args._.push(a);
  }
  return args;
}

function cmdBuildCodex(args) {
  const root = path.resolve(__dirname, '../../..');
  const catalog = readJson(path.join(root, '.claude-plugin', 'marketplace.json'));
  if (!catalog) return fail('Ejecuta build-codex con el CLI del repositorio ai-infra-code.');
  const foundPlugins = new Set(catalog.plugins.map(({ name }) => name));
  const stackPlugins = new Set(Object.values(STACKS).flatMap(({ plugins }) => plugins));
  if (foundPlugins.size !== catalog.plugins.length || foundPlugins.size !== stackPlugins.size ||
      [...stackPlugins].some((name) => !foundPlugins.has(name))) {
    return fail('El catálogo de Claude Code y los plugins declarados por stack no coinciden.');
  }
  const files = new Map();
  const putJson = (file, value) => files.set(file, JSON.stringify(value, null, 2) + '\n');
  const published = 'dist/codex';
  const agents = new Map();
  const devAgents = Object.values(STACKS).map(({ agent }) => agent);
  // Node resolves the plugin path directly, so the hook works with both Windows and POSIX shells.
  const hookRunner = 'node -e "process.argv.splice(1, 0, require(\'node:path\').join(process.env.PLUGIN_ROOT, \'bin\', \'ai-infra.cjs\')); require(process.argv[1])" ';
  const hook = (command, timeout, matcher) => [{
    ...(matcher ? { matcher } : {}),
    hooks: [{ type: 'command', command: hookRunner + command, timeout }],
  }];
  const hooks = {
    SessionStart: hook('codex-session-start', 60),
    PreToolUse: hook('codex-guard', 15, '^(Bash|apply_patch)$'),
    PostToolUse: hook('codex-post-edit', 90, '^apply_patch$'),
    SubagentStop: hook('codex-quality-gate', 360, '^(' + devAgents.join('|') + ')$'),
  };

  const plugins = catalog.plugins.map(({ name }) => {
    const source = path.join(root, 'plugins', name);
    const dest = published + '/' + name;
    const manifest = readJson(path.join(source, '.claude-plugin', 'plugin.json'));
    if (manifest?.name !== name || !manifest.version || !manifest.description) return fail('Manifiesto de Claude Code inválido: ' + name);
    const { version, description } = manifest;
    const core = name === 'slas-core';
    putJson(dest + '/plugin.json', {
      $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json',
      name,
      version,
      description,
      ...(core ? { extensions: { 'com.openai': { hooks: './hooks/hooks.json' } } } : {}),
    });

    for (const file of walk(path.join(source, 'skills'))) {
      const rel = toPosix(path.relative(source, file));
      const original = readUtf8(file);
      let content = original;
      if (path.basename(file) === 'SKILL.md') {
        const { data, body } = parseFrontmatter(original);
        const lines = [
          '---',
          'name: ' + data.name,
          'description: ' + JSON.stringify(codexText(data.description).replace(' Puede declarar los plugins nativos de Claude Code.', '')),
          '---',
          '',
          header(version, name + ':' + data.name),
          '',
        ];
        if (data.agent) {
          const role = data.agent.split(':').pop();
          lines.push('Cuando puedas delegar, usa el agente `' + role + '` del proyecto. Aplica sus límites de trabajo también al ejecutar esta skill directamente.', '');
        }
        let adapted = codexText(body).trimStart();
        if (data.name === 'init' && core) {
          adapted = adapted.replace('ai-infra init --claude', 'ai-infra init --codex --update-plugins')
            .split('\n').filter((line) => !line.startsWith('| `.claude/settings.json`')).join('\n');
          lines.push(
            'Desde la raíz del proyecto, ejecuta `codex plugin marketplace list --json`. Usa el campo `root` de la entrada `slas-ai-infra-code` y ejecuta `node "<root>/plugins/slas-core/bin/ai-infra.cjs"` con los argumentos de abajo. Si Codex devuelve un error o JSON inválido, informa el fallo de la consulta. Si la lista válida no contiene SLAS, indica `codex plugin marketplace add Slas-Developments/ai-infra-code --ref main`.',
            'Usa `--update-plugins`: actualiza el marketplace, reutiliza los plugins instalados y agrega solo los que falten para el stack. El proyecto guarda la selección en `.codex/config.toml`. Después ejecuta `install-codex-agents` con ese mismo CLI.',
            '',
          );
        }
        content = lines.join('\n') + '\n' + adapted;
      }
      files.set(dest + '/' + rel, content);
    }
    for (const file of walk(path.join(source, 'agents'), (file) => file.endsWith('.md'))) {
      const { data, description, prompt } = agentDetails(file);
      const agent = path.basename(file, '.md');
      if (agent !== data.name || agents.has(agent)) return fail('Agente duplicado o con nombre inválido: ' + file);
      const context = 'Usa este agente solo para proyectos SLAS. Lee AGENTS.md y el perfil del proyecto; ' +
        'verifica que este agente y sus plugins correspondan al stack declarado.\n\n';
      agents.set(agent, name);
      files.set(dest + '/agents/' + agent + '.toml', renderCodexAgent(agent, description, context + prompt, data.effort, version, name + ':' + agent));
    }
    if (core) {
      putJson(dest + '/hooks/hooks.json', { hooks });
      files.set(dest + '/bin/ai-infra.cjs', readUtf8(path.join(source, 'bin', 'ai-infra.cjs')));
    }

    return {
      name,
      source: { source: 'local', path: './' + dest },
      policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' },
      category: 'Developer Tools',
    };
  });
  for (const [stack, entry] of Object.entries(STACKS)) {
    if (!entry.plugins.includes(agents.get(entry.agent))) return fail('Agente de desarrollo ausente del stack ' + stack);
  }
  for (const agent of CORE_AGENTS) {
    if (agents.get(agent) !== 'slas-core') return fail('Agente transversal ausente de slas-core: ' + agent);
  }
  putJson('.agents/plugins/marketplace.json', {
    name: catalog.name,
    interface: { displayName: 'SLAS · Infraestructura de código' },
    plugins,
  });

  const stale = walk(path.join(root, published))
    .map((file) => toPosix(path.relative(root, file)))
    .filter((rel) => !files.has(rel));
  if (stale.length) return fail('Retira los archivos obsoletos del paquete Codex:\n  ' + stale.join('\n  '));
  const changed = [];
  for (const [rel, content] of files) {
    const file = path.join(root, rel);
    if (readText(file) === content) continue;
    changed.push(rel);
    if (!args.check) writeText(file, content);
  }
  if (args.check && changed.length) return fail('Marketplace Codex desactualizado:\n  ' + changed.join('\n  '));
  console.log('Marketplace Codex: ' + plugins.length + ' plugins; ' + changed.length + ' archivo(s) actualizado(s).');
}

function antigravitySkillName(plugin, name) {
  return plugin === 'slas-core' ? 'slas-' + name : name === 'api-consumer' ? plugin + '-api-consumer' : name;
}

function antigravityText(text, owner) {
  return text
    .replace(/(\/?)\b(slas-[a-z]+):([\w-]+)/g, (_, slash, plugin, name) => slash + antigravitySkillName(plugin, name))
    .replace(/`api-consumer`/g, () => ['slas-spa', 'slas-mobile'].includes(owner) ? '`' + antigravitySkillName(owner, 'api-consumer') + '`' : '`api-consumer`')
    .replace(/\$ARGUMENTS\b/g, '<argumentos>')
    .replace(/con la herramienta \*\*Skill\*\*|con la herramienta Skill/g, 'desde las skills del plugin')
    .replace(/ se cargan solas al tocar sus rutas| se cargan automáticamente por ruta/gi, ' se leen según las rutas de la tarea')
    .replace(/subagentes `Explore`/g, 'subagentes `research`')
    .replace(/Si tienes la herramienta Agent/g, 'Si puedes delegar a subagentes');
}

function cmdBuildAntigravity(args) {
  const root = path.resolve(__dirname, '../../..');
  const catalog = readJson(path.join(root, '.claude-plugin', 'marketplace.json'));
  const plugins = [...new Set(Object.values(STACKS).flatMap(({ plugins }) => plugins))];
  if (!catalog || catalog.plugins.map(({ name }) => name).sort().join(',') !== plugins.slice().sort().join(',')) {
    return fail('El catálogo de Claude Code y los plugins declarados por stack no coinciden.');
  }
  const published = 'dist/antigravity';
  const files = new Map();
  const agents = new Map();
  const skillNames = new Set();
  const json = (value) => JSON.stringify(value, null, 2) + '\n';
  for (const name of plugins) {
    const source = path.join(root, 'plugins', name);
    const dest = published + '/' + name;
    const put = (rel, content) => files.set(dest + '/' + rel, content);
    const manifest = readJson(path.join(source, '.claude-plugin', 'plugin.json'));
    if (manifest?.name !== name || !manifest.version || !manifest.description) return fail('Manifiesto de Claude Code inválido: ' + name);
    const { version, description, author } = manifest;
    put('plugin.json', json({ $schema: 'https://antigravity.google/schemas/v1/plugin.json',
      name, displayName: 'SLAS ' + name.slice(5), version, description, author,
    }));
    for (const file of walk(path.join(source, 'skills'))) {
      const [folder, ...parts] = toPosix(path.relative(path.join(source, 'skills'), file)).split('/');
      const skill = antigravitySkillName(name, folder);
      const rel = 'skills/' + skill + '/' + parts.join('/');
      if (parts.join('/') !== 'SKILL.md') {
        put(rel, parts[0] === 'references' && file.endsWith('.md') ? antigravityText(readUtf8(file), name) : fs.readFileSync(file));
        continue;
      }
      const { data, body } = parseFrontmatter(readUtf8(file));
      if (data.name !== folder || !data.description || skillNames.has(skill)) return fail('Skill inválida o duplicada: ' + file);
      skillNames.add(skill);
      const agent = data.agent?.split(':').pop();
      let instructions = antigravityText(body, name).trim();
      if (folder === 'init' && name === 'slas-core') {
        instructions = instructions.replace('ai-infra init --claude', 'node "<clon-slas>/plugins/slas-core/bin/ai-infra.cjs" init --antigravity')
          .split('\n').filter((line) => !line.startsWith('| `.claude/settings.json`')).join('\n');
        instructions = 'Identifica el clon privado de ai-infra-code mediante AI_INFRA_ROOT o pide su ruta. Ejecuta el CLI desde el proyecto consumidor. Indica los plugins del stack y comprueba su instalación con `agy plugin list --json`.\n\n' + instructions;
      }
      if (data['disable-model-invocation'] === 'true') instructions = 'Ejecuta esta operación solo cuando la persona la solicite explícitamente.\n\n' + instructions;
      if (agent) instructions = `Delega la tarea al agente ${agent} con el alcance y los argumentos de esta skill. Conserva sus permisos y el formato de salida.\n\n` + instructions;
      put(rel, `---\nname: ${skill}\ndescription: ${JSON.stringify(antigravityText(data.description))}\n---\n\n${header(version, name + ':' + folder)}\n\n${instructions}\n`);
    }
    for (const file of walk(path.join(source, 'agents'), (f) => f.endsWith('.md'))) {
      const { data, description: summary, readOnly, prompt } = agentDetails(file);
      const agent = path.basename(file, '.md');
      if (agent !== data.name || agents.has(agent)) return fail('Agente inválido o duplicado: ' + file);
      agents.set(agent, name);
      const model = { opus: 'pro', haiku: 'flash', inherit: 'inherit' }[data.model] || 'inherit';
      const tools = ['read_file', 'run_command'];
      if (!readOnly && agent !== 'hermes') tools.push('edit_file', 'write_file', 'manage_task');
      const frontmatter = [
        '---', 'name: ' + agent, 'description: ' + JSON.stringify(summary), 'model: ' + model,
        'mainAgent: true', 'subagent: true', 'inheritMcp: false',
        'commandExecutionPolicy: ' + (readOnly || agent === 'hermes' ? 'off' : 'sandbox'),
        'tools:', ...tools.map((tool) => '  - ' + tool), '---',
      ];
      const context = 'Trabaja únicamente en proyectos SLAS. Lee AGENTS.md, el perfil y las reglas de negocio aplicables. Comprueba el stack antes de trabajar. En Antigravity las skills se leen desde los plugins habilitados o desde su ruta en el proyecto.';
      const adaptedPrompt = prompt.replace(/(## Skills que debes leer antes de trabajar\n\n)[\s\S]*?(?=\n## |$)/, (_, heading) =>
        heading + asList(data.skills).map((skill) => '- `' + skill + '`').join('\n') + '\n');
      put('agents/' + agent + '.md', frontmatter.join('\n') + '\n\n' + header(version, name + ':' + agent) + '\n\n' + context + '\n\n' + antigravityText(adaptedPrompt, name).trimEnd() + '\n');
    }
    for (const file of walk(path.join(source, 'rules'), (f) => f.endsWith('.md'))) {
      const rule = toPosix(path.relative(path.join(source, 'rules'), file)).replaceAll('/', '-');
      const { data, body } = parseFrontmatter(readUtf8(file));
      const globs = asList(data.paths);
      const trigger = globs.length ? 'glob' : 'model_decision';
      const ruleTitle = body.match(/^#\s+(.+)$/m)?.[1] || rule;
      const scope = 'Regla SLAS: ' + ruleTitle + '. Aplica en proyectos con .claude/ai-infra.json y este plugin en su stack.';
      put('rules/' + rule, `---\ntrigger: ${trigger}\ndescription: ${JSON.stringify(scope)}\n` +
        (globs.length ? 'globs: ' + JSON.stringify(globs.join(', ')) + '\n' : '') + '---\n\n' +
        header(version, name + ':' + rule) + '\n\n' + scope + '\n\n' + antigravityText(body.trim()) + '\n');
    }
    if (name === 'slas-core') {
      const handler = (action, timeout) => ({ type: 'command', command: 'node ./scripts/ai-infra.cjs antigravity-' + action, timeout });
      put('hooks.json', json({ 'slas-core': {
        SessionStart: [handler('session-start', 15)],
        PreToolUse: [{ matcher: '^(run_command|edit_file|write_file)$', hooks: [handler('guard', 15)] }],
        PostToolUse: [{ matcher: '^(edit_file|write_file)$', hooks: [handler('post-edit', 90)] }],
      } }));
      put('scripts/ai-infra.cjs', readUtf8(__filename));
    }
  }
  for (const [stack, entry] of Object.entries(STACKS)) {
    if (!entry.plugins.includes(agents.get(entry.agent))) return fail('Agente de desarrollo ausente del stack ' + stack);
  }
  for (const agent of CORE_AGENTS) {
    if (agents.get(agent) !== 'slas-core') return fail('Agente transversal ausente de slas-core: ' + agent);
  }
  const stale = walk(path.join(root, published)).map((file) => toPosix(path.relative(root, file))).filter((rel) => !files.has(rel));
  if (stale.length) return fail('Retira los archivos obsoletos del paquete Antigravity:\n  ' + stale.join('\n  '));
  const changed = [];
  for (const [rel, content] of files) {
    const file = path.join(root, rel);
    const same = Buffer.isBuffer(content) ? exists(file) && content.equals(fs.readFileSync(file)) : readText(file) === content;
    if (same) continue;
    changed.push(rel);
    if (!args.check) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content);
    }
  }
  if (args.check && changed.length) return fail('Distribución Antigravity desactualizada:\n  ' + changed.join('\n  '));
  console.log('Antigravity: ' + plugins.length + ' plugins; ' + changed.length + ' archivo(s) actualizado(s).');
}

function cmdInstallCodexAgents(args) {
  if (args.dir === true) return fail('--dir requiere una ruta.');
  const root = findInfraRoot(null, true);
  const catalog = root && readJson(path.join(root, '.agents', 'plugins', 'marketplace.json'));
  if (!catalog) return fail('Registra el marketplace de SLAS en Codex y vuelve a ejecutar install-codex-agents.');
  const destination = args.dir
    ? path.resolve(args.dir)
    : path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'agents');
  const updates = [];
  const available = new Set();
  for (const plugin of catalog.plugins) {
    const bundled = path.join(root, plugin.source.path, 'agents');
    for (const file of walk(bundled, (file) => file.endsWith('.toml'))) {
      available.add(path.basename(file, '.toml'));
      const target = path.join(destination, path.basename(file));
      const content = readUtf8(file);
      const current = readText(target);
      if (current === content) continue;
      const source = plugin.name + ':' + path.basename(file, '.toml');
      if (current !== null && !current.split('\n')[0].endsWith(' desde ' + source + ' — no editar')) {
        return fail('Ya existe un agente personal en ' + target + '. Conserva o renombra tu archivo antes de instalar.');
      }
      updates.push([target, content]);
    }
  }
  const missing = [...CORE_AGENTS, ...Object.values(STACKS).map(({ agent }) => agent)].filter((agent) => !available.has(agent));
  if (missing.length) return fail('Faltan agentes en los paquetes Codex: ' + missing.join(', ') + '. Actualiza el catálogo con codex plugin marketplace upgrade.');
  if (args.check && updates.length) return fail('Agentes Codex pendientes de instalar o actualizar: ' + updates.map(([file]) => file).join(', '));
  for (const [target, content] of updates) writeText(target, content);
  console.log('Agentes Codex: ' + updates.length + ' archivo(s) instalado(s) o actualizado(s) en ' + destination);
}

const HELP = `ai-infra — infraestructura de IA de SLAS

  ai-infra init --prefix FB [--stack ...] [--claude] [--codex [--update-plugins]] [--antigravity] Prepara el proyecto
  ai-infra build-antigravity [--check]                      Empaqueta los plugins Antigravity
  ai-infra build-codex [--check]                           Empaqueta el marketplace Codex
  ai-infra install-codex-agents [--dir <ruta>] [--check]    Instala los agentes personales
  ai-infra sync-project [--check]                          Actualiza reglas y contexto del proyecto
  ai-infra sync [--check]                                   Sincroniza .claude/rules/rules-infra
  ai-infra mirror [--check]                                 Genera o verifica el espejo multi-IA
  ai-infra guard | session-start | post-edit | quality-gate Hooks (leen JSON por stdin)
  ai-infra pre-push | pre-commit                            Git hooks`;

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);
  const commands = {
    init: () => cmdInit(args),
    sync: () => cmdSync(args),
    'sync-project': () => {
      cmdSync(args);
      cmdMirror(args);
    },
    mirror: () => cmdMirror(args),
    guard: cmdGuard,
    'codex-guard': cmdGuard,
    'session-start': cmdSessionStart,
    'codex-session-start': cmdSessionStart,
    'post-edit': cmdPostEdit,
    'codex-post-edit': cmdPostEdit,
    'quality-gate': cmdQualityGate,
    'codex-quality-gate': () => { cmdQualityGate(); console.log('{}'); },
    'build-codex': () => cmdBuildCodex(args),
    'build-antigravity': () => cmdBuildAntigravity(args),
    'antigravity-guard': () => antigravityHook('guard'),
    'antigravity-session-start': () => antigravityHook('session-start'),
    'antigravity-post-edit': () => antigravityHook('post-edit'),
    'install-codex-agents': () => cmdInstallCodexAgents(args),
    'pre-push': cmdPrePush,
    'pre-commit': cmdPreCommit,
  };
  if (!commands[command]) { console.log(HELP); process.exit(command ? 1 : 0); }
  await commands[command]();
}

main().catch((error) => fail(error.message));
