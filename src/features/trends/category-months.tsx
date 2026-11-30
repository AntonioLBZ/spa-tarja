import clsx from 'clsx';

import { MonthLabels } from './month-labels';

import type { CategoryStyle } from '@core/categories/category-style';
import type { CategoryTotal } from '@core/reports/charts';
import type { CSSProperties } from 'react';

interface CategoryMonth {
    /** YYYY-MM */
    month: string;
    totals: readonly CategoryTotal[];
}

interface CategoryMonthsProps {
    months: readonly CategoryMonth[];
    styleOf: (id: string) => CategoryStyle;
    /** The category picked in the split, whose parts stay bright while the others fade */
    picked: string | null;
}

// What each month went on: a column as tall as the whole month, cut into a part per category in its color, the
// biggest at the bottom. It is only a picture: the split under it names the categories and carries the numbers.
const CategoryMonths = (props: CategoryMonthsProps) => {
    const { months, styleOf, picked } = props;

    return (
        <div className="category-months" aria-hidden="true">
            <div className="category-months__plot" style={{ '--columns': months.length } as CSSProperties}>
                {months.map(({ month, totals }) => {
                    const all = totals.reduce((sum, item) => sum + item.totalCents, 0);
                    const ordered = [...totals].sort((a, b) => b.totalCents - a.totalCents);
                    return (
                        <span className="category-months__column" key={month}>
                            {all > 0 &&
                                ordered.map((item) => {
                                    const partClsx = clsx(
                                        'category-months__part',
                                        `category-months__part--${styleOf(item.categoryId).color}`,
                                        { 'category-months__part--dim': picked !== null && item.categoryId !== picked }
                                    );
                                    return (
                                        <span
                                            className={partClsx}
                                            key={item.categoryId}
                                            style={{ '--share': item.totalCents / all } as CSSProperties}
                                        />
                                    );
                                })}
                        </span>
                    );
                })}
            </div>
            <MonthLabels months={months.map((item) => item.month)} />
        </div>
    );
};

export { CategoryMonths, type CategoryMonth };
