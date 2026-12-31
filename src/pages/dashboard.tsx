import { useNavigate } from 'react-router-dom';
import { Button } from '../common/components/button/Button';
import { IconRenderer } from '../common/components/icons/IconRenderer';
import AppLayout from '../layouts/AppLayout';
import { useAuthStore } from '../store/useAuthStore';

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
    const navigate = useNavigate();
    const session = useAuthStore((state) => state.session);
    if (!session) return null;

    const activeFeatures = Object.values(session.features).filter(Boolean).length;
    const isSuperAdmin = session.role === 'super_admin';

    const infoItems = [
        ['Peran', roleLabels[session.role]],
        ['Company', session.company?.name ?? 'Pengelola aplikasi'],
        ['Jenis Usaha', session.company ? businessLabels[session.company.businessType] ?? session.company.businessType : 'Lintas company'],
        ['Kode Company', session.company?.code ?? '—'],
        ['Fitur Aktif', isSuperAdmin ? '—' : `${activeFeatures} fitur`],
        ['Masa Sesi', new Date(session.expiresAt * 1000).toLocaleTimeString('id-ID')],
    ];

    return (
        <AppLayout
            title="Beranda"
            subtitle={isSuperAdmin ? 'Ringkasan pengelola aplikasi' : 'Ringkasan akun dan status sesi'}
        >
            <div className="space-y-6">
                <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                                {roleLabels[session.role]}
                            </span>
                            <h2 className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">
                                Halo, {session.displayName}
                            </h2>
                            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                {isSuperAdmin
                                    ? 'Kelola pendaftaran dan status aktif company dari menu Kelola Company.'
                                    : 'Sesi Anda aktif dan terverifikasi oleh server.'}
                            </p>
                        </div>

                        <Button
                            onClick={() => void navigate(isSuperAdmin ? '/super-admin' : '/settings')}
                            icon={<IconRenderer lib="hi" name={isSuperAdmin ? 'HiOutlineOfficeBuilding' : 'HiOutlineCog'} size={17} />}
                        >
                            {isSuperAdmin ? 'Kelola Company' : 'Buka Pengaturan'}
                        </Button>
                    </div>

                    <dl className="mt-6 grid grid-cols-1 gap-3 border-t border-slate-100 pt-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 dark:border-slate-800">
                        {infoItems.map(([label, value]) => (
                            <div key={label} className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
                                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                    {label}
                                </dt>
                                <dd className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">
                                    {value}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </section>

                <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                    Modul transaksi kasir dan inventori belum tersedia pada versi ini.
                </p>
            </div>
        </AppLayout>
    );
}
