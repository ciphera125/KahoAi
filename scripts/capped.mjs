// Runs a command, and stops it before it can take the computer down: node scripts/capped.mjs <command> [arguments]
// On 2026-12-19 one runaway test used all 16 GB of a Mac and its swap in 30 seconds. Node's own limit is per process and
// did not hold it (a test went past 1.6 GB with a 600 MB limit), and a test's own timeout cannot fire while its code is
// stuck. So this adds up the memory of the command and everything it started, from outside, several times a second.
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";

const HEAP_MB = 2048;                                           // for each Node process
const TOTAL_MB = Number(process.env.TEST_MAX_MB) || 3072;       // for all of them together
const SECONDS = Number(process.env.TEST_MAX_SECONDS) || 180;    // for the whole run
const EVERY_MS = 100;

const run = promisify(execFile);
const [command, ...args] = process.argv.slice(2);
const child = spawn(command, args, {
  stdio: "inherit",
  env: { ...process.env, NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --max-old-space-size=${HEAP_MB}`.trim() },
});

let peak = 0;
let looks = 0;
let stopping = false;

/** The command and everything below it: process ids, and their memory in MB. */
async function tree() {
  const { stdout } = await run("ps", ["-axo", "pid=,ppid=,rss="], { maxBuffer: 16 * 1024 * 1024 });
  const kids = new Map(); const kb = new Map();
  for (const line of stdout.trim().split("\n")) {
    const [pid, parent, rss] = line.trim().split(/\s+/).map(Number);
    kb.set(pid, rss);
    kids.set(parent, [...(kids.get(parent) ?? []), pid]);
  }
  const pids = kb.has(child.pid) ? [child.pid] : [];
  for (let i = 0; i < pids.length; i++) pids.push(...(kids.get(pids[i]) ?? []));
  return { pids, mb: pids.reduce((sum, pid) => sum + kb.get(pid), 0) / 1024 };
}

async function stop(why) {
  if (stopping) return;
  stopping = true;
  console.error(`\nSTOPPED: ${why}`);
  const { pids } = await tree().catch(() => ({ pids: [child.pid] }));
  for (const pid of pids) { try { process.kill(pid, "SIGKILL"); } catch { /* already gone */ } }
  process.exit(1);
}

child.on("error", (e) => { console.error(`Could not start ${command}: ${e.message}`); process.exit(1); });
child.on("exit", (code) => {
  if (stopping) return;
  console.log(looks < 3 ? "Peak memory: finished too quickly to measure" : `Peak memory ${Math.round(peak)} MB (limit ${TOTAL_MB} MB)`);
  process.exit(code ?? 1);
});
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => stop(`asked to (${signal})`));

const end = Date.now() + SECONDS * 1000;
while (!stopping) {
  try {
    const { mb } = await tree();
    peak = Math.max(peak, mb);
    looks++;
    if (mb > TOTAL_MB) await stop(`the tests were using ${Math.round(mb)} MB, above the ${TOTAL_MB} MB limit.`);
  } catch (e) { await stop(`could not measure memory (${e.message}).`); }
  if (Date.now() > end) await stop(`still running after ${SECONDS} seconds.`);
  await new Promise((r) => setTimeout(r, EVERY_MS));
}
