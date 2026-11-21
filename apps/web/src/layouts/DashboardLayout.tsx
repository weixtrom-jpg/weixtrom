import { type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';

interface NavItem {
  label: string;
  href: string;
  icon: string;
}

interface DashboardLayoutProps {
  children: ReactNode;
  roleName: string;
  navItems: NavItem[];
}

function NavIcon({ name, className = '' }: { name: string; className?: string }) {
  const props = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none' as const,
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
  };

  switch (name) {
    case 'home':
      return (
        <svg {...props}>
          <path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z" />
          <path d="M9 21V12h6v9" />
        </svg>
      );
    case 'car':
      return (
        <svg {...props}>
          <path d="M5 17h14M5 17a2 2 0 01-2-2v-3l2-5h14l2 5v3a2 2 0 01-2 2M5 17a1.5 1.5 0 103 0m11 0a1.5 1.5 0 10-3 0" />
          <path d="M3 12h18" />
        </svg>
      );
    case 'clipboard':
      return (
        <svg {...props}>
          <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
          <rect x="9" y="3" width="6" height="4" rx="1" />
        </svg>
      );
    case 'file-text':
      return (
        <svg {...props}>
          <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" />
          <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
        </svg>
      );
    case 'user':
      return (
        <svg {...props}>
          <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    case 'bell':
      return (
        <svg {...props}>
          <path d="M18 8A6 6 0 106 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 01-3.46 0" />
        </svg>
      );
    case 'wrench':
      return (
        <svg {...props}>
          <path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94L6.73 20.2a2 2 0 01-2.83 0l-.1-.1a2 2 0 010-2.83l6.83-6.73A6 6 0 016.57 2.53l3.77 3.77z" />
        </svg>
      );
    case 'package':
      return (
        <svg {...props}>
          <path d="M16.5 9.4l-9-5.19M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
          <path d="M3.27 6.96L12 12.01l8.73-5.05M12 22.08V12" />
        </svg>
      );
    case 'users':
      return (
        <svg {...props}>
          <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...props}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case 'building':
      return (
        <svg {...props}>
          <path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4" />
          <path d="M9 9v.01M9 12v.01M9 15v.01M9 18v.01" />
        </svg>
      );
    case 'truck':
      return (
        <svg {...props}>
          <path d="M1 3h15v13H1zM16 8h4l3 3v5h-7V8z" />
          <circle cx="5.5" cy="18.5" r="2.5" />
          <circle cx="18.5" cy="18.5" r="2.5" />
        </svg>
      );
    case 'bar-chart':
      return (
        <svg {...props}>
          <path d="M12 20V10M18 20V4M6 20v-4" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1.08-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09a1.65 1.65 0 001.51-1.08 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001.08 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1.08z" />
        </svg>
      );
    case 'star':
      return (
        <svg {...props}>
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="10" />
        </svg>
      );
  }
}

function isNavActive(pathname: string, href: string, isFirst: boolean): boolean {
  return isFirst ? pathname === href : pathname.startsWith(href);
}

export function DashboardLayout({ children, roleName, navItems }: DashboardLayoutProps) {
  const location = useLocation();
  const { user, logout } = useAuth();
  const initials = user
    ? `${user.firstName?.charAt(0) ?? ''}${user.lastName?.charAt(0) ?? ''}`.toUpperCase()
    : '??';

  const fullName = user ? `${user.firstName} ${user.lastName}` : '';

  return (
    <div className="min-h-screen bg-surface-muted">
      {/* Top bar — gradiente premium */}
      <header className="bg-gradient-to-r from-brand-navy via-brand-navy to-[#2a4a7a] text-white h-14 flex items-center px-4 lg:px-6 sticky top-0 z-50 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-brand-orange flex items-center justify-center">
              <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94L6.73 20.2a2 2 0 01-2.83 0l-.1-.1a2 2 0 010-2.83l6.83-6.73A6 6 0 016.57 2.53l3.77 3.77z" />
              </svg>
            </div>
            <span className="font-bold text-lg tracking-tight">WEIXTROM</span>
          </div>
          <span className="text-white/50 text-sm hidden sm:inline">|</span>
          <span className="text-white/70 text-sm hidden sm:inline font-medium">{roleName}</span>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <Link
            to="/notifications"
            className="relative text-white/60 hover:text-white transition-colors p-2 rounded-lg hover:bg-white/10"
          >
            <NavIcon name="bell" className="w-5 h-5" />
          </Link>
          {(() => {
            const profileItem = navItems.find(n => n.href.includes('profile'));
            const avatarEl = (
              <div className="w-8 h-8 rounded-full bg-brand-orange/80 text-white flex items-center justify-center text-xs font-semibold ring-2 ring-white/20">
                {initials}
              </div>
            );
            return profileItem ? (
              <Link
                to={profileItem.href}
                className="hidden sm:flex items-center gap-2 text-white/80 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                {avatarEl}
              </Link>
            ) : (
              <div className="hidden sm:flex items-center gap-2 text-white/80 p-1.5">
                {avatarEl}
              </div>
            );
          })()}
        </div>
      </header>

      <div className="flex">
        {/* Sidebar - desktop */}
        <aside className="hidden lg:flex lg:flex-col w-64 bg-white border-r border-surface-border min-h-[calc(100vh-3.5rem)] shadow-sm">
          {/* User section */}
          <div className="p-5 border-b border-surface-border bg-gradient-to-b from-surface-muted/50 to-white">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-brand-navy to-brand-navy/80 text-white flex items-center justify-center text-sm font-semibold shrink-0 ring-2 ring-brand-orange/20 shadow-md">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-text-primary truncate">{fullName}</p>
                <p className="text-xs text-text-secondary truncate mt-0.5">{roleName}</p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-3 space-y-1">
            {navItems.map((item, idx) => {
              const isActive = isNavActive(location.pathname, item.href, idx === 0);
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 relative group ${
                    isActive
                      ? 'bg-brand-orange/10 text-brand-orange font-semibold shadow-sm'
                      : 'text-text-primary hover:bg-surface-muted hover:translate-x-0.5'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-indicator"
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 bg-brand-orange rounded-r-full"
                      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                    />
                  )}
                  <NavIcon name={item.icon} className="w-5 h-5 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Logout */}
          <div className="border-t border-surface-border p-3">
            <button
              onClick={logout}
              className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm text-text-secondary hover:bg-red-50 hover:text-red-600 transition-all duration-200"
            >
              <svg
                width={20}
                height={20}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
              </svg>
              Cerrar sesión
            </button>
          </div>
        </aside>

        {/* Main content — animated transitions */}
        <main className="flex-1 p-4 lg:p-6 pb-20 lg:pb-6 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Bottom nav - mobile — mejorado */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-surface-border h-16 flex items-center justify-around px-2 z-50 shadow-[0_-4px_12px_rgba(0,0,0,0.05)]">
        {navItems.slice(0, 4).map((item, idx) => {
          const isActive = isNavActive(location.pathname, item.href, idx === 0);
          return (
            <Link
              key={item.href}
              to={item.href}
              className={`flex flex-col items-center gap-0.5 text-[10px] min-w-[48px] min-h-[44px] justify-center rounded-lg transition-all duration-200 ${
                isActive ? 'text-brand-orange scale-105' : 'text-text-secondary'
              }`}
            >
              <div className={`p-1 rounded-lg ${isActive ? 'bg-brand-orange/10' : ''}`}>
                <NavIcon name={item.icon} className="w-5 h-5" />
              </div>
              <span className="font-medium">{item.label}</span>
            </Link>
          );
        })}
        <button
          onClick={logout}
          className="flex flex-col items-center gap-0.5 text-[10px] min-w-[48px] min-h-[44px] justify-center text-text-secondary rounded-lg"
        >
          <div className="p-1">
            <svg
              width={20}
              height={20}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-5 h-5"
            >
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
          </div>
          <span className="font-medium">Salir</span>
        </button>
      </nav>
    </div>
  );
}
