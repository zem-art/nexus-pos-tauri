import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useNavigate } from 'react-router-dom';
import { IconRenderer } from '../../common/components/icons/IconRenderer';
import { useThemeStore } from '../../store/themeStore';

interface AuditEvent {
    id: string;
    actorName: string;
    action: string;
    entityType: string;
    entityId: string | null;
    details: Record<string, unknown>;
    createdAt: string;
}

const actionNames: Record<string, string> = {
    login: 'Masuk',
    company_user_created: 'Membuat akun pengguna',
    company_user_status_changed: 'Mengubah status akun',
    company_feature_changed: 'Mengubah fitur company',
    business_type_changed: 'Mengubah jenis usaha',
    password_changed: 'Mengganti password',
};

export default function CompanyActivityPage() {
    const navigate = useNavigate();
    const { isDark } = useThemeStore();
    const [events, setEvents] = useState<AuditEvent[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        invoke<AuditEvent[]>('list_audit_events')
            .then((result) => {
                if (active) setEvents(result);
            })
            .catch((loadError: unknown) => {
                if (active) setError(String(loadError));
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => { active = false; };
    }, []);

    return (
        <main className={`min-h-screen p-6 md:p-10 ${isDark ? 'bg-[#0f172a]' : 'bg-slate-50'}`}>
            <div className="mx-auto max-w-5xl">
                <header className="mb-8 flex items-center gap-4">
                    <button onClick={() => navigate('/settings')} aria-label="Kembali ke pengaturan" className={`rounded-xl p-3 ${isDark ? 'bg-slate-800 text-white' : 'bg-white text-slate-800 shadow'}`}>
                        <IconRenderer lib="hi" name="HiOutlineArrowLeft" />
                    </button>
                    <div>
                        <h1 className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Aktivitas company</h1>
                        <p className="text-sm text-slate-500">Maksimal 100 aktivitas terbaru untuk company aktif.</p>
                    </div>
                </header>
                {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
                {loading ? (
                    <p className="text-slate-500">Memuat aktivitas…</p>
                ) : events.length === 0 ? (
                    <p className={`rounded-2xl p-6 ${isDark ? 'bg-slate-800 text-slate-300' : 'bg-white text-slate-600'}`}>Belum ada aktivitas yang tercatat.</p>
                ) : (
                    <ol className={`divide-y rounded-2xl border ${isDark ? 'divide-slate-700 border-slate-700 bg-slate-800/70' : 'divide-slate-100 border-slate-200 bg-white'}`}>
                        {events.map((event) => (
                            <li key={event.id} className="p-5">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <p className={`font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                                            {actionNames[event.action] ?? event.action}
                                        </p>
                                        <p className="mt-1 text-sm text-slate-500">
                                            {event.actorName} · {event.entityType}
                                        </p>
                                    </div>
                                    <time className="text-xs text-slate-500">
                                        {new Date(event.createdAt).toLocaleString('id-ID')}
                                    </time>
                                </div>
                                <pre className="mt-3 whitespace-pre-wrap break-words text-xs text-slate-500">
                                    {JSON.stringify(event.details)}
                                </pre>
                            </li>
                        ))}
                    </ol>
                )}
            </div>
        </main>
    );
}
