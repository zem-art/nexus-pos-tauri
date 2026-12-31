import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { IconRenderer } from '../../common/components/icons/IconRenderer';
import AppLayout from '../../layouts/AppLayout';
import { type CompanyFeature, useAuthStore } from '../../store/useAuthStore';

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

export default function CompanyFeaturesPage() {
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
        <AppLayout
            title="Fitur Company"
            subtitle="Preferensi modul tersimpan khusus untuk company ini"
            backTo="/settings"
        >
            <div className="space-y-6">
                <div className="flex items-start gap-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/80 p-4 text-sm text-indigo-900 dark:border-indigo-500/25 dark:bg-indigo-500/10 dark:text-indigo-200">
                    <IconRenderer lib="hi" name="HiOutlineSparkles" size={20} className="mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <p>
                        Menonaktifkan fitur tidak menghapus data. Feature flags menyimpan preferensi company; modul yang belum tersedia tidak ditampilkan sebagai fitur aktif.
                    </p>
                </div>

                {error && (
                    <div role="alert" className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                        <IconRenderer lib="hi" name="HiOutlineExclamationCircle" size={18} className="shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                {/* Business Type & Summary */}
                <section className="grid grid-cols-1 gap-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm lg:grid-cols-12 lg:items-center dark:border-slate-800 dark:bg-slate-900/90">
                    <div className="lg:col-span-7">
                        <label className="block space-y-2 text-sm font-bold text-slate-800 dark:text-white">
                            <span>Jenis Usaha</span>
                            <select
                                value={businessType}
                                disabled={changingBusinessType}
                                onChange={(event) => void handleBusinessTypeChange(event.target.value)}
                                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                            >
                                {businessTypes.map(([value, label]) => (
                                    <option key={value} value={value}>{label}</option>
                                ))}
                            </select>
                        </label>
                        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                            Jenis usaha dapat diubah tanpa menghapus data; pengaturan fitur yang sudah dipilih tetap dipertahankan.
                        </p>
                    </div>

                    <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-br from-indigo-50 to-blue-50 p-5 lg:col-span-5 dark:from-indigo-500/10 dark:to-blue-500/10">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-500/25">
                            <IconRenderer lib="hi" name="HiOutlineAdjustments" size={22} />
                        </div>
                        <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                                Ringkasan Modul
                            </p>
                            <p className="mt-0.5 text-xl font-black text-slate-900 dark:text-white">
                                {loading ? '…' : `${activeCount} / ${loadedFeatures.length} Aktif`}
                            </p>
                        </div>
                    </div>
                </section>

                {/* Feature Grid */}
                {loading ? (
                    <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400">
                        Memuat pengaturan fitur…
                    </div>
                ) : loadedFeatures.length === 0 ? (
                    <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400">
                        Belum ada pengaturan fitur untuk company ini.
                    </div>
                ) : (
                    <section className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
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
                                    className={`flex cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-all disabled:cursor-wait disabled:opacity-60 ${
                                        feature.enabled
                                            ? 'border-indigo-200 bg-white shadow-sm hover:border-indigo-300 dark:border-indigo-500/30 dark:bg-slate-900/90'
                                            : 'border-slate-200/80 bg-slate-50/70 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/40'
                                    }`}
                                >
                                    <div className="min-w-0">
                                        <span className="block truncate text-sm font-bold text-slate-900 dark:text-white">
                                            {featureLabels[feature.key] ?? feature.key}
                                        </span>
                                        <span className="mt-0.5 block truncate font-mono text-[11px] text-slate-400">
                                            {isPending ? 'Menyimpan…' : feature.key}
                                        </span>
                                    </div>
                                    <span
                                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                                            feature.enabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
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
        </AppLayout>
    );
}
