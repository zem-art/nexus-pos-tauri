import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../common/components/button/Button';
import { IconRenderer } from '../../common/components/icons/IconRenderer';
import { name_apps, version_apps } from '../../common/const';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/useAuthStore';

export default function LoginPage() {
    const navigate = useNavigate();
    const { isDark, toggleTheme } = useThemeStore();
    const loginCompany = useAuthStore((state) => state.loginCompany);
    const loginSuperAdmin = useAuthStore((state) => state.loginSuperAdmin);
    const [mode, setMode] = useState<'company' | 'super_admin'>('company');
    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [form, setForm] = useState({ companyCode: '', username: '', password: '' });

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);
        if (
            !form.username.trim()
            || !form.password
            || (mode === 'company' && !form.companyCode.trim())
        ) {
            setError('Lengkapi kode company, username, dan password.');
            return;
        }

        setSubmitting(true);
        try {
            const session = mode === 'company'
                ? await loginCompany(form.companyCode, form.username, form.password)
                : await loginSuperAdmin(form.username, form.password);
            await navigate(session.role === 'super_admin' ? '/super-admin' : '/', { replace: true });
        } catch (loginError) {
            setError(String(loginError));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <main className="relative flex min-h-screen w-full overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-100/50 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/40">
            {/* Theme Switcher */}
            <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
                title={isDark ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
                className="fixed right-5 top-5 z-30 inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-200/80 bg-white/90 p-2.5 text-slate-700 shadow-lg backdrop-blur-md transition hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800/90 dark:text-amber-400"
            >
                <IconRenderer
                    lib="hi"
                    name={isDark ? 'HiOutlineSun' : 'HiOutlineMoon'}
                    size={20}
                    className={isDark ? 'text-amber-400' : 'text-indigo-600'}
                />
            </button>

            <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-center gap-8 p-5 sm:p-8 lg:grid-cols-12 lg:gap-12 lg:p-12">
                {/* Left Hero Panel (Visible on lg+ wide screens) */}
                <section className="relative hidden flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 p-10 text-white shadow-2xl shadow-indigo-500/25 lg:col-span-6 lg:flex lg:min-h-[600px] xl:col-span-7 xl:p-12">
                    <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/15 blur-3xl" />
                    <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-cyan-300/20 blur-3xl" />

                    <div className="relative z-10">
                        <div className="inline-flex items-center gap-2.5 rounded-full bg-white/15 px-4 py-1.5 text-xs font-bold uppercase tracking-widest backdrop-blur-md">
                            <IconRenderer lib="hi" name="HiOutlineSparkles" size={16} />
                            <span>Sistem Point of Sale Modern</span>
                        </div>
                        <h1 className="mt-8 text-4xl font-black uppercase tracking-tight xl:text-5xl">
                            {name_apps} <span className="text-cyan-200">POS</span>
                        </h1>
                        <p className="mt-4 max-w-lg text-base leading-relaxed text-blue-50/90">
                            Kelola operasional toko, hak akses tim, dan konfigurasi bisnis dalam satu platform desktop yang cepat, aman, dan terstruktur.
                        </p>
                    </div>

                    <div className="relative z-10 mt-10 grid gap-4 sm:grid-cols-2">
                        {[
                            {
                                icon: 'HiOutlineShieldCheck',
                                title: 'Isolasi Multi-Company',
                                desc: 'Data setiap company terpisah aman dengan kontrol akses berbasis peran.',
                            },
                            {
                                icon: 'HiOutlineAdjustments',
                                title: 'Fitur Fleksibel',
                                desc: 'Sesuaikan modul operasional mengikuti jenis usaha Anda tanpa kehilangan data.',
                            },
                        ].map((item) => (
                            <div
                                key={item.title}
                                className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-md"
                            >
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 text-white">
                                    <IconRenderer lib="hi" name={item.icon} size={20} />
                                </div>
                                <h2 className="mt-3 text-sm font-bold text-white">{item.title}</h2>
                                <p className="mt-1 text-xs leading-relaxed text-blue-100/85">{item.desc}</p>
                            </div>
                        ))}
                    </div>

                    <p className="relative z-10 mt-8 text-xs font-semibold uppercase tracking-widest text-blue-100/75">
                        Versi {version_apps} · Desktop Tauri
                    </p>
                </section>

                {/* Right Login Card */}
                <section className="mx-auto w-full max-w-md lg:col-span-6 xl:col-span-5">
                    {/* Compact Brand Header for < lg screens */}
                    <header className="mb-7 text-center lg:hidden">
                        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-500 text-white shadow-lg shadow-indigo-500/30">
                            <IconRenderer lib="hi" name="HiOutlineSparkles" size={24} />
                        </div>
                        <h1 className="text-4xl font-black uppercase tracking-tight text-slate-900 dark:text-white">
                            {name_apps}<span className="text-indigo-600 dark:text-indigo-400">.</span>
                        </h1>
                        <p className="mt-1 text-xs font-bold uppercase tracking-[0.25em] text-slate-500 dark:text-slate-400">
                            POS {version_apps}
                        </p>
                    </header>

                    <div className="rounded-3xl border border-slate-200/80 bg-white/95 p-7 shadow-2xl shadow-slate-200/60 backdrop-blur-xl sm:p-9 dark:border-slate-800 dark:bg-slate-900/90 dark:shadow-black/40">
                        <div>
                            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                                Masuk ke Akun
                            </h2>
                            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                                {mode === 'company'
                                    ? 'Gunakan kode company dan kredensial akun Anda.'
                                    : 'Masuk sebagai pengelola pusat aplikasi.'}
                            </p>
                        </div>

                        {/* Mode Switcher */}
                        <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-800">
                            <button
                                type="button"
                                aria-pressed={mode === 'company'}
                                onClick={() => { setMode('company'); setError(null); }}
                                className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold transition-all ${
                                    mode === 'company'
                                        ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-700 dark:text-white'
                                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                                }`}
                            >
                                <IconRenderer lib="hi" name="HiOutlineShoppingBag" size={17} />
                                <span>Company</span>
                            </button>
                            <button
                                type="button"
                                aria-pressed={mode === 'super_admin'}
                                onClick={() => { setMode('super_admin'); setError(null); }}
                                className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold transition-all ${
                                    mode === 'super_admin'
                                        ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-700 dark:text-white'
                                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                                }`}
                            >
                                <IconRenderer lib="hi" name="HiOutlineShieldCheck" size={17} />
                                <span>Super Admin</span>
                            </button>
                        </div>

                        {error && (
                            <div
                                role="alert"
                                className="mt-5 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                            >
                                <IconRenderer lib="hi" name="HiOutlineExclamationCircle" size={20} className="mt-0.5 shrink-0" />
                                <span className="break-words">{error}</span>
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                            {mode === 'company' && (
                                <label className="block space-y-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                    <span>Kode company</span>
                                    <input
                                        autoComplete="organization"
                                        placeholder="Contoh: TOKO-01"
                                        value={form.companyCode}
                                        onChange={(event) => setForm({ ...form, companyCode: event.target.value })}
                                        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20"
                                    />
                                </label>
                            )}
                            <label className="block space-y-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                <span>Username</span>
                                <input
                                    autoComplete="username"
                                    placeholder="Masukkan username"
                                    value={form.username}
                                    onChange={(event) => setForm({ ...form, username: event.target.value })}
                                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20"
                                />
                            </label>
                            <label className="block space-y-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                <span>Password</span>
                                <span className="relative block">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        autoComplete="current-password"
                                        placeholder="Masukkan password"
                                        value={form.password}
                                        onChange={(event) => setForm({ ...form, password: event.target.value })}
                                        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 pr-12 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20"
                                    />
                                    <button
                                        type="button"
                                        aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                                        onClick={() => setShowPassword((visible) => !visible)}
                                        className="absolute inset-y-0 right-3 flex cursor-pointer items-center text-slate-400 transition hover:text-slate-700 dark:hover:text-slate-200"
                                    >
                                        <IconRenderer lib="hi" name={showPassword ? 'HiOutlineEyeOff' : 'HiOutlineEye'} size={20} />
                                    </button>
                                </span>
                            </label>

                            <Button
                                type="submit"
                                size="lg"
                                disabled={submitting}
                                className="mt-2 w-full py-3.5 text-base font-bold"
                                icon={<IconRenderer lib="hi" name="HiOutlineArrowRight" size={18} />}
                            >
                                {submitting ? 'Memeriksa kredensial…' : 'Masuk'}
                            </Button>
                        </form>

                        <p className="mt-6 text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                            Login memerlukan koneksi ke server. Sesi offline akan tersedia pada tahap sinkronisasi.
                        </p>
                    </div>
                </section>
            </div>
        </main>
    );
}
