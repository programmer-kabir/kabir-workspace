import React from 'react';
import { useAuth } from './auth-context';

export function usePermission(permission?: string | string[]): boolean {
  const { permissions } = useAuth();
  if (!permission) return true;
  if (permissions.includes('*')) return true;
  const list = Array.isArray(permission) ? permission : [permission];
  return list.some((p) => permissions.includes(p));
}

export function Can({
  permission,
  children,
  fallback = null,
}: {
  permission: string | string[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const allowed = usePermission(permission);
  return <>{allowed ? children : fallback}</>;
}
