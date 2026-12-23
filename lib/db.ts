import { randomBytes, createHash, createHmac } from "node:crypto";
import { mkdirSync } from "node:fs";
import { Pool } from "pg";
import { type Proposal, type Draft, type PublicProposal, shareError } from "./model";
import { AppError } from "./validation";

type Param = string | number | null;
type Query = (sql: string, args?: Param[]) => Promise<Record<string, unknown>[]>;
type Row = Pick<Proposal, "id" | "status" | "version" | "source"> & {
  fields: string;
  decided_at: string | null;
};
const state = globalThis as typeof globalThis & { scopeDB?: Promise<Query> };
const ddl = [
  "CREATE TABLE IF NOT EXISTS scopelock_requests (id TEXT PRIMARY KEY, owner_hash TEXT NOT NULL UNIQUE, public_hash TEXT UNIQUE, fields TEXT NOT NULL, source TEXT NOT NULL, status TEXT NOT NULL, version INTEGER NOT NULL, created_at TEXT NOT NULL, decided_at TEXT)",
  "CREATE TABLE IF NOT EXISTS scopelock_limits (bucket TEXT PRIMARY KEY, hits INTEGER NOT NULL, period TEXT NOT NULL)",
];

async function open(): Promise<Query> {
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  let query: Query;
  if (connectionString) {
    const pool = new Pool({
      connectionString,
      max: 3,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    });
    pool.on("error", () => console.error("Database connection interrupted."));
    query = async (sql, args = []) => {
      let i = 0;
      const result = await pool.query(
        sql.replace(/\?/g, () => "$" + ++i),
        args,
      );
      return result.rows;
    };
    // Multiple serverless functions may be cold-started on the first request.
    try {
      for (const statement of ddl) {
        try {
          await query(statement);
        } catch (error) {
          if ((error as { code?: string }).code !== "23505") throw error;
          await query(statement);
        }
      }
    } catch (error) {
      await pool.end();
      throw error;
    }
  } else {
    if (process.env.VERCEL)
      throw new AppError(
        "Connect Neon Postgres in Vercel Storage, then redeploy to enable saving.",
        503,
      );
    const { DatabaseSync } = await import("node:sqlite");
    mkdirSync(".data", { recursive: true });
    const db = new DatabaseSync(".data/scopelock.sqlite");
    db.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;");
    for (const statement of ddl) db.exec(statement);
    query = async (sql, args = []) => db.prepare(sql).all(...args);
  }
  return query;
}

async function database() {
  state.scopeDB ??= open().catch((err) => {
    state.scopeDB = undefined;
    throw err;
  });
  return state.scopeDB;
}
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
// A new share version gives a different client link. Only hashes are stored.
const clientKey = (owner: string, version: number) =>
  createHmac("sha256", owner)
    .update("client:" + version)
    .digest("base64url");
function ownerView(row: Row, key: string): Proposal {
  const { id, status, source, version, decided_at } = row;
  return {
    id,
    status,
    version,
    source,
    decidedAt: decided_at,
    fields: JSON.parse(row.fields),
    ...(status === "draft" ? {} : { shareKey: clientKey(key, version) }),
  };
}
function clientView(row: Row): PublicProposal {
  const { id, status, version, decided_at } = row;
  const {
    agency,
    client,
    title,
    description,
    agreement,
    unit,
    included,
    delivered,
    extra,
    amount_inr,
    delivery_date,
    message,
  }: Draft = JSON.parse(row.fields);
  return {
    id,
    status,
    version,
    decidedAt: decided_at,
    fields: {
      agency,
      client,
      title,
      description,
      agreement,
      unit,
      included,
      delivered,
      extra,
      amount_inr,
      delivery_date,
      message,
    },
  };
}
export async function createDraft(fields: Draft, source: Proposal["source"], request: Request) {
  const query = await database();
  const now = new Date().toISOString();
  const ip =
    request.headers.get("x-vercel-forwarded-for") ||
    request.headers.get("x-forwarded-for")?.split(",")[0] ||
    "local";
  const period = now.slice(0, 13);
  const [limit] = await query(
    "INSERT INTO scopelock_limits (bucket,hits,period) VALUES (?,1,?) ON CONFLICT (bucket) DO UPDATE SET hits=scopelock_limits.hits+1 RETURNING hits",
    [hash(period + ":" + ip), period],
  );
  if (Number(limit.hits) > 100)
    throw new AppError("Too many drafts this hour. Please try again later.", 429);
  if (Number(limit.hits) === 1) await query("DELETE FROM scopelock_limits WHERE period < ?", [period]);
  const key = randomBytes(32).toString("base64url");
  const id = "CR-" + randomBytes(5).toString("hex").toUpperCase();
  const [row] = await query(
    "INSERT INTO scopelock_requests (id,owner_hash,fields,source,status,version,created_at) VALUES (?,?,?,?,'draft',1,?) RETURNING *",
    [id, hash(key), JSON.stringify(fields), source, now],
  );
  return { key, proposal: ownerView(row as Row, key) };
}
export function bearer(request: Request) {
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get("authorization") || "");
  if (!match) throw new AppError("Open the complete link, including the part after #.", 401);
  return match[1];
}
export async function read(key: string, owner: boolean) {
  const query = await database();
  const [row] = await query(
    "SELECT * FROM scopelock_requests WHERE " + (owner ? "owner_hash" : "public_hash") + "=?",
    [hash(key)],
  );
  if (!row)
    throw new AppError(
      owner
        ? "This edit link is invalid. Check the private link you saved."
        : "This link is no longer active. Ask the agency for the latest link.",
      404,
    );
  return owner ? ownerView(row as Row, key) : clientView(row as Row);
}
export async function update(key: string, version: number, fields: Draft, share: boolean) {
  if (share && shareError(fields)) throw new AppError(shareError(fields));
  const query = await database();
  const [row] = await query(
    "UPDATE scopelock_requests SET fields=?,status=?,public_hash=?,version=version+1 WHERE owner_hash=? AND version=? AND status='draft' RETURNING *",
    [
      JSON.stringify(fields),
      share ? "pending" : "draft",
      share ? hash(clientKey(key, version + 1)) : null,
      hash(key),
      version,
    ],
  );
  if (!row) throw new AppError("This draft has changed. Reload to see the latest version.", 409);
  return ownerView(row as Row, key);
}
export async function revoke(key: string, version: number) {
  const query = await database();
  const [row] = await query(
    "UPDATE scopelock_requests SET status='draft', public_hash=NULL, version=version+1 WHERE owner_hash=? AND version=? AND status='pending' RETURNING *",
    [hash(key), version],
  );
  if (!row) throw new AppError("The request has changed. Reload for its current status.", 409);
  return ownerView(row as Row, key);
}
export async function decide(key: string, version: number, decision: "approved" | "declined") {
  const query = await database();
  const [row] = await query(
    "UPDATE scopelock_requests SET status=?, decided_at=? WHERE public_hash=? AND version=? AND status='pending' RETURNING *",
    [decision, new Date().toISOString(), hash(key), version],
  );
  if (!row) throw new AppError("A decision was already recorded or this link was withdrawn.", 409);
  return clientView(row as Row);
}
