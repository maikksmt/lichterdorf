// The hill behind Lichterdorf: anyone may leave a light there, no account needed.
//
//   GET  /lights   how many lights are burning
//   POST /lights   light one
//
// A light is nothing but one more in the count of the current hour. It burns for
// seven days. Counting by the hour also keeps every look at the hill cheap: at
// most 169 rows, no matter how many lights there are.
import { DurableObject } from "cloudflare:workers";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const BURNS = 7 * DAY;
const PER_VISITOR = 4; // a family behind one connection may each leave a light
const PER_DAY = 5000; // more than that is not people
const FRESH = 10 * 1000; // looks within ten seconds share one answer

const hour = (time) => Math.floor(time / HOUR);

export class Hill extends DurableObject {
  constructor(state, env) {
    super(state, env);
    this.sql = state.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS lights (hour INTEGER PRIMARY KEY, lit INTEGER NOT NULL)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS seen (who TEXT PRIMARY KEY, times INTEGER NOT NULL)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS salt (value TEXT NOT NULL, since INTEGER NOT NULL)");
  }

  count() {
    const since = (age) =>
      this.sql.exec("SELECT COALESCE(SUM(lit), 0) AS n FROM lights WHERE hour > ?", hour(Date.now() - age)).one().n;
    return { lights: since(BURNS), today: since(DAY) };
  }

  /** Turns an address into something that means nothing without today's salt. */
  async disguise(address) {
    const now = Date.now();
    let salt = this.sql.exec("SELECT value, since FROM salt").toArray()[0];
    if (!salt || now - salt.since > DAY) {
      salt = { value: crypto.randomUUID(), since: now };
      this.sql.exec("DELETE FROM salt");
      this.sql.exec("DELETE FROM seen");
      this.sql.exec("INSERT INTO salt VALUES (?, ?)", salt.value, salt.since);
      await this.ctx.storage.setAlarm(now + DAY + 1000);
    }
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt.value} ${address}`));
    return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  async light(address) {
    const who = await this.disguise(address);
    const times = this.sql.exec("SELECT times FROM seen WHERE who = ?", who).toArray()[0]?.times ?? 0;
    if (times >= PER_VISITOR || this.count().today >= PER_DAY) return { ...this.count(), lit: false };
    this.sql.exec("INSERT INTO seen VALUES (?, 1) ON CONFLICT (who) DO UPDATE SET times = times + 1", who);
    this.sql.exec("INSERT INTO lights VALUES (?, 1) ON CONFLICT (hour) DO UPDATE SET lit = lit + 1", hour(Date.now()));
    return { ...this.count(), lit: true };
  }

  /** Once a day: forget the disguised addresses and the lights that burned down. */
  async alarm() {
    this.sql.exec("DELETE FROM salt");
    this.sql.exec("DELETE FROM seen");
    this.sql.exec("DELETE FROM lights WHERE hour <= ?", hour(Date.now() - BURNS));
    if (this.count().lights) await this.ctx.storage.setAlarm(Date.now() + DAY);
  }
}

/** IPv6 connections own a whole /64, so only that part counts. */
export function household(address) {
  if (!address.includes(":")) return address;
  const [head, tail] = address.split("::");
  const front = head ? head.split(":") : [];
  const back = tail ? tail.split(":") : [];
  const zeros = address.includes("::") ? Array(Math.max(0, 8 - front.length - back.length)).fill("0") : [];
  return [...front, ...zeros, ...back].slice(0, 4).join(":");
}

let latest = { time: 0, count: null };

export default {
  async fetch(request, env) {
    const allowed = env.ALLOWED_ORIGINS.split(" ");
    const origin = request.headers.get("Origin");
    const headers = {
      "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0],
      "Cache-Control": "no-store",
      Vary: "Origin",
    };
    const answer = (body, status = 200) => Response.json(body, { status, headers });

    if (new URL(request.url).pathname !== "/lights") return answer({ error: "not found" }, 404);
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: { ...headers, "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Max-Age": "86400" },
      });
    }

    const hill = env.HILL.getByName("hill");
    if (request.method === "GET") {
      if (Date.now() - latest.time > FRESH) latest = { count: await hill.count(), time: Date.now() };
      return answer(latest.count);
    }
    if (request.method === "POST") {
      if (!allowed.includes(origin)) return answer({ error: "forbidden" }, 403);
      const result = await hill.light(household(request.headers.get("CF-Connecting-IP") ?? "unknown"));
      latest.time = 0;
      return answer(result, result.lit ? 201 : 429);
    }
    return answer({ error: "method not allowed" }, 405);
  },
};
