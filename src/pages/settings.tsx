import { type FormEvent, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useNavigate } from 'react-router-dom';
import { Button } from '../common/components/button/Button';
import { IconRenderer } from '../common/components/icons/IconRenderer';
import AppLayout from '../layouts/AppLayout';
import { useThemeStore } from '../store/themeStore';
import { useAuthStore } from '../store/useAuthStore';
import { CompanyActivityPanel } from './settings/activity';
import { CompanyFeaturesPanel } from './settings/features';
import { CompanyUsersPanel } from './settings/users';

export type SettingsTab = 'profile' | 'features' | 'users' | 'activity';

const roleNames = {
    owner: 'Owner',
    admin: 'Admin / Manajer',
    cashier: 'Kasir',
    warehouse: 'Gudang',
    super_admin: 'Super Admin',
} as const;

export default function SettingsPage({ initialTab = 'profile' }: { initialTab?: SettingsTab }) {
    const navigate = useNavigate();
    const { isDark, toggleTheme } = useThemeStore();
    const session = useAuthStore((state) => state.session);
    const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
    const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' });
    const [passwordError, setPasswordError] = useState<string | null>(null);
    const [passwordSaved, setPasswordSaved] = useState(false);
    const [savingPassword, setSavingPassword] = useState(false);

    if (!session) return null;

    const allTabs: { id: SettingsTab; label: string; path: string; visible: boolean }[] = [
        { id: 'profile', label: 'Profil & Keamanan', path: '/settings', visible: true },
        { id: 'features', label: 'Fitur Usaha', path: '/settings/features', visible: session.role === 'owner' },
        { id: 'users', label: 'Akun Pengguna', path: '/settings/users', visible: ['owner', 'admin'].includes(session.role) },
        { id: 'activity', label: 'Aktivitas', path: '/settings/activity', visible: ['owner', 'admin'].includes(session.role) },
    ];
    const tabs = allTabs.filter((tab) => tab.visible);

    const handleTabClick = (tab: { id: SettingsTab; path: string }) => {
        setActiveTab(tab.id);
        void navigate(tab.path, { replace: true });
    };

    const changePassword = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setPasswordError(null);
        setPasswordSaved(false);
        if (passwordForm.newPassword.length < 12) {
            setPasswordError('Password baru minimal 12 karakter.');
            return;
        }
        setSavingPassword(true);
        try {
            await invoke(
                session.role === 'super_admin' ? 'change_superadmin_password' : 'change_password',
                passwordForm,
            );
            setPasswordForm({ currentPassword: '', newPassword: '' });
            setPasswordSaved(true);
        } catch (error) {
            setPasswordError(String(error));
        } finally {
            setSavingPassword(false);
        }
    };

    return (
        <AppLayout
            title="Pengaturan"
            subtitle="Kelola profil, tampilan, fitur, dan akun dalam satu halaman"
        >
            <div className="space-y-6">
                {/* Unified Tabs */}
                {tabs.length > 1 && (
                    <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
                        {tabs.map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => handleTabClick(tab)}
                                className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                                    activeTab === tab.id
                                        ? 'bg-blue-600 text-white'
                                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                )}

                {activeTab === 'profile' && (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                        <div className="space-y-6 lg:col-span-5">
                            <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                                <h2 className="text-base font-bold text-slate-900 dark:text-white">Profil Aktif</h2>
                                <dl className="mt-4 space-y-3 text-sm">
                                    <div className="flex justify-between gap-4 border-b border-slate-100 pb-2.5 dark:border-slate-800">
                                        <dt className="text-slate-500 dark:text-slate-400">Nama</dt>
                                        <dd className="font-semibold text-slate-900 dark:text-white">{session.displayName}</dd>
                                    </div>
                                    <div className="flex justify-between gap-4 border-b border-slate-100 pb-2.5 dark:border-slate-800">
                                        <dt className="text-slate-500 dark:text-slate-400">Username</dt>
                                        <dd className="font-semibold text-slate-900 dark:text-white">{session.username}</dd>
                                    </div>
                                    <div className="flex justify-between gap-4 border-b border-slate-100 pb-2.5 dark:border-slate-800">
                                        <dt className="text-slate-500 dark:text-slate-400">Peran</dt>
                                        <dd className="font-semibold text-slate-900 dark:text-white">{roleNames[session.role]}</dd>
                                    </div>
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-slate-500 dark:text-slate-400">Company</dt>
                                        <dd className="text-right font-semibold text-slate-900 dark:text-white">
                                            {session.company ? `${session.company.name} (${session.company.code})` : 'Pengelola aplikasi'}
                                        </dd>
                                    </div>
                                </dl>
                            </section>

                            <section className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                                <div>
                                    <h2 className="text-base font-bold text-slate-900 dark:text-white">Tampilan</h2>
                                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                        Tema saat ini: {isDark ? 'Mode Gelap' : 'Mode Terang'}
                                    </p>
                                </div>
                                <Button
                                    variant="secondary"
                                    onClick={toggleTheme}
                                    icon={<IconRenderer lib="hi" name={isDark ? 'HiOutlineSun' : 'HiOutlineMoon'} size={17} />}
                                >
                                    {isDark ? 'Terang' : 'Gelap'}
                                </Button>
                            </section>
                        </div>

                        {session.company && (
                            <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7 lg:self-start dark:border-slate-800 dark:bg-slate-900">
                                <h2 className="text-base font-bold text-slate-900 dark:text-white">Ganti Password</h2>
                                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                    Password disimpan sebagai hash di server, bukan di perangkat.
                                </p>

                                {passwordError && (
                                    <div role="alert" className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                                        <IconRenderer lib="hi" name="HiOutlineExclamationCircle" size={18} className="shrink-0" />
                                        <span>{passwordError}</span>
                                    </div>
                                )}
                                {passwordSaved && (
                                    <div role="status" className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                                        <IconRenderer lib="hi" name="HiOutlineCheckCircle" size={18} className="shrink-0" />
                                        <span>Password berhasil diperbarui.</span>
                                    </div>
                                )}

                                <form onSubmit={changePassword} className="mt-4 grid gap-4 sm:grid-cols-2">
                                    <label className="space-y-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                        <span>Password saat ini</span>
                                        <input
                                            required
                                            type="password"
                                            autoComplete="current-password"
                                            placeholder="••••••••••••"
                                            value={passwordForm.currentPassword}
                                            onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })}
                                            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                        />
                                    </label>
                                    <label className="space-y-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                        <span>Password baru (min. 12 karakter)</span>
                                        <input
                                            required
                                            minLength={12}
                                            maxLength={256}
                                            type="password"
                                            autoComplete="new-password"
                                            placeholder="Minimal 12 karakter"
                                            value={passwordForm.newPassword}
                                            onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })}
                                            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                        />
                                    </label>
                                    <div className="sm:col-span-2">
                                        <Button type="submit" disabled={savingPassword}>
                                            {savingPassword ? 'Menyimpan…' : 'Simpan password'}
                                        </Button>
                                    </div>
                                </form>
                            </section>
                        )}
                    </div>
                )}

                {activeTab === 'features' && session.role === 'owner' && <CompanyFeaturesPanel />}
                {activeTab === 'users' && ['owner', 'admin'].includes(session.role) && <CompanyUsersPanel />}
                {activeTab === 'activity' && ['owner', 'admin'].includes(session.role) && <CompanyActivityPanel />}
            </div>
        </AppLayout>
    );
}
