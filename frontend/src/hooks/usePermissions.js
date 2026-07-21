import { useAuth } from '../contexts/AuthContext';

/** Convenience hook for permission / role checks in components */
export function usePermissions() {
  const { hasPermission, hasRole, user } = useAuth();
  return { hasPermission, hasRole, user, isSuperAdmin: hasRole('super_admin') };
}
