import clsx from 'clsx';
import { useMemo, type CSSProperties } from 'react';
import { useTranslations } from 'use-intl';

import { CategoryBadge } from '@/features/categories/category-badge';
import { useCategoryOptions } from '@/features/categories/use-category-options';
import { useYourExpenses } from '@/features/expenses/data/use-your-expenses';
import { useMoney } from '@/lib/amounts';
import { TOTAL_SCOPE, budgetUses } from '@core/budgets/budget';

import { useBudgets } from './use-budgets';

import './budget-bars.css';

interface BudgetBarsProps {
    month: string;
}

// How much of each limit the month holds has been used: the total first, then the categories that have one. The words
// say it all, so the bar itself is only a picture of it, and the edge of its row.
const BudgetBars = (props: BudgetBarsProps) => {
    const { month } = props;
    const t = useTranslations('budgets');
    const { expenses } = useYourExpenses();
    const { budgets, scopes, categoryOf } = useBudgets();
    const { labelOf, styleOf } = useCategoryOptions();

    const uses = useMemo(
        () => budgetUses({ month, expenses, budgets, scopes, categoryOf }),
        [month, expenses, budgets, scopes, categoryOf]
    );
    const money = useMoney();
    if (uses.length === 0) return null;

    return (
        <ul aria-label={t('title')} className="budget-bars" role="list">
            {uses.map((use) => {
                const over = use.state === 'over';
                const barClsx = clsx('budget-bar', { 'budget-bar--over': over });

                return (
                    <li key={use.scope} className={barClsx}>
                        <div className="budget-bar__head">
                            <span className="budget-bar__name">
                                {use.scope === TOTAL_SCOPE ? (
                                    t('total')
                                ) : (
                                    <>
                                        <CategoryBadge style={styleOf(use.scope)} />
                                        {labelOf(use.scope)}
                                    </>
                                )}
                            </span>
                            <span className="budget-bar__percent">{use.percent} %</span>
                        </div>
                        <p className="hint">
                            {t('bar.of', { spent: money(use.spentCents), limit: money(use.limitCents) })}
                            {over && ` · ${t('bar.over', { amount: money(use.spentCents - use.limitCents) })}`}
                        </p>
                        <div aria-hidden className="budget-bar__track">
                            <div
                                className="budget-bar__fill"
                                style={{ '--use': Math.min(use.percent, 100) / 100 } as CSSProperties}
                            />
                        </div>
                    </li>
                );
            })}
        </ul>
    );
};

export { BudgetBars, type BudgetBarsProps };
