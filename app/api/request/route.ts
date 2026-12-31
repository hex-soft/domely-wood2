import { z } from "zod";
import {
  db,
  fail,
  sameOrigin,
  configured,
  hasAdmin,
  withinLimit,
} from "@/lib/server";
const form = z.object({
  name: z.string().trim().min(1).max(100),
  contact: z
    .string()
    .trim()
    .max(190)
    .refine(
      (v) =>
        z.string().email().safeParse(v).success ||
        (/^[\d+() -]{7,32}$/.test(v) && v.replace(/\D/g, "").length >= 7),
    ),
  message: z.string().trim().max(2000),
  productId: z.string().max(50),
});
export async function POST(req: Request) {
  if (!sameOrigin(req) || Number(req.headers.get("content-length")) > 20000)
    return fail("Некоректний запит", 400);
  const result = form.safeParse(await req.json().catch(() => null));
  if (!result.success)
    return fail(
      "Введіть ім’я та дійсний номер телефону або електронну адресу.",
    );
  const { name, contact, message, productId } = result.data;
  if (!configured || !hasAdmin)
    return fail("Прийом заявок ще не налаштовано.", 503);
  if (!(await withinLimit(req, "request", 10)))
    return fail("Забагато заявок. Зачекайте 10 хвилин.", 429);
  const d = await db();
  const p = productId
    ? (
        await d.query("SELECT name,sku FROM domely.products WHERE id=$1", [
          productId,
        ])
      ).rows[0]
    : null;
  if (productId && !p) return fail("Цей товар уже недоступний.");
  const now = Date.now();
  const added = await d.query(
    "INSERT INTO domely.leads(id,created,name,contact,message,product) SELECT $1,$2,$3,$4,$5,$6 WHERE NOT EXISTS(SELECT 1 FROM domely.leads WHERE contact=$4 AND created>$7)",
    [
      crypto.randomUUID(),
      now,
      name,
      contact,
      message,
      p ? p.name + " · " + p.sku : "",
      now - 15000,
    ],
  );
  if (!added.rowCount)
    return fail(
      "Заявку вже отримано. Зачекайте 15 секунд перед наступною.",
      429,
    );
  return Response.json({ ok: true });
}
