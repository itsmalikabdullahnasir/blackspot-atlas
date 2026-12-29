import { asUser, sql } from "@/lib/db";

/** Places sent by the public that a moderator has agreed to show. */
export async function GET() {
  const [rows] = await asUser("", sql`select lon, lat, problem, details from reports where status = 'shown' order by created_at desc limit 1000`);
  return Response.json({ places: rows }, { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, s-maxage=300" } });
}
