import { useEffect } from 'react';
import { BrowserRouter as Router } from 'react-router-dom';
import { AppRouter } from './routes';
import { useAuthStore } from './store/useAuthStore';

export default function App() {
  const initialize = useAuthStore((state) => state.initialize);
  const status = useAuthStore((state) => state.status);
  const error = useAuthStore((state) => state.error);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  if (status === 'checking') {
    return <main className="grid min-h-screen place-items-center text-slate-600">Memeriksa sesi…</main>;
  }

  if (status === 'error') {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 p-6">
        <section className="max-w-lg rounded-2xl border border-red-200 bg-white p-8 text-center shadow-lg">
          <h1 className="text-xl font-bold text-slate-900">Sesi tidak dapat diperiksa</h1>
          <p className="mt-3 break-words text-sm text-red-700">{error}</p>
          <button
            className="mt-6 rounded-xl bg-blue-600 px-5 py-3 font-bold text-white"
            onClick={() => void initialize()}
          >
            Coba lagi
          </button>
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