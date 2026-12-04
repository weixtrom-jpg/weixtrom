import { motion } from 'framer-motion';

type StepStatus = 'pending' | 'in_progress' | 'done';

interface TimelineStep {
  id: string;
  label: string;
  description?: string;
  status: StepStatus;
  date?: string;
  photos?: string[];
}

interface TimelineProps {
  steps: TimelineStep[];
  className?: string;
}

const statusConfig: Record<StepStatus, { dot: string; line: string; icon: JSX.Element | null }> = {
  done: {
    dot: 'bg-green-500 border-green-500',
    line: 'bg-green-500',
    icon: (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    ),
  },
  in_progress: {
    dot: 'bg-brand-orange border-brand-orange animate-pulse',
    line: 'bg-surface-border',
    icon: null,
  },
  pending: {
    dot: 'bg-surface-muted border-surface-border',
    line: 'bg-surface-border',
    icon: null,
  },
};

const itemVariants = {
  hidden: { opacity: 0, x: -12 },
  visible: (i: number) => ({
    opacity: 1,
    x: 0,
    transition: { delay: i * 0.08, duration: 0.25, ease: 'easeOut' as const },
  }),
};

export function Timeline({ steps, className = '' }: TimelineProps) {
  return (
    <div className={`relative ${className}`}>
      {steps.map((step, i) => {
        const config = statusConfig[step.status];
        const isLast = i === steps.length - 1;

        return (
          <motion.div
            key={step.id}
            custom={i}
            variants={itemVariants}
            initial="hidden"
            animate="visible"
            className="relative flex gap-4 pb-6 last:pb-0"
          >
            {/* Line + Dot */}
            <div className="flex flex-col items-center">
              <div
                className={`
                  w-6 h-6 rounded-full border-2 flex items-center justify-center
                  shrink-0 ${config.dot}
                `}
              >
                {config.icon}
              </div>
              {!isLast && (
                <div className={`w-0.5 flex-1 mt-1 ${config.line}`} />
              )}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0 -mt-0.5">
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-semibold text-text-primary">{step.label}</span>
                {step.date && (
                  <span className="text-xs text-text-secondary">{step.date}</span>
                )}
              </div>
              {step.description && (
                <p className="text-sm text-text-secondary mt-0.5">{step.description}</p>
              )}
              {step.photos && step.photos.length > 0 && (
                <div className="flex gap-2 mt-2 flex-wrap">
                  {step.photos.map((src, j) => (
                    <img
                      key={j}
                      src={src}
                      alt={`${step.label} foto ${j + 1}`}
                      className="w-16 h-16 rounded-btn object-cover border border-surface-border"
                    />
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
