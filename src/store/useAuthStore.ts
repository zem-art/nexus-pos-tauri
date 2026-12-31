import { invoke } from '@tauri-apps/api/core';
import { create } from 'zustand';

export type CompanyRole = 'owner' | 'admin' | 'cashier' | 'warehouse' | 'super_admin';

export interface CompanySummary {
    id: string;
    code: string;
    name: string;
    businessType: string;
}

export interface SessionUser {
    userId: string;
    username: string;
    displayName: string;
    role: CompanyRole;
    company: CompanySummary | null;
    features: Record<string, boolean>;
    expiresAt: number;
}

export interface CompanyRecord {
    id: string;
    code: string;
    name: string;
    businessType: string;
    status: 'active' | 'suspended';
    createdAt: string;
}

export interface CompanyFeature {
    key: string;
    enabled: boolean;
}

type AuthStatus = 'checking' | 'ready' | 'error';

interface AuthState {
    session: SessionUser | null;
    status: AuthStatus;
    error: string | null;
    initialize: () => Promise<void>;
    loginCompany: (companyCode: string, username: string, password: string) => Promise<SessionUser>;
    loginSuperAdmin: (username: string, password: string) => Promise<SessionUser>;
    logout: () => Promise<void>;
    updateFeature: (featureKey: string, enabled: boolean) => Promise<void>;
    updateBusinessType: (businessType: string) => Promise<void>;
}

if (typeof window !== 'undefined') {
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('username');
}

export const useAuthStore = create<AuthState>((set) => ({
    session: null,
    status: 'checking',
    error: null,
    initialize: async () => {
        set({ status: 'checking', error: null });
        try {
            const session = await invoke<SessionUser | null>('get_current_session');
            set({ session, status: 'ready' });
        } catch (error) {
            set({
                session: null,
                status: 'error',
                error: String(error),
            });
        }
    },
    loginCompany: async (companyCode, username, password) => {
        set({ session: null, error: null, status: 'ready' });
        const session = await invoke<SessionUser>('login_company', {
            companyCode,
            username,
            password,
        });
        set({ session, status: 'ready', error: null });
        return session;
    },
    loginSuperAdmin: async (username, password) => {
        set({ session: null, error: null, status: 'ready' });
        const session = await invoke<SessionUser>('login_superadmin', { username, password });
        set({ session, status: 'ready', error: null });
        return session;
    },
    logout: async () => {
        try {
            await invoke('logout');
        } finally {
            set({ session: null, status: 'ready', error: null });
        }
    },
    updateFeature: async (featureKey, enabled) => {
        await invoke<CompanyFeature>('update_company_feature', { featureKey, enabled });
        set((state) => {
            if (!state.session?.company) return state;
            return {
                session: {
                    ...state.session,
                    features: { ...state.session.features, [featureKey]: enabled },
                },
            };
        });
    },
    updateBusinessType: async (businessType) => {
        const company = await invoke<CompanySummary>('update_company_business_type', { businessType });
        set((state) => state.session?.company
            ? { session: { ...state.session, company } }
            : state);
    },
}));
