import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Sheet } from '@/components/ui/Sheet';
import { useShopStore } from '@/store/useShopStore';
import { useUiStore } from '@/store/useUiStore';
import { cn } from '@/utils/cn';

const schema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.'),
  email: z.email('Please enter a valid email address.'),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?\d[\d\s-]{7,15})?$/, 'Please enter a valid phone number.')
    .optional(),
});
type Values = z.infer<typeof schema>;

function Field({ label, error, children }: { label: string; error?: string | undefined; children: React.ReactNode }) {
  return (
    <label className="mb-5 block">
      <span className="mb-2 block text-[11px] tracking-[.18em] text-muted uppercase">{label}</span>
      {children}
      {error && (
        <span className="mt-1.5 block text-[13px] text-error" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}

const input = (err: boolean) =>
  cn('w-full border bg-white px-4 py-3.5 text-base text-ink outline-none transition-colors focus:border-ink', err ? 'border-error' : 'border-line');

/**
 * A device-local profile: it pre-fills WhatsApp orders and keeps the bag and
 * wishlist with you on this browser. No password, no server — stated plainly in the UI.
 */
export default function AccountDrawer() {
  const open = useUiStore((s) => s.panel === 'account');
  const close = useUiStore((s) => s.close);
  const profile = useShopStore((s) => s.profile);
  const setProfile = useShopStore((s) => s.setProfile);
  const bagCount = useShopStore((s) => s.bag.length);
  const wishCount = useShopStore((s) => s.wishlist.length);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: profile?.name ?? '', email: profile?.email ?? '', phone: profile?.phone ?? '' },
  });

  return (
    <Sheet open={open} onClose={close} eyebrow="Account" title={profile ? `Hello, ${profile.name.split(' ')[0] ?? ''}` : 'Your details'} bottomSheetOnMobile={false}>
      {profile ? (
        <div className="pt-4">
          <dl className="divide-y divide-line border-y border-line text-sm">
            {[
              ['Name', profile.name],
              ['Email', profile.email],
              ['Phone', profile.phone || '—'],
              ['Saved pieces', String(wishCount)],
              ['Pieces in bag', String(bagCount)],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-3.5">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-[13px] leading-[1.7] text-muted">Your details stay on this device and are added to WhatsApp orders so we know who’s asking.</p>
          <button
            type="button"
            className="btn mt-7 w-full"
            onClick={() => {
              setProfile(null);
              reset({ name: '', email: '', phone: '' });
            }}
          >
            Forget my details
          </button>
        </div>
      ) : (
        <form
          noValidate
          className="pt-5"
          onSubmit={(e) => void handleSubmit((v) => setProfile({ name: v.name, email: v.email, phone: v.phone || undefined }))(e)}
        >
          <p className="mb-6 text-sm leading-[1.7] text-muted">
            Save your details to speed up WhatsApp orders. They are stored on this device only — there is no password to remember.
          </p>
          <Field label="Full name" error={errors.name?.message}>
            <input autoComplete="name" className={input(!!errors.name)} aria-invalid={!!errors.name} {...register('name')} />
          </Field>
          <Field label="Email" error={errors.email?.message}>
            <input type="email" autoComplete="email" className={input(!!errors.email)} aria-invalid={!!errors.email} {...register('email')} />
          </Field>
          <Field label="Phone (optional)" error={errors.phone?.message}>
            <input type="tel" autoComplete="tel" className={input(!!errors.phone)} aria-invalid={!!errors.phone} {...register('phone')} />
          </Field>
          <button type="submit" className="btn btn-solid mt-2 w-full">
            Save my details
          </button>
        </form>
      )}
    </Sheet>
  );
}
