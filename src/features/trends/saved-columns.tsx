import clsx from 'clsx';
import { useMemo, type CSSProperties } from 'react';
import { useTranslations } from 'use-intl';

import { Disclosure } from '@/components/disclosure/disclosure';
import { useMoney } from '@/lib/amounts';
import { useLocale } from '@/lib/i18n';
import { fromDateString } from '@core/basics/date';

import { MonthLabels } from './month-labels';

interface SavedMonth {
    /** YYYY-MM */
    month: string;
    /** What was left of the month, or null when it has no income */
    cents: number | null;
}

interface SavedColumnsProps {
    rows: readonly SavedMonth[];
}

// What each month saved as a column on both sides of a zero line: up in the accent while something was left, down in
// danger below zero, none for a month with no income. The table under it holds the numbers.
const SavedColumns = (props: SavedColumnsProps) => {
    const { rows } = props;
    const t = useTranslations('trends');
    const tCharts = useTranslations('charts');
    const { locale } = useLocale();
    const money = useMoney();
    const monthName = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'long' }), [locale]);

    const up = Math.max(0, ...rows.map((row) => row.cents ?? 0));
    const down = Math.max(0, ...rows.map((row) => -(row.cents ?? 0)));
    const span = Math.max(1, up + down);

    return (
        <div className="saved-columns">
            <div
                className="saved-columns__plot"
                aria-hidden="true"
                style={{ '--columns': rows.length, '--zero': up / span } as CSSProperties}
            >
                {rows.map((row) => {
                    const below = row.cents !== null && row.cents < 0;
                    const barClsx = clsx('saved-columns__bar', { 'saved-columns__bar--below': below });
                    return (
                        <span className="saved-columns__slot" key={row.month}>
                            {row.cents !== null && row.cents !== 0 && (
                                <span
                                    className={barClsx}
                                    style={{ '--share': Math.abs(row.cents) / span } as CSSProperties}
                                />
                            )}
                        </span>
                    );
                })}
            </div>
            <MonthLabels months={rows.map((row) => row.month)} />
            <Disclosure summary={tCharts('showNumbers')} chevron>
                <table className="trends__table">
                    <caption className="visually-hidden">{t('savedByMonth')}</caption>
                    <thead>
                        <tr>
                            <th scope="col">{tCharts('group.month')}</th>
                            <th scope="col">{t('savedColumn')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row) => (
                            <tr key={row.month}>
                                <th scope="row">{monthName.format(fromDateString(`${row.month}-01`))}</th>
                                <td>{row.cents === null ? t('noIncome') : money(row.cents)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Disclosure>
        </div>
    );
};

export { SavedColumns, type SavedMonth };
