import { useState } from 'react';
import { motion } from 'framer-motion';

type RatingSize = 'sm' | 'md' | 'lg';

interface StarRatingProps {
  value: number;
  onChange?: (value: number) => void;
  size?: RatingSize;
  readonly?: boolean;
  className?: string;
}

const sizes: Record<RatingSize, number> = { sm: 18, md: 24, lg: 32 };

export function StarRating({
  value,
  onChange,
  size = 'md',
  readonly = false,
  className = '',
}: StarRatingProps) {
  const [hovered, setHovered] = useState(0);
  const s = sizes[size];
  const display = hovered || value;

  return (
    <div
      className={`inline-flex gap-0.5 ${className}`}
      onMouseLeave={() => !readonly && setHovered(0)}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= display;
        return (
          <motion.button
            key={star}
            type="button"
            disabled={readonly}
            whileTap={readonly ? undefined : { scale: 1.3 }}
            animate={filled ? { scale: [1, 1.15, 1] } : { scale: 1 }}
            transition={{ duration: 0.15 }}
            onMouseEnter={() => !readonly && setHovered(star)}
            onClick={() => onChange?.(star)}
            className={`
              p-0 border-0 bg-transparent
              ${readonly ? 'cursor-default' : 'cursor-pointer'}
              focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/50 rounded
            `}
            aria-label={`${star} estrella${star > 1 ? 's' : ''}`}
          >
            <svg
              width={s}
              height={s}
              viewBox="0 0 24 24"
              fill={filled ? '#FF6B35' : 'none'}
              stroke={filled ? '#FF6B35' : '#E2E6ED'}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          </motion.button>
        );
      })}
    </div>
  );
}
