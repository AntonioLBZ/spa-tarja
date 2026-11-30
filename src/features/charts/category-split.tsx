import clsx from 'clsx';
import { useMemo, useRef, type CSSProperties } from 'react';
import { useTranslations } from 'use-intl';

import { Icon } from '@/components/icon/icon';
import { CategoryBadge } from '@/features/categories/category-badge';
import { useMoney } from '@/lib/amounts';
import { useLocale } from '@/lib/i18n';

import type { CategoryStyle } from '@core/categories/category-style';
import type { CategoryTotal } from '@core/reports/charts';

import './category-split.css';

interface CategorySplitProps {
    totals: readonly CategoryTotal[];
    labelOf: (id: string) => string;
    styleOf: (id: string) => CategoryStyle;
    /** The category the chart is narrowed to, or null for all of them */
    picked: string | null;
    /** Picks a category, or null to go back to all of them */
    onPick: (id: string | null) => void;
    /** Takes the focus when the row that had it goes away with nothing left to take it */
    onEmptied: () => void;
}

// What each category took: a row for each with its icon and name (the color alone says nothing), its amount and its
// share, and under them a bar in its color as long as that share, which is the row's edge. The biggest comes first, and the ones
// that took the same go in the order of the names that are read. Pressing a row picks its category, and pressing it again
// lets go of it (ADR-0043). The picked one stays at the end, at zero, when it took nothing.
const CategorySplit = (props: CategorySplitProps) => {
    const { totals, labelOf, styleOf, picked, onPick, onEmptied } = props;
    const t = useTranslations('charts');
    const { locale } = useLocale();
    const money = useMoney();
    const root = useRef<HTMLDivElement>(null);

    const percent = useMemo(
        () => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }),
        [locale]
    );
    const segments = useMemo(() => {
        const all = totals.reduce((sum, item) => sum + item.totalCents, 0);
        const ordered = [...totals].sort(
            (a, b) => b.totalCents - a.totalCents || labelOf(a.categoryId).localeCompare(labelOf(b.categoryId), locale)
        );
        if (picked !== null && !ordered.some((item) => item.categoryId === picked)) {
            ordered.push({ categoryId: picked, totalCents: 0 });
        }
        return ordered.map((item) => ({ ...item, share: all === 0 ? 0 : item.totalCents / all }));
    }, [totals, picked, labelOf, locale]);

    // A picked row at zero goes away when it is let go of, so the focus moves to the first row that stays
    const press = (categoryId: string, isPicked: boolean, totalCents: number) => {
        if (isPicked && totalCents === 0) {
            const next = root.current?.querySelector<HTMLButtonElement>(
                '.category-split__row:not(.category-split__row--picked) .category-split__pick'
            );
            if (next) next.focus();
            else onEmptied();
        }
        onPick(isPicked ? null : categoryId);
    };

    return (
        <div className="category-split" ref={root}>
            <p className="hint">{t('pickHint')}</p>
            <ul aria-label={t('byCategory')} className="category-split__list" role="list">
                {segments.map((segment) => {
                    const isPicked = segment.categoryId === picked;
                    const rowClsx = clsx('category-split__row', {
                        'category-split__row--picked': isPicked,
                        'category-split__row--dim': picked !== null && !isPicked,
                    });
                    const barClsx = clsx(
                        'category-split__bar',
                        `category-split__bar--${styleOf(segment.categoryId).color}`
                    );

                    return (
                        <li className={rowClsx} key={segment.categoryId}>
                            <button
                                aria-pressed={isPicked}
                                className="category-split__pick"
                                type="button"
                                onClick={() => press(segment.categoryId, isPicked, segment.totalCents)}
                            >
                                <span className="category-split__name">
                                    <CategoryBadge style={styleOf(segment.categoryId)} />
                                    <span className="category-split__label">{labelOf(segment.categoryId)}</span>
                                </span>
                                <span className="category-split__amount">{money(segment.totalCents)}</span>
                                <span className="category-split__share">{percent.format(segment.share)}</span>
                                <span className="category-split__mark" aria-hidden="true">
                                    {isPicked && <Icon name="check" />}
                                </span>
                                <span aria-hidden="true" className="category-split__track">
                                    <span className={barClsx} style={{ '--share': segment.share } as CSSProperties} />
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};

export { CategorySplit, type CategorySplitProps };
