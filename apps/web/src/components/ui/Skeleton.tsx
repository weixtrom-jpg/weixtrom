const shimmerStyle = `
@keyframes shimmer {
  0% { background-position: -400px 0; }
  100% { background-position: 400px 0; }
}
`;

const baseClasses = 'rounded-btn animate-[shimmer_1.4s_ease-in-out_infinite]';
const gradient =
  'linear-gradient(90deg, #F7F8FA 0%, #E2E6ED 40%, #F7F8FA 80%)';

interface SkeletonProps {
  width?: string;
  height?: string;
  className?: string;
}

export function Skeleton({ width = '100%', height = '16px', className = '' }: SkeletonProps) {
  return (
    <>
      <style>{shimmerStyle}</style>
      <div
        className={`${baseClasses} ${className}`}
        style={{
          width,
          height,
          backgroundImage: gradient,
          backgroundSize: '800px 100%',
        }}
      />
    </>
  );
}

interface SkeletonCardProps {
  className?: string;
}

export function SkeletonCard({ className = '' }: SkeletonCardProps) {
  return (
    <>
      <style>{shimmerStyle}</style>
      <div
        className={`
          bg-white rounded-card border border-surface-border p-6
          space-y-4 ${className}
        `}
      >
        <div
          className={baseClasses}
          style={{
            width: '40%',
            height: '14px',
            backgroundImage: gradient,
            backgroundSize: '800px 100%',
          }}
        />
        <div
          className={baseClasses}
          style={{
            width: '100%',
            height: '14px',
            backgroundImage: gradient,
            backgroundSize: '800px 100%',
          }}
        />
        <div
          className={baseClasses}
          style={{
            width: '70%',
            height: '14px',
            backgroundImage: gradient,
            backgroundSize: '800px 100%',
          }}
        />
      </div>
    </>
  );
}

interface SkeletonCircleProps {
  size?: number;
  className?: string;
}

export function SkeletonCircle({ size = 40, className = '' }: SkeletonCircleProps) {
  return (
    <>
      <style>{shimmerStyle}</style>
      <div
        className={`rounded-full ${baseClasses} ${className}`}
        style={{
          width: size,
          height: size,
          backgroundImage: gradient,
          backgroundSize: '800px 100%',
        }}
      />
    </>
  );
}
