import { configured, db, fail, isAdmin, sameOrigin } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (!sameOrigin(req) || !(await isAdmin())) return fail("Немає доступу", 403);
  if (!configured) return fail("Сховище фото недоступне", 503);
  const size = Number(req.headers.get("content-length") || 0);
  if (size > 4_000_000) return fail("Файл завеликий", 413);
  const file = await req.arrayBuffer();
  const header = new TextDecoder().decode(file.slice(0, 16));
  if (
    file.byteLength > 4_000_000 ||
    !header.startsWith("RIFF") ||
    !header.slice(8).startsWith("WEBPVP8")
  )
    return fail("Некоректний формат зображення.");
  const id = crypto.randomUUID();
  const pool = await db();
  await pool.query("INSERT INTO domely.images(id,bytes) VALUES($1,$2)", [
    id,
    Buffer.from(file),
  ]);
  await pool.query(`DELETE FROM domely.images AS i WHERE uploaded < now() - interval '7 days'
 AND NOT EXISTS(SELECT 1 FROM domely.products WHERE ('/api/photo?id=' || i.id)=ANY(photos))
 AND NOT EXISTS(SELECT 1 FROM domely.categories WHERE image=('/api/photo?id=' || i.id))`);
  return Response.json({ src: "/api/photo?id=" + id });
}
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !/^[a-f0-9-]{36}$/.test(id)) return fail("Невідоме фото", 404);
  const object = configured
    ? (
        await (
          await db()
        ).query("SELECT bytes FROM domely.images WHERE id=$1", [id])
      ).rows[0]
    : null;
  if (!object) return fail("Зображення не знайдено", 404);
  return new Response(new Uint8Array(object.bytes), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
