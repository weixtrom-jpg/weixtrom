import { motion } from 'framer-motion';

type ProgressVariant = 'default' | 'success' | 'warning' | 'danger';
type ProgressSize = 'sm' | 'md';

interface ProgressBarProps {
  value: number;
  label?: string;
  variant?: ProgressVariant;
  size?: ProgressSize;
  className?: string;
}

const variantColors: Record<ProgressVariant, string> = {
  default: 'bg-brand-orange',
  success: 'bg-green-500',
  warning: 'bg-brand-amber',
  danger: 'bg-red-500',
};

const sizeHeights: Record<ProgressSize, string> = {
  sm: 'h-1.5',
  md: 'h-2.5',
};

export function ProgressBar({
  value,
  label,
  variant = 'default',
  size = 'md',
  className = '',
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div className={className}>
      {label && (
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-sm font-medium text-text-primary">{label}</span>
          <span className="text-xs text-text-secondary">{Math.round(clamped)}%</span>
        </div>
      )}
      <div className={`w-full ${sizeHeights[size]} bg-surface-muted rounded-full overflow-hidden`}>
        <motion.div
          className={`${sizeHeights[size]} rounded-full ${variantColors[variant]}`}
          initial={{ width: 0 }}
          animate={{ width: `${clamped}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
      </div>
    </div>
  );
}
