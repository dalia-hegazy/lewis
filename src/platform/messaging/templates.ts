export interface Rendered {
  subject: string;
  text: string;
}

type Vars = Record<string, string>;

export const TEMPLATES: Record<string, (v: Vars) => Rendered> = {
  order_confirmed: (v) => ({
    subject: `Lewis Jewelry order ${v.ref} confirmed`,
    text: `Thank you. Payment for order ${v.ref} (EGP ${v.total}) is verified. We will tell you when it ships.`,
  }),
  order_review: (v) => ({
    subject: `Lewis Jewelry order ${v.ref}: we are checking your payment`,
    text: `We are verifying the payment for order ${v.ref}. You do not need to pay again. We will contact you.`,
  }),
  order_expired: (v) => ({
    subject: `Lewis Jewelry order ${v.ref} expired`,
    text: `Order ${v.ref} was not paid in time and has been released. No money was taken.`,
  }),
  order_cancelled: (v) => ({
    subject: `Lewis Jewelry order ${v.ref} cancelled`,
    text: `Order ${v.ref} was cancelled.`,
  }),
  order_shipped: (v) => ({
    subject: `Lewis Jewelry order ${v.ref} shipped`,
    text: `Order ${v.ref} was handed to ${v.carrier}. Follow it from your order page.`,
  }),
  order_delivered: (v) => ({
    subject: `Lewis Jewelry order ${v.ref} delivered`,
    text: `Order ${v.ref} was delivered. Thank you for shopping with Lewis Jewelry.`,
  }),
  refund_result: (v) => ({
    subject: `Lewis Jewelry refund for order ${v.ref}`,
    text: `A refund of EGP ${v.amount} for order ${v.ref} is ${v.state}.`,
  }),
};

export const SECRET_TEMPLATES = {
  buyer_proof: (code: string, minutes: number): Rendered => ({
    subject: 'Your Lewis Jewelry verification code',
    text: `Your code is ${code}. It expires in ${minutes} minutes. If you did not ask for it, ignore this email.`,
  }),
  password_reset: (code: string, minutes: number): Rendered => ({
    subject: 'Reset your Lewis Jewelry password',
    text: `Your password reset code is ${code}. It expires in ${minutes} minutes. If you did not ask to reset your password, ignore this email and your password will stay the same.`,
  }),
};
