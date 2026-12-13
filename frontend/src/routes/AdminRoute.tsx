import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ForbiddenPage } from '../components/layout/ForbiddenPage';
import { useAuth } from '../hooks/useAuth';

export function AdminRoute() {
  const { isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!isAdmin) {
    return <ForbiddenPage />;
  }

  return <Outlet />;
}
