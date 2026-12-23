export const site = {
  name: 'Lewis Jewelry',
  tagline: 'Your Style, Our Touch',
  whatsapp: '201115577707',
  whatsappDisplay: '0111 557 7707',
  email: 'lewisjewelryegypt@gmail.com',
  currency: 'EGP',
  social: {
    instagram: 'https://www.instagram.com/lewisjewelryegypt/',
    facebook: 'https://www.facebook.com/lewisjewelry.eg',
    facebookUsa: 'https://www.facebook.com/people/Lewis-Jewelry-USA/61574107234950/',
  },
} as const;

export const waLink = (text?: string) =>
  `https://wa.me/${site.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

/** Section ids on the home page; links resolve to `/#id` from other routes. */
export type SectionId = 'hero' | 'prices' | 'categories' | 'story' | 'bestsellers' | 'arrivals' | 'calculator' | 'reviews' | 'visit';

export const primaryNav: { label: string; to: SectionId }[] = [
  { label: 'Shop', to: 'categories' },
  { label: 'Collections', to: 'story' },
  { label: 'New in', to: 'arrivals' },
  { label: 'Gold prices', to: 'prices' },
  { label: 'Visit', to: 'visit' },
];

export const stores = [
  {
    city: 'New Cairo',
    lines: ['E109, New Cairo 1, Cairo Governorate 11865', 'Rock Gold Mall'],
    phones: [
      { label: '01117999070', href: 'tel:+201117999070' },
      { label: '01115577707', href: 'tel:+201115577707' },
    ],
    link: { label: 'Get directions →', href: 'https://www.google.com/maps/search/?api=1&query=Rock+Gold+Mall+New+Cairo' },
  },
  {
    city: 'Franklin, TN',
    lines: ['Lewis Jewelry USA'],
    placeholder: ['[ADDRESS]', '[PHONE]'],
    link: { label: 'Lewis Jewelry USA →', href: site.social.facebookUsa },
  },
  {
    city: 'Mt Juliet, TN',
    lines: ['Lewis Jewelry USA'],
    placeholder: ['[ADDRESS]', '[PHONE]'],
    link: { label: 'Lewis Jewelry USA →', href: site.social.facebookUsa },
  },
] as const;

export const reviews = [
  { name: 'Amélie R.', quote: 'The ring is even more beautiful in person. It arrived in the loveliest packaging and I have not taken it off since.' },
  { name: 'Sofia M.', quote: 'Delicate, well made and so comfortable. The necklace is the one piece I reach for every morning.' },
  { name: 'Hannah L.', quote: 'I bought the earrings as a gift and the whole experience felt effortless, from the advice to the delivery.' },
] as const;
