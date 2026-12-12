import { AlertOctagon, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { LogSeverity } from '../types/incident';

interface SeverityTagProps {
  severity: LogSeverity;
}

const SEVERITY_CONFIG: Record<
  LogSeverity,
  {
    label: string;
    containerClass: string;
    icon: typeof AlertOctagon;
  }
> = {
  critical: {
    label: 'Critical',
    containerClass: 'bg-red-50 text-red-700 border-red-200',
    icon: AlertOctagon,
  },
  warning: {
    label: 'Warning',
    containerClass: 'bg-orange-50 text-orange-700 border-orange-200',
    icon: AlertTriangle,
  },
  resolved: {
    label: 'Resolved',
    containerClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
  },
  info: {
    label: 'Info',
    containerClass: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: Info,
  },
};

/**
 * Displays incident severity using both semantic color (red/orange/green)
 * and an explicit icon + text label for accessibility.
 */
export function SeverityTag({ severity }: SeverityTagProps) {
  const config = SEVERITY_CONFIG[severity] ?? SEVERITY_CONFIG.info;
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded border whitespace-nowrap shrink-0 ${config.containerClass}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  );
}
