import { unstable_rethrow } from "next/navigation";
import type { ActionState } from "@/server/actions";

/**
 * Calls a server action from the browser. If the connection drops, returns a message to show
 * instead of replacing the page with an error screen. Redirects pass through to Next.js.
 */
export async function runAction(call: () => Promise<ActionState | void>): Promise<ActionState> {
  try {
    return (await call()) ?? {};
  } catch (error) {
    unstable_rethrow(error);
    return { error: "unexpected" };
  }
}
