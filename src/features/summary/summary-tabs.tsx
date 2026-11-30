import { useRouterState, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { TabLink } from '@/components/tab/tab-link';
import { SUMMARY_TABS } from '@/lib/navigation';
import { toDateString } from '@core/basics/date';
import { monthOf } from '@core/basics/month';

import './summary-tabs.css';

const WORDS = {
    '/summary': 'month',
    '/summary/budgets': 'budgets',
    '/summary/trends': 'trends',
} as const;

// The row of the Summary's tabs, which names the screen: the month, its budgets and the trends. The month shown goes
// along from tab to tab.
const SummaryTabs = () => {
    const t = useTranslations('summary.tabs');
    const [current] = useState(() => monthOf(toDateString(new Date())));
    const { month = current } = useSearch({ strict: false });
    const pathname = useRouterState({ select: (state) => state.location.pathname });
    const shown = SUMMARY_TABS.findIndex((tab) => tab === pathname);
    // A page under a tab, as the one that sets the limits, has its own title and the way back instead
    if (shown === -1) return null;

    return (
        <nav className="summary-tabs" aria-label={t('label')}>
            {SUMMARY_TABS.map((tab, index) => (
                <TabLink
                    key={tab}
                    className="summary-tabs__tab"
                    to={tab}
                    search={month === current ? {} : { month }}
                    activeOptions={{ exact: true }}
                    viewTransition={{ types: [index > shown ? 'next' : 'previous', 'tabs'] }}
                >
                    {t(WORDS[tab])}
                </TabLink>
            ))}
        </nav>
    );
};

export { SummaryTabs };
