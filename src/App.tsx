import { useEffect } from 'react';
import { BrowserRouter as Router } from 'react-router-dom';
import { Button } from './common/components/button/Button';
import { IconRenderer } from './common/components/icons/IconRenderer';
import { AppRouter } from './routes';
import { useThemeStore } from './store/themeStore';
import { useAuthStore } from './store/useAuthStore';

export default function App() {
  const initialize = useAuthStore((state) => state.initialize);
  const status = useAuthStore((state) => state.status);
  const error = useAuthStore((state) => state.error);
  useThemeStore();

  useEffect(() => {
    void initialize();
  }, [initialize]);

  if (status === 'checking') {
    return (
      <main className="grid min-h-screen place-items-center bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-50/50 p-6 dark:from-slate-950 dark:via-slate-950 dark:to-indigo-950/30">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex h-14 w-14 animate-pulse items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-500 text-white shadow-xl shadow-indigo-500/30">
            <IconRenderer lib="hi" name="HiOutlineSparkles" size={28} />
          </div>
          <div>
            <p className="text-base font-bold text-slate-800 dark:text-white">Memeriksa sesi…</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Menghubungkan ke layanan aplikasi</p>
          </div>
        </div>
      </main>
    );
  }

  if (status === 'error') {
    return (
      <main className="grid min-h-screen place-items-center bg-gradient-to-br from-slate-50 via-rose-50/30 to-slate-100 p-6 dark:from-slate-950 dark:via-slate-950 dark:to-rose-950/20">
        <section className="w-full max-w-md rounded-3xl border border-rose-200/80 bg-white p-8 text-center shadow-2xl dark:border-rose-500/30 dark:bg-slate-900">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
            <IconRenderer lib="hi" name="HiOutlineExclamationCircle" size={30} />
          </div>
          <h1 className="mt-5 text-xl font-extrabold text-slate-900 dark:text-white">
            Sesi tidak dapat diperiksa
          </h1>
          <p className="mt-2.5 break-words rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
          <Button
            className="mt-6 w-full"
            size="lg"
            icon={<IconRenderer lib="hi" name="HiOutlineRefresh" size={18} />}
            onClick={() => void initialize()}
          >
            Coba lagi
          </Button>
        </section>
      </main>
    );
  }

  return (
    <Router>
      <AppRouter />
    </Router>
  );
}
