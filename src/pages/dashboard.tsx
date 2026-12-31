import { useNavigate } from 'react-router-dom';
import Header from '../common/components/header';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/themeStore';

const roleLabels = {
    owner: 'Owner',
    admin: 'Admin / Manajer',
    cashier: 'Kasir',
    warehouse: 'Gudang',
    super_admin: 'Super Admin',
} as const;

const businessLabels: Record<string, string> = {
    retail: 'Retail umum',
    fashion: 'Fashion',
    food_beverage: 'F&B',
    electronics: 'Elektronik dan HP',
    building_automotive: 'Bangunan, sparepart, dan bengkel',
    pharmacy: 'Apotek / toko obat',
    services: 'Jasa',
    other: 'Lainnya',
};

export default function Dashboard() {
    const { isDark } = useThemeStore();
    const navigate = useNavigate();
    const session = useAuthStore((state) => state.session);
    if (!session) return null;

    const activeFeatures = Object.values(session.features).filter(Boolean).length;
    const isSuperAdmin = session.role === 'super_admin';

    return (
        <main className={`min-h-screen p-6 transition-colors md:p-10 ${isDark ? 'bg-[#0f172a]' : 'bg-slate-50'}`}>
            <Header />
            <section className="mx-auto w-full max-w-6xl">
                <div className={`rounded-3xl border p-8 shadow-xl md:p-10 ${isDark ? 'border-slate-700 bg-slate-800/70' : 'border-slate-200 bg-white'}`}>
                    <p className="text-sm font-bold uppercase tracking-widest text-blue-600">Ringkasan akun</p>
                    <h2 className={`mt-3 text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        Halo, {session.displayName}
                    </h2>
                    <p className="mt-2 text-slate-500">
                        {isSuperAdmin
                            ? 'Kelola pendaftaran dan status company.'
                            : 'Akun dan hak akses Anda sudah diverifikasi oleh server.'}
                    </p>

                    <dl className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {[
                            ['Peran', roleLabels[session.role]],
                            ['Company', session.company?.name ?? 'Pengelola aplikasi'],
                            ['Jenis usaha', session.company ? businessLabels[session.company.businessType] : 'Lintas company'],
                            ['Kode company', session.company?.code ?? '—'],
                            ['Fitur aktif', isSuperAdmin ? '—' : `${activeFeatures} fitur`],
                            ['Masa sesi', new Date(session.expiresAt * 1000).toLocaleTimeString('id-ID')],
                        ].map(([label, value]) => (
                            <div key={label} className={`rounded-2xl p-5 ${isDark ? 'bg-slate-900/70' : 'bg-slate-50'}`}>
                                <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</dt>
                                <dd className={`mt-2 font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{value}</dd>
                            </div>
                        ))}
                    </dl>

                    <div className="mt-8 flex flex-wrap gap-3">
                        {isSuperAdmin && (
                            <button
                                onClick={() => navigate('/super-admin')}
                                className="rounded-xl bg-blue-600 px-5 py-3 font-bold text-white hover:bg-blue-700"
                            >
                                Kelola company
                            </button>
                        )}
                        {session.role === 'owner' && (
                            <button
                                onClick={() => navigate('/settings/features')}
                                className="rounded-xl bg-blue-600 px-5 py-3 font-bold text-white hover:bg-blue-700"
                            >
                                Atur fitur usaha
                            </button>
                        )}
                        {['owner', 'admin'].includes(session.role) && (
                            <button
                                onClick={() => navigate('/settings/users')}
                                className={`rounded-xl px-5 py-3 font-bold ${isDark ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-700'}`}
                            >
                                Kelola pengguna
                            </button>
                        )}
                        <button
                            onClick={() => navigate('/settings')}
                            className={`rounded-xl px-5 py-3 font-bold ${isDark ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-700'}`}
                        >
                            Pengaturan akun
                        </button>
                    </div>
                </div>
                <p className="mt-6 text-center text-sm text-slate-500">
                    Modul transaksi dan inventori belum tersedia pada versi ini.
                </p>
            </section>
        </main>
    );
}
