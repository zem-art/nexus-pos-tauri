import { type FormEvent, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useNavigate } from 'react-router-dom';
import { IconRenderer } from '../common/components/icons/IconRenderer';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/themeStore';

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
        <main className={`min-h-screen p-6 transition-colors md:p-10 ${isDark ? 'bg-[#0f172a]' : 'bg-slate-50'}`}>
            <div className="mx-auto max-w-5xl">
                <header className="mb-8 flex items-center gap-4">
                    <button
                        onClick={() => navigate('/')}
                        aria-label="Kembali ke ringkasan"
                        className={`rounded-xl p-3 ${isDark ? 'bg-slate-800 text-white' : 'bg-white text-slate-800 shadow'}`}
                    >
                        <IconRenderer lib="hi" name="HiOutlineArrowLeft" />
                    </button>
                    <div>
                        <h1 className={`text-2xl font-black uppercase ${isDark ? 'text-white' : 'text-slate-900'}`}>Pengaturan</h1>
                        <p className="text-sm text-slate-500">Profil dan preferensi aplikasi</p>
                    </div>
                </header>

                <section className={`rounded-3xl border p-6 shadow-lg md:p-8 ${isDark ? 'border-slate-700 bg-slate-800/70' : 'border-slate-200 bg-white'}`}>
                    <h2 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Profil aktif</h2>
                    <dl className="mt-5 grid gap-5 sm:grid-cols-2">
                        <div>
                            <dt className="text-xs font-bold uppercase text-slate-500">Nama</dt>
                            <dd className={`mt-1 font-semibold ${isDark ? 'text-white' : 'text-slate-800'}`}>{session.displayName}</dd>
                        </div>
                        <div>
                            <dt className="text-xs font-bold uppercase text-slate-500">Username</dt>
                            <dd className={`mt-1 font-semibold ${isDark ? 'text-white' : 'text-slate-800'}`}>{session.username}</dd>
                        </div>
                        <div>
                            <dt className="text-xs font-bold uppercase text-slate-500">Peran</dt>
                            <dd className={`mt-1 font-semibold ${isDark ? 'text-white' : 'text-slate-800'}`}>{roleNames[session.role]}</dd>
                        </div>
                        <div>
                            <dt className="text-xs font-bold uppercase text-slate-500">Company</dt>
                            <dd className={`mt-1 font-semibold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                                {session.company ? `${session.company.name} (${session.company.code})` : 'Pengelola aplikasi'}
                            </dd>
                        </div>
                    </dl>
                </section>

                <section className={`mt-5 flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-6 ${isDark ? 'border-slate-700 bg-slate-800/70' : 'border-slate-200 bg-white'}`}>
                    <div>
                        <h2 className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Tampilan</h2>
                        <p className="mt-1 text-sm text-slate-500">Tema saat ini: {isDark ? 'Gelap' : 'Terang'}</p>
                    </div>
                    <button onClick={toggleTheme} className="rounded-xl bg-slate-100 px-4 py-3 font-bold text-slate-800 dark:bg-slate-700 dark:text-white">
                        Ganti tema
                    </button>
                </section>

                {session.role === 'owner' && (
                    <section className={`mt-5 flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-6 ${isDark ? 'border-slate-700 bg-slate-800/70' : 'border-slate-200 bg-white'}`}>
                        <div>
                            <h2 className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Fitur usaha</h2>
                            <p className="mt-1 text-sm text-slate-500">Atur modul yang relevan tanpa menghapus datanya.</p>
                        </div>
                        <button onClick={() => navigate('/settings/features')} className="rounded-xl bg-blue-600 px-4 py-3 font-bold text-white">
                            Kelola fitur
                        </button>
                    </section>
                )}
                {['owner', 'admin'].includes(session.role) && (
                    <section className={`mt-5 flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-6 ${isDark ? 'border-slate-700 bg-slate-800/70' : 'border-slate-200 bg-white'}`}>
                        <div>
                            <h2 className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Pengguna</h2>
                            <p className="mt-1 text-sm text-slate-500">Kelola akun dan peran dalam company ini.</p>
                        </div>
                        <button onClick={() => navigate('/settings/users')} className="rounded-xl bg-blue-600 px-4 py-3 font-bold text-white">
                            Kelola pengguna
                        </button>
                    </section>
                )}

                {['owner', 'admin'].includes(session.role) && (
                    <section className={`mt-5 flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-6 ${isDark ? 'border-slate-700 bg-slate-800/70' : 'border-slate-200 bg-white'}`}>
                        <div>
                            <h2 className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Aktivitas company</h2>
                            <p className="mt-1 text-sm text-slate-500">Login dan perubahan penting yang dicatat server.</p>
                        </div>
                        <button onClick={() => navigate('/settings/activity')} className="rounded-xl bg-blue-600 px-4 py-3 font-bold text-white">
                            Lihat aktivitas
                        </button>
                    </section>
                )}

                {session.company && (
                <section className={`mt-5 rounded-3xl border p-6 ${isDark ? 'border-slate-700 bg-slate-800/70' : 'border-slate-200 bg-white'}`}>
                    <h2 className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Ganti password</h2>
                    <p className="mt-1 text-sm text-slate-500">Password disimpan sebagai hash di server, bukan di perangkat.</p>
                    {passwordError && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{passwordError}</p>}
                    {passwordSaved && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">Password berhasil diperbarui.</p>}
                    <form onSubmit={changePassword} className="mt-5 grid gap-4 sm:grid-cols-2">
                        <label className="space-y-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                            Password saat ini
                            <input required type="password" autoComplete="current-password" value={passwordForm.currentPassword} onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </label>
                        <label className="space-y-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                            Password baru (min. 12 karakter)
                            <input required minLength={12} maxLength={256} type="password" autoComplete="new-password" value={passwordForm.newPassword} onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </label>
                        <button type="submit" disabled={savingPassword} className="rounded-xl bg-blue-600 px-5 py-3 font-bold text-white disabled:opacity-60">
                            {savingPassword ? 'Menyimpan…' : 'Simpan password'}
                        </button>
                    </form>
                </section>
                )}

                <button onClick={() => void handleLogout()} className="mt-6 rounded-xl bg-red-600 px-5 py-3 font-bold text-white hover:bg-red-700">
                    Keluar
                </button>
            </div>
        </main>
    );
}
