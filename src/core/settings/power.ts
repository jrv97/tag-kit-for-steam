/**
 * Whether stored settings leave the power switch on. Only `enabled: false` turns it off, so a
 * missing, damaged or older value reads as on. It imports nothing, for the store tab's first
 * script.
 */
export function powerOn(stored: unknown): boolean {
  return !(typeof stored === "object" && stored !== null && "enabled" in stored
    && stored.enabled === false);
}
