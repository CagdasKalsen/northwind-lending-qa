// Throwaway check for the Bash guard. Run it with: node .claude/hooks/test-guard.js
const { spawnSync } = require('child_process');
const path = require('path');

const hook = path.join(__dirname, 'guard-bash.js');
const forcePush = ['git', 'push', '--force', 'origin', 'main'].join(' ');

function run(command) {
  const input = JSON.stringify({ tool_input: { command } });
  return spawnSync('node', [hook], { input, encoding: 'utf8' }).status;
}

const cases = [
  ['real force push is blocked', forcePush, 2],
  ['normal npm test is allowed', 'npm test', 0],
  ['heredoc text mentioning a force push is allowed', `cat > notes.md <<'EOF'\n${forcePush}\nEOF`, 0],
  ['force-adding a private doc is blocked', 'git add -f docs/day-01-setup.md', 2],
];

let failed = 0;
for (const [name, command, expected] of cases) {
  const actual = run(command);
  const ok = actual === expected;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name} (exit ${actual}, expected ${expected})`);
}
process.exit(failed ? 1 : 0);
