import { Link } from '@tanstack/react-router';
import clsx from 'clsx';
import { useMemo, type CSSProperties } from 'react';

import { Amount } from '@/components/amount/amount';
import { Card, CardList } from '@/components/card/card';
import { useAmount, useMoney } from '@/lib/amounts';
import { useLocale } from '@/lib/i18n';
import { fromDateString } from '@core/basics/date';

import './month-bars.css';

interface MonthBar {
    /** YYYY-MM */
    month: string;
    /** Null when the month has nothing to show, as a saving without an income */
    cents: number | null;
}

interface MonthBarsProps {
    /** What the list holds, which names it */
    label: string;
    rows: readonly MonthBar[];
    /** Amounts that go either way, as what was saved: shown with their sign and color, below zero in danger */
    signed?: boolean;
    /** What a row without an amount says */
    missing?: string;
    current: string;
}

// A month a row: its name, a bar as long as its share of the biggest one and its amount. Each row leads to the Month
// tab on that month. The words say it all, so the bar is only a picture of it.
const MonthBars = (props: MonthBarsProps) => {
    const { label, rows, signed, missing, current } = props;
    const { locale } = useLocale();
    const money = useMoney();
    const amount = useAmount();
    const monthName = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'long' }), [locale]);
    const biggest = Math.max(1, ...rows.map((row) => Math.abs(row.cents ?? 0)));

    return (
        <CardList label={label} className="month-bars">
            {rows.map((row) => {
                const below = row.cents !== null && row.cents < 0;
                const rowClsx = clsx('month-bars__row', { 'month-bars__row--below': below });
                const cued = signed && row.cents !== null ? amount(row.cents, undefined, { cues: true }) : null;

                return (
                    <Card as="li" key={row.month} className={rowClsx}>
                        <Link
                            className="month-bars__link"
                            to="/summary"
                            search={row.month === current ? {} : { month: row.month }}
                        >
                            <span className="month-bars__name">
                                {monthName.format(fromDateString(`${row.month}-01`))}
                            </span>
                            <span className="month-bars__amount">
                                {row.cents === null ? (
                                    <span className="hint">{missing}</span>
                                ) : cued ? (
                                    <Amount {...cued} text={cued.sign ? cued.text : money(row.cents)} spokenSign />
                                ) : (
                                    money(row.cents)
                                )}
                            </span>
                            <span aria-hidden="true" className="month-bars__track">
                                <span
                                    className="month-bars__fill"
                                    style={{ '--share': Math.abs(row.cents ?? 0) / biggest } as CSSProperties}
                                />
                            </span>
                        </Link>
                    </Card>
                );
            })}
        </CardList>
    );
};

export { MonthBars, type MonthBar, type MonthBarsProps };
