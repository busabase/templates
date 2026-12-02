import { createProvider } from "./index.js";

let latest = null;

export async function lockPayload() {
  const lock = await createProvider().getLock();
  latest = lock;
  return lock;
}

/** The lock as last read by `lockPayload`, or null before the first read. */
export const latestLock = () => latest;

export async function rejectIfLocked() {
  return createProvider().rejectIfLocked();
}
