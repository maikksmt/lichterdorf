// The hill behind Lichterdorf: anyone may leave a light there, no account needed.
//
//   GET  /lights   how many lights are burning
//   POST /lights   light one
//
// A light is nothing but a point in time. It burns for seven days.
import { DurableObject } from "cloudflare:workers";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const BURNS = 7 * DAY;
const PER_VISITOR = 4; // a family behind one connection may each leave a light
const PER_DAY = 5000; // more than that is not people

export class Hill extends DurableObject {
  constructor(state, env) {
    super(state, env);
    this.sql = state.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS lights (lit INTEGER NOT NULL)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS lights_lit ON lights (lit)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS seen (who TEXT PRIMARY KEY, times INTEGER NOT NULL)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS salt (value TEXT NOT NULL, since INTEGER NOT NULL)");
  }

  count() {
    const now = Date.now();
    const since = (time) => this.sql.exec("SELECT COUNT(*) AS n FROM lights WHERE lit > ?", time).one().n;
    return { lights: since(now - BURNS), today: since(now - DAY) };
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
    this.sql.exec("INSERT INTO lights VALUES (?)", Date.now());
    return { ...this.count(), lit: true };
  }

  /** Once a day: forget the disguised addresses and the lights that burned down. */
  async alarm() {
    this.sql.exec("DELETE FROM salt");
    this.sql.exec("DELETE FROM seen");
    this.sql.exec("DELETE FROM lights WHERE lit <= ?", Date.now() - BURNS);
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

export default {
  async fetch(request, env) {
    const headers = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN,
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
    if (request.method === "GET") return answer(await hill.count());
    if (request.method === "POST") {
      if (request.headers.get("Origin") !== env.ALLOWED_ORIGIN) return answer({ error: "forbidden" }, 403);
      const result = await hill.light(household(request.headers.get("CF-Connecting-IP") ?? "unknown"));
      return answer(result, result.lit ? 201 : 429);
    }
    return answer({ error: "method not allowed" }, 405);
  },
};
