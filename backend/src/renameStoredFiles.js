// Moves what was filed under internal ids to the readable names. Lists only, unless given --apply.
//   node src/renameStoredFiles.js [--apply]
// Recordings and transcripts are moved. The record spreadsheets are written again from the database under the
// new folders; the old org_... folders are left in Storage, to be deleted by hand once the new ones are checked.
import "./app.js"; // first: loads the models in the order the server does
import { systemQuery, pool } from "./db/pool.js";
import { archiveOnce } from "./services/archive.js";
import { archiveAdmin } from "./services/archiveAdmin.js";
import { publishCallFiles } from "./services/callFiles.js";

const apply = process.argv.includes("--apply");
const { rows: calls } = await systemQuery(
  "SELECT call_id, recording_path, transcript_path FROM calls WHERE org_id IS NOT NULL AND (recording_path IS NOT NULL OR transcript_path IS NOT NULL) ORDER BY started_at");
const { rows: orgs } = await systemQuery("SELECT name FROM organizations ORDER BY created_at");
console.log(`${orgs.length} organizations: ${orgs.map((o) => o.name).join(", ")}`);
console.log(`${calls.length} calls have files to rename`);
if (!apply) console.log("Nothing changed. Run again with --apply to do it.");
else {
  for (const c of calls) await publishCallFiles(c.call_id);
  console.log("records:", await archiveOnce({ days: 3650 }), "admin:", await archiveAdmin({ days: 3650 }));
}
await pool.end();
process.exit(0); // the app leaves timers running
