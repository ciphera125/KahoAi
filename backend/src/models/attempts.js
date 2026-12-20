// Password attempts are counted before the password is looked at. Counting and recording happen under a lock per
// key, in a short transaction of their own, so requests arriving together cannot all see the same low count.
import { asSystem } from "../db/pool.js";

export const PER_ADDRESS = { max: 30, secs: 300 }; // failed attempts from one address, over all accounts

/** Takes one attempt against every key, or returns null when any of them is used up. */
export async function reserve(keys) {
  const sorted = [...keys].sort((a, b) => (a.key < b.key ? -1 : 1)); // one order for everyone: no deadlock
  return asSystem(async (db) => {
    for (const { key, max, secs } of sorted) {
      await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`login:${key}`]);
      const { rows: [{ n }] } = await db.query(
        "SELECT count(*)::int AS n FROM login_failures WHERE key = $1 AND at > now() - make_interval(secs => $2)", [key, secs]);
      if (n >= max) return null;
    }
    const taken = [];
    for (const k of sorted) {
      const { rows: [row] } = await db.query("INSERT INTO login_failures (key) VALUES ($1) RETURNING ctid::text AS id", [k.key]);
      taken.push({ ...k, id: row.id });
    }
    await db.query("DELETE FROM login_failures WHERE at < now() - interval '1 hour' AND key = ANY($1)", [sorted.map((k) => k.key)]);
    return taken;
  });
}

/** The password was right: give back this attempt, and forget earlier typos on the keys marked `forget`. */
export async function succeeded(db, taken) {
  for (const { key, id, forget } of taken) {
    if (forget) await db.query("DELETE FROM login_failures WHERE key = $1", [key]);
    else await db.query("DELETE FROM login_failures WHERE key = $1 AND ctid = $2::tid", [key, id]);
  }
}
