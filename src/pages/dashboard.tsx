import { useNavigate } from 'react-router-dom';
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

    const stats = [
        {
            label: 'Peran Akun',
            value: roleLabels[session.role],
            icon: 'HiOutlineBadgeCheck',
            color: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400',
        },
        {
            label: 'Company',
            value: session.company?.name ?? 'Pengelola aplikasi',
            icon: 'HiOutlineOfficeBuilding',
            color: 'bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400',
        },
        {
            label: 'Jenis Usaha',
            value: session.company ? businessLabels[session.company.businessType] ?? session.company.businessType : 'Lintas company',
            icon: 'HiOutlineShoppingBag',
            color: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
        },
        {
            label: 'Kode Company',
            value: session.company?.code ?? '—',
            icon: 'HiOutlineKey',
            color: 'bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
        },
        {
            label: 'Fitur Aktif',
            value: isSuperAdmin ? '—' : `${activeFeatures} fitur aktif`,
            icon: 'HiOutlineAdjustments',
            color: 'bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400',
        },
        {
            label: 'Masa Sesi Berakhir',
            value: new Date(session.expiresAt * 1000).toLocaleTimeString('id-ID'),
            icon: 'HiOutlineClock',
            color: 'bg-cyan-100 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-400',
        },
    ];

    const quickActions = [
        ...(isSuperAdmin
            ? [
                {
                    title: 'Kelola Company',
                    desc: 'Daftarkan company baru, buat akun Owner, dan atur status aktif.',
                    icon: 'HiOutlineOfficeBuilding',
                    to: '/super-admin',
                    accent: 'from-indigo-600 to-blue-600 text-white shadow-indigo-500/25',
                    primary: true,
                },
            ]
            : []),
        ...(session.role === 'owner'
            ? [
                {
                    title: 'Atur Fitur Usaha',
                    desc: 'Aktifkan atau nonaktifkan modul sesuai jenis usaha Anda.',
                    icon: 'HiOutlineAdjustments',
                    to: '/settings/features',
                    accent: 'from-indigo-600 to-blue-600 text-white shadow-indigo-500/25',
                    primary: true,
                },
            ]
            : []),
        ...(['owner', 'admin'].includes(session.role)
            ? [
                {
                    title: 'Kelola Pengguna',
                    desc: 'Buat akun Kasir, Gudang, atau Admin dan atur statusnya.',
                    icon: 'HiOutlineUsers',
                    to: '/settings/users',
                    accent: 'from-emerald-500 to-teal-600 text-white shadow-emerald-500/20',
                    primary: false,
                },
                {
                    title: 'Log Aktivitas',
                    desc: 'Pantau riwayat login dan perubahan penting di company.',
                    icon: 'HiOutlineClipboardList',
                    to: '/settings/activity',
                    accent: 'from-amber-500 to-orange-500 text-white shadow-amber-500/20',
                    primary: false,
                },
            ]
            : []),
        {
            title: 'Pengaturan Akun',
            desc: 'Lihat detail profil, ganti tema terang/gelap, atau ubah password.',
            icon: 'HiOutlineCog',
            to: '/settings',
            accent: 'from-slate-700 to-slate-800 text-white shadow-slate-500/20',
            primary: false,
        },
    ];

    return (
        <AppLayout
            title="Ringkasan Akun"
            subtitle={isSuperAdmin ? 'Panel kendali pengelola pusat' : 'Informasi sesi dan akses cepat modul'}
        >
            <div className="space-y-6">
                {/* Hero Banner */}
                <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 p-6 text-white shadow-xl shadow-indigo-500/20 sm:p-8">
                    <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/15 blur-2xl" />
                    <div className="pointer-events-none absolute -bottom-16 right-24 h-40 w-40 rounded-full bg-cyan-300/20 blur-2xl" />
                    <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wider backdrop-blur-sm">
                                <IconRenderer lib="hi" name="HiOutlineShieldCheck" size={14} />
                                <span>{roleLabels[session.role]}</span>
                            </span>
                            <h2 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">
                                Halo, {session.displayName}
                            </h2>
                            <p className="mt-1.5 max-w-2xl text-sm text-blue-50/90 sm:text-base">
                                {isSuperAdmin
                                    ? 'Kelola pendaftaran, aktivasi, dan pengawasan seluruh company dari satu tempat.'
                                    : 'Akun dan hak akses Anda sudah diverifikasi oleh server. Pilih menu di bawah untuk mulai.'}
                            </p>
                        </div>
                    </div>
                </section>

                {/* Stats Grid */}
                <section aria-label="Informasi sesi">
                    <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {stats.map((stat) => (
                            <div
                                key={stat.label}
                                className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-indigo-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-indigo-500/30"
                            >
                                <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${stat.color}`}>
                                    <IconRenderer lib="hi" name={stat.icon} size={22} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <dt className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                                        {stat.label}
                                    </dt>
                                    <dd className="mt-1 truncate text-base font-extrabold text-slate-900 dark:text-white">
                                        {stat.value}
                                    </dd>
                                </div>
                            </div>
                        ))}
                    </dl>
                </section>

                {/* Quick Actions */}
                <section>
                    <h3 className="mb-3 text-sm font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Aksi Cepat
                    </h3>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {quickActions.map((action) => (
                            <button
                                key={action.to}
                                type="button"
                                onClick={() => void navigate(action.to)}
                                className="group flex cursor-pointer items-start gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-indigo-500/40"
                            >
                                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br shadow-md transition-transform group-hover:scale-105 ${action.accent}`}>
                                    <IconRenderer lib="hi" name={action.icon} size={20} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-bold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                                            {action.title}
                                        </span>
                                        <IconRenderer
                                            lib="hi"
                                            name="HiOutlineArrowRight"
                                            size={16}
                                            className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-indigo-500"
                                        />
                                    </div>
                                    <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                                        {action.desc}
                                    </p>
                                </div>
                            </button>
                        ))}
                    </div>
                </section>

                {/* Status Notice */}
                <div className="flex items-center gap-3 rounded-2xl border border-indigo-200/70 bg-indigo-50/70 px-5 py-4 text-sm text-indigo-800 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-indigo-200">
                    <IconRenderer lib="hi" name="HiOutlineSparkles" size={19} className="shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <span>Modul transaksi kasir dan inventori belum tersedia pada versi ini dan akan hadir pada tahap berikutnya.</span>
                </div>
            </div>
        </AppLayout>
    );
}
