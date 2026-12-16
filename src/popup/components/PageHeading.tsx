import type { ReactNode } from 'react';

interface PageHeadingProps {
  title: string;
  description?: string;
  trailing?: ReactNode;
}

export function PageHeading({ title, description, trailing }: PageHeadingProps) {
  return (
    <div className="mb-3 flex min-h-9 items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-display text-[15px] font-semibold leading-5 tracking-tight text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-[11px] leading-4 text-muted">{description}</p>}
      </div>
      {trailing}
    </div>
  );
}
