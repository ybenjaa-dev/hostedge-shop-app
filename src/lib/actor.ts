import { AsyncLocalStorage } from "node:async_hooks";
import type { Role } from "@/lib/permissions";

/** Who is acting when there is no browser session (an API token on /api/mcp). Only set by that endpoint, after it has checked the token. */
export type Actor = { id: string; name: string; role: Role };

const store = new AsyncLocalStorage<Actor>();
export const currentActor = (): Actor | undefined => store.getStore();
export const runAsActor = <T>(actor: Actor, fn: () => Promise<T>): Promise<T> => store.run(actor, fn);
