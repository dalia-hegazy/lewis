import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, m } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/utils/cn';

const schema = z.object({ email: z.email('Please enter a valid email address.') });
type Values = z.infer<typeof schema>;

const STORAGE_KEY = 'lewis-newsletter';

/**
 * Sign-up for "The Lewis list". There is no mailing backend in this build, so the
 * address is kept on-device (localStorage) — swap `subscribe` for an API call when ready.
 */
async function subscribe(email: string) {
  const list = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as string[];
  if (!list.includes(email)) localStorage.setItem(STORAGE_KEY, JSON.stringify([...list, email]));
  return Promise.resolve();
}

export default function NewsletterForm() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitSuccessful, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  return (
    <AnimatePresence mode="wait" initial={false}>
      {isSubmitSuccessful ? (
        <m.p key="ok" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-3.5 text-sm text-[#6E5A2A]" role="status">
          Thank you. You’re on the list.
        </m.p>
      ) : (
        <m.form
          key="form"
          exit={{ opacity: 0, y: -8 }}
          noValidate
          onSubmit={(e) => void handleSubmit((v) => subscribe(v.email))(e)}
        >
          <div className={cn('mt-7 flex items-center border-b transition-colors', errors.email ? 'border-error' : 'border-ink')}>
            <input
              type="email"
              autoComplete="email"
              placeholder="Your email address"
              aria-label="Email address"
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'nl-err' : undefined}
              className="min-w-0 flex-1 border-0 bg-transparent py-3.5 text-base text-ink outline-none placeholder:text-[#8C8274]"
              {...register('email')}
            />
            <button
              type="submit"
              disabled={isSubmitting}
              aria-label="Subscribe"
              className="group inline-flex items-center gap-2.5 border-0 bg-transparent py-3.5 pl-4 text-xs font-medium tracking-[.18em] text-ink uppercase"
            >
              <span>Subscribe</span>
              <ArrowRight size={18} strokeWidth={1.5} className="transition-transform duration-300 group-hover:translate-x-1" />
            </button>
          </div>
          {errors.email && (
            <p id="nl-err" className="mt-2 text-[13px] text-error" role="alert">
              {errors.email.message}
            </p>
          )}
        </m.form>
      )}
    </AnimatePresence>
  );
}
