// The wrapper that repeats a test once when the GitHub runner tears the browser down (.github/tests/retry-flake.sh):
// it must retry ONLY that, never a real failure, and never hide one. Run: node .github/tests/retry-flake-check.js
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'BROKEN ') + m); if (!c) fails++; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rfc'));
const W = path.join(__dirname, 'retry-flake.sh');

// Each fake test counts its own runs, so we can see whether it was repeated.
const make = (name, body) => { const f = path.join(dir, name + '.js');
  fs.writeFileSync(f, 'const fs=require("fs");const c=(+((fs.existsSync("' + dir + '/' + name + '.n") && fs.readFileSync("' + dir + '/' + name + '.n","utf8"))||0))+1;'
    + 'fs.writeFileSync("' + dir + '/' + name + '.n",String(c));' + body);
  return f; };
const runs = name => +((fs.existsSync(path.join(dir, name + '.n')) && fs.readFileSync(path.join(dir, name + '.n'), 'utf8')) || 0);
const run = f => { const r = spawnSync('bash', [W, 'node', f], { encoding: 'utf8' }); return { code: r.status, out: (r.stdout || '') + (r.stderr || '') }; };

const good = make('good', 'console.log("ALL OK");');
let r = run(good);
ok(r.code === 0 && /ALL OK/.test(r.out) && runs('good') === 1, 'a test that passes runs once and its output is printed');

const broken = make('broken', 'console.log("BROKEN laptop: the button is dead");process.exit(1);');
r = run(broken);
ok(r.code === 1 && /BROKEN laptop/.test(r.out) && runs('broken') === 1, 'a real failure is never repeated and is printed in full');

const torn = make('torn', 'console.log("OK     laptop: the page loads");'
  + 'console.error("page.evaluate: Error: Execution context was destroyed, most likely because of a navigation");process.exit(1);');
r = run(torn);
ok(r.code === 1 && runs('torn') === 2, 'a torn-down browser is tried once more (' + runs('torn') + ' runs), and still fails if it fails again');
ok(/running it once more/.test(r.out), 'and the log says why it was repeated');

const flaky = make('flaky', 'if(c===1){console.error("Target closed");process.exit(1);}console.log("ALL OK");');
r = run(flaky);
ok(r.code === 0 && runs('flaky') === 2 && /ALL OK/.test(r.out), 'a browser hiccup that passes the second time no longer fails the whole run');

const both = make('both', 'console.log("BROKEN phone: the figure runs out of its box");'
  + 'console.error("Target closed");process.exit(1);');
r = run(both);
ok(r.code === 1 && runs('both') === 1, 'an assertion failure is not retried even when the browser also died');

// Every test of the run must go through the wrapper, or a hiccup still mails the owner.
const yml = fs.readFileSync(path.join(__dirname, '../workflows/buttons.yml'), 'utf8');
const lines = yml.split('\n').filter(l => /^ *(bash \.github\/tests\/retry-flake\.sh )?node \.github\/tests\//.test(l));
const bare = lines.filter(l => !/retry-flake\.sh/.test(l));
ok(lines.length > 150 && !bare.length, 'every CI test goes through the wrapper (' + lines.length + ' tests, ' + bare.length + ' bare)');
const cmds = execFileSync('bash', ['-c', 'awk \'/name: Click every client-area button/{f=1;next} f&&/^      - name:/{f=0} f&&/^ *(bash \\.github\\/tests\\/retry-flake\\.sh )?node \\.github\\/tests\\//{sub(/^ +/,"");print}\' ' + path.join(__dirname, '../workflows/buttons.yml') + ' | wc -l'], { encoding: 'utf8' }).trim();
ok(+cmds === lines.length, 'run-ci.sh still reads the whole list from the workflow (' + cmds + ' of ' + lines.length + ')');

// A test must find Playwright on the GitHub runner, not only in this container. /opt/node-tools is
// where our own machine keeps it; the runner has it under the plain name. A test that asks only for
// the /opt path passes every local run and dies on GitHub with "Cannot find module", which mails the
// owner a failure. Found on 28 December 2026, when source-memory.js did exactly that.
const bad = fs.readdirSync(__dirname).filter(f => f.endsWith('.js')).filter(f => {
  const t = fs.readFileSync(path.join(__dirname, f), 'utf8');
  if (!/node_modules\/playwright/.test(t)) return false;
  return !/require\(['"]playwright['"]\)/.test(t);
});
ok(!bad.length, 'every test asks for playwright by name before falling back to /opt' + (bad.length ? ' (' + bad.join(', ') + ')' : ''));

fs.rmSync(dir, { recursive: true, force: true });
console.log(fails ? 'FAILED: ' + fails : 'RETRY FLAKE OK'); process.exit(fails ? 1 : 0);
