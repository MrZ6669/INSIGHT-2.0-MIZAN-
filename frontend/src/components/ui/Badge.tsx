import React from 'react';

type BadgeVariant = 'neutral' | 'primary' | 'violet' | 'success' | 'warning' | 'danger';

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200/80',
  primary: 'bg-[#3B82F6]/10 text-[#1D4ED8] border-[#3B82F6]/20',
  violet: 'bg-[#7C3AED]/10 text-[#6D28D9] border-[#7C3AED]/20',
  success: 'bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/20',
  warning: 'bg-[#F59E0B]/10 text-[#B45309] border-[#F59E0B]/25',
  danger: 'bg-[#DC2626]/10 text-[#B91C1C] border-[#DC2626]/20',
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'neutral',
  children,
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
};
