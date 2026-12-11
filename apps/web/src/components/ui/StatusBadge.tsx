type SystemStatus =
  | 'PENDING'
  | 'TAKEN'
  | 'DIAGNOSED'
  | 'CREATED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'PARTS_RECEIVED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'PAUSED'
  | 'SENT'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'DRAFT'
  | 'PARTIALLY_RESPONDED'
  | 'FULLY_RESPONDED';

interface StatusConfig {
  label: string;
  bg: string;
  text: string;
  icon: JSX.Element;
}

const dotIcon = (color: string) => (
  <svg width="8" height="8" viewBox="0 0 8 8">
    <circle cx="4" cy="4" r="3" fill={color} />
  </svg>
);

const checkIcon = (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const xIcon = (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const clockIcon = (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

const pauseIcon = (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="6" y="4" width="4" height="16" />
    <rect x="14" y="4" width="4" height="16" />
  </svg>
);

const arrowIcon = (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </svg>
);

const statusMap: Record<SystemStatus, StatusConfig> = {
  PENDING: {
    label: 'Pendiente',
    bg: 'bg-[#FEF3C7]',
    text: 'text-[#92400E]',
    icon: dotIcon('#92400E'),
  },
  TAKEN: {
    label: 'Tomada',
    bg: 'bg-[#FFEFE8]',
    text: 'text-[#B93E12]',
    icon: dotIcon('#B93E12'),
  },
  DIAGNOSED: {
    label: 'Diagnosticada',
    bg: 'bg-[#E8EDF6]',
    text: 'text-[#1F3864]',
    icon: dotIcon('#1F3864'),
  },
  CREATED: {
    label: 'Creada',
    bg: 'bg-[#E8EDF6]',
    text: 'text-[#1F3864]',
    icon: dotIcon('#1F3864'),
  },
  ASSIGNED: {
    label: 'Asignada',
    bg: 'bg-[#FFEFE8]',
    text: 'text-[#B93E12]',
    icon: arrowIcon,
  },
  IN_PROGRESS: {
    label: 'En Progreso',
    bg: 'bg-[#FFEFE8]',
    text: 'text-[#B93E12]',
    icon: clockIcon,
  },
  PARTS_RECEIVED: {
    label: 'Repuestos recibidos',
    bg: 'bg-[#E8EDF6]',
    text: 'text-[#1F3864]',
    icon: checkIcon,
  },
  COMPLETED: {
    label: 'Completada',
    bg: 'bg-[#E7F6EC]',
    text: 'text-[#15803D]',
    icon: checkIcon,
  },
  CANCELLED: {
    label: 'Cancelada',
    bg: 'bg-[#FDECEC]',
    text: 'text-[#B91C1C]',
    icon: xIcon,
  },
  PAUSED: {
    label: 'Pausada',
    bg: 'bg-[#F1F3F6]',
    text: 'text-[#4B5563]',
    icon: pauseIcon,
  },
  SENT: {
    label: 'Enviada',
    bg: 'bg-[#E8EDF6]',
    text: 'text-[#1F3864]',
    icon: arrowIcon,
  },
  APPROVED: {
    label: 'Aprobada',
    bg: 'bg-[#E7F6EC]',
    text: 'text-[#15803D]',
    icon: checkIcon,
  },
  REJECTED: {
    label: 'Rechazada',
    bg: 'bg-[#FDECEC]',
    text: 'text-[#B91C1C]',
    icon: xIcon,
  },
  EXPIRED: {
    label: 'Expirada',
    bg: 'bg-[#F1F3F6]',
    text: 'text-[#4B5563]',
    icon: clockIcon,
  },
  DRAFT: {
    label: 'Borrador',
    bg: 'bg-[#F1F3F6]',
    text: 'text-[#4B5563]',
    icon: dotIcon('#4B5563'),
  },
  PARTIALLY_RESPONDED: {
    label: 'Parcial',
    bg: 'bg-[#E8EDF6]',
    text: 'text-[#1F3864]',
    icon: dotIcon('#1F3864'),
  },
  FULLY_RESPONDED: {
    label: 'Respondida',
    bg: 'bg-[#E7F6EC]',
    text: 'text-[#15803D]',
    icon: checkIcon,
  },
};

interface StatusBadgeProps {
  status: SystemStatus;
  className?: string;
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const config = statusMap[status];

  if (!config) {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
        {status}
      </span>
    );
  }

  return (
    <span
      className={`
        inline-flex items-center gap-1.5
        px-2.5 py-0.5 rounded-full
        text-xs font-medium
        ${config.bg} ${config.text}
        ${className}
      `}
    >
      <span className="shrink-0">{config.icon}</span>
      {config.label}
    </span>
  );
}
