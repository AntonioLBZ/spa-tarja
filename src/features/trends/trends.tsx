import { useQuery } from '@tanstack/react-query';
import { useMemo, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import { Amount } from '@/components/amount/amount';
import { useAnnounce } from '@/components/announcer/announcer';
import { CardList, CardTerm } from '@/components/card/card';
import { MonthSwitch } from '@/components/month-switch/month-switch';
import { Notice } from '@/components/notice/notice';
import { ScreenTitle } from '@/components/screen-title/screen-title';
import { CategorySplit } from '@/features/charts/category-split';
import { SpendingStats } from '@/features/charts/spending-stats';
import { useFiledExpenses } from '@/features/charts/use-spending-report';
import { useAmount, useMoney } from '@/lib/amounts';
import { incomeQuery } from '@/lib/api';
import { endOfMonth, toDateString } from '@core/basics/date';
import { monthOf } from '@core/basics/month';
import { categoryTotals, comparison, spendingTotal, type Range } from '@core/reports/charts';
import { summarizeMonth } from '@core/reports/summary';

import { MonthBars, type MonthBar } from './month-bars';

import './trends.css';

const monthRange = (month: string): Range => ({ from: `${month}-01`, to: endOfMonth(`${month}-01`) });

// A year at a glance, as bars: what was spent and what was saved each month, and where the money went. Each month
// leads to the Month tab on it; a category picked in the split narrows what was spent.
const Trends = () => {
    const t = useTranslations('trends');
    const tCharts = useTranslations('charts');
    const tSummary = useTranslations('summary');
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

    const range = useMemo(() => ({ from: `${year}-01-01`, to: `${year}-12-31` }), [year]);
    const months = useMemo(
        () => Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`),
        [year]
    );

    const spent = useMemo(
        () => months.map((month) => spendingTotal(filed, { range: monthRange(month), categoryId: filter })),
        [months, filed, filter]
    );
    // The months still to come show up to the last one something is charged in
    const charged = months.filter((_, index) => (spent[index] ?? 0) > 0);
    const last = [current, ...charged].reduce((latest, month) => (month > latest ? month : latest));
    const shown = months.filter((month) => month <= last);
    const spentRows: MonthBar[] = shown.map((month) => ({ month, cents: spent[months.indexOf(month)] ?? 0 }));

    // What was left of each month with an income, which is what it saved
    const savedRows: MonthBar[] = shown.map((month) => {
        const set = income.data?.find((item) => item.month === month);
        return { month, cents: set ? summarizeMonth(month, expenses, set.amountCents).leftCents : null };
    });
    const anyIncome = savedRows.some((row) => row.cents !== null);
    const savedCents = savedRows.reduce((sum, row) => sum + (row.cents ?? 0), 0);
    const saved = amount(savedCents, undefined, { cues: true });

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
    const average = shown.length === 0 ? 0 : Math.round(total / shown.length);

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
                <CardList as="dl">
                    <CardTerm term={t('average')}>{money(average)}</CardTerm>
                    {anyIncome && (
                        <CardTerm strong term={t('saved')}>
                            <Amount {...saved} text={saved.sign ? saved.text : money(savedCents)} spokenSign />
                        </CardTerm>
                    )}
                </CardList>
            </div>

            <section className="trends__part" aria-labelledby="trends-spent">
                <h2 id="trends-spent">
                    {filter === null ? t('spentByMonth') : t('spentByMonthIn', { category: labelOf(filter) })}
                </h2>
                {shown.length === 0 ? (
                    <Notice tone="quiet">{tCharts('empty')}</Notice>
                ) : (
                    <MonthBars label={t('spentByMonth')} rows={spentRows} current={current} />
                )}
            </section>

            <section className="trends__part" aria-labelledby="trends-saved">
                <h2 id="trends-saved">{t('savedByMonth')}</h2>
                {anyIncome ? (
                    <MonthBars
                        label={t('savedByMonth')}
                        rows={savedRows}
                        signed
                        missing={t('noIncome')}
                        current={current}
                    />
                ) : (
                    <Notice tone="quiet">{t('savedHint')}</Notice>
                )}
            </section>

            <section className="trends__part" aria-labelledby="trends-categories">
                <h2 id="trends-categories">{tCharts('byCategory')}</h2>
                {totals.length === 0 && <Notice tone="quiet">{tCharts('empty')}</Notice>}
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
