import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { IconRenderer } from '../common/components/icons/IconRenderer';
import { name_apps, version_apps } from '../common/const';
import { useDateTime } from '../common/hooks/useDateTime';
import { useThemeStore } from '../store/themeStore';
import { useAuthStore } from '../store/useAuthStore';

interface AppLayoutProps {
    title: string;
    subtitle?: string;
    backTo?: string;
    actions?: ReactNode;
    children: ReactNode;
}

interface NavItem {
    to: string;
    label: string;
    icon: string;
    visible: boolean;
    end?: boolean;
}

const roleLabels: Record<string, string> = {
    owner: 'Owner',
    admin: 'Admin / Manajer',
    cashier: 'Kasir',
    warehouse: 'Gudang',
    super_admin: 'Super Admin',
};

export default function AppLayout({
    title,
    subtitle,
    backTo,
    actions,
    children,
}: AppLayoutProps) {
    const navigate = useNavigate();
    const { formattedTime } = useDateTime();
    const { isDark, toggleTheme } = useThemeStore();
    const session = useAuthStore((state) => state.session);
    const logout = useAuthStore((state) => state.logout);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    if (!session) return null;

    const isSuperAdmin = session.role === 'super_admin';
    const isOwner = session.role === 'owner';
    const isOwnerOrAdmin = session.role === 'owner' || session.role === 'admin';

    const navItems: NavItem[] = [
        { to: '/', label: 'Ringkasan', icon: 'HiOutlineHome', visible: true, end: true },
        { to: '/super-admin', label: 'Kelola Company', icon: 'HiOutlineOfficeBuilding', visible: isSuperAdmin },
        { to: '/settings/features', label: 'Fitur Usaha', icon: 'HiOutlineAdjustments', visible: isOwner },
        { to: '/settings/users', label: 'Akun Pengguna', icon: 'HiOutlineUsers', visible: isOwnerOrAdmin },
        { to: '/settings/activity', label: 'Log Aktivitas', icon: 'HiOutlineClipboardList', visible: isOwnerOrAdmin },
        { to: '/settings', label: 'Pengaturan', icon: 'HiOutlineCog', visible: true, end: true },
    ].filter((item) => item.visible);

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
                {/* Brand */}
                <div className="flex items-center justify-between px-3 py-2">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 text-white shadow-lg shadow-indigo-500/30">
                            <IconRenderer lib="hi" name="HiOutlineSparkles" size={20} />
                        </div>
                        <div>
                            <p className="text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">
                                {name_apps} <span className="text-indigo-600 dark:text-indigo-400">POS</span>
                            </p>
                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                                {version_apps}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Company / Workspace Pill */}
                <div className="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50/90 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                        {isSuperAdmin ? 'Mode Pengelola' : 'Company Aktif'}
                    </p>
                    <p className="mt-1 truncate text-sm font-bold text-slate-800 dark:text-white">
                        {session.company ? session.company.name : 'Super Admin Pusat'}
                    </p>
                    {session.company && (
                        <span className="mt-1.5 inline-flex items-center rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                            {session.company.code}
                        </span>
                    )}
                </div>

                {/* Navigation Links */}
                <nav aria-label="Navigasi utama" className="mt-6 space-y-1.5">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            onClick={onNavigate}
                            className={({ isActive }) =>
                                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-150 ${
                                    isActive
                                        ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-500/25'
                                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
                                }`
                            }
                        >
                            <IconRenderer lib="hi" name={item.icon} size={19} />
                            <span>{item.label}</span>
                        </NavLink>
                    ))}
                </nav>
            </div>

            {/* Bottom User & Logout */}
            <div className="space-y-3 border-t border-slate-200/80 pt-4 dark:border-slate-800">
                <div className="flex items-center gap-3 rounded-xl px-2 py-1.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-500 text-sm font-bold text-white shadow">
                        {session.displayName.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-slate-800 dark:text-white">
                            {session.displayName}
                        </p>
                        <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                            {roleLabels[session.role] ?? session.role}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20"
                >
                    <IconRenderer lib="hi" name="HiOutlineLogout" size={18} />
                    <span>Keluar</span>
                </button>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/40 text-slate-900 transition-colors duration-200 dark:from-slate-950 dark:via-slate-950 dark:to-indigo-950/20 dark:text-slate-100">
            {/* Desktop Sidebar */}
            <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-slate-200/80 bg-white/90 p-5 backdrop-blur-xl lg:block dark:border-slate-800/80 dark:bg-slate-900/85">
                {renderNavContent()}
            </aside>

            {/* Mobile Drawer */}
            {mobileMenuOpen && (
                <div className="fixed inset-0 z-50 flex lg:hidden">
                    <div
                        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
                        onClick={() => setMobileMenuOpen(false)}
                    />
                    <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white p-5 shadow-2xl dark:bg-slate-900">
                        <button
                            type="button"
                            aria-label="Tutup menu"
                            onClick={() => setMobileMenuOpen(false)}
                            className="absolute right-4 top-5 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                        >
                            <IconRenderer lib="hi" name="HiOutlineX" size={20} />
                        </button>
                        {renderNavContent(() => setMobileMenuOpen(false))}
                    </aside>
                </div>
            )}

            {/* Main Content Area */}
            <div className="flex min-h-screen flex-col lg:pl-72">
                {/* Top Bar */}
                <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/80 px-4 py-3.5 backdrop-blur-xl sm:px-6 lg:px-8 dark:border-slate-800/80 dark:bg-slate-900/75">
                    <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
                        <div className="flex min-w-0 items-center gap-3">
                            <button
                                type="button"
                                aria-label="Buka menu"
                                onClick={() => setMobileMenuOpen(true)}
                                className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-700 shadow-sm hover:bg-slate-50 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                                <IconRenderer lib="hi" name="HiOutlineMenu" size={20} />
                            </button>
                            {backTo && (
                                <button
                                    type="button"
                                    onClick={() => void navigate(backTo)}
                                    aria-label="Kembali"
                                    className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:text-indigo-400"
                                >
                                    <IconRenderer lib="hi" name="HiOutlineArrowLeft" size={18} />
                                </button>
                            )}
                            <div className="min-w-0">
                                <h1 className="truncate text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl dark:text-white">
                                    {title}
                                </h1>
                                {subtitle && (
                                    <p className="truncate text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                                        {subtitle}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5 sm:gap-4">
                            {actions}

                            {/* Real-time Clock */}
                            <div className="hidden items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2 sm:flex dark:border-slate-800 dark:bg-slate-800/70">
                                <IconRenderer lib="hi" name="HiOutlineClock" size={16} className="text-indigo-500" />
                                <span className="font-mono text-sm font-bold tabular-nums text-slate-800 dark:text-slate-100">
                                    {formattedTime}
                                </span>
                            </div>

                            {/* Theme Toggle */}
                            <button
                                type="button"
                                onClick={toggleTheme}
                                title={isDark ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
                                aria-label={isDark ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
                                className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-400 dark:hover:border-indigo-500/50 dark:hover:bg-slate-700"
                            >
                                <IconRenderer
                                    lib="hi"
                                    name={isDark ? 'HiOutlineSun' : 'HiOutlineMoon'}
                                    size={19}
                                    className={isDark ? 'text-amber-400' : 'text-indigo-600'}
                                />
                            </button>

                            {/* Quick Profile Pill on Mobile/Tablet */}
                            <button
                                type="button"
                                onClick={() => void navigate('/settings')}
                                className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5 pr-3 shadow-sm transition hover:border-indigo-300 lg:hidden dark:border-slate-700 dark:bg-slate-800"
                            >
                                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-tr from-indigo-600 to-blue-500 text-xs font-bold text-white">
                                    {session.displayName.slice(0, 1).toUpperCase()}
                                </div>
                                <span className="hidden text-xs font-bold text-slate-700 sm:inline dark:text-slate-200">
                                    {session.displayName}
                                </span>
                            </button>
                        </div>
                    </div>
                </header>

                {/* Page Body */}
                <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
                    {children}
                </main>
            </div>
        </div>
    );
}
