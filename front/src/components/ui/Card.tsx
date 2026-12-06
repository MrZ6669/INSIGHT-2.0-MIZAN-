import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  padding = 'md',
}) => {
  const pad =
    padding === 'none'
      ? ''
      : padding === 'sm'
      ? 'p-4'
      : padding === 'lg'
      ? 'p-6'
      : 'p-5';

  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white shadow-card ${pad} ${className}`}
    >
      {children}
    </div>
  );
};
