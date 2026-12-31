import { create } from 'zustand';

interface ThemeState {
    isDark: boolean;
    toggleTheme: () => void;
}

const getInitialTheme = (): boolean => {
    if (typeof window === 'undefined') return false;
    const isDark = localStorage.getItem('theme') === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    return isDark;
};

export const useThemeStore = create<ThemeState>((set) => ({
    isDark: getInitialTheme(),
    toggleTheme: () => set((state) => {
        const newDark = !state.isDark;
        localStorage.setItem('theme', newDark ? 'dark' : 'light');
        document.documentElement.classList.toggle('dark', newDark);
        return { isDark: newDark };
    }),
}));
