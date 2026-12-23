/** Brand marks (Lucide intentionally ships no brand logos). Matched to Lucide's 1.5 stroke. */
interface P { size?: number }
const base = (size = 20) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, 'aria-hidden': true });

export const InstagramIcon = ({ size }: P) => (
  <svg {...base(size)}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.2" cy="6.8" r=".9" fill="currentColor" stroke="none" />
  </svg>
);
export const FacebookIcon = ({ size }: P) => (
  <svg {...base(size)}>
    <path d="M14.5 21v-7.5h2.6l.4-3h-3V8.7c0-.9.3-1.5 1.5-1.5h1.6V4.5c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.2H9v3h2.5V21" />
  </svg>
);
export const WhatsAppIcon = ({ size }: P) => (
  <svg {...base(size)} strokeLinejoin="round">
    <path d="M4 20l1.2-3.8A8 8 0 1 1 8 19z" />
    <path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .9c-1-.4-2.4-1.8-2.8-2.8l.9-1-1-2z" />
  </svg>
);
