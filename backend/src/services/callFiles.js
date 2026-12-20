// A call's files in Supabase Storage, named so a person can find them.
//
// The voice service uploads a recording as `2026/11/<call id>.opus`, the only name it can know.
// The Studio then files it as `call-recordings/<organization>/08 November 2026 15.55.00 - Ravi Kumar.opus` and writes the
// transcript as a spreadsheet of the same name under `call-transcripts`, so a recording and its words are easy to
// find (names.js). The file is named for the caller; inside the transcript, contact details are still removed.
//
// Best effort, off the call path, and safe to run any number of times: it never throws, and a
// failure leaves things exactly as they were so the next run can try again.
import { asSystem } from "../db/pool.js";
import { logger } from "../utils/logger.js";
import * as Call from "../models/Call.js";
import * as CallAnswer from "../models/CallAnswer.js";
import { redactPII } from "../models/redact.js";
import { sheet } from "../utils/csv.js";
import { FOLDERS } from "./archive.js";
import { callLabel, orgFolder } from "./names.js";
import { deleteRecording, moveRecording, putCsv, recordingsConfigured } from "./storage.js";

const CALL_ID = /^[A-Za-z0-9_-]{1,64}$/;
export const RECORDINGS = FOLDERS.recordings;
export const TRANSCRIPTS = FOLDERS.transcripts;

const clock = (iso) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date(iso));

/** A call's words as rows: when, who spoke, what was said; then what was saved on the call. */
export function transcriptSheet({ turns = [], answers = [] }, names = []) {
  const rows = turns.map((t) => [t.at ? clock(t.at) : "", t.role === "agent" ? "Agent" : "Caller", redactPII(t.text, { names, selfIntro: t.role !== "agent" })]);
  for (const a of answers) rows.push(["", "Saved answer", redactPII(`${a.label}: ${a.value}`, { names })]);
  if (!rows.length) rows.push(["", "Note", "Nothing was said on this call."]);
  return sheet(["Time (IST)", "Who spoke", "What was said"], rows);
}

export async function publishCallFiles(callId) {
  try {
    if (!recordingsConfigured() || !CALL_ID.test(String(callId))) return;
    const call = await asSystem((db) => db.query(
      "SELECT org_id, recording_path, transcript_path, has_transcript, ended_at FROM calls WHERE call_id = $1", [callId]));
    const row = call.rows[0];
    if (!row?.org_id) return;
    const org = row.org_id;

    const meta = await Call.forFiles(org, callId);
    // In the organization's own folder, named for when the call was and who it was with (the owner's choice).
    const stem = `${await orgFolder(org)}/${await callLabel(org, callId)}`;

    if (row.recording_path) {
      const ext = row.recording_path.endsWith(".wav") ? "wav" : "opus";
      const to = `${RECORDINGS}/${stem}.${ext}`;
      if (row.recording_path !== to && await moveRecording(row.recording_path, to)) {
        await asSystem((db) => db.query("UPDATE calls SET recording_path = $2 WHERE call_id = $1 AND recording_path = $3",
          [callId, to, row.recording_path]));
      }
    }

    if (row.has_transcript) {
      const [turns, answers] = await Promise.all([Call.turns(org, callId), CallAnswer.forCall(org, callId)]);
      const path = `${TRANSCRIPTS}/${stem}.csv`;
      if (await putCsv(path, transcriptSheet({ turns, answers }, [meta.name]))) {
        await asSystem((db) => db.query("UPDATE calls SET transcript_path = $2 WHERE call_id = $1", [callId, path]));
        if (row.transcript_path && row.transcript_path !== path) await deleteRecording(row.transcript_path);
      }
    }
  } catch (err) {
    logger.warn({ err: String(err?.message ?? err).slice(0, 200) }, "could not save a call's files");
  }
}
