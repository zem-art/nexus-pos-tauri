import { type FormEvent, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useNavigate } from 'react-router-dom';
import { Button } from '../common/components/button/Button';
import { IconRenderer } from '../common/components/icons/IconRenderer';
import AppLayout from '../layouts/AppLayout';
import { useThemeStore } from '../store/themeStore';
import { useAuthStore } from '../store/useAuthStore';

const roleNames = {
    owner: 'Owner',
    admin: 'Admin / Manajer',
    cashier: 'Kasir',
    warehouse: 'Gudang',
    super_admin: 'Super Admin',
} as const;

export default function SettingsPage() {
    const navigate = useNavigate();
    const { isDark, toggleTheme } = useThemeStore();
    const session = useAuthStore((state) => state.session);
    const logout = useAuthStore((state) => state.logout);
    const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' });
    const [passwordError, setPasswordError] = useState<string | null>(null);
    const [passwordSaved, setPasswordSaved] = useState(false);
    const [savingPassword, setSavingPassword] = useState(false);

    if (!session) return null;

    const handleLogout = async () => {
        try {
            await logout();
            await navigate('/login', { replace: true });
        } catch (error) {
            window.alert(`Sesi lokal dihapus, tetapi ada kesalahan saat logout: ${String(error)}`);
            await navigate('/login', { replace: true });
        }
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
            subtitle="Profil akun, preferensi tampilan, dan keamanan"
            backTo="/"
        >
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Left Column: Profile & Theme */}
                <div className="space-y-6 lg:col-span-5">
                    <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
                        <div className="flex items-center gap-4">
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-indigo-600 to-blue-500 text-xl font-black text-white shadow-lg shadow-indigo-500/25">
                                {session.displayName.slice(0, 1).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                                <h2 className="truncate text-lg font-extrabold text-slate-900 dark:text-white">
                                    {session.displayName}
                                </h2>
                                <span className="mt-1 inline-flex items-center rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                                    {roleNames[session.role]}
                                </span>
                            </div>
                        </div>

                        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-1 dark:border-slate-800">
                            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
                                <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Username</dt>
                                <dd className="mt-1 font-semibold text-slate-800 dark:text-white">{session.username}</dd>
                            </div>
                            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
                                <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Company</dt>
                                <dd className="mt-1 font-semibold text-slate-800 dark:text-white">
                                    {session.company ? `${session.company.name} (${session.company.code})` : 'Pengelola aplikasi'}
                                </dd>
                            </div>
                        </dl>
                    </section>

                    {/* Theme Card */}
                    <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
                        <div className="flex items-center gap-3.5">
                            <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${isDark ? 'bg-amber-500/15 text-amber-400' : 'bg-indigo-100 text-indigo-600'}`}>
                                <IconRenderer lib="hi" name={isDark ? 'HiOutlineMoon' : 'HiOutlineSun'} size={22} />
                            </div>
                            <div>
                                <h2 className="font-bold text-slate-900 dark:text-white">Tampilan Aplikasi</h2>
                                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                    Tema aktif: <strong className="text-slate-700 dark:text-slate-200">{isDark ? 'Mode Gelap' : 'Mode Terang'}</strong>
                                </p>
                            </div>
                        </div>
                        <Button
                            variant="secondary"
                            onClick={toggleTheme}
                            icon={<IconRenderer lib="hi" name={isDark ? 'HiOutlineSun' : 'HiOutlineMoon'} size={17} />}
                        >
                            {isDark ? 'Mode Terang' : 'Mode Gelap'}
                        </Button>
                    </section>

                    {/* Logout Card */}
                    <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-rose-200/80 bg-rose-50/50 p-6 dark:border-rose-500/20 dark:bg-rose-500/5">
                        <div>
                            <h2 className="font-bold text-rose-900 dark:text-rose-200">Akhiri Sesi</h2>
                            <p className="mt-0.5 text-xs text-rose-700/80 dark:text-rose-300/80">
                                Keluar dari akun Anda di perangkat ini.
                            </p>
                        </div>
                        <Button
                            variant="danger"
                            onClick={() => void handleLogout()}
                            icon={<IconRenderer lib="hi" name="HiOutlineLogout" size={17} />}
                        >
                            Keluar
                        </Button>
                    </section>
                </div>

                {/* Right Column: Management Shortcuts & Password */}
                <div className="space-y-6 lg:col-span-7">
                    {(session.role === 'owner' || ['owner', 'admin'].includes(session.role)) && (
                        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
                            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                                Pengaturan Company
                            </h2>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                Kelola fitur, akun tim, dan catatan aktivitas sesuai hak akses Anda.
                            </p>

                            <div className="mt-4 space-y-3">
                                {session.role === 'owner' && (
                                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/70 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                                        <div className="flex items-center gap-3">
                                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
                                                <IconRenderer lib="hi" name="HiOutlineAdjustments" size={20} />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Fitur usaha</h3>
                                                <p className="text-xs text-slate-500 dark:text-slate-400">Atur modul yang relevan tanpa menghapus datanya.</p>
                                            </div>
                                        </div>
                                        <Button size="sm" onClick={() => void navigate('/settings/features')}>
                                            Kelola fitur
                                        </Button>
                                    </div>
                                )}

                                {['owner', 'admin'].includes(session.role) && (
                                    <>
                                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/70 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
                                                    <IconRenderer lib="hi" name="HiOutlineUsers" size={20} />
                                                </div>
                                                <div>
                                                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Pengguna</h3>
                                                    <p className="text-xs text-slate-500 dark:text-slate-400">Kelola akun dan peran dalam company ini.</p>
                                                </div>
                                            </div>
                                            <Button size="sm" onClick={() => void navigate('/settings/users')}>
                                                Kelola pengguna
                                            </Button>
                                        </div>

                                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/70 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400">
                                                    <IconRenderer lib="hi" name="HiOutlineClipboardList" size={20} />
                                                </div>
                                                <div>
                                                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Aktivitas company</h3>
                                                    <p className="text-xs text-slate-500 dark:text-slate-400">Login dan perubahan penting yang dicatat server.</p>
                                                </div>
                                            </div>
                                            <Button size="sm" onClick={() => void navigate('/settings/activity')}>
                                                Lihat aktivitas
                                            </Button>
                                        </div>
                                    </>
                                )}
                            </div>
                        </section>
                    )}

                    {session.company && (
                        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400">
                                    <IconRenderer lib="hi" name="HiOutlineLockClosed" size={20} />
                                </div>
                                <div>
                                    <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Ganti Password</h2>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        Password disimpan sebagai hash di server, bukan di perangkat.
                                    </p>
                                </div>
                            </div>

                            {passwordError && (
                                <div role="alert" className="mt-4 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                                    <IconRenderer lib="hi" name="HiOutlineExclamationCircle" size={18} className="shrink-0" />
                                    <span>{passwordError}</span>
                                </div>
                            )}
                            {passwordSaved && (
                                <div role="status" className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                                    <IconRenderer lib="hi" name="HiOutlineCheckCircle" size={18} className="shrink-0" />
                                    <span>Password berhasil diperbarui.</span>
                                </div>
                            )}

                            <form onSubmit={changePassword} className="mt-5 grid gap-4 sm:grid-cols-2">
                                <label className="space-y-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                    <span>Password saat ini</span>
                                    <input
                                        required
                                        type="password"
                                        autoComplete="current-password"
                                        placeholder="••••••••••••"
                                        value={passwordForm.currentPassword}
                                        onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })}
                                        className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-indigo-400"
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
                                        className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-indigo-400"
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
            </div>
        </AppLayout>
    );
}
