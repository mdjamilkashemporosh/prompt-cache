import { DatabaseSync } from "node:sqlite";
import { PublicError } from "../../middleware/error.js";

export class Quotas {
  private db: DatabaseSync;

  constructor(path: string, private max: number) {
    if (!Number.isSafeInteger(max) || max < 0) throw new Error("Invalid DAILY_CALL_LIMIT");
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA busy_timeout=3000;
      CREATE TABLE IF NOT EXISTS starts (route TEXT, started INTEGER);
      CREATE TABLE IF NOT EXISTS usage (day INTEGER PRIMARY KEY, calls INTEGER);
      CREATE TABLE IF NOT EXISTS benchmark (
        slot INTEGER PRIMARY KEY CHECK(slot=1), id TEXT, remaining INTEGER, expires INTEGER
      );
    `);
  }

  close() { this.db.close(); }

  private write<T>(fn: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  retryAfter(route: string, count: number, windowMs: number, now = Date.now()) {
    return this.write(() => {
      this.db.prepare("DELETE FROM starts WHERE route=? AND started<=?").run(route, now - windowMs);
      const row = this.db.prepare("SELECT count(*) AS n, min(started) AS first FROM starts WHERE route=?").get(route)!;
      if (Number(row.n) >= count) return Math.ceil((Number(row.first) + windowMs - now) / 1000);
      this.db.prepare("INSERT INTO starts VALUES (?, ?)").run(route, now);
      return 0;
    });
  }

  private check(day: number, needed: number) {
    const used = this.db.prepare("SELECT calls FROM usage WHERE day=?").get(day);
    if (Number(used?.calls ?? 0) + needed > this.max) {
      throw new PublicError(429, "Insufficient daily quota. Choose a smaller run or retry after 00:00 UTC.");
    }
  }

  reserve(id: string, calls: number, ttl: number, now = Date.now()) {
    this.write(() => {
      if (this.db.prepare("SELECT 1 FROM benchmark WHERE expires>?").get(now)) {
        throw new PublicError(429, "Benchmark already running");
      }
      this.check(Math.floor(now / 86_400_000), calls);
      this.db.prepare("INSERT OR REPLACE INTO benchmark VALUES (1, ?, ?, ?)").run(id, calls, now + ttl);
    });
  }

  active(id: string) {
    return !!this.db.prepare("SELECT 1 FROM benchmark WHERE id=? AND expires>?").get(id, Date.now());
  }

  release(id: string) {
    this.db.prepare("DELETE FROM benchmark WHERE id=?").run(id);
  }

  // Count each dispatch on its UTC day. Outstanding holds also protect
  // a run crossing midnight from competing chat requests.
  consume(id?: string, now = Date.now()) {
    this.write(() => {
      const day = Math.floor(now / 86_400_000);
      const hold = this.db.prepare("SELECT id, remaining FROM benchmark WHERE expires>?").get(now);
      if (id !== undefined) {
        if (hold?.id !== id || Number(hold.remaining) < 1) {
          throw new PublicError(409, "Benchmark cancelled or expired");
        }
        this.db.exec("UPDATE benchmark SET remaining=remaining-1");
      }
      this.check(day, id === undefined ? Number(hold?.remaining ?? 0) + 1 : 1);
      this.db.prepare("DELETE FROM usage WHERE day<?").run(day);
      this.db.prepare("INSERT INTO usage VALUES (?,1) ON CONFLICT(day) DO UPDATE SET calls=calls+1").run(day);
    });
  }
}

export const quotas = new Quotas(process.env.QUOTA_DB ?? "quotas.sqlite", Number(process.env.DAILY_CALL_LIMIT ?? 200));
