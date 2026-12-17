'use client';
import { useEffect, useState } from 'react';
import type { Result } from '@/features/measurement/types';
export type SavedMeasurement = {
    bpm: number;
    date: string;
    quality: number;
};
const STORAGE_KEY = 'pc-history';
export function useLocalHistory() {
    const [history, setHistory] = useState<SavedMeasurement[]>([]);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState(false);
    useEffect(() => {
        try {
            const items = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
            if (Array.isArray(items))
                setHistory(items);
        }
        catch {
        }
    }, []);
    function reset() {
        setSaved(false);
        setError(false);
    }
    function save(result: Result | null) {
        if (!result || result.analysis.bpm === null || saved)
            return;
        const next = [{ bpm: result.analysis.bpm, date: result.date, quality: result.analysis.quality }, ...history].slice(0, 50);
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
            setHistory(next);
            setSaved(true);
        }
        catch {
            setError(true);
        }
    }
    function clear() {
        try {
            localStorage.removeItem(STORAGE_KEY);
            setHistory([]);
            setSaved(false);
        }
        catch {
            setError(true);
        }
    }
    return { history, saved, error, setError, reset, save, clear };
}
