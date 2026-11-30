import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useCategoryOptions } from '@/features/categories/use-category-options';
import { useYourExpenses } from '@/features/expenses/data/use-your-expenses';
import { categoriesQuery } from '@/lib/api';
import { useWeekStart } from '@/lib/i18n';
import { FALLBACK_CATEGORY_ID } from '@core/categories/categories';
import {
    categoryTotals,
    comparison,
    countedExpenses,
    spendingBuckets,
    spendingTotal,
    type Granularity,
    type Range,
} from '@core/reports/charts';

interface SpendingReportOptions {
    granularity: Granularity;
    range: Range;
    /** The category picked, or an empty string for all of them */
    categoryId: string;
    today: string;
    /** Whether the rows of the chart are worked out: a range too long to draw has none */
    drawn: boolean;
}

// The expenses the device holds, each filed under a category that exists
const useFiledExpenses = () => {
    const { expenses, pendingIds, sourceOf } = useYourExpenses();
    const { options: categoryOptions, labelOf, styleOf } = useCategoryOptions();
    const categories = useQuery(categoriesQuery());

    // An expense whose category is gone counts under the fallback, as it reads in the list. Until the categories are
    // known any custom one would look gone, so nothing is folded then.
    const known = useMemo(() => new Set(categoryOptions.map((option) => option.id)), [categoryOptions]);
    const categoriesKnown = categories.data !== undefined;
    const filed = useMemo(
        () =>
            categoriesKnown
                ? expenses.map((item) =>
                      known.has(item.categoryId) ? item : { ...item, categoryId: FALLBACK_CATEGORY_ID }
                  )
                : expenses,
        [expenses, known, categoriesKnown]
    );

    return { expenses, filed, known, labelOf, styleOf, pendingIds, sourceOf };
};

// Everything a screen of numbers reads from the expenses the device holds over a range: the rows of the chart, the
// total and its comparison, the split by category and the expenses each row counts
const useSpendingReport = (options: SpendingReportOptions) => {
    const { granularity, range, categoryId, today, drawn } = options;
    const { filed, known, labelOf, styleOf, pendingIds, sourceOf } = useFiledExpenses();
    const weekStart = useWeekStart();
    const filter = known.has(categoryId) ? categoryId : null;

    const buckets = useMemo(
        () => (drawn ? spendingBuckets(filed, { granularity, range, categoryId: filter, weekStart }) : []),
        [drawn, filed, granularity, range, filter, weekStart]
    );
    const total = useMemo(() => spendingTotal(filed, { range, categoryId: filter }), [filed, range, filter]);
    // The range, or its days up to today, and the same span of the calendar before it, in the same category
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
    const counted = useMemo(
        () => countedExpenses(filed, { granularity, range, categoryId: filter, weekStart }),
        [filed, granularity, range, filter, weekStart]
    );
    const totalOf = (picked: string | null) => spendingTotal(filed, { range, categoryId: picked });

    return {
        filter,
        buckets,
        total,
        compared,
        totals,
        counted,
        totalOf,
        labelOf,
        styleOf,
        pendingIds,
        sourceOf,
    };
};

export { useFiledExpenses, useSpendingReport, type SpendingReportOptions };
