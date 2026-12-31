import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import {
  db,
  configured,
  cookieName,
  hasAdmin,
  sameOrigin,
  passwordMatches,
  sessionHash,
  fail,
  withinLimit,
} from "@/lib/server";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Немає доступу", 403);
  if (!configured || !hasAdmin) return fail("Вхід ще не налаштовано.", 503);
  const body = await req.json().catch(() => null);
  const jar = await cookies();
  const pool = await db();
  if (body?.logout) {
    const old = jar.get(cookieName)?.value;
    if (old)
      await pool.query("DELETE FROM domely.sessions WHERE token=$1", [
        sessionHash(old),
      ]);
    jar.delete(cookieName);
  } else {
    if (!(await withinLimit(req, "login", 12)))
      return fail("Забагато спроб. Зачекайте 10 хвилин.", 429);
    if (!passwordMatches(body?.password))
      return fail("Неправильний пароль.", 401);
    const token = randomBytes(32).toString("hex");
    await pool.query("DELETE FROM domely.sessions WHERE expires<=now()");
    await pool.query(
      "INSERT INTO domely.sessions(token,expires) VALUES($1, now()+interval '12 hours')",
      [sessionHash(token)],
    );
    jar.set(cookieName, token, {
      httpOnly: true,
      secure:
        process.env.VERCEL === "1" || new URL(req.url).protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: 43200,
    });
  }
  return Response.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
