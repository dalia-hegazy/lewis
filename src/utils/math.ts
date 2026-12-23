export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Index into an array that must contain the element (throws instead of returning undefined). */
export function at<T>(arr: readonly T[], i: number): T {
  const v = arr[i];
  if (v === undefined) throw new RangeError(`Index ${i} out of range (length ${arr.length})`);
  return v;
}
