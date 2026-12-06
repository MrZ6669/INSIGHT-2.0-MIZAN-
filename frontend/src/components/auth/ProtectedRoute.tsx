import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { getHomeRouteForRole } from '../../utils/auth';
import type { UserRole } from '../../types';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRoles,
  children,
}) => {
  const { isAuthenticated, currentUser, authChecked } = useApp();
  const location = useLocation();

  if (!authChecked) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">…</div>;
  }

  if (!isAuthenticated || !currentUser) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!allowedRoles.includes(currentUser.role)) {
    return <Navigate to={getHomeRouteForRole(currentUser.role)} replace />;
  }

  return <>{children}</>;
};
