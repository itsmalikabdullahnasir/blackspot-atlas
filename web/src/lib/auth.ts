import "server-only";
import { createHash } from "node:crypto";
import { createNeonAuth } from "@neon/auth/next/server";

// The cookie key is made from the database address, which only the server knows,
// so there is no extra secret to store.
const secret = () =>
  process.env.NEON_AUTH_COOKIE_SECRET ??
  createHash("sha256").update(`blackspot-cookie:${process.env.DATABASE_URL}`).digest("hex");

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: secret() },
});

export async function userId(): Promise<string | null> {
  const { data } = await auth.getSession();
  return data?.user?.id ?? null;
}
