import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../lib/auth-context';
import { usePermission } from '../lib/permissions';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyPage<T extends Record<string, React.ComponentType<any>>, K extends keyof T>(
  loader: () => Promise<T>,
  exportName: K
) {
  return React.lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] };
  });
}

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 text-sm text-slate-600">
        Loading SunamShop ERP...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export function RequirePermission({
  permission,
  children,
}: {
  permission: string | string[];
  children: React.ReactNode;
}) {
  const allowed = usePermission(permission);
  if (!allowed) {
    return (
      <div className="bg-white rounded-xl border border-rose-200 p-6 text-center space-y-2">
        <h2 className="text-base font-bold text-rose-700">Access Denied (403)</h2>
        <p className="text-xs text-slate-600">
          Your role does not have permission:{' '}
          <code>{Array.isArray(permission) ? permission.join(' or ') : permission}</code>
        </p>
      </div>
    );
  }
  return <>{children}</>;
}
