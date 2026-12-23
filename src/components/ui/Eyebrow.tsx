import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export const Eyebrow = ({ children, className }: { children: ReactNode; className?: string }) => (
  <p className={cn('eyebrow', className)}>{children}</p>
);

interface SectionHeadingProps {
  eyebrow: string;
  title: ReactNode;
  center?: boolean;
  className?: string;
  id?: string;
}

export const SectionHeading = ({ eyebrow, title, center, className, id }: SectionHeadingProps) => (
  <div className={cn(center && 'text-center', className)}>
    <Eyebrow>{eyebrow}</Eyebrow>
    <h2 className="h2" id={id}>
      {title}
    </h2>
  </div>
);
