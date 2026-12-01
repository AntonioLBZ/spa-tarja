import { useRouter } from '@tanstack/react-router';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

import type { AnyRouter } from '@tanstack/react-router';

// The screen of the form that adds or changes an expense, which takes the place of the one it was opened from
const ADD_PATH = '/add';

// What a screen's state held when the screen went away to the form, by key
const kept = new Map<string, unknown>();

const watched = new WeakSet<AnyRouter>();

// What was kept lasts until the first screen other than the form is shown, whether or not its screen was there to take
// it back
const forgetOnLeavingTheForm = (router: AnyRouter) => {
    if (watched.has(router)) return;
    watched.add(router);
    router.subscribe('onResolved', ({ toLocation }) => {
        if (toLocation.pathname !== ADD_PATH) kept.clear();
    });
};

// `useState` for what a person expects to find as they left it after a trip to the form: it is kept when the screen
// unmounts because the location went to the form, and handed back on the next mount only when that mount is the
// return from the form. Any other unmount drops it.
const useDetourState = <T>(key: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] => {
    const router = useRouter();
    const [value, setValue] = useState<T>(() => {
        if (kept.has(key) && router.state.resolvedLocation?.pathname === ADD_PATH) return kept.get(key) as T;
        return typeof initial === 'function' ? (initial as () => T)() : initial;
    });

    const latest = useRef(value);
    useEffect(() => {
        latest.current = value;
    });

    useEffect(() => {
        forgetOnLeavingTheForm(router);
        return () => {
            if (router.state.location.pathname === ADD_PATH) kept.set(key, latest.current);
            else kept.delete(key);
        };
    }, [router, key]);

    return [value, setValue];
};

export { ADD_PATH, useDetourState };
