import { Pool } from "pg";
import { cookies } from "next/headers";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { Catalog, Category, Product, Lead, Settings } from "./catalog";

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const password = process.env.ADMIN_PASSWORD || "";
export const configured = !!url;
export const hasAdmin = password.length >= 16 && password.length <= 256;
export const cookieName = "domely_session";
export const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const scheme=process.env.VERCEL==="1"?"https:":new URL(req.url).protocol;
  const target=scheme+"//"+req.headers.get("host");
  return (
    req.headers.get("x-domely-request") === "1" &&
    (!origin || origin === target) &&
    !["cross-site", "same-site"].includes(
      req.headers.get("sec-fetch-site") || "",
    )
  );
}
export const digest = (v: string) => createHash("sha256").update(v).digest();
export function passwordMatches(input: unknown) {
  return (
    hasAdmin &&
    typeof input === "string" &&
    input.length <= 256 &&
    timingSafeEqual(digest(input), digest(password))
  );
}
export function sessionHash(token: string) {
  return createHmac("sha256", password).update(token).digest("hex");
}
const sample: Catalog = {
  categories: [
    {
      id: "boards",
      name: "Кухонні дошки",
      description:
        "Дошки з натурального дерева для нарізання продуктів і подачі страв.",
      image: "/category.webp",
      version: 1,
    },
  ],
  products: [
    {
      id: "oak",
      categoryId: "boards",
      name: "Дубова дошка з ручкою",
      sku: "DW-001",
      material: "Дуб",
      size: "38 × 20 × 2 см",
      price: 65000,
      stock: "В наявності",
      description:
        "Дошка з масиву дуба для нарізання овочів, хліба й подачі закусок. За петлю на ручці її зручно підвісити після миття.",
      photos: ["/board.webp"],
      version: 1,
    },
  ],
  admin: false,
  settings: { phone: "", email: "", version: 1 },
  demo: true,
};
const state = globalThis as typeof globalThis & {
  domelyPool?: Pool;
  domelyReady?: Promise<void>;
};
async function initialize(pool: Pool) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(16824057)");
    const exists = await client.query(
      "SELECT to_regclass('domely.settings') AS settings",
    );
    if (!exists.rows[0].settings) {
      await client.query(`
      CREATE SCHEMA IF NOT EXISTS domely;
      CREATE TABLE domely.settings (id integer PRIMARY KEY, email text NOT NULL DEFAULT '', phone text NOT NULL DEFAULT '', version integer NOT NULL DEFAULT 1);
      CREATE TABLE domely.categories (id text PRIMARY KEY,name text NOT NULL UNIQUE,description text NOT NULL,image text NOT NULL,version integer NOT NULL DEFAULT 1,position bigserial);
      CREATE TABLE domely.products (id text PRIMARY KEY,"categoryId" text NOT NULL REFERENCES domely.categories(id),sku text NOT NULL,sku_key text NOT NULL UNIQUE,name text NOT NULL,description text NOT NULL,material text NOT NULL,size text NOT NULL,price bigint,stock text NOT NULL,photos text[] NOT NULL,version integer NOT NULL DEFAULT 1,position bigserial);
      CREATE TABLE domely.leads (id text PRIMARY KEY,created bigint NOT NULL,name text NOT NULL,contact text NOT NULL,message text NOT NULL,product text NOT NULL,done integer NOT NULL DEFAULT 0);
      CREATE INDEX lead_contact ON domely.leads(contact,created);
      CREATE TABLE domely.images (id text PRIMARY KEY, bytes bytea NOT NULL, uploaded timestamptz NOT NULL DEFAULT now());
      CREATE TABLE domely.sessions (token text PRIMARY KEY,expires timestamptz NOT NULL);
      CREATE TABLE domely.rate_limits (key text PRIMARY KEY,attempts int NOT NULL,expires timestamptz NOT NULL);
      INSERT INTO domely.settings(id) VALUES(1);
    `);
      const c = sample.categories[0],
        p = sample.products[0];
      await client.query(
        "INSERT INTO domely.categories(id,name,description,image) VALUES($1,$2,$3,$4)",
        [c.id, c.name, c.description, c.image],
      );
      await client.query(
        'INSERT INTO domely.products(id,"categoryId",sku,sku_key,name,description,material,size,price,stock,photos) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
        [
          p.id,
          c.id,
          p.sku,
          "dw001",
          p.name,
          p.description,
          p.material,
          p.size,
          p.price,
          p.stock,
          p.photos,
        ],
      );
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
export async function db() {
  if (!url) throw Error("DATABASE_URL is required");
  const pool = (state.domelyPool ??= new Pool({
    connectionString: url,
    max: 4,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 12000,
    allowExitOnIdle: true,
  }));
  state.domelyReady ??= initialize(pool).catch((e) => {
    state.domelyReady = undefined;
    throw e;
  });
  await state.domelyReady;
  return pool;
}
export async function isAdmin() {
  if (!configured || !hasAdmin) return false;
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return false;
  return !!(
    await (
      await db()
    ).query("SELECT 1 FROM domely.sessions WHERE token=$1 AND expires>now()", [
      sessionHash(token),
    ])
  ).rowCount;
}
export async function withinLimit(req: Request, action: string, limit: number) {
  const ip = (
    req.headers.get("x-vercel-forwarded-for") ||
    req.headers.get("x-real-ip") ||
    req.headers.get("x-forwarded-for") ||
    "local"
  )
    .split(",")[0]
    .trim();
  const key = digest(action + "#" + ip).toString("hex");
  const pool = await db();
  const { rows } = await pool.query(
    `INSERT INTO domely.rate_limits AS r(key,attempts,expires) VALUES($1,1,now()+interval '10 minutes')
 ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN r.expires<=now() THEN 1 ELSE r.attempts+1 END,
 expires=CASE WHEN r.expires<=now() THEN excluded.expires ELSE r.expires END RETURNING attempts`,
    [key],
  );
  if (Math.random() < 0.05)
    await pool.query("DELETE FROM domely.rate_limits WHERE expires<now()");
  return rows[0].attempts <= limit;
}
export async function getCatalog(): Promise<Catalog> {
  if (!configured) return sample;
  const pool = await db();
  const [c, p, s, admin] = await Promise.all([
    pool.query<Category>(
      "SELECT id,name,description,image,version FROM domely.categories ORDER BY position DESC",
    ),
    pool.query<Product>(
      'SELECT id,"categoryId",sku,name,description,material,size,price::float8 AS price,stock,photos,version FROM domely.products ORDER BY position DESC',
    ),
    pool.query<Settings>(
      "SELECT email,phone,version FROM domely.settings WHERE id=1",
    ),
    isAdmin(),
  ]);
  return {
    categories: c.rows,
    products: p.rows,
    settings: s.rows[0],
    admin,
    demo: !hasAdmin,
  };
}
export async function getLeads() {
  if (!(await isAdmin())) throw Error("Немає доступу");
  return (
    await (
      await db()
    ).query<Lead>(
      "SELECT id,created::float8 AS created,name,contact,message,product,done FROM domely.leads ORDER BY created DESC",
    )
  ).rows;
}
