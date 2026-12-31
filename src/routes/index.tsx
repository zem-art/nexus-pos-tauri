import { Routes, Route } from 'react-router-dom';
import { PrivateRoute } from './PrivateRoute';
import LoginPage from '../pages/auth/sign-in';
import Dashboard from '../pages/dashboard';
import SettingsPage from '../pages/settings';
import SuperAdminCompaniesPage from '../pages/super-admin/companies';
import CompanyFeaturesPage from '../pages/settings/features';
import CompanyUsersPage from '../pages/settings/users';
import CompanyActivityPage from '../pages/settings/activity';

export const AppRouter = () => (
    <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<PrivateRoute />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route element={<PrivateRoute roles={['owner']} />}>
            <Route path="/settings/features" element={<CompanyFeaturesPage />} />
        </Route>
        <Route element={<PrivateRoute roles={['owner', 'admin']} />}>
            <Route path="/settings/users" element={<CompanyUsersPage />} />
            <Route path="/settings/activity" element={<CompanyActivityPage />} />
        </Route>
        <Route element={<PrivateRoute roles={['super_admin']} />}>
            <Route path="/super-admin" element={<SuperAdminCompaniesPage />} />
        </Route>
    </Routes>
);