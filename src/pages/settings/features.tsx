import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { IconRenderer } from '../../common/components/icons/IconRenderer';
import { type CompanyFeature, useAuthStore } from '../../store/useAuthStore';
import SettingsPage from '../settings';

const featureLabels: Record<string, string> = {
    pos: 'Kasir / penjualan',
    catalog: 'Katalog produk',
    inventory: 'Persediaan',
    purchases: 'Pembelian',
    customers: 'Pelanggan',
    suppliers: 'Supplier',
    expenses: 'Pengeluaran',
    reports: 'Laporan',
    shifts: 'Shift kasir',
    taxes: 'Pajak',
    discounts: 'Diskon',
    loyalty: 'Poin pelanggan',
    receivables: 'Piutang',
    retail_units: 'Multi-satuan retail',
    wholesale_pricing: 'Harga grosir bertingkat',
    expiry_tracking: 'Tanggal kedaluwarsa',
    batch_tracking: 'Nomor batch',
    fefo: 'FEFO (kedaluwarsa terdekat keluar dulu)',
    fashion_variants: 'Varian ukuran dan warna',
    exchanges: 'Tukar barang',
    food_tables: 'Meja dan dine-in',
    kitchen_orders: 'Pesanan dapur',
    toppings: 'Topping dan pilihan tambahan',
    recipes: 'Resep dan pemakaian bahan',
    serial_tracking: 'Nomor seri / IMEI',
    warranty: 'Garansi',
    decimal_quantities: 'Kuantitas desimal',
    service_charges: 'Biaya jasa',
    service_orders: 'Status pengerjaan jasa',
    commissions: 'Komisi petugas',
    advances: 'Uang muka',
};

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

export function CompanyFeaturesPanel() {
    const updateFeature = useAuthStore((state) => state.updateFeature);
    const businessType = useAuthStore((state) => state.session?.company?.businessType ?? 'other');
    const updateBusinessType = useAuthStore((state) => state.updateBusinessType);
    const [loading, setLoading] = useState(true);
    const [pendingKey, setPendingKey] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loadedFeatures, setLoadedFeatures] = useState<CompanyFeature[]>([]);
    const [changingBusinessType, setChangingBusinessType] = useState(false);

    useEffect(() => {
        let active = true;
        invoke<CompanyFeature[]>('list_company_features')
            .then((result) => {
                if (active) setLoadedFeatures(result);
            })
            .catch((loadError: unknown) => {
                if (active) setError(String(loadError));
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => { active = false; };
    }, []);

    const handleChange = async (feature: CompanyFeature) => {
        setError(null);
        setPendingKey(feature.key);
        try {
            await updateFeature(feature.key, !feature.enabled);
            setLoadedFeatures((current) => current.map((item) => (
                item.key === feature.key ? { ...item, enabled: !feature.enabled } : item
            )));
        } catch (updateError) {
            setError(String(updateError));
        } finally {
            setPendingKey(null);
        }
    };

    const handleBusinessTypeChange = async (nextType: string) => {
        setError(null);
        setChangingBusinessType(true);
        try {
            await updateBusinessType(nextType);
        } catch (updateError) {
            setError(String(updateError));
        } finally {
            setChangingBusinessType(false);
        }
    };

    const activeCount = loadedFeatures.filter((feature) => feature.enabled).length;

    return (
        <div className="space-y-5">
            {error && (
                <div role="alert" className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                    <IconRenderer lib="hi" name="HiOutlineExclamationCircle" size={18} className="shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-end dark:border-slate-800 dark:bg-slate-900">
                <label className="flex flex-1 flex-col gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    <span>Jenis Usaha</span>
                    <select
                        value={businessType}
                        disabled={changingBusinessType}
                        onChange={(event) => void handleBusinessTypeChange(event.target.value)}
                        className="w-full max-w-md rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                        {businessTypes.map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                        ))}
                    </select>
                    <p className="text-xs font-normal text-slate-500 dark:text-slate-400">
                        Mengubah jenis usaha atau menonaktifkan fitur tidak menghapus data.
                    </p>
                </label>

                <div className="shrink-0 rounded-xl bg-blue-50 px-4 py-2.5 text-right dark:bg-blue-500/10">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                        Modul Aktif
                    </p>
                    <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                        {loading ? '…' : `${activeCount} / ${loadedFeatures.length}`}
                    </p>
                </div>
            </section>

            {loading ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                    Memuat pengaturan fitur…
                </div>
            ) : loadedFeatures.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                    Belum ada pengaturan fitur untuk company ini.
                </div>
            ) : (
                <section className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {loadedFeatures.map((feature) => {
                        const isPending = pendingKey === feature.key;
                        return (
                            <button
                                key={feature.key}
                                type="button"
                                role="switch"
                                aria-checked={feature.enabled}
                                disabled={pendingKey !== null}
                                onClick={() => void handleChange(feature)}
                                className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-4 text-left transition disabled:cursor-wait disabled:opacity-60 ${
                                    feature.enabled
                                        ? 'border-blue-200 bg-white dark:border-blue-500/30 dark:bg-slate-900'
                                        : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/50'
                                }`}
                            >
                                <div className="min-w-0">
                                    <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                                        {featureLabels[feature.key] ?? feature.key}
                                    </span>
                                    <span className="mt-0.5 block truncate font-mono text-[11px] text-slate-400">
                                        {isPending ? 'Menyimpan…' : feature.key}
                                    </span>
                                </div>
                                <span
                                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                                        feature.enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                                    }`}
                                >
                                    <span
                                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                                            feature.enabled ? 'translate-x-6' : 'translate-x-1'
                                        }`}
                                    />
                                </span>
                            </button>
                        );
                    })}
                </section>
            )}
        </div>
    );
}

export default function CompanyFeaturesPage() {
    return <SettingsPage initialTab="features" />;
}
