// Fails when something private, or any code that can reach the network, is about to be committed.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const files = execSync('git ls-files -z --cached --others --exclude-standard')
  .toString()
  .split('\0')
  .filter((f) => f && existsSync(f));
const problems = [];
const secrets = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}/,
  /\bgithub_pat_\w{30,}/,
  /\beyJ[\w-]{15,}\.[\w-]{15,}\.[\w-]{15,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bsk-[A-Za-z0-9_-]{20,}/,
];
const network =
  /\b(fetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|dangerouslySetInnerHTML|innerHTML|eval\s*\()/;
for (const f of files) {
  if (/(^|\/)\.env(\.(?!example$)|$)|\.backup\.json$|\.ics$|(^|\/)private\//.test(f)) {
    problems.push(`${f}: private file`);
    continue;
  }
  if (/\.(png|jpe?g|webp|ico)$/.test(f)) continue;
  const text = readFileSync(f, 'utf8');
  if (secrets.some((r) => r.test(text))) problems.push(`${f}: looks like it contains a secret`);
  if (f.startsWith('src/') && network.test(text)) problems.push(`${f}: network or raw-HTML call`);
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`privacy check passed (${files.length} files)`);
