import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Button } from '../../common/components/button/Button';
import { IconRenderer } from '../../common/components/icons/IconRenderer';
import AppLayout from '../../layouts/AppLayout';
import { type CompanyRole, useAuthStore } from '../../store/useAuthStore';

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

const roleBadgeColors: Record<CompanyRole, string> = {
    owner: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
    admin: 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
    cashier: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
    warehouse: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
    super_admin: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
};

const emptyForm = {
    username: '',
    displayName: '',
    password: '',
    role: 'cashier' as 'admin' | 'cashier' | 'warehouse',
};

export default function CompanyUsersPage() {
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
        <AppLayout
            title="Akun Company"
            subtitle="Buat akun sesuai peran; penonaktifan tidak menghapus riwayat"
            backTo="/settings"
        >
            <div className="space-y-6">
                {error && (
                    <div role="alert" className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                        <IconRenderer lib="hi" name="HiOutlineExclamationCircle" size={18} className="shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                    {/* Create User Form */}
                    <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm xl:sticky xl:top-24 xl:col-span-4 xl:self-start dark:border-slate-800 dark:bg-slate-900/90">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
                                <IconRenderer lib="hi" name="HiOutlineUserAdd" size={20} />
                            </div>
                            <div>
                                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Tambah Akun</h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Daftarkan anggota tim baru</p>
                            </div>
                        </div>

                        <form onSubmit={createUser} className="mt-5 space-y-4">
                            <label className="block space-y-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                <span>Username</span>
                                <input
                                    required
                                    minLength={3}
                                    maxLength={64}
                                    autoComplete="off"
                                    placeholder="Contoh: kasir01"
                                    value={form.username}
                                    onChange={(event) => setForm({ ...form, username: event.target.value })}
                                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                            </label>
                            <label className="block space-y-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                <span>Nama pengguna</span>
                                <input
                                    required
                                    minLength={2}
                                    maxLength={160}
                                    placeholder="Nama lengkap"
                                    value={form.displayName}
                                    onChange={(event) => setForm({ ...form, displayName: event.target.value })}
                                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                            </label>
                            <label className="block space-y-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                <span>Peran</span>
                                <select
                                    value={form.role}
                                    onChange={(event) => setForm({ ...form, role: event.target.value as typeof form.role })}
                                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                >
                                    {session?.role === 'owner' && <option value="admin">Admin / Manajer</option>}
                                    <option value="cashier">Kasir</option>
                                    <option value="warehouse">Gudang</option>
                                </select>
                            </label>
                            <label className="block space-y-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                <span>Password awal (min. 12 karakter)</span>
                                <input
                                    required
                                    minLength={12}
                                    maxLength={256}
                                    type="password"
                                    autoComplete="new-password"
                                    placeholder="Minimal 12 karakter"
                                    value={form.password}
                                    onChange={(event) => setForm({ ...form, password: event.target.value })}
                                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                            </label>
                            <Button
                                type="submit"
                                disabled={saving}
                                className="w-full"
                                icon={<IconRenderer lib="hi" name="HiOutlinePlus" size={18} />}
                            >
                                {saving ? 'Menyimpan…' : 'Buat akun'}
                            </Button>
                        </form>
                    </section>

                    {/* Registered Users List */}
                    <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm xl:col-span-8 dark:border-slate-800 dark:bg-slate-900/90">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                                    Pengguna Terdaftar
                                </h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Total {users.length} akun pada company ini
                                </p>
                            </div>
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => void loadUsers()}
                                icon={<IconRenderer lib="hi" name="HiOutlineRefresh" size={15} />}
                            >
                                Muat ulang
                            </Button>
                        </div>

                        {loading ? (
                            <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">Memuat akun…</p>
                        ) : users.length === 0 ? (
                            <p className="mt-6 rounded-2xl bg-slate-50 p-6 text-center text-sm text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                                Belum ada akun company.
                            </p>
                        ) : (
                            <div className="mt-5 overflow-x-auto">
                                <table className="w-full min-w-[580px] text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-slate-200/80 text-xs font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800">
                                            <th className="px-3 py-3">Pengguna</th>
                                            <th className="px-3 py-3">Peran</th>
                                            <th className="px-3 py-3">Status</th>
                                            <th className="px-3 py-3 text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                                        {users.map((user) => (
                                            <tr key={user.id} className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                                                <td className="px-3 py-3.5">
                                                    <p className="font-bold text-slate-900 dark:text-white">{user.displayName}</p>
                                                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400">@{user.username}</p>
                                                </td>
                                                <td className="px-3 py-3.5">
                                                    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${roleBadgeColors[user.role]}`}>
                                                        {roleLabels[user.role]}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-3.5">
                                                    <span
                                                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                                                            user.isActive
                                                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                                                                : 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400'
                                                        }`}
                                                    >
                                                        <span className={`h-1.5 w-1.5 rounded-full ${user.isActive ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                                        {user.isActive ? 'Aktif' : 'Nonaktif'}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-3.5 text-right">
                                                    {user.role !== 'owner' && user.id !== session?.userId && (
                                                        <Button
                                                            size="sm"
                                                            variant={user.isActive ? 'danger' : 'success'}
                                                            disabled={pendingUserId === user.id}
                                                            onClick={() => void changeStatus(user)}
                                                        >
                                                            {pendingUserId === user.id
                                                                ? 'Menyimpan…'
                                                                : user.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                                                        </Button>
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
            </div>
        </AppLayout>
    );
}
