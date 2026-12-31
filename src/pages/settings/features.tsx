import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { invoke } from '@tauri-apps/api/core';
import { IconRenderer } from '../../common/components/icons/IconRenderer';
import { type CompanyFeature, useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/themeStore';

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
    const navigate = useNavigate();
    const { isDark } = useThemeStore();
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

    return (
        <main className={`min-h-screen p-6 md:p-10 ${isDark ? 'bg-[#0f172a]' : 'bg-slate-50'}`}>
            <div className="mx-auto max-w-5xl">
                <header className="mb-8 flex items-center gap-4">
                    <button
                        onClick={() => navigate('/settings')}
                        aria-label="Kembali ke pengaturan"
                        className={`rounded-xl p-3 ${isDark ? 'bg-slate-800 text-white' : 'bg-white text-slate-800 shadow'}`}
                    >
                        <IconRenderer lib="hi" name="HiOutlineArrowLeft" />
                    </button>
                    <div>
                        <h1 className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Fitur company</h1>
                        <p className="text-sm text-slate-500">Preferensi tersimpan untuk company ini saja.</p>
                    </div>
                </header>

                <p className={`mb-6 rounded-xl border p-4 text-sm ${isDark ? 'border-blue-900 bg-blue-950/40 text-blue-100' : 'border-blue-200 bg-blue-50 text-blue-900'}`}>
                    Menonaktifkan fitur tidak menghapus data. Feature flags menyimpan preferensi company; modul yang belum tersedia tidak ditampilkan sebagai fitur aktif.
                </p>

                {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
                <section className={`mb-5 rounded-2xl border p-5 ${isDark ? 'border-slate-700 bg-slate-800/70' : 'border-slate-200 bg-white'}`}>
                    <label className={`block max-w-lg space-y-2 font-semibold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                        Jenis usaha
                        <select
                            value={businessType}
                            disabled={changingBusinessType}
                            onChange={(event) => void handleBusinessTypeChange(event.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        >
                            {businessTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                    </label>
                    <p className="mt-2 text-xs text-slate-500">Jenis usaha dapat diubah tanpa menghapus data; pengaturan fitur yang sudah dipilih tetap dipertahankan.</p>
                </section>
                {loading ? (
                    <p className={isDark ? 'text-slate-300' : 'text-slate-600'}>Memuat pengaturan fitur…</p>
                ) : loadedFeatures.length === 0 ? (
                    <p className={isDark ? 'text-slate-300' : 'text-slate-600'}>Belum ada pengaturan fitur untuk company ini.</p>
                ) : (
                    <section className={`divide-y rounded-2xl border ${isDark ? 'divide-slate-700 border-slate-700 bg-slate-800/70' : 'divide-slate-100 border-slate-200 bg-white'}`}>
                        {loadedFeatures.map((feature) => (
                            <label key={feature.key} className="flex cursor-pointer items-center justify-between gap-4 p-4 sm:p-5">
                                <span>
                                    <span className={`block font-semibold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                                        {featureLabels[feature.key] ?? feature.key}
                                    </span>
                                    <span className="mt-1 block text-xs text-slate-500">{feature.key}</span>
                                </span>
                                <input
                                    type="checkbox"
                                    checked={feature.enabled}
                                    disabled={pendingKey !== null}
                                    onChange={() => void handleChange(feature)}
                                    className="h-5 w-5 accent-blue-600"
                                />
                            </label>
                        ))}
                    </section>
                )}
            </div>
        </main>
    );
}
