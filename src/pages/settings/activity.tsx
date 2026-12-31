import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { IconRenderer } from '../../common/components/icons/IconRenderer';
import AppLayout from '../../layouts/AppLayout';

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

const actionColors: Record<string, string> = {
    login: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
    company_user_created: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
    company_user_status_changed: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
    company_feature_changed: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
    business_type_changed: 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
    password_changed: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
};

function formatDetailValue(value: unknown): string {
    if (value === null || value === undefined) return '—';
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        return String(value);
    }
    return JSON.stringify(value);
}

export default function CompanyActivityPage() {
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
        <AppLayout
            title="Aktivitas Company"
            subtitle="Maksimal 100 aktivitas terbaru yang dicatat oleh server"
            backTo="/settings"
        >
            <div className="space-y-5">
                {error && (
                    <div role="alert" className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                        <IconRenderer lib="hi" name="HiOutlineExclamationCircle" size={18} className="shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                {loading ? (
                    <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400">
                        Memuat aktivitas…
                    </div>
                ) : events.length === 0 ? (
                    <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400">
                        Belum ada aktivitas yang tercatat.
                    </div>
                ) : (
                    <ol className="space-y-3">
                        {events.map((event) => {
                            const detailEntries = Object.entries(event.details ?? {});
                            return (
                                <li
                                    key={event.id}
                                    className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-indigo-200 dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-indigo-500/30"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div className="flex items-start gap-3">
                                            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                                <IconRenderer lib="hi" name="HiOutlineClipboardList" size={18} />
                                            </div>
                                            <div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${actionColors[event.action] ?? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>
                                                        {actionNames[event.action] ?? event.action}
                                                    </span>
                                                    <span className="text-xs font-medium text-slate-400">
                                                        {event.entityType}
                                                    </span>
                                                </div>
                                                <p className="mt-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
                                                    Oleh: {event.actorName}
                                                </p>
                                            </div>
                                        </div>
                                        <time className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                                            <IconRenderer lib="hi" name="HiOutlineClock" size={13} />
                                            {new Date(event.createdAt).toLocaleString('id-ID')}
                                        </time>
                                    </div>

                                    {detailEntries.length > 0 && (
                                        <div className="mt-3.5 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                                            {detailEntries.map(([key, value]) => (
                                                <span
                                                    key={key}
                                                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100/80 px-2.5 py-1 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                                >
                                                    <span className="font-semibold text-slate-500 dark:text-slate-400">{key}:</span>
                                                    <span className="font-mono font-medium">
                                                        {formatDetailValue(value)}
                                                    </span>
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                )}
            </div>
        </AppLayout>
    );
}
