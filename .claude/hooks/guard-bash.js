#!/usr/bin/env node
// PreToolUse guard for Bash commands. Blocks commands that could publish or overwrite private work.
// Reads the hook input as JSON on stdin. Exit code 2 blocks the command and shows the message to Claude.

let raw = '';
process.stdin.on('data', (chunk) => (raw += chunk));
process.stdin.on('end', () => {
  const input = JSON.parse(raw || '{}');
  // Text inside a heredoc (cat > file <<'EOF' ... EOF) is file content, not a command. Ignore it.
  const command = String(input.tool_input?.command || '').replace(
    /<<-?\s*['"]?(\w+)['"]?[\s\S]*?\n\1\b/g,
    '',
  );

  const rules = [
    { pattern: /git\s+push\b[^\n]*--force/, reason: 'Force push rewrites shared history. Push normally, or ask first.' },
    { pattern: /git\s+add\s+(-f|--force)\b/, reason: 'Force-adding ignored files would publish private notes (HANDOVER.md, CLAUDE.md, docs/).' },
    { pattern: /git\s+add\b[^\n]*\b(HANDOVER\.md|CLAUDE\.md|docs\/)/, reason: 'HANDOVER.md, CLAUDE.md and docs/ are private and git-ignored.' },
    { pattern: /rm\s+-rf?\s+(\/|~|\$HOME)(\s|$)/, reason: 'Refusing to delete a home or root directory.' },
  ];

  const hit = rules.find((rule) => rule.pattern.test(command));
  if (hit) {
    process.stderr.write(`Blocked by project guard: ${hit.reason}\n`);
    process.exit(2);
  }
  process.exit(0);
});
