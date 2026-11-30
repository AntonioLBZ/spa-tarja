import { useMemo } from 'react';
import { useTranslations } from 'use-intl';

import { ButtonLink } from '@/components/button/button-link';
import { MonthSwitch } from '@/components/month-switch/month-switch';
import { Notice } from '@/components/notice/notice';
import { ScreenTitle } from '@/components/screen-title/screen-title';
import { useSummaryMonth } from '@/features/summary/summary-month';
import { useLocale } from '@/lib/i18n';
import { fromDateString } from '@core/basics/date';
import { shiftMonth } from '@core/basics/month';
import { limitFor } from '@core/budgets/budget';

import { BudgetBars } from './budget-bars';
import { useBudgets } from './use-budgets';

import './budgets.css';

// The Budgets tab: how each limit of the month is going, and the way to the page that sets them
const BudgetsOverview = () => {
    const t = useTranslations('budgets');
    const tMonthSwitch = useTranslations('monthSwitch');
    const { locale } = useLocale();
    const { month, current, showMonth } = useSummaryMonth();
    const { budgets, scopes, isError } = useBudgets();

    const monthFormat = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }), [locale]);
    const monthName = monthFormat.format(fromDateString(`${month}-01`));
    const any = scopes.some((scope) => limitFor(budgets, scope, month) !== null);

    return (
        <section className="budgets">
            <ScreenTitle className="visually-hidden">{t('title')}</ScreenTitle>

            <MonthSwitch
                monthName={monthName}
                labels={{ previous: tMonthSwitch('previous'), next: tMonthSwitch('next') }}
                onPrevious={() => showMonth(shiftMonth(month, -1))}
                onNext={() => showMonth(shiftMonth(month, 1))}
            />

            {isError && (
                <p className="hint" role="alert">
                    {t('loadFailed')}
                </p>
            )}
            {!any && <Notice tone="quiet">{t('none')}</Notice>}
            <BudgetBars month={month} />

            <ButtonLink
                block
                to="/summary/budgets/edit"
                search={month === current ? {} : { month }}
                variant={any ? undefined : 'primary'}
            >
                {any ? t('change') : t('add')}
            </ButtonLink>
        </section>
    );
};

export { BudgetsOverview };
