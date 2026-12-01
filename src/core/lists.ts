/** Whether two lists hold equal items in the same places; by default the very same items. */
export function sameList<T extends NonNullable<unknown>>(
  a: readonly T[],
  b: readonly T[],
  equal: (x: T, y: T) => boolean = (x, y) => x === y,
): boolean {
  return a.length === b.length && a.every((each, index) => {
    const other = b[index];
    return other !== undefined && equal(each, other);
  });
}
