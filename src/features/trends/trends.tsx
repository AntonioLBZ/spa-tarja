import { useQuery } from '@tanstack/react-query';
import { useMemo, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import { Amount } from '@/components/amount/amount';
import { useAnnounce } from '@/components/announcer/announcer';
import { ButtonLink } from '@/components/button/button-link';
import { Card } from '@/components/card/card';
import { MonthSwitch } from '@/components/month-switch/month-switch';
import { Notice } from '@/components/notice/notice';
import { ScreenTitle } from '@/components/screen-title/screen-title';
import { CategorySplit } from '@/features/charts/category-split';
import { SpendingChart } from '@/features/charts/spending-chart';
import { SpendingStats } from '@/features/charts/spending-stats';
import { useFiledExpenses } from '@/features/charts/use-spending-report';
import { useAmount, useMoney } from '@/lib/amounts';
import { incomeQuery } from '@/lib/api';
import { useLocale, useWeekStart } from '@/lib/i18n';
import { endOfMonth, fromDateString, toDateString } from '@core/basics/date';
import { monthOf } from '@core/basics/month';
import { categoryTotals, comparison, spendingBuckets, spendingTotal, type Range } from '@core/reports/charts';
import { summarizeMonth } from '@core/reports/summary';

import { CategoryMonths } from './category-months';
import { SavedColumns, type SavedMonth } from './saved-columns';

import './trends.css';

const monthRange = (month: string): Range => ({ from: `${month}-01`, to: endOfMonth(`${month}-01`) });

// A year in charts: what was spent each month, what each month saved, and what each month went on. A column picked
// opens its month on the Month tab; a category picked in the split narrows what was spent.
const Trends = () => {
    const t = useTranslations('trends');
    const tCharts = useTranslations('charts');
    const tSummary = useTranslations('summary');
    const { locale } = useLocale();
    const weekStart = useWeekStart();
    const announce = useAnnounce();
    const money = useMoney();
    const amount = useAmount();
    const { expenses, filed, known, labelOf, styleOf } = useFiledExpenses();
    const income = useQuery(incomeQuery());
    const totalRef = useRef<HTMLParagraphElement>(null);

    const [today] = useState(() => toDateString(new Date()));
    const current = monthOf(today);
    const [year, setYear] = useState(() => Number(today.slice(0, 4)));
    const [categoryId, setCategoryId] = useState('');
    const filter = known.has(categoryId) ? categoryId : null;
    const monthName = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'long' }), [locale]);

    const range = useMemo(() => ({ from: `${year}-01-01`, to: `${year}-12-31` }), [year]);
    const months = useMemo(
        () => Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`),
        [year]
    );
    // The months still to come show up to the last one something is charged in
    const last = useMemo(
        () =>
            months.reduce(
                (latest, month) =>
                    month > latest && spendingTotal(filed, { range: monthRange(month), categoryId: null }) > 0
                        ? month
                        : latest,
                current
            ),
        [months, filed, current]
    );
    const shown = months.filter((month) => month <= last);
    // From January to the end of the last month shown, never past the year
    const shownRange = useMemo(() => {
        const end = endOfMonth(`${last}-01`);
        return { from: range.from, to: end < range.to ? end : range.to };
    }, [range, last]);

    const buckets = useMemo(
        () => spendingBuckets(filed, { granularity: 'month', range: shownRange, categoryId: filter, weekStart }),
        [filed, shownRange, filter, weekStart]
    );
    const total = useMemo(() => spendingTotal(filed, { range, categoryId: filter }), [filed, range, filter]);
    const compared = useMemo(() => {
        const spans = comparison(range, today);
        if (spans === null) return null;
        return {
            ...spans,
            currentCents: spendingTotal(filed, { range: spans.current, categoryId: filter }),
            previousCents: spendingTotal(filed, { range: spans.previous, categoryId: filter }),
        };
    }, [filed, range, today, filter]);
    const totals = useMemo(() => categoryTotals(filed, range), [filed, range]);
    const byMonth = shown.map((month) => ({ month, totals: categoryTotals(filed, monthRange(month)) }));
    const average = shown.length === 0 ? 0 : Math.round(total / shown.length);

    // What was left of each month with an income, which is what it saved
    const saved: SavedMonth[] = shown.map((month) => {
        const set = income.data?.find((item) => item.month === month);
        return { month, cents: set ? summarizeMonth(month, expenses, set.amountCents).leftCents : null };
    });
    const anyIncome = saved.some((row) => row.cents !== null);
    const savedCents = saved.reduce((sum, row) => sum + (row.cents ?? 0), 0);
    const savedAmount = amount(savedCents, undefined, { cues: true });

    // Pressing a row of the split changes the numbers above it, out of sight on a phone, so the new total is said
    const pick = (picked: string | null) => {
        setCategoryId(picked ?? '');
        const sum = money(spendingTotal(filed, { range, categoryId: picked }));
        announce(
            picked === null
                ? tCharts('pickedAll', { total: sum })
                : tCharts('picked', { category: labelOf(picked), total: sum })
        );
    };

    const openMonth = (start: string) => {
        const month = monthOf(start);
        return (
            <ButtonLink small to="/summary" search={month === current ? {} : { month }}>
                {t('openMonth', { month: monthName.format(fromDateString(start)) })}
            </ButtonLink>
        );
    };

    return (
        <section className="trends">
            <ScreenTitle className="visually-hidden">{tSummary('tabs.trends')}</ScreenTitle>

            <MonthSwitch
                monthName={String(year)}
                labels={{ previous: t('previousYear'), next: t('nextYear') }}
                onPrevious={() => setYear(year - 1)}
                onNext={() => setYear(year + 1)}
            />

            <div className="trends__part">
                <SpendingStats
                    totalCents={total}
                    compared={compared}
                    partial={compared !== null && compared.current.to !== range.to}
                    today={today}
                    category={filter === null ? undefined : labelOf(filter)}
                    totalRef={totalRef}
                />
                <dl className="trends__tiles">
                    <Card className="trends__tile">
                        <dt className="trends__tile-label">{t('average')}</dt>
                        <dd className="trends__tile-value">{money(average)}</dd>
                    </Card>
                    {anyIncome && (
                        <Card className="trends__tile">
                            <dt className="trends__tile-label">{t('saved')}</dt>
                            <dd className="trends__tile-value">
                                <Amount
                                    {...savedAmount}
                                    text={savedAmount.sign ? savedAmount.text : money(savedCents)}
                                    spokenSign
                                />
                            </dd>
                        </Card>
                    )}
                </dl>
            </div>

            <section className="trends__part" aria-labelledby="trends-spent">
                <h2 id="trends-spent">
                    {filter === null ? t('spentByMonth') : t('spentByMonthIn', { category: labelOf(filter) })}
                </h2>
                {shown.length === 0 ? (
                    <Notice tone="quiet">{tCharts('empty')}</Notice>
                ) : (
                    <SpendingChart
                        buckets={buckets}
                        granularity="month"
                        today={today}
                        category={filter === null ? null : labelOf(filter)}
                        action={openMonth}
                    />
                )}
            </section>

            <section className="trends__part" aria-labelledby="trends-saved">
                <h2 id="trends-saved">{t('savedByMonth')}</h2>
                {anyIncome ? <SavedColumns rows={saved} /> : <Notice tone="quiet">{t('savedHint')}</Notice>}
            </section>

            <section className="trends__part" aria-labelledby="trends-categories">
                <h2 id="trends-categories">{t('categoriesByMonth')}</h2>
                {totals.length === 0 && <Notice tone="quiet">{tCharts('empty')}</Notice>}
                {totals.length > 0 && <CategoryMonths months={byMonth} styleOf={styleOf} picked={filter} />}
                {(totals.length > 0 || filter !== null) && (
                    <CategorySplit
                        totals={totals}
                        labelOf={labelOf}
                        styleOf={styleOf}
                        picked={filter}
                        onPick={pick}
                        onEmptied={() => totalRef.current?.focus()}
                    />
                )}
            </section>
        </section>
    );
};

export { Trends };
