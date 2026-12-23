import type { ReactNode } from 'react';
import { site } from '@/config/site';
import { TBC } from './Tbc';

export type HelpTopic = 'delivery' | 'returns' | 'care' | 'faq' | 'privacy' | 'terms';


export const helpTopics: Record<HelpTopic, { eyebrow: string; title: string; body: ReactNode }> = {
  delivery: {
    eyebrow: 'Help',
    title: 'Delivery',
    body: (
      <>
        <p>Every order is confirmed with you on WhatsApp first, at the gold price of the day, before anything is dispatched.</p>
        <h3>Egypt</h3>
        <p>Delivery within Cairo and Giza takes <TBC>number of working days</TBC>; other governorates take <TBC>number of working days</TBC>. Delivery fee: <TBC>fee or free threshold</TBC>.</p>
        <h3>Collect in store</h3>
        <p>Prefer to see it first? Collect from our New Cairo store at Rock Gold Mall, where we can also check the fit.</p>
        <h3>United States</h3>
        <p>Orders for our Tennessee stores are handled by Lewis Jewelry USA. <TBC>US delivery terms</TBC>.</p>
      </>
    ),
  },
  returns: {
    eyebrow: 'Help',
    title: 'Returns & exchange',
    body: (
      <>
        <p>Your first resize is on us. Bring the piece to any Lewis store or message us on WhatsApp to arrange it.</p>
        <h3>Exchanges</h3>
        <p>Exchanges are accepted within <TBC>number of days</TBC> of purchase, with the receipt, for unworn pieces. Gold is re-valued at the price of the day of the exchange.</p>
        <h3>Returns</h3>
        <p><TBC>Return policy, including any deduction for making charge</TBC>.</p>
        <h3>Custom and engraved pieces</h3>
        <p><TBC>Policy for made-to-order and engraved pieces</TBC>.</p>
      </>
    ),
  },
  care: {
    eyebrow: 'Help',
    title: 'Jewelry care',
    body: (
      <>
        <p>Gold is durable, but a little care keeps it bright for decades.</p>
        <h3>Everyday</h3>
        <p>Put jewelry on last, after perfume, lotion and hairspray, and take it off before swimming, the gym, cleaning or sleeping. Chlorine and household chemicals can dull gold and loosen settings.</p>
        <h3>Cleaning</h3>
        <p>Soak in warm water with a drop of mild soap, brush gently with a soft toothbrush, rinse and pat dry with a lint-free cloth. Pearls are the exception: wipe them with a soft, slightly damp cloth only.</p>
        <h3>Storage</h3>
        <p>Store pieces separately in soft pouches or a lined box so harder stones don’t scratch softer gold. Lay chains flat or hang them to avoid knots.</p>
        <h3>Check-ups</h3>
        <p>Have prong settings checked once a year. Visit a Lewis store and we’ll take a look.</p>
      </>
    ),
  },
  faq: {
    eyebrow: 'Help',
    title: 'Frequently asked questions',
    body: (
      <>
        <h3>How are your prices calculated?</h3>
        <p>Each piece shows its karat and weight. The price is the gold value at today’s rate plus a making charge, which is shown on every piece. Stones are priced separately where present.</p>
        <h3>How often do gold prices update?</h3>
        <p>The gold price board on our home page refreshes every minute.</p>
        <h3>Which karat should I choose?</h3>
        <p>21K is the Egyptian standard and our most bought. 18K is harder and used for diamond settings. 24K is pure gold, mostly for coins and bars.</p>
        <h3>How do I find my size?</h3>
        <p>Use the size guide: match a ring you own on screen, measure with a string, or measure your hand for a bangle. Your first resize is free.</p>
        <h3>How do I order?</h3>
        <p>Add pieces to your bag and tap “Order on WhatsApp”. We confirm price and availability with you, or message us on {site.whatsappDisplay}.</p>
      </>
    ),
  },
  privacy: {
    eyebrow: 'Legal',
    title: 'Privacy',
    body: (
      <>
        <p>This site stores your bag, wishlist, optional profile and size-guide calibration in your browser’s local storage, so they are kept on your device. You can clear them at any time from your account panel or your browser settings.</p>
        <p>When you order on WhatsApp, the message you send is handled by WhatsApp and by Lewis Jewelry to fulfil your order.</p>
        <p><TBC>Full privacy policy to be supplied by Lewis Jewelry</TBC></p>
      </>
    ),
  },
  terms: {
    eyebrow: 'Legal',
    title: 'Terms',
    body: (
      <>
        <p>Prices shown on this site are sample prices and gold value plus making charge. The final price is confirmed with you at the gold rate of the day you order.</p>
        <p><TBC>Full terms of sale to be supplied by Lewis Jewelry</TBC></p>
      </>
    ),
  },
};
