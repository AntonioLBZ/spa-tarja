import { Outlet, createFileRoute } from '@tanstack/react-router';

import { validateSummarySearch } from '@/features/summary/summary-month';
import { SummaryTabs } from '@/features/summary/summary-tabs';

import './summary.css';

// The Summary is three tabs over one month: the month itself, its budgets and the trends
const SummaryLayout = () => {
    return (
        <div className="summary-layout">
            <SummaryTabs />
            <Outlet />
        </div>
    );
};

export const Route = createFileRoute('/summary')({ component: SummaryLayout, validateSearch: validateSummarySearch });
