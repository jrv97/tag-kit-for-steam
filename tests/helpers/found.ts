/** `value`, failing the test when it is missing; `what` names it in the failure. */
export function found<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) {
    throw new TypeError(what);
  }
  return value;
}
