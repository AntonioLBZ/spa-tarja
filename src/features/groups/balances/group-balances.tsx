import { type ReactNode } from 'react';
import { useTranslations } from 'use-intl';

import { Amount } from '@/components/amount/amount';
import { Button } from '@/components/button/button';
import { Disclosure } from '@/components/disclosure/disclosure';
import { Icon } from '@/components/icon/icon';
import { Notice } from '@/components/notice/notice';
import { Sheet } from '@/components/sheet/sheet';
import { useGroupWords } from '@/features/groups/words/use-group-words';
import { useAmount } from '@/lib/amounts';

import type { Debt } from '@core/groups/balance';
import type { SharedGroup } from '@core/groups/shared-group';

import './group-balances.css';

interface GroupBalancesProps {
    group: SharedGroup;
    /** The debts the group shows, pair by pair or simplified */
    debts: readonly Debt[];
    /** Takes a debt to settle up; without it, as in a closed group, no line offers it */
    onSettle?: (debt: Debt) => void;
    /** Settle up, at the end of the row of the label (ADR-0041) */
    action?: ReactNode;
}

// The balances of a group: your balance, folded over your debts, and the debts between the others folded apart (ADR-0051)
const GroupBalances = (props: GroupBalancesProps) => {
    const { group, debts, onSettle, action } = props;
    const t = useTranslations('groups');
    const words = useGroupWords(group);
    const amount = useAmount();
    const me = group.me;
    const yours = debts.filter((debt) => debt.from === me || debt.to === me);
    const others = debts.filter((debt) => debt.from !== me && debt.to !== me);
    // What your lines add up to, which is your balance
    const total = yours.reduce((sum, debt) => sum + (debt.to === me ? debt.cents : -debt.cents), 0);
    const totalText = total > 0 ? t('debts.youGetBack') : total < 0 ? t('debts.youOweAll') : t('debts.youEven');
    // A settlement is only between two members who haven't left
    const present = (memberId: string) =>
        group.members.some((member) => member.id === memberId && member.leftAt === null);

    // Yours from your side, with the cues; one between the others in plain figures, as it goes neither way for you
    const line = (debt: Debt) => {
        const from = words.nameOf(debt.from);
        const to = words.nameOf(debt.to);
        const sentence = words.debt(debt);
        const settles = onSettle && present(debt.from) && present(debt.to);
        const short =
            debt.to === me
                ? t('debts.lineOwesYou', { name: from })
                : debt.from === me
                  ? t('debts.lineYouOwe', { name: to })
                  : t('debts.lineOthers', { from, to });
        const figure =
            debt.to === me || debt.from === me
                ? amount(debt.to === me ? debt.cents : -debt.cents, group.currency, { cues: true, arrow: true })
                : amount(debt.cents, group.currency);

        return (
            <li className="group-balances__debt" key={`${debt.from} ${debt.to}`}>
                <span className="visually-hidden">{sentence}</span>
                <span className="group-balances__line" aria-hidden="true">
                    <span className="group-balances__text">{short}</span>
                    <Amount {...figure} />
                </span>
                {settles && (
                    <Button
                        ghost
                        glyph
                        aria-label={t('settle.lineItem', { debt: sentence })}
                        onClick={() => onSettle(debt)}
                    >
                        <Icon name="payments" />
                    </Button>
                )}
            </li>
        );
    };

    return (
        <Sheet label={t('debts.label')} action={action}>
            {group.simplifyDebts && <Notice tone="quiet">{t('debts.simplified')}</Notice>}
            {debts.length === 0 && <p className="group-balances__none">{t('debts.none')}</p>}
            {yours.length === 0 && debts.length > 0 && <p className="group-balances__none">{t('debts.youNone')}</p>}
            {yours.length > 0 && (
                <Disclosure
                    className="group-balances__group group-balances__yours"
                    chevron
                    wideChevron
                    summary={
                        <span className="group-balances__head">
                            <span className="group-balances__text">{totalText}</span>{' '}
                            {total !== 0 && <Amount {...amount(total, group.currency, { cues: true, arrow: true })} />}
                        </span>
                    }
                >
                    <ul className="group-balances" role="list">
                        {yours.map(line)}
                    </ul>
                </Disclosure>
            )}
            {others.length > 0 && (
                <Disclosure
                    className="group-balances__group group-balances__others"
                    chevron
                    wideChevron
                    defaultOpen={yours.length === 0}
                    summary={<span className="group-balances__head">{t('debts.others')}</span>}
                    hint={t('debts.othersCount', { count: others.length })}
                >
                    <ul className="group-balances" role="list">
                        {others.map(line)}
                    </ul>
                </Disclosure>
            )}
        </Sheet>
    );
};

export { GroupBalances, type GroupBalancesProps };
