import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { Eyebrow } from '@/components/ui/Eyebrow';
import { helpTopics, type HelpTopic } from '@/features/help/content';
import { waLink } from '@/config/site';
import { cn } from '@/utils/cn';

const order: HelpTopic[] = ['delivery', 'returns', 'care', 'faq', 'privacy', 'terms'];

export default function HelpPage() {
  const { topic } = useParams();
  const page = topic && topic in helpTopics ? helpTopics[topic as HelpTopic] : null;

  useEffect(() => {
    if (page) document.title = `${page.title} — LEWIS Jewelry`;
  }, [page]);

  if (!page) return <Navigate to="/404" replace />;

  return (
    <div className="sec pt-[calc(var(--hdr)+clamp(48px,7vw,96px))]">
      <div className="wrap grid gap-12 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-20">
        <nav aria-label="Help topics" className="flex flex-wrap gap-2 lg:sticky lg:top-[calc(var(--hdr)+32px)] lg:flex-col lg:self-start">
          {order.map((t) => (
            <Link
              key={t}
              to={`/help/${t}`}
              aria-current={t === topic ? 'page' : undefined}
              className={cn('rounded-full border px-4 py-2 text-sm lg:rounded-none lg:border-0 lg:border-l lg:py-1.5', t === topic ? 'border-ink text-ink' : 'border-line text-muted hover:text-ink')}
            >
              {helpTopics[t].title}
            </Link>
          ))}
        </nav>
        <article className="max-w-[720px]">
          <Eyebrow>{page.eyebrow}</Eyebrow>
          <h1 className="h2 mb-8">{page.title}</h1>
          <div className="space-y-4 text-[16px] leading-[1.8] text-muted [&_h3]:mt-9 [&_h3]:text-[28px] [&_h3]:text-ink">{page.body}</div>
          <div className="mt-12 rounded bg-beige p-7">
            <h2 className="text-[26px]">Still have a question?</h2>
            <p className="mt-2 mb-5 text-sm text-muted">We answer on WhatsApp, usually within the hour during store hours.</p>
            <a className="btn btn-solid" href={waLink()} target="_blank" rel="noopener">
              Chat on WhatsApp
            </a>
          </div>
        </article>
      </div>
    </div>
  );
}
