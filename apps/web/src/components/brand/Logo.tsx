import { cn } from '@/lib/cn';

export function Logo({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="5"
          y="2.5"
          width="14"
          height="19"
          rx="2.5"
          stroke="#FAFAFA"
          strokeWidth="1.85"
        />
        <path d="M10.25 9.25L15.25 12L10.25 14.75V9.25Z" fill="#7C3AED" />
      </svg>
      {compact ? null : (
        <span className="text-[17px] font-semibold tracking-[-0.03em] text-ink">
          Viloop
        </span>
      )}
    </span>
  );
}
