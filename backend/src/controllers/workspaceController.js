import { note } from "./notify.js";
import { HttpError, ValidationError } from "../utils/errors.js";
import * as Calendly from "../services/calendly.js";
import { AVATARS } from "../models/avatars.js";
import { can, PERMISSIONS, ROLES } from "../models/permissions.js";
import * as OrgSettings from "../models/OrgSettings.js";
import { LANGUAGES } from "../models/language.js";
import { config } from "../config/env.js";
import * as User from "../models/User.js";
import * as Activity from "../models/Activity.js";
import * as Workspace from "../models/Workspace.js";
import * as CustomTool from "../models/CustomTool.js";
import * as PhoneNumber from "../models/PhoneNumber.js";
import { MAX_MINUTES, MAX_PROMPT_CHARS, RING_SECS, TOOL_CATALOG, VOICES } from "../models/Agent.js";
import { resolveMaxDuration } from "../services/dialer.js";
import { normalizeNumber } from "../utils/phone.js";

export async function me(req, res) {
  const org = req.user.org_id;
  await PhoneNumber.ensureSeeded(org);
  const [counts, members] = await Promise.all([Workspace.counts(org), User.members(org)]);
  const out = { ...req.user, counts,
    members: members.map((m) => ({ name: m.name, email: m.email, role: m.role })) };
  res.json(out);
}

/** The longest call worth offering: the phone server cuts every call at its own
 * MAX_CALL_DURATION_SECS, whatever an agent asks for. */
export function ceilingMinutes() {
  try {
    return Math.max(1, Math.min(MAX_MINUTES, Math.floor(resolveMaxDuration(null) / 60)));
  } catch {
    return MAX_MINUTES;
  }
}

function ourNumber() {
  try { return normalizeNumber(config.PLIVO_FROM_NUMBER || ""); } catch { return null; }
}

export function settings(_req, res) {
  res.json({ our_number: ourNumber(), max_chars: MAX_PROMPT_CHARS, tools: TOOL_CATALOG,
    languages: LANGUAGES, voices: VOICES, limits: { max_minutes: ceilingMinutes(), ring_secs: [...RING_SECS] } });
}

/** Everything an agent can be given: the built-in tools, then this organization's own. */
export async function tools(req, res) {
  const own = await CustomTool.list(req.user.org_id);
  res.json([
    ...TOOL_CATALOG.map((t) => ({ ...t, ready: !t.needs || Boolean(config[t.needs]) })),
    ...own.map((t) => ({ name: t.name, label: t.label, description: t.description || "Calls your own system.",
      needs: null, ready: true, custom: true, made_by: t.made_by })),
  ]);
}

export function providers(_req, res) {
  res.json(Object.entries(PhoneNumber.PROVIDERS).map(([id, p]) => ({ id, label: p.label, connected: p.connected,
    fields: p.fields.map(([name, label, secret]) => ({ name, label, secret })) })));
}

export async function notifications(req, res) {
  const [feed, unread] = await Promise.all([
    Activity.page(req.user.org_id, { limit: req.query.limit ?? 20, before: req.query.before ?? null, since: req.user.seen_at }),
    Activity.unread(req.user.org_id, req.user.seen_at)]);
  res.json({ items: feed.items, next: feed.next, unread });
}

export async function notificationsSeen(req, res) {
  const [latest] = await Activity.recent(req.user.org_id, 1);
  // One millisecond past it: the feed's time is cut to milliseconds but the stored one is not,
  // so without this the newest item stayed unread after "Mark all read".
  if (latest) await User.markSeen(req.user.org_id, req.user.id, new Date(Date.parse(latest.at) + 1));
  res.json({ unread: 0 });
}

/** Every role and what it may do: the table the server enforces, for the Settings page to print. */
export function roles(_req, res) {
  res.json({ roles: ROLES, permissions: PERMISSIONS });
}

export async function orgSettings(req, res) {
  const settings = await OrgSettings.get(req.user.org_id);
  // The webhook address can carry a token in its query, so only those who manage settings see it.
  const manages = can(req.user.role, "org.settings");
  res.json({ ...settings, webhook_configured: Boolean(settings.webhook_url), webhook_url: manages ? settings.webhook_url : null });
}

export async function updateOrgSettings(req, res) {
  const next = await OrgSettings.update(req.user.org_id, req.body ?? {});
  await note(req, "account", `${req.user.name} changed the organization's call settings`, "settings");
  res.json(next);
}

// Calendly (2026-11-22): the organization's own account, for booking meetings on a call. The token is checked
// with Calendly when it is pasted and is never sent back to the browser.
export async function calendlyStatus(req, res) {
  const status = await OrgSettings.calendlyStatus(req.user.org_id);
  // Whose Calendly it is (a name and an e-mail address) is for those who manage the organization.
  res.json(can(req.user.role, "org.settings") ? status : { ...status, name: "", email: "" });
}

export async function calendlyConnect(req, res) {
  const status = await OrgSettings.connectCalendly(req.user.org_id, req.body?.token);
  await note(req, "account", `${req.user.name} connected the organization's Calendly`, "settings");
  res.json(status);
}

export async function calendlyDisconnect(req, res) {
  const status = await OrgSettings.disconnectCalendly(req.user.org_id);
  await note(req, "account", `${req.user.name} disconnected the organization's Calendly`, "settings");
  res.json(status);
}

/** The meeting types in this Calendly, for the agent's Settings to choose from. */
export async function calendlyEventTypes(req, res) {
  const connection = await OrgSettings.calendlyOf(req.user.org_id);
  if (!connection) throw new HttpError(409, "Connect Calendly first, in Settings.");
  const listed = await Calendly.eventTypes(connection.token, connection.userUri);
  if (!listed.ok) throw new HttpError(502, "Calendly did not answer just now. Try again in a minute.");
  res.json({ items: listed.items });
}

export function avatars(_req, res) {
  res.json(AVATARS);
}

/** What a person changes about themselves. Today: their icon. */
export async function updateProfile(req, res) {
  const { avatar, name } = req.body ?? {};
  if (avatar === undefined && name === undefined) throw new ValidationError("say what to change: a name, or an icon (null removes it)");
  const out = {};
  // Check both before saving either, so a bad name never leaves a half-saved profile.
  const cleanName = name === undefined ? undefined : User.cleanName(name);
  if (avatar !== undefined) out.avatar = await User.setAvatar(req.user.id, avatar);
  if (cleanName !== undefined) out.name = await User.setName(req.user.id, cleanName);
  res.json(out);
}
