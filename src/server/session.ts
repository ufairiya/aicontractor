import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { auth } from "./auth";
import { getOrganisationForUser } from "./data";

export const getUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

/** The logged-in user's organisation. The only source of organisation ids in the app. */
export const getMembership = cache(async () => {
  const user = await getUser();
  return user ? getOrganisationForUser(db, user.id) : null;
});

export async function requireOrg() {
  if (!(await getUser())) redirect("/login");
  const membership = await getMembership();
  if (!membership) redirect("/setup");
  return membership.org;
}
