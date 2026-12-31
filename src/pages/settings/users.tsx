import { FormEvent, useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useNavigate } from 'react-router-dom';
import { IconRenderer } from '../../common/components/icons/IconRenderer';
import { type CompanyRole, useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/themeStore';

interface CompanyUser {
    id: string;
    username: string;
    displayName: string;
    role: CompanyRole;
    isActive: boolean;
}

const roleLabels: Record<CompanyRole, string> = {
    owner: 'Owner',
    admin: 'Admin / Manajer',
    cashier: 'Kasir',
    warehouse: 'Gudang',
    super_admin: 'Super Admin',
};

const emptyForm = {
    username: '',
    displayName: '',
    password: '',
    role: 'cashier' as 'admin' | 'cashier' | 'warehouse',
};

export default function CompanyUsersPage() {
    const navigate = useNavigate();
    const { isDark } = useThemeStore();
    const session = useAuthStore((state) => state.session);
    const [users, setUsers] = useState<CompanyUser[]>([]);
    const [form, setForm] = useState(emptyForm);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [pendingUserId, setPendingUserId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const loadUsers = useCallback(async () => {
        setError(null);
        try {
            setUsers(await invoke<CompanyUser[]>('list_company_users'));
        } catch (loadError) {
            setError(String(loadError));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadUsers();
    }, [loadUsers]);

    const createUser = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);
        if (form.password.length < 12) {
            setError('Password minimal 12 karakter.');
            return;
        }
        setSaving(true);
        try {
            const user = await invoke<CompanyUser>('create_company_user', form);
            setUsers((current) => [...current, user]);
            setForm(emptyForm);
        } catch (createError) {
            setError(String(createError));
        } finally {
            setSaving(false);
        }
    };

    const changeStatus = async (user: CompanyUser) => {
        const active = !user.isActive;
        const action = active ? 'mengaktifkan' : 'menonaktifkan';
        if (!window.confirm(`Yakin ingin ${action} akun ${user.username}?`)) return;
        setError(null);
        setPendingUserId(user.id);
        try {
            await invoke('update_company_user_status', { userId: user.id, active });
            setUsers((current) => current.map((item) => (
                item.id === user.id ? { ...item, isActive: active } : item
            )));
        } catch (statusError) {
            setError(String(statusError));
        } finally {
            setPendingUserId(null);
        }
    };

    return (
        <main className={`min-h-screen p-6 md:p-10 ${isDark ? 'bg-[#0f172a]' : 'bg-slate-50'}`}>
            <div className="mx-auto max-w-5xl">
                <header className="mb-8 flex items-center gap-4">
                    <button onClick={() => navigate('/settings')} aria-label="Kembali ke pengaturan" className={`rounded-xl p-3 ${isDark ? 'bg-slate-800 text-white' : 'bg-white text-slate-800 shadow'}`}>
                        <IconRenderer lib="hi" name="HiOutlineArrowLeft" />
                    </button>
                    <div>
                        <h1 className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Akun company</h1>
                        <p className="text-sm text-slate-500">Buat akun sesuai peran; penonaktifan tidak menghapus riwayat.</p>
                    </div>
                </header>
                {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

                <section className={`rounded-3xl border p-6 ${isDark ? 'border-slate-700 bg-slate-800/70' : 'border-slate-200 bg-white'}`}>
                    <h2 className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Tambah akun</h2>
                    <form onSubmit={createUser} className="mt-5 grid gap-4 sm:grid-cols-2">
                        <label className="space-y-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                            Username
                            <input required minLength={3} maxLength={64} autoComplete="off" value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </label>
                        <label className="space-y-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                            Nama pengguna
                            <input required minLength={2} maxLength={160} value={form.displayName} onChange={(event) => setForm({ ...form, displayName: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </label>
                        <label className="space-y-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                            Peran
                            <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as typeof form.role })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
                                {session?.role === 'owner' && <option value="admin">Admin / Manajer</option>}
                                <option value="cashier">Kasir</option>
                                <option value="warehouse">Gudang</option>
                            </select>
                        </label>
                        <label className="space-y-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                            Password awal (min. 12 karakter)
                            <input required minLength={12} maxLength={256} type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </label>
                        <button type="submit" disabled={saving} className="rounded-xl bg-blue-600 px-5 py-3 font-bold text-white disabled:opacity-60">
                            {saving ? 'Menyimpan…' : 'Buat akun'}
                        </button>
                    </form>
                </section>

                <section className={`mt-6 rounded-3xl border p-6 ${isDark ? 'border-slate-700 bg-slate-800/70' : 'border-slate-200 bg-white'}`}>
                    <h2 className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Pengguna terdaftar</h2>
                    {loading ? <p className="mt-4 text-slate-500">Memuat akun…</p> : users.length === 0 ? (
                        <p className="mt-4 text-slate-500">Belum ada akun company.</p>
                    ) : (
                        <div className="mt-4 overflow-x-auto">
                            <table className="w-full min-w-[600px] text-left text-sm">
                                <thead className="text-xs uppercase text-slate-500">
                                    <tr><th className="p-3">Nama</th><th className="p-3">Username</th><th className="p-3">Peran</th><th className="p-3">Status</th><th className="p-3">Aksi</th></tr>
                                </thead>
                                <tbody className={`divide-y ${isDark ? 'divide-slate-700 text-slate-200' : 'divide-slate-100 text-slate-700'}`}>
                                    {users.map((user) => (
                                        <tr key={user.id}>
                                            <td className="p-3 font-semibold">{user.displayName}</td>
                                            <td className="p-3">{user.username}</td>
                                            <td className="p-3">{roleLabels[user.role]}</td>
                                            <td className="p-3">{user.isActive ? 'Aktif' : 'Nonaktif'}</td>
                                            <td className="p-3">
                                                {user.role !== 'owner' && user.id !== session?.userId && (
                                                    <button
                                                        disabled={pendingUserId === user.id}
                                                        onClick={() => void changeStatus(user)}
                                                        className={`rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50 ${user.isActive ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}
                                                    >
                                                        {pendingUserId === user.id ? 'Menyimpan…' : user.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>
        </main>
    );
}
