import { useQuery } from '@tanstack/react-query';
import { useMemo, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import { Amount } from '@/components/amount/amount';
import { useAnnounce } from '@/components/announcer/announcer';
import { CardList, CardTerm } from '@/components/card/card';
import { Disclosure } from '@/components/disclosure/disclosure';
import { MonthSwitch } from '@/components/month-switch/month-switch';
import { LiveNotice } from '@/components/notice/live-notice';
import { Notice } from '@/components/notice/notice';
import { ScreenTitle } from '@/components/screen-title/screen-title';
import { BudgetBars } from '@/features/budgets/budget-bars';
import { useBudgets } from '@/features/budgets/use-budgets';
import { CategorySplit } from '@/features/charts/category-split';
import { CountedExpenses } from '@/features/charts/counted-expenses';
import { SpendingChart } from '@/features/charts/spending-chart';
import { SpendingStats } from '@/features/charts/spending-stats';
import { useSpendingReport } from '@/features/charts/use-spending-report';
import { useYourExpenses } from '@/features/expenses/data/use-your-expenses';
import { useAmount, useMoney } from '@/lib/amounts';
import { incomeQuery } from '@/lib/api';
import { useLocale } from '@/lib/i18n';
import { useOnline } from '@/lib/offline';
import { endOfMonth, fromDateString, toDateString } from '@core/basics/date';
import { shiftMonth } from '@core/basics/month';
import { TOTAL_SCOPE, budgetUses } from '@core/budgets/budget';
import { summarizeMonth } from '@core/reports/summary';

import { IncomeForm } from './income-form';
import { useSummaryMonth } from './summary-month';

import './summary.css';

const TOTAL_ONLY = [TOTAL_SCOPE];

// One month on one screen: what came in and what is left, the total limit, the days of the month, where the money
// went with the limit of each category, and the expenses that make it. A category picked in the split narrows the
// days and the expenses.
const Summary = () => {
    const t = useTranslations('summary');
    const tCharts = useTranslations('charts');
    const tMonthSwitch = useTranslations('monthSwitch');
    const { locale } = useLocale();
    const online = useOnline();
    const announce = useAnnounce();
    const { expenses } = useYourExpenses();
    const income = useQuery(incomeQuery());
    const { budgets, scopes, categoryOf } = useBudgets();
    const { month, showMonth } = useSummaryMonth();
    const [today] = useState(() => toDateString(new Date()));
    const [categoryId, setCategoryId] = useState('');
    // Null while the person hasn't opened or closed it: open only while the month has no income
    const [incomeOpen, setIncomeOpen] = useState<boolean | null>(null);
    const totalRef = useRef<HTMLParagraphElement>(null);

    const monthFormat = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }), [locale]);
    const monthName = monthFormat.format(fromDateString(`${month}-01`));
    const set = income.data?.find((item) => item.month === month);
    const summary = summarizeMonth(month, expenses, set?.amountCents ?? null);
    const money = useMoney();
    const amount = useAmount();
    // What is left takes color and sign as the person allows (ADR-0028); without the sign, below zero keeps its minus
    const left = summary.leftCents === null ? null : amount(summary.leftCents, undefined, { cues: true });

    const range = useMemo(() => ({ from: `${month}-01`, to: endOfMonth(`${month}-01`) }), [month]);
    const report = useSpendingReport({ granularity: 'day', range, categoryId, today, drawn: true });
    const { filter, labelOf } = report;
    const limits = useMemo(() => {
        const uses = budgetUses({ month, expenses, budgets, scopes, categoryOf });
        return new Map(uses.filter((use) => use.scope !== TOTAL_SCOPE).map((use) => [use.scope, use]));
    }, [month, expenses, budgets, scopes, categoryOf]);

    // Pressing a row of the split changes the numbers above it, out of sight on a phone, so the new total is said
    const pick = (picked: string | null) => {
        setCategoryId(picked ?? '');
        const total = money(report.totalOf(picked));
        announce(
            picked === null ? tCharts('pickedAll', { total }) : tCharts('picked', { category: labelOf(picked), total })
        );
    };

    return (
        <section className="summary">
            <ScreenTitle className="visually-hidden">{t('title')}</ScreenTitle>

            <MonthSwitch
                monthName={monthName}
                labels={{ previous: tMonthSwitch('previous'), next: tMonthSwitch('next') }}
                onPrevious={() => showMonth(shiftMonth(month, -1))}
                onNext={() => showMonth(shiftMonth(month, 1))}
            />

            <div className="summary__part">
                <CardList as="dl">
                    <CardTerm term={t('income')}>{set ? money(set.amountCents) : t('notSet')}</CardTerm>
                    {summary.voucherCents > 0 && <CardTerm term={t('voucher')}>{money(summary.voucherCents)}</CardTerm>}
                    {summary.paidBackCents > 0 && (
                        <CardTerm term={t('paidBack')}>{money(summary.paidBackCents)}</CardTerm>
                    )}
                    <CardTerm term={t('spent')}>{money(summary.spentCents)}</CardTerm>
                    {summary.leftCents !== null && left && (
                        <CardTerm strong term={t('left')}>
                            <Amount {...left} text={left.sign ? left.text : money(summary.leftCents)} spokenSign />
                        </CardTerm>
                    )}
                </CardList>
                {summary.leftCents === null && <p className="hint">{t('leftHint')}</p>}

                {income.isError && income.data === undefined && (
                    <p className="hint" role="alert">
                        {t('loadFailed')}
                    </p>
                )}
                <LiveNotice>{!online && t('offline')}</LiveNotice>

                <Disclosure
                    summary={set ? t('changeIncome') : t('setIncome')}
                    open={incomeOpen ?? set === undefined}
                    onOpenChange={setIncomeOpen}
                    chevron
                >
                    <IncomeForm month={month} monthName={monthName} income={set} />
                </Disclosure>
            </div>

            <BudgetBars month={month} scopes={TOTAL_ONLY} />

            <section className="summary__part" aria-labelledby="summary-days">
                <h2 id="summary-days">{t('days')}</h2>
                <SpendingStats
                    totalCents={report.total}
                    compared={report.compared}
                    partial={report.compared !== null && report.compared.current.to !== range.to}
                    today={today}
                    category={filter === null ? undefined : labelOf(filter)}
                    totalRef={totalRef}
                />
                <SpendingChart
                    buckets={report.buckets}
                    granularity="day"
                    today={today}
                    category={filter === null ? null : labelOf(filter)}
                />
            </section>

            <section className="summary__part" aria-labelledby="summary-categories">
                <h2 id="summary-categories">{tCharts('byCategory')}</h2>
                {report.totals.length === 0 && <Notice tone="quiet">{tCharts('empty')}</Notice>}
                {(report.totals.length > 0 || filter !== null) && (
                    <CategorySplit
                        totals={report.totals}
                        labelOf={labelOf}
                        styleOf={report.styleOf}
                        picked={filter}
                        onPick={pick}
                        onEmptied={() => totalRef.current?.focus()}
                        limits={limits}
                    />
                )}
            </section>

            {report.counted.length > 0 && (
                <CountedExpenses
                    key={`${month} ${filter}`}
                    groups={report.counted}
                    granularity="day"
                    pendingIds={report.pendingIds}
                    sourceOf={report.sourceOf}
                />
            )}
        </section>
    );
};

export { Summary };
