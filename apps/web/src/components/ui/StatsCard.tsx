import { type ReactNode, useEffect, useState, useRef } from 'react';
import { Card } from './Card';

interface StatsCardProps {
  label: string;
  value: number;
  suffix?: string;
  icon: ReactNode;
  trend?: { value: number; label: string };
  variant?: 'default' | 'success' | 'warning' | 'danger';
  className?: string;
}

const trendColors: Record<string, string> = {
  up: 'text-green-600',
  down: 'text-red-600',
  neutral: 'text-text-secondary',
};

function AnimatedNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);
  const rafRef = useRef<number>(0);
  const startRef = useRef<number | null>(null);
  const fromRef = useRef(0);

  useEffect(() => {
    const duration = 600;
    fromRef.current = display;

    function tick(ts: number) {
      if (startRef.current === null) startRef.current = ts;
      const elapsed = ts - startRef.current;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(fromRef.current + (value - fromRef.current) * eased));
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      }
    }

    startRef.current = null;
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return <>{display.toLocaleString()}</>;
}

const variantAccent: Record<string, string> = {
  default: 'text-brand-navy bg-brand-navy/10',
  success: 'text-green-600 bg-green-100',
  warning: 'text-brand-amber bg-brand-amber/10',
  danger: 'text-red-600 bg-red-100',
};

export function StatsCard({
  label,
  value,
  suffix,
  icon,
  trend,
  variant = 'default',
  className = '',
}: StatsCardProps) {
  const trendDirection =
    trend && trend.value > 0 ? 'up' : trend && trend.value < 0 ? 'down' : 'neutral';

  return (
    <Card className={`flex items-start gap-4 ${className}`}>
      <div
        className={`
          w-10 h-10 rounded-btn flex items-center justify-center shrink-0
          ${variantAccent[variant]}
        `}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-sm text-text-secondary">{label}</p>
        <p className="text-2xl font-bold text-text-primary leading-tight mt-0.5">
          <AnimatedNumber value={value} />
          {suffix && <span className="text-base font-medium ml-0.5">{suffix}</span>}
        </p>
        {trend && (
          <p className={`text-xs mt-1 ${trendColors[trendDirection]}`}>
            {trend.value > 0 ? '+' : ''}
            {trend.value}% {trend.label}
          </p>
        )}
      </div>
    </Card>
  );
}
