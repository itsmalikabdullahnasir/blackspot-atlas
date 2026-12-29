import { userId } from "@/lib/auth";
import { asUser, problem, sql } from "@/lib/db";

export async function GET() {
  const user = await userId();
  if (!user) return problem("Please sign in.", 401);
  const [rows] = await asUser(user, sql`select id, lon, lat, problem, details, status, created_at from reports where user_id = ${user} order by created_at desc`);
  return Response.json({ reports: rows });
}

export async function POST(request: Request) {
  const user = await userId();
  if (!user) return problem("Please sign in.", 401);
  const b = await request.json().catch(() => null);
  const details = typeof b?.details === "string" ? b.details.trim() : "";
  if (!Number.isFinite(b?.lon) || !Number.isFinite(b?.lat)) return problem("Choose the place on the map.");
  if (details.length < 10 || details.length > 600) return problem("Describe the danger in 10 to 600 letters.");
  try {
    await asUser(user, sql`insert into reports (user_id, lon, lat, problem, details) values (${user}, ${b.lon}, ${b.lat}, ${b.problem}, ${details})`);
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "P0001") return problem("You have sent five reports today. Please come back tomorrow.", 429);
    if (code === "P0002" || code === "23514") return problem("Choose a place inside Pakistan and a problem from the list.");
    console.error(error);
    return problem("Something went wrong. Please try again.", 500);
  }
}

export async function DELETE(request: Request) {
  const user = await userId();
  if (!user) return problem("Please sign in.", 401);
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id)) return problem("That report was not found.", 404);
  await asUser(user, sql`delete from reports where id = ${id} and user_id = ${user}`);
  return Response.json({ ok: true });
}
