import { useNavigate, useRouterState, useSearch } from '@tanstack/react-router';
import { useState } from 'react';

import { toDateString } from '@core/basics/date';
import { isMonth, monthOf } from '@core/basics/month';

// The month the tabs of the Summary show, in the address so it stays from tab to tab; absent for the current one
interface SummarySearch {
    month?: string;
}

const validateSummarySearch = (search: Record<string, unknown>): SummarySearch => {
    return typeof search.month === 'string' && isMonth(search.month) ? { month: search.month } : {};
};

// The month shown and the way to show another one. The screen holds it, so it changes at once, and the address
// follows it, replaced rather than added to the history, so the other tabs open on it.
const useSummaryMonth = () => {
    const [current] = useState(() => monthOf(toDateString(new Date())));
    const { month: asked } = useSearch({ strict: false });
    const pathname = useRouterState({ select: (state) => state.location.pathname });
    const navigate = useNavigate();
    const [month, setMonth] = useState(() => (asked !== undefined && isMonth(asked) ? asked : current));

    const showMonth = (next: string) => {
        setMonth(next);
        void navigate({ to: pathname, search: next === current ? {} : { month: next }, replace: true });
    };

    return { month, current, showMonth };
};

export { useSummaryMonth, validateSummarySearch, type SummarySearch };
