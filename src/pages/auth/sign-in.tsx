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
        <main className="relative flex min-h-screen w-full items-center justify-center bg-slate-50 p-5 dark:bg-slate-950">
            <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
                title={isDark ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
                className="fixed right-5 top-5 inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-amber-400"
            >
                <IconRenderer
                    lib="hi"
                    name={isDark ? 'HiOutlineSun' : 'HiOutlineMoon'}
                    size={18}
                    className={isDark ? 'text-amber-400' : 'text-blue-600'}
                />
            </button>

            <section className="w-full max-w-md">
                <header className="mb-6 text-center">
                    <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-400 to-orange-500 shadow-lg">
                        <img src="/koneko.svg" alt="Koneko" className="h-10 w-10" />
                    </div>
                    <h1 className="text-3xl font-black uppercase tracking-tight text-slate-900 dark:text-white">
                        {name_apps} <span className="text-blue-600 dark:text-blue-400">POS</span>
                    </h1>
                    <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-slate-400">
                        {version_apps}
                    </p>
                </header>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">Masuk</h2>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        {mode === 'company'
                            ? 'Masukkan kode company dan akun Anda.'
                            : 'Masuk sebagai Super Admin.'}
                    </p>

                    <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                        <button
                            type="button"
                            aria-pressed={mode === 'company'}
                            onClick={() => { setMode('company'); setError(null); }}
                            className={`cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold transition ${
                                mode === 'company'
                                    ? 'bg-white text-blue-600 shadow-sm dark:bg-slate-700 dark:text-white'
                                    : 'text-slate-600 dark:text-slate-400'
                            }`}
                        >
                            Company
                        </button>
                        <button
                            type="button"
                            aria-pressed={mode === 'super_admin'}
                            onClick={() => { setMode('super_admin'); setError(null); }}
                            className={`cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold transition ${
                                mode === 'super_admin'
                                    ? 'bg-white text-blue-600 shadow-sm dark:bg-slate-700 dark:text-white'
                                    : 'text-slate-600 dark:text-slate-400'
                            }`}
                        >
                            Super Admin
                        </button>
                    </div>

                    {error && (
                        <div
                            role="alert"
                            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                        >
                            <IconRenderer lib="hi" name="HiOutlineExclamationCircle" size={18} className="mt-0.5 shrink-0" />
                            <span className="break-words">{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                        {mode === 'company' && (
                            <label className="flex flex-col gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                <span>Kode company</span>
                                <input
                                    autoComplete="organization"
                                    placeholder="Contoh: TOKO-01"
                                    value={form.companyCode}
                                    onChange={(event) => setForm({ ...form, companyCode: event.target.value })}
                                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                            </label>
                        )}
                        <label className="flex flex-col gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                            <span>Username</span>
                            <input
                                autoComplete="username"
                                placeholder="Masukkan username"
                                value={form.username}
                                onChange={(event) => setForm({ ...form, username: event.target.value })}
                                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                            />
                        </label>
                        <label className="flex flex-col gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                            <span>Password</span>
                            <span className="relative block">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="current-password"
                                    placeholder="Masukkan password"
                                    value={form.password}
                                    onChange={(event) => setForm({ ...form, password: event.target.value })}
                                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                                <button
                                    type="button"
                                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                                    onClick={() => setShowPassword((visible) => !visible)}
                                    className="absolute inset-y-0 right-3 flex cursor-pointer items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                >
                                    <IconRenderer lib="hi" name={showPassword ? 'HiOutlineEyeOff' : 'HiOutlineEye'} size={18} />
                                </button>
                            </span>
                        </label>

                        <Button type="submit" size="lg" disabled={submitting} className="w-full">
                            {submitting ? 'Memeriksa…' : 'Masuk'}
                        </Button>
                    </form>

                    <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
                        Login memerlukan koneksi ke server.
                    </p>
                </div>
            </section>
        </main>
    );
}
