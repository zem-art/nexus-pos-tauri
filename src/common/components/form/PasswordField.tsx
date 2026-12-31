import { useState } from 'react';
import { IconRenderer } from '../icons/IconRenderer';

interface PasswordFieldProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    autoComplete?: string;
    minLength?: number;
    maxLength?: number;
    required?: boolean;
    allowGenerate?: boolean;
}

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%^&*-_+=';
const ALL_CHARS = UPPER + LOWER + DIGITS + SYMBOLS;

function randomIndex(max: number): number {
    const array = new Uint32Array(1);
    crypto.getRandomValues(array);
    return array[0] % max;
}

function generateStrongPassword(length = 16): string {
    const chars = [
        UPPER[randomIndex(UPPER.length)],
        LOWER[randomIndex(LOWER.length)],
        DIGITS[randomIndex(DIGITS.length)],
        SYMBOLS[randomIndex(SYMBOLS.length)],
    ];
    for (let i = chars.length; i < length; i += 1) {
        chars.push(ALL_CHARS[randomIndex(ALL_CHARS.length)]);
    }
    for (let i = chars.length - 1; i > 0; i -= 1) {
        const j = randomIndex(i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join('');
}

export function PasswordField({
    label,
    value,
    onChange,
    placeholder = 'Minimal 12 karakter',
    autoComplete = 'new-password',
    minLength = 12,
    maxLength = 256,
    required = true,
    allowGenerate = false,
}: PasswordFieldProps) {
    const [visible, setVisible] = useState(false);
    const [copied, setCopied] = useState(false);

    const handleGenerate = () => {
        onChange(generateStrongPassword(16));
        setVisible(true);
        setCopied(false);
    };

    const handleCopy = async () => {
        if (!value) return;
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            // Clipboard API may be unavailable in restricted contexts; ignore silently.
        }
    };

    return (
        <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {label}
                </span>
                {allowGenerate && (
                    <div className="flex items-center gap-1.5">
                        {value && (
                            <button
                                type="button"
                                onClick={() => void handleCopy()}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                            >
                                <IconRenderer
                                    lib="hi"
                                    name={copied ? 'HiOutlineCheck' : 'HiOutlineClipboardCopy'}
                                    size={13}
                                    className={copied ? 'text-emerald-600 dark:text-emerald-400' : ''}
                                />
                                <span>{copied ? 'Tersalin' : 'Salin'}</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={handleGenerate}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-300 dark:hover:bg-blue-500/25"
                        >
                            <IconRenderer lib="hi" name="HiOutlineKey" size={13} />
                            <span>Generate</span>
                        </button>
                    </div>
                )}
            </div>

            <div className="relative">
                <input
                    required={required}
                    minLength={minLength}
                    maxLength={maxLength}
                    type={visible ? 'text' : 'password'}
                    autoComplete={autoComplete}
                    placeholder={placeholder}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-800"
                />
                <button
                    type="button"
                    aria-label={visible ? 'Sembunyikan password' : 'Tampilkan password'}
                    onClick={() => setVisible((prev) => !prev)}
                    className="absolute inset-y-0 right-3 flex cursor-pointer items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                    <IconRenderer lib="hi" name={visible ? 'HiOutlineEyeOff' : 'HiOutlineEye'} size={18} />
                </button>
            </div>
        </div>
    );
}
