import "server-only";
import { neon, type NeonQueryFunction, type NeonQueryPromise } from "@neondatabase/serverless";

export const sql = neon(process.env.DATABASE_URL!);
type Query = NeonQueryPromise<false, false>;

/** Run queries as one person: the database's own rules then limit what they reach. */
export async function asUser(user: string, ...queries: Query[]) {
  const results = await (sql as NeonQueryFunction<false, false>).transaction([
    sql`select set_config('app.user_id', ${user}, true)`,
    sql`set local role app_user`,
    ...queries,
  ]);
  return results.slice(2) as Record<string, unknown>[][];
}

export const problem = (message: string, status = 400) => Response.json({ error: message }, { status });

/** Turn a refused insert into a plain message; anything else is our fault. */
export function dbProblem(error: unknown) {
  const code = (error as { code?: string }).code;
  if (code === "23514" || code === "22P02" || code === "22007" || code === "22008") return problem("Please check the values and the date.");
  if (code === "23505") return problem("There is already a reading for that date.", 409);
  if (code === "42501" || code === "23503") return problem("That well is not yours.", 403);
  console.error(error);
  return problem("Something went wrong. Please try again.", 500);
}
