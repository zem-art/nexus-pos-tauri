import { useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { IconRenderer } from '../common/components/icons/IconRenderer';
import { name_apps, version_apps } from '../common/const';
import { useDateTime } from '../common/hooks/useDateTime';
import { useThemeStore } from '../store/themeStore';
import { useAuthStore } from '../store/useAuthStore';

interface AppLayoutProps {
    title: string;
    subtitle?: string;
    children: ReactNode;
}

const roleLabels: Record<string, string> = {
    owner: 'Owner',
    admin: 'Admin / Manajer',
    cashier: 'Kasir',
    warehouse: 'Gudang',
    super_admin: 'Super Admin',
};

export default function AppLayout({ title, subtitle, children }: AppLayoutProps) {
    const navigate = useNavigate();
    const location = useLocation();
    const { formattedTime } = useDateTime();
    const { isDark, toggleTheme } = useThemeStore();
    const session = useAuthStore((state) => state.session);
    const logout = useAuthStore((state) => state.logout);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    if (!session) return null;

    const isSuperAdmin = session.role === 'super_admin';

    const navItems = [
        {
            to: '/',
            label: 'Beranda',
            icon: 'HiOutlineHome',
            active: location.pathname === '/',
        },
        ...(isSuperAdmin
            ? [{
                to: '/super-admin',
                label: 'Kelola Company',
                icon: 'HiOutlineOfficeBuilding',
                active: location.pathname.startsWith('/super-admin'),
            }]
            : []),
        {
            to: '/settings',
            label: 'Pengaturan',
            icon: 'HiOutlineCog',
            active: location.pathname.startsWith('/settings'),
        },
    ];

    const handleLogout = async () => {
        try {
            await logout();
            await navigate('/login', { replace: true });
        } catch (error) {
            window.alert(`Sesi lokal dihapus, tetapi ada kesalahan saat logout: ${String(error)}`);
            await navigate('/login', { replace: true });
        }
    };

    const renderNavContent = (onNavigate?: () => void) => (
        <div className="flex h-full flex-col justify-between">
            <div>
                <div className="flex items-center gap-2.5 px-2 py-1">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
                        <IconRenderer lib="hi" name="HiOutlineSparkles" size={18} />
                    </div>
                    <div>
                        <p className="text-base font-black uppercase tracking-tight text-slate-900 dark:text-white">
                            {name_apps} <span className="text-blue-600 dark:text-blue-400">POS</span>
                        </p>
                        <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                            {version_apps}
                        </p>
                    </div>
                </div>

                <div className="mt-5 rounded-xl bg-slate-100/80 px-3.5 py-2.5 dark:bg-slate-800/60">
                    <p className="truncate text-xs font-bold text-slate-800 dark:text-white">
                        {session.company ? session.company.name : 'Super Admin Pusat'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {session.company ? session.company.code : 'Pengelola aplikasi'}
                    </p>
                </div>

                <nav aria-label="Navigasi utama" className="mt-5 space-y-1">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            onClick={onNavigate}
                            className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                                item.active
                                    ? 'bg-blue-600 text-white'
                                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                            }`}
                        >
                            <IconRenderer lib="hi" name={item.icon} size={18} />
                            <span>{item.label}</span>
                        </NavLink>
                    ))}
                </nav>
            </div>

            <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <div className="px-2">
                    <p className="truncate text-sm font-bold text-slate-800 dark:text-white">
                        {session.displayName}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {roleLabels[session.role] ?? session.role}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-slate-700 dark:bg-slate-800 dark:text-rose-400 dark:hover:bg-rose-500/10"
                >
                    <IconRenderer lib="hi" name="HiOutlineLogout" size={17} />
                    <span>Keluar</span>
                </button>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
            {/* Desktop Sidebar */}
            <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white p-5 lg:block dark:border-slate-800 dark:bg-slate-900">
                {renderNavContent()}
            </aside>

            {/* Mobile Drawer */}
            {mobileMenuOpen && (
                <div className="fixed inset-0 z-50 flex lg:hidden">
                    <div
                        className="fixed inset-0 bg-slate-900/50"
                        onClick={() => setMobileMenuOpen(false)}
                    />
                    <aside className="relative z-10 flex w-64 max-w-[80vw] flex-col bg-white p-5 shadow-xl dark:bg-slate-900">
                        <button
                            type="button"
                            aria-label="Tutup menu"
                            onClick={() => setMobileMenuOpen(false)}
                            className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                        >
                            <IconRenderer lib="hi" name="HiOutlineX" size={18} />
                        </button>
                        {renderNavContent(() => setMobileMenuOpen(false))}
                    </aside>
                </div>
            )}

            {/* Main Content */}
            <div className="flex min-h-screen flex-col lg:pl-64">
                <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 px-4 py-3.5 backdrop-blur sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900/90">
                    <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
                        <div className="flex min-w-0 items-center gap-3">
                            <button
                                type="button"
                                aria-label="Buka menu"
                                onClick={() => setMobileMenuOpen(true)}
                                className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                                <IconRenderer lib="hi" name="HiOutlineMenu" size={20} />
                            </button>
                            <div className="min-w-0">
                                <h1 className="truncate text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
                                    {title}
                                </h1>
                                {subtitle && (
                                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                        {subtitle}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5">
                            <span className="hidden font-mono text-sm font-semibold tabular-nums text-slate-600 sm:inline dark:text-slate-300">
                                {formattedTime}
                            </span>

                            <button
                                type="button"
                                onClick={toggleTheme}
                                title={isDark ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
                                aria-label={isDark ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
                                className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-400 dark:hover:bg-slate-700"
                            >
                                <IconRenderer
                                    lib="hi"
                                    name={isDark ? 'HiOutlineSun' : 'HiOutlineMoon'}
                                    size={18}
                                    className={isDark ? 'text-amber-400' : 'text-blue-600'}
                                />
                            </button>
                        </div>
                    </div>
                </header>

                <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
                    {children}
                </main>
            </div>
        </div>
    );
}
