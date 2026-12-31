import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconRenderer } from '../../common/components/icons/IconRenderer';
import { name_apps, version_apps } from '../../common/const';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/themeStore';

export default function LoginPage() {
    const navigate = useNavigate();
    const { isDark } = useThemeStore();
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
        <main className={`relative flex min-h-screen w-full items-center justify-center overflow-hidden p-6 font-sans transition-colors
            ${isDark ? 'bg-[#0f172a]' : 'bg-slate-50'}`}>
            <div className={`absolute -left-[10%] -top-[10%] h-[40vw] w-[40vw] rounded-full blur-[120px]
                ${isDark ? 'bg-blue-600/10' : 'bg-blue-400/20'}`} />
            <section className="z-10 w-full max-w-md">
                <header className="mb-8 text-center">
                    <h1 className={`text-5xl font-black uppercase tracking-tighter ${isDark ? 'text-white' : 'text-slate-800'}`}>
                        {name_apps}<span className="text-blue-500">.</span>
                    </h1>
                    <p className="mt-2 text-xs font-bold uppercase tracking-[0.3em] text-slate-500">
                        POS {version_apps}
                    </p>
                </header>

                <div className={`rounded-3xl border p-8 shadow-2xl backdrop-blur-xl sm:p-10
                    ${isDark ? 'border-slate-700 bg-slate-800/80' : 'border-white bg-white'}`}>
                    <h2 className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-800'}`}>Masuk</h2>
                    <p className="mt-2 text-sm text-slate-500">Gunakan akun yang dibuat untuk company Anda.</p>

                    <div className="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
                        <button
                            type="button"
                            aria-pressed={mode === 'company'}
                            onClick={() => { setMode('company'); setError(null); }}
                            className={`rounded-lg px-3 py-2 text-sm font-bold ${mode === 'company' ? 'bg-white text-blue-700 shadow dark:bg-slate-700 dark:text-white' : 'text-slate-500'}`}
                        >
                            Company
                        </button>
                        <button
                            type="button"
                            aria-pressed={mode === 'super_admin'}
                            onClick={() => { setMode('super_admin'); setError(null); }}
                            className={`rounded-lg px-3 py-2 text-sm font-bold ${mode === 'super_admin' ? 'bg-white text-blue-700 shadow dark:bg-slate-700 dark:text-white' : 'text-slate-500'}`}
                        >
                            Super Admin
                        </button>
                    </div>

                    {error && (
                        <div role="alert" className="mt-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                            <IconRenderer lib="hi" name="HiOutlineExclamationCircle" size={20} />
                            <span className="break-words">{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                        {mode === 'company' && (
                            <label className="block space-y-2 text-sm font-bold text-slate-600 dark:text-slate-300">
                                Kode company
                                <input
                                    autoComplete="organization"
                                    value={form.companyCode}
                                    onChange={(event) => setForm({ ...form, companyCode: event.target.value })}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                                />
                            </label>
                        )}
                        <label className="block space-y-2 text-sm font-bold text-slate-600 dark:text-slate-300">
                            Username
                            <input
                                autoComplete="username"
                                value={form.username}
                                onChange={(event) => setForm({ ...form, username: event.target.value })}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                        </label>
                        <label className="block space-y-2 text-sm font-bold text-slate-600 dark:text-slate-300">
                            Password
                            <span className="relative block">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="current-password"
                                    value={form.password}
                                    onChange={(event) => setForm({ ...form, password: event.target.value })}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pr-12 text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                                />
                                <button
                                    type="button"
                                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                                    onClick={() => setShowPassword((visible) => !visible)}
                                    className="absolute inset-y-0 right-3 text-slate-500"
                                >
                                    <IconRenderer lib="hi" name={showPassword ? 'HiOutlineEyeOff' : 'HiOutlineEye'} size={20} />
                                </button>
                            </span>
                        </label>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full rounded-xl bg-blue-600 py-4 font-black uppercase tracking-wider text-white transition hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"
                        >
                            {submitting ? 'Memeriksa…' : 'Masuk'}
                        </button>
                    </form>
                    <p className="mt-5 text-center text-xs text-slate-500">
                        Login memerlukan koneksi ke server. Sesi offline akan tersedia pada tahap sinkronisasi.
                    </p>
                </div>
            </section>
        </main>
    );
}
