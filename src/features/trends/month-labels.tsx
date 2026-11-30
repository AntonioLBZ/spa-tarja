import { useMemo, type CSSProperties } from 'react';

import { useLocale } from '@/lib/i18n';
import { fromDateString } from '@core/basics/date';

interface MonthLabelsProps {
    months: readonly string[];
}

// The first letter of each month under the columns of a chart of the year, one per column
const MonthLabels = (props: MonthLabelsProps) => {
    const { months } = props;
    const { locale } = useLocale();
    const narrow = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'narrow' }), [locale]);

    return (
        <div className="month-labels" aria-hidden="true" style={{ '--columns': months.length } as CSSProperties}>
            {months.map((month) => (
                <span key={month}>{narrow.format(fromDateString(`${month}-01`))}</span>
            ))}
        </div>
    );
};

export { MonthLabels };
