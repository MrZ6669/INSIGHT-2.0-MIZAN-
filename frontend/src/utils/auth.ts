import type { AuthUser, Language, UserRole } from '../types';

export function getHomeRouteForRole(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'client':
      return '/client';
    case 'accountant':
    default:
      return '/';
  }
}

export function getUserRoleLabel(user: AuthUser, lang: Language): string {
  if (lang === 'ar') return user.roleLabelAr;
  if (lang === 'en') return user.roleLabelEn;
  return user.roleLabelFr;
}
