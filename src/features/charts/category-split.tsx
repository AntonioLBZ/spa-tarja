import clsx from 'clsx';
import { useMemo, useRef, type CSSProperties } from 'react';
import { useTranslations } from 'use-intl';

import { Card, CardList } from '@/components/card/card';
import { Icon } from '@/components/icon/icon';
import { CategoryBadge } from '@/features/categories/category-badge';
import { useMoney } from '@/lib/amounts';
import { useLocale } from '@/lib/i18n';

import type { BudgetUse } from '@core/budgets/budget';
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
    /** The use of the limit each category holds, shown under its row; none when the range isn't one month */
    limits?: ReadonlyMap<string, BudgetUse>;
}

// What each category took: one strip cut into a segment per category in its color, and under it a row for each with
// its icon and name (the color alone says nothing), its amount and its share. The biggest comes first, and the ones
// that took the same go in the order of the names that are read. Pressing a row picks its category, and pressing it again
// lets go of it (ADR-0043). The picked one stays at the end, at zero, when it took nothing.
const CategorySplit = (props: CategorySplitProps) => {
    const { totals, labelOf, styleOf, picked, onPick, onEmptied, limits } = props;
    const t = useTranslations('charts');
    const tBudgets = useTranslations('budgets');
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
        // Each segment starts where the ones before it end
        return ordered.reduce<(CategoryTotal & { start: number; share: number })[]>((done, item) => {
            const last = done.at(-1);
            const share = all === 0 ? 0 : item.totalCents / all;
            done.push({ ...item, start: last ? last.start + last.share : 0, share });
            return done;
        }, []);
    }, [totals, picked, labelOf, locale]);
    const drawn = segments.filter((segment) => segment.share > 0);

    const limitText = (use: BudgetUse) => {
        const of = tBudgets('bar.of', { spent: money(use.spentCents), limit: money(use.limitCents) });
        const over =
            use.state === 'over'
                ? ` · ${tBudgets('bar.over', { amount: money(use.spentCents - use.limitCents) })}`
                : '';
        return `${of} · ${use.percent} %${over}`;
    };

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
            <div className="category-split__strip" aria-hidden="true">
                {drawn.map((segment) => {
                    const segmentClsx = clsx(
                        'category-split__segment',
                        `category-split__segment--${styleOf(segment.categoryId).color}`,
                        { 'category-split__segment--dim': picked !== null && segment.categoryId !== picked }
                    );

                    return (
                        <span
                            className={segmentClsx}
                            key={segment.categoryId}
                            style={{ '--start': segment.start, '--share': segment.share } as CSSProperties}
                        />
                    );
                })}
                {drawn.slice(1).map((segment) => (
                    <span
                        className="category-split__gap"
                        key={segment.categoryId}
                        style={{ '--start': segment.start } as CSSProperties}
                    />
                ))}
            </div>
            <p className="hint">{t('pickHint')}</p>
            <CardList label={t('byCategory')}>
                {segments.map((segment) => {
                    const isPicked = segment.categoryId === picked;
                    const use = limits?.get(segment.categoryId);
                    const rowClsx = clsx('category-split__row', {
                        'category-split__row--picked': isPicked,
                        'category-split__row--dim': picked !== null && !isPicked,
                    });

                    return (
                        <Card as="li" className={rowClsx} key={segment.categoryId}>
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
                                {use && (
                                    <SplitLimit
                                        text={limitText(use)}
                                        over={use.state === 'over'}
                                        use={Math.min(use.percent, 100) / 100}
                                    />
                                )}
                            </button>
                        </Card>
                    );
                })}
            </CardList>
        </div>
    );
};

interface SplitLimitProps {
    /** What the words say: spent, the limit, the use and how far over */
    text: string;
    over: boolean;
    /** The share of the limit used, up to 1 */
    use: number;
}

// How much of its limit a category has used in the month: the words say it all, the track is only a picture of it
const SplitLimit = (props: SplitLimitProps) => {
    const { text, over, use } = props;
    const limitClsx = clsx('category-split__limit', { 'category-split__limit--over': over });

    return (
        <span className={limitClsx}>
            <span className="category-split__limit-text">{text}</span>
            <span aria-hidden="true" className="category-split__track">
                <span className="category-split__fill" style={{ '--use': use } as CSSProperties} />
            </span>
        </span>
    );
};

export { CategorySplit, type CategorySplitProps };
