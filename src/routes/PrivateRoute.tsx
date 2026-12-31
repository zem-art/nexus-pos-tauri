import { Navigate, Outlet } from 'react-router-dom';
import { type CompanyRole, useAuthStore } from '../store/useAuthStore';

export const PrivateRoute = ({ roles }: { roles?: CompanyRole[] }) => {
    const session = useAuthStore((state) => state.session);

    if (!session) return <Navigate to="/login" replace />;
    if (roles && !roles.includes(session.role)) {
        return <Navigate to={session.role === 'super_admin' ? '/super-admin' : '/'} replace />;
    }
    return <Outlet />;
};