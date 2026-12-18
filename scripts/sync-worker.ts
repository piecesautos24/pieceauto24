// Background synchronisation worker. Run alongside the web app: `npm run worker`.
// Every tick: requeue stuck jobs, enqueue suppliers whose interval elapsed, process the queue.
import { db } from "../src/lib/db";
import { drainQueue, releaseStuckJobs, scheduleDueSyncs } from "../src/lib/suppliers/sync";

const TICK_MS = Number(process.env.SYNC_TICK_MS ?? 60_000);
let stopping = false;

async function tick() {
  await releaseStuckJobs();
  const scheduled = await scheduleDueSyncs();
  const processed = await drainQueue();
  if (scheduled || processed) console.log(`[worker] ${new Date().toISOString()} scheduled=${scheduled} processed=${processed}`);
}

async function main() {
  console.log(`[worker] started, tick=${TICK_MS}ms`);
  const once = process.argv.includes("--once");
  do {
    try {
      await tick();
    } catch (e) {
      console.error("[worker] tick failed:", e);
    }
    if (once) break;
    await new Promise((r) => setTimeout(r, TICK_MS));
  } while (!stopping);
  await db.$disconnect();
}

process.on("SIGINT", () => (stopping = true));
process.on("SIGTERM", () => (stopping = true));
main();
