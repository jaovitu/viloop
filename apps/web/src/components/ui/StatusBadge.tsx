import type { ProjectStatus } from '@viloop/shared';
import { PROJECT_STATUS_LABEL } from '@/lib/labels';

const styles: Record<ProjectStatus, string> = {
  DRAFT: 'bg-white/[0.04] text-mute',
  GENERATING: 'bg-[#3b82f6]/10 text-[#93c5fd]',
  READY: 'bg-ok/10 text-ok',
  RENDERING: 'bg-warn/10 text-warn',
  COMPLETED: 'bg-ok/10 text-ok',
  FAILED: 'bg-danger/10 text-danger',
};

export function StatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${styles[status]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {PROJECT_STATUS_LABEL[status]}
    </span>
  );
}
