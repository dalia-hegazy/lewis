/** Tiny className joiner — avoids a dependency for a one-liner. */
export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');
