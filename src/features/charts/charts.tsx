import { useId, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import { useAnnounce } from '@/components/announcer/announcer';
import { Button } from '@/components/button/button';
import { ChoiceGroup } from '@/components/choice-group/choice-group';
import { DateRangeFields } from '@/components/date-range-fields/date-range-fields';
import { Disclosure } from '@/components/disclosure/disclosure';
import { Notice } from '@/components/notice/notice';
import { ScreenTitle } from '@/components/screen-title/screen-title';
import { useMoney } from '@/lib/amounts';
import { useLocale, useWeekStart } from '@/lib/i18n';
import { fromDateString, toDateString } from '@core/basics/date';
import {
    GRANULARITIES,
    MAX_BUCKETS,
    bucketCount,
    defaultRange,
    type Granularity,
    type Range,
} from '@core/reports/charts';

import { CategorySplit } from './category-split';
import { CountedExpenses } from './counted-expenses';
import { SpendingChart } from './spending-chart';
import { SpendingStats } from './spending-stats';
import { useSpendingReport } from './use-spending-report';

import './charts.css';

type Problem = 'rangeInvalid' | 'rangeTooLong';

const Charts = () => {
    const t = useTranslations('charts');
    const tSummary = useTranslations('summary');
    const id = useId();
    const { locale } = useLocale();
    const weekStart = useWeekStart();
    const announce = useAnnounce();
    const money = useMoney();
    const totalRef = useRef<HTMLParagraphElement>(null);

    const [today] = useState(() => toDateString(new Date()));
    // The trends look past the month, which the month's own tab already draws by day
    const [granularity, setGranularity] = useState<Granularity>('month');
    const [categoryId, setCategoryId] = useState('');
    // Null until the person picks dates: the range then follows the grouping
    const [picked, setPicked] = useState<Range | null>(null);

    const range = useMemo(
        () => picked ?? defaultRange(granularity, today, weekStart),
        [picked, granularity, today, weekStart]
    );
    const problem: Problem | null =
        range.from > range.to
            ? 'rangeInvalid'
            : bucketCount(granularity, range, weekStart) > MAX_BUCKETS
              ? 'rangeTooLong'
              : null;
    const rangeName = useMemo(() => {
        if (problem === 'rangeInvalid') return null;
        const format = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });
        return format.formatRange(fromDateString(range.from), fromDateString(range.to));
    }, [locale, range, problem]);

    const { filter, buckets, total, compared, totals, counted, totalOf, labelOf, styleOf, pendingIds, sourceOf } =
        useSpendingReport({ granularity, range, categoryId, today, drawn: problem === null });

    // Pressing a row of the split changes the numbers above it, out of sight on a phone, so the new total is said
    const pick = (picked: string | null) => {
        setCategoryId(picked ?? '');
        const total = money(totalOf(picked));
        announce(picked === null ? t('pickedAll', { total }) : t('picked', { category: labelOf(picked), total }));
    };

    return (
        <section className="charts">
            <ScreenTitle className="visually-hidden">{tSummary('tabs.trends')}</ScreenTitle>

            <ChoiceGroup
                legend={t('group.title')}
                name="granularity"
                options={GRANULARITIES.map((value) => ({ value, label: t(`group.${value}`) }))}
                value={granularity}
                onChange={setGranularity}
            />

            <Disclosure className="charts__dates" summary={t('dates')} hint={rangeName} chevron keepMounted>
                <div className="charts__dates-panel">
                    <DateRangeFields
                        from={range.from}
                        to={range.to}
                        labels={{ from: t('from'), to: t('to') }}
                        invalid={problem !== null}
                        describedBy={problem ? `${id}-problem` : undefined}
                        onChange={(edge, day) => setPicked({ ...range, [edge]: day })}
                    />
                    {picked && (
                        <Button className="charts__reset" onClick={() => setPicked(null)}>
                            {t('resetRange')}
                        </Button>
                    )}
                </div>
            </Disclosure>

            {problem && (
                <Notice tone="danger" role="alert" id={`${id}-problem`}>
                    {t(problem)}
                </Notice>
            )}
            {problem !== 'rangeInvalid' && (
                <SpendingStats
                    totalCents={total}
                    compared={compared}
                    partial={compared !== null && compared.current.to !== range.to}
                    today={today}
                    category={filter === null ? undefined : labelOf(filter)}
                    totalRef={totalRef}
                />
            )}
            {problem === null && (
                <SpendingChart
                    buckets={buckets}
                    granularity={granularity}
                    today={today}
                    category={filter === null ? null : labelOf(filter)}
                />
            )}
            {problem !== 'rangeInvalid' && totals.length === 0 && <Notice tone="quiet">{t('empty')}</Notice>}
            {problem !== 'rangeInvalid' && (totals.length > 0 || filter !== null) && (
                <CategorySplit
                    totals={totals}
                    labelOf={labelOf}
                    styleOf={styleOf}
                    picked={filter}
                    onPick={pick}
                    onEmptied={() => totalRef.current?.focus()}
                />
            )}
            {problem !== 'rangeInvalid' && counted.length > 0 && (
                <CountedExpenses
                    key={`${granularity} ${range.from} ${range.to} ${filter}`}
                    groups={counted}
                    granularity={granularity}
                    pendingIds={pendingIds}
                    sourceOf={sourceOf}
                />
            )}
        </section>
    );
};

export { Charts };
