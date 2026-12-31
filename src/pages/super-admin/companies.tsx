import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Button } from '../../common/components/button/Button';
import { IconRenderer } from '../../common/components/icons/IconRenderer';
import AppLayout from '../../layouts/AppLayout';
import { type CompanyRecord } from '../../store/useAuthStore';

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

    return (
        <AppLayout
            title="Kelola Company"
            subtitle="Daftarkan, aktifkan, atau nonaktifkan company"
            backTo="/"
        >
            <div className="space-y-6">
                {error && (
                    <div role="alert" className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                        <IconRenderer lib="hi" name="HiOutlineExclamationCircle" size={18} className="shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                    {/* Create Company Form */}
                    <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm xl:sticky xl:top-24 xl:col-span-5 xl:self-start dark:border-slate-800 dark:bg-slate-900/90">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
                                <IconRenderer lib="hi" name="HiOutlineOfficeBuilding" size={20} />
                            </div>
                            <div>
                                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                                    Daftarkan Company & Owner
                                </h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Dibuat atomik dalam satu transaksi database.
                                </p>
                            </div>
                        </div>

                        <form onSubmit={createCompany} className="mt-5 grid gap-4 sm:grid-cols-2">
                            <label className="space-y-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                <span>Kode company</span>
                                <input
                                    required
                                    minLength={3}
                                    maxLength={32}
                                    placeholder="TOKO-01"
                                    value={form.code}
                                    onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
                                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                            </label>
                            <label className="space-y-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                <span>Nama company</span>
                                <input
                                    required
                                    minLength={2}
                                    maxLength={160}
                                    placeholder="Toko Maju Jaya"
                                    value={form.name}
                                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                            </label>
                            <label className="space-y-1.5 text-sm font-semibold text-slate-700 sm:col-span-2 dark:text-slate-200">
                                <span>Jenis usaha</span>
                                <select
                                    value={form.businessType}
                                    onChange={(event) => setForm({ ...form, businessType: event.target.value })}
                                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                >
                                    {businessTypes.map(([value, label]) => (
                                        <option key={value} value={value}>{label}</option>
                                    ))}
                                </select>
                            </label>
                            <label className="space-y-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                <span>Username Owner</span>
                                <input
                                    required
                                    minLength={3}
                                    maxLength={64}
                                    autoComplete="off"
                                    placeholder="owner01"
                                    value={form.ownerUsername}
                                    onChange={(event) => setForm({ ...form, ownerUsername: event.target.value })}
                                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                            </label>
                            <label className="space-y-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                <span>Nama Owner</span>
                                <input
                                    required
                                    minLength={2}
                                    maxLength={160}
                                    placeholder="Budi Santoso"
                                    value={form.ownerDisplayName}
                                    onChange={(event) => setForm({ ...form, ownerDisplayName: event.target.value })}
                                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                            </label>
                            <label className="space-y-1.5 text-sm font-semibold text-slate-700 sm:col-span-2 dark:text-slate-200">
                                <span>Password awal Owner (min. 12 karakter)</span>
                                <input
                                    required
                                    minLength={12}
                                    maxLength={256}
                                    type="password"
                                    autoComplete="new-password"
                                    placeholder="Minimal 12 karakter"
                                    value={form.ownerPassword}
                                    onChange={(event) => setForm({ ...form, ownerPassword: event.target.value })}
                                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                            </label>
                            <div className="sm:col-span-2">
                                <Button
                                    type="submit"
                                    disabled={creating}
                                    className="w-full"
                                    icon={<IconRenderer lib="hi" name="HiOutlinePlus" size={18} />}
                                >
                                    {creating ? 'Menyimpan…' : 'Daftarkan company'}
                                </Button>
                            </div>
                        </form>
                    </section>

                    {/* Registered Companies Table */}
                    <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm xl:col-span-7 dark:border-slate-800 dark:bg-slate-900/90">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                                    Company Terdaftar
                                </h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Total {companies.length} company terdaftar
                                </p>
                            </div>
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => void loadCompanies()}
                                icon={<IconRenderer lib="hi" name="HiOutlineRefresh" size={15} />}
                            >
                                Muat ulang
                            </Button>
                        </div>

                        {loading ? (
                            <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">Memuat company…</p>
                        ) : companies.length === 0 ? (
                            <p className="mt-6 rounded-2xl bg-slate-50 p-6 text-center text-sm text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                                Belum ada company. Daftarkan company pertama di formulir di samping.
                            </p>
                        ) : (
                            <div className="mt-5 overflow-x-auto">
                                <table className="w-full min-w-[620px] text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-slate-200/80 text-xs font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800">
                                            <th className="px-3 py-3">Company</th>
                                            <th className="px-3 py-3">Jenis Usaha</th>
                                            <th className="px-3 py-3">Status</th>
                                            <th className="px-3 py-3 text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                                        {companies.map((company) => (
                                            <tr key={company.id} className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                                                <td className="px-3 py-3.5">
                                                    <p className="font-bold text-slate-900 dark:text-white">{company.name}</p>
                                                    <span className="mt-1 inline-flex rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                                        {company.code}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                                                    {businessTypes.find(([value]) => value === company.businessType)?.[1] ?? company.businessType}
                                                </td>
                                                <td className="px-3 py-3.5">
                                                    <span
                                                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                                                            company.status === 'active'
                                                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                                                                : 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400'
                                                        }`}
                                                    >
                                                        <span className={`h-1.5 w-1.5 rounded-full ${company.status === 'active' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                                        {company.status === 'active' ? 'Aktif' : 'Nonaktif'}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-3.5 text-right">
                                                    <Button
                                                        size="sm"
                                                        variant={company.status === 'active' ? 'danger' : 'success'}
                                                        disabled={pendingCompanyId === company.id}
                                                        onClick={() => void changeStatus(company)}
                                                    >
                                                        {pendingCompanyId === company.id
                                                            ? 'Menyimpan…'
                                                            : company.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                                                    </Button>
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
