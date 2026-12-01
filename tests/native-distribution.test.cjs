const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const cli = path.join(root, 'plugins', 'slas-core', 'bin', 'ai-infra.cjs');
const marketplace = 'slas-ai-infra-code';
const stacks = {
  'monolith-inertia': ['nexo', 'slas-core', 'slas-laravel', 'slas-react', 'slas-inertia'],
  'laravel-api': ['atlas', 'slas-core', 'slas-laravel'],
  'fastapi-api': ['pyra', 'slas-core', 'slas-fastapi'],
  'react-spa': ['iris', 'slas-core', 'slas-react', 'slas-spa'],
  'react-native': ['nova', 'slas-core', 'slas-mobile'],
};

function fixture(t) {
  const parent = fs.realpathSync(os.tmpdir());
  const dir = fs.mkdtempSync(path.join(parent, 'slas-native-'));
  t.after(() => {
    const resolved = fs.realpathSync(dir);
    assert.equal(path.dirname(resolved), parent);
    assert.match(path.basename(resolved), /^slas-native-/);
    fs.rmSync(resolved, { recursive: true, force: true });
  });
  return dir;
}

function run(cwd, args, status = 0) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd, encoding: 'utf8', env: { ...process.env, AI_INFRA_ROOT: root },
  });
  assert.equal(result.status, status, result.stderr || result.error?.message || result.stdout);
  return result;
}

function read(dir, rel) {
  return fs.readFileSync(path.join(dir, rel), 'utf8');
}

test('los catálogos y los paquetes corresponden a los stacks', () => {
  run(root, ['build-codex', '--check']);
});

test('sin terminal, init exige un stack explícito aunque pueda sugerir uno', (t) => {
  const cwd = fixture(t);
  fs.writeFileSync(path.join(cwd, 'package.json'), '{"dependencies":{"react":"*"}}\n');
  const args = ['init', '--codex', '--prefix', 'SL'];
  assert.match(run(cwd, args, 1).stderr, /Indica --stack/);
  assert(!fs.existsSync(path.join(cwd, '.claude')));
  run(cwd, [...args, '--stack', 'react-native']);
  run(cwd, ['init', '--codex']);
  assert.equal(JSON.parse(read(cwd, '.claude/ai-infra.json')).stack, 'react-native');
});

for (const [stack, [agent, ...plugins]] of Object.entries(stacks)) {
  test('preparación nativa para ' + stack, (t) => {
    const cwd = fixture(t);
    run(cwd, ['init', '--codex', '--prefix', 'SL', '--stack', stack]);
    assert.match(read(cwd, 'AGENTS.md'), new RegExp('Desarrollo: .*' + agent));
    for (const rel of ['.claude/settings.json', '.codex', '.agents/skills', '.kiro', '.ai-infra/rules']) {
      assert(!fs.existsSync(path.join(cwd, rel)), rel);
    }
    assert(fs.existsSync(path.join(cwd, '.githooks/pre-commit')));
    if (stack === 'fastapi-api') {
      assert.match(read(cwd, 'AGENTS.md'), /fastapi\/architecture\.md/);
      assert.match(read(cwd, '.claude/rules/rules-infra/fastapi/architecture.md'), /APIRouter/);
      assert.match(read(cwd, '.claude/rules/rules-infra/fastapi/testing.md'), /fastapi-testing/);
      assert(!fs.existsSync(path.join(cwd, '.claude/rules/rules-infra/backend/controllers.md')));
    }
    run(cwd, ['init', '--claude']);
    const settings = JSON.parse(read(cwd, '.claude/settings.json'));
    assert.deepEqual(Object.keys(settings.enabledPlugins).sort(), plugins.map((name) => name + '@' + marketplace).sort());
    assert(!fs.existsSync(path.join(cwd, '.codex')));
    run(cwd, ['sync-project', '--check']);
  });
}

test('migrar retira copias intactas y conserva archivos modificados', (t) => {
  const cwd = fixture(t);
  run(cwd, ['init', '--claude', '--prefix', 'SL', '--stack', 'laravel-api']);
  const configPath = path.join(cwd, '.claude/ai-infra.json');
  const config = JSON.parse(read(cwd, '.claude/ai-infra.json'));
  delete config.distribution;
  config.mirror = { targets: ['codex', 'kiro'] };
  fs.writeFileSync(configPath, JSON.stringify(config));
  const lockPath = path.join(cwd, '.ai-infra/mirror.lock.json');
  const lock = JSON.parse(read(cwd, '.ai-infra/mirror.lock.json'));
  for (const rel of ['.codex/agents/atlas.toml', '.codex/agents/thot.toml', '.codex/hooks.json', '.agents/skills/review/SKILL.md']) {
    const file = path.join(cwd, rel);
    const content = '# salida del espejo anterior\n';
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
    lock.files[rel] = createHash('sha256').update(content).digest('hex').slice(0, 16);
  }
  fs.writeFileSync(lockPath, JSON.stringify(lock));
  const local = path.join(cwd, '.codex/agents/thot.toml');
  fs.appendFileSync(local, '\n# ajuste personal\n');
  run(cwd, ['sync-project']);
  assert(!fs.existsSync(path.join(cwd, '.codex/agents/atlas.toml')));
  assert(!fs.existsSync(path.join(cwd, '.codex/hooks.json')));
  assert(!fs.existsSync(path.join(cwd, '.agents/skills/review/SKILL.md')));
  assert(fs.existsSync(path.join(cwd, '.kiro/agents/atlas.md')));
  assert.match(fs.readFileSync(local, 'utf8'), /ajuste personal/);
  run(cwd, ['init', '--codex']);
  assert(!fs.existsSync(path.join(cwd, '.kiro/agents/atlas.md')));
  assert(JSON.parse(read(cwd, '.claude/settings.json')).enabledPlugins['slas-core@' + marketplace]);
  run(cwd, ['sync-project', '--check']);
});

test('instala los agentes personales y protege archivos propios', (t) => {
  const dir = fixture(t);
  const args = ['install-codex-agents', '--dir', dir];
  const other = path.join(dir, 'nova.toml');
  fs.writeFileSync(other, 'name = "nova"\n');
  assert.match(run(root, args, 1).stderr, /agente personal/);
  assert.deepEqual(fs.readdirSync(dir), ['nova.toml']);
  fs.unlinkSync(other);
  run(root, args);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['atlas', 'hermes', 'iris', 'lupa', 'nexo', 'nova', 'pyra', 'thot'].map((name) => name + '.toml'));
  assert.match(read(dir, 'pyra.toml'), /fastapi-service-repository[\s\S]*fastapi-testing/);
  run(root, [...args, '--check']);
});
