import { userId } from "@/lib/auth";
import { asUser, problem, sql } from "@/lib/db";

export async function GET() {
  const user = await userId();
  if (!user) return problem("Please sign in.", 401);
  const [[{ admin }], rows] = await asUser(user, sql`select is_admin() as admin`, sql`select id, lon, lat, problem, details, created_at from reports where is_admin() and status = 'waiting' order by created_at limit 50`);
  return admin ? Response.json({ reports: rows }) : problem("This page is for moderators.", 403);
}

export async function POST(request: Request) {
  const user = await userId();
  if (!user) return problem("Please sign in.", 401);
  const b = await request.json().catch(() => null);
  if (!/^[0-9a-f-]{36}$/.test(b?.id ?? "") || !["shown", "refused"].includes(b?.status)) return problem("That report was not found.", 404);
  const [rows] = await asUser(user, sql`update reports set status = ${b.status} where id = ${b.id} and is_admin() returning id`);
  return rows.length ? Response.json({ ok: true }) : problem("This page is for moderators.", 403);
}
