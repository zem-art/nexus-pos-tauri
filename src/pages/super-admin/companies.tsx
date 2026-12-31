import { FormEvent, useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useNavigate } from 'react-router-dom';
import { IconRenderer } from '../../common/components/icons/IconRenderer';
import { CompanyRecord, useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/themeStore';

const businessTypes = [
    ['retail', 'Retail umum'],
    ['fashion', 'Fashion'],
    ['food_beverage', 'F&B'],
    ['electronics', 'Elektronik dan HP'],
    ['building_automotive', 'Bangunan / sparepart / bengkel'],
    ['pharmacy', 'Apotek / toko obat'],
    ['services', 'Jasa'],
    ['other', 'Lainnya'],
] as const;

const initialForm = {
    code: '',
    name: '',
    businessType: 'retail',
    ownerUsername: '',
    ownerDisplayName: '',
    ownerPassword: '',
};

export default function SuperAdminCompaniesPage() {
    const navigate = useNavigate();
    const { isDark } = useThemeStore();
    const logout = useAuthStore((state) => state.logout);
    const [companies, setCompanies] = useState<CompanyRecord[]>([]);
    const [form, setForm] = useState(initialForm);
    const [loading, setLoading] = useState(true);
    const [creating, setCreating] = useState(false);
    const [pendingCompanyId, setPendingCompanyId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const loadCompanies = useCallback(async () => {
        setError(null);
        try {
            setCompanies(await invoke<CompanyRecord[]>('list_companies'));
        } catch (loadError) {
            setError(String(loadError));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadCompanies();
    }, [loadCompanies]);

    const createCompany = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);
        if (form.ownerPassword.length < 12) {
            setError('Password Owner minimal 12 karakter.');
            return;
        }
        setCreating(true);
        try {
            const company = await invoke<CompanyRecord>('create_company', form);
            setCompanies((current) => [company, ...current]);
            setForm(initialForm);
        } catch (createError) {
            setError(String(createError));
        } finally {
            setCreating(false);
        }
    };

    const changeStatus = async (company: CompanyRecord) => {
        const active = company.status !== 'active';
        const action = active ? 'mengaktifkan' : 'menonaktifkan';
        if (!window.confirm(`Yakin ingin ${action} company ${company.name}? Data tidak dihapus.`)) return;
        setError(null);
        setPendingCompanyId(company.id);
        try {
            await invoke('update_company_status', { companyId: company.id, active });
            setCompanies((current) => current.map((item) => (
                item.id === company.id
                    ? { ...item, status: active ? 'active' : 'suspended' }
                    : item
            )));
        } catch (statusError) {
            setError(String(statusError));
        } finally {
            setPendingCompanyId(null);
        }
    };

    const handleLogout = async () => {
        try {
            await logout();
            await navigate('/login', { replace: true });
        } catch (logoutError) {
            setError(String(logoutError));
            await navigate('/login', { replace: true });
        }
    };

    return (
        <main className={`min-h-screen p-6 md:p-10 ${isDark ? 'bg-[#0f172a]' : 'bg-slate-50'}`}>
            <div className="mx-auto max-w-6xl">
                <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => navigate('/')}
                            aria-label="Kembali ke ringkasan"
                            className={`rounded-xl p-3 ${isDark ? 'bg-slate-800 text-white' : 'bg-white text-slate-800 shadow'}`}
                        >
                            <IconRenderer lib="hi" name="HiOutlineArrowLeft" />
                        </button>
                        <div>
                            <h1 className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Kelola company</h1>
                            <p className="text-sm text-slate-500">Daftarkan, aktifkan, atau nonaktifkan company.</p>
                        </div>
                    </div>
                    <button onClick={() => void handleLogout()} className="rounded-xl bg-slate-200 px-4 py-3 font-bold text-slate-800 dark:bg-slate-700 dark:text-white">
                        Keluar
                    </button>
                </header>

                {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

                <section className={`rounded-3xl border p-6 shadow-lg md:p-8 ${isDark ? 'border-slate-700 bg-slate-800/70' : 'border-slate-200 bg-white'}`}>
                    <h2 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Daftarkan company dan Owner</h2>
                    <p className="mt-1 text-sm text-slate-500">Company dan akun Owner dibuat dalam satu transaksi database.</p>
                    <form onSubmit={createCompany} className="mt-6 grid gap-4 md:grid-cols-2">
                        <label className="space-y-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                            Kode company
                            <input required minLength={3} maxLength={32} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </label>
                        <label className="space-y-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                            Nama company
                            <input required minLength={2} maxLength={160} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </label>
                        <label className="space-y-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                            Jenis usaha
                            <select value={form.businessType} onChange={(event) => setForm({ ...form, businessType: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
                                {businessTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                            </select>
                        </label>
                        <label className="space-y-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                            Username Owner
                            <input required minLength={3} maxLength={64} autoComplete="off" value={form.ownerUsername} onChange={(event) => setForm({ ...form, ownerUsername: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </label>
                        <label className="space-y-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                            Nama Owner
                            <input required minLength={2} maxLength={160} value={form.ownerDisplayName} onChange={(event) => setForm({ ...form, ownerDisplayName: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </label>
                        <label className="space-y-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                            Password awal Owner (min. 12 karakter)
                            <input required minLength={12} maxLength={256} type="password" autoComplete="new-password" value={form.ownerPassword} onChange={(event) => setForm({ ...form, ownerPassword: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </label>
                        <div className="flex items-end">
                            <button type="submit" disabled={creating} className="w-full rounded-xl bg-blue-600 px-5 py-3 font-bold text-white hover:bg-blue-700 disabled:opacity-60">
                                {creating ? 'Menyimpan…' : 'Daftarkan company'}
                            </button>
                        </div>
                    </form>
                </section>

                <section className={`mt-6 rounded-3xl border p-6 shadow-lg md:p-8 ${isDark ? 'border-slate-700 bg-slate-800/70' : 'border-slate-200 bg-white'}`}>
                    <div className="flex items-center justify-between gap-4">
                        <h2 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Company terdaftar</h2>
                        <button onClick={() => void loadCompanies()} className="rounded-lg px-3 py-2 text-sm font-bold text-blue-600">Muat ulang</button>
                    </div>
                    {loading ? (
                        <p className="mt-5 text-slate-500">Memuat company…</p>
                    ) : companies.length === 0 ? (
                        <p className="mt-5 rounded-xl bg-slate-50 p-5 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-300">Belum ada company. Daftarkan company pertama di formulir atas.</p>
                    ) : (
                        <div className="mt-5 overflow-x-auto">
                            <table className="w-full min-w-[720px] text-left text-sm">
                                <thead className="text-xs uppercase text-slate-500">
                                    <tr><th className="p-3">Company</th><th className="p-3">Kode</th><th className="p-3">Jenis usaha</th><th className="p-3">Status</th><th className="p-3">Aksi</th></tr>
                                </thead>
                                <tbody className={`divide-y ${isDark ? 'divide-slate-700 text-slate-200' : 'divide-slate-100 text-slate-700'}`}>
                                    {companies.map((company) => (
                                        <tr key={company.id}>
                                            <td className="p-3 font-semibold">{company.name}</td>
                                            <td className="p-3">{company.code}</td>
                                            <td className="p-3">{businessTypes.find(([value]) => value === company.businessType)?.[1] ?? company.businessType}</td>
                                            <td className="p-3">{company.status === 'active' ? 'Aktif' : 'Nonaktif'}</td>
                                            <td className="p-3">
                                                <button
                                                    disabled={pendingCompanyId === company.id}
                                                    onClick={() => void changeStatus(company)}
                                                    className={`rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50 ${company.status === 'active' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}
                                                >
                                                    {pendingCompanyId === company.id ? 'Menyimpan…' : company.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                                                </button>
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
