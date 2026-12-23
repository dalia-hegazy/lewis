const egp = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** 18580 -> "18,580" */
export const formatNumber = (n: number) => egp.format(n);
/** 18580 -> "EGP 18,580" */
export const formatEGP = (n: number) => `EGP ${egp.format(n)}`;
/** Date -> "14:05" */
export const formatClock = (t: number) => {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
export const pad2 = (n: number) => String(n).padStart(2, '0');
