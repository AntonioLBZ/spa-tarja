import clsx from 'clsx';
import { useEffect, useId, useRef, type ReactNode, type Ref } from 'react';
import { useTranslations } from 'use-intl';

import { Notice } from '@/components/notice/notice';
import { useGroupWords } from '@/features/groups/words/use-group-words';

import { useSplitProblemText, type SharedTailState, type SplitPart } from './shared-tail';

import type { SharedGroup } from '@core/groups/shared-group';

import './split-sentence.css';

interface SplitSentenceProps {
    tail: SharedTailState;
    /** On the screen of a group, the one it is shared in, with nothing to choose: who it is for is said, not asked */
    fixed: boolean;
    /** Add was pressed: a part left to fix is marked, with why under the sentence */
    tried: boolean;
}

interface PickProps {
    /** What the part chooses and the words it shows, as assistive technology names it */
    label: string;
    invalid: boolean;
    /** The id of what is said under the sentence about this part */
    describedBy?: string;
    onPick: () => void;
    ref?: Ref<HTMLButtonElement>;
    children: ReactNode;
}

interface WithProps {
    group: SharedGroup;
    pick: (chunks: ReactNode) => ReactNode;
}

interface SplitLineProps {
    group: SharedGroup;
    tail: SharedTailState;
    tried: boolean;
    ids: Record<SplitPart, string>;
}

// The text of a part as the copy gives it: its name has the words it shows, also while nothing is chosen
const textOf = (chunks: ReactNode): string =>
    typeof chunks === 'string' ? chunks : Array.isArray(chunks) ? chunks.map(textOf).join('') : '';

// A part of the sentence that opens the dialog where it is chosen
const Pick = (props: PickProps) => {
    const { label, invalid, describedBy, onPick, ref, children } = props;
    const pickClsx = clsx('split-sentence__pick', { 'split-sentence__pick--invalid': invalid });

    return (
        <button
            ref={ref}
            aria-describedby={describedBy}
            aria-haspopup="dialog"
            aria-invalid={invalid}
            aria-label={label}
            className={pickClsx}
            type="button"
            onClick={onPick}
        >
            {children}
        </button>
    );
};

// Who the expense is for, and when it is shared who paid and how it is split, in one sentence whose parts are buttons
// that open a dialog each (ADR-0052, ADR-0053)
const SplitSentence = (props: SplitSentenceProps) => {
    const { tail, fixed, tried } = props;
    const t = useTranslations('groups.share');
    const id = useId();
    const ids = { for: `${id}-for`, payer: `${id}-payer`, split: `${id}-split` };
    const group = tail.isShared ? tail.group : undefined;
    const forBad = tried && tail.isShared && !group;
    const forRef = useRef<HTMLButtonElement>(null);
    const chosen = tail.isShared ? (group?.id ?? '') : 'me';
    const shown = useRef(chosen);

    // A new choice may redraw the part that had the focus: the focus goes back to the part that says it
    useEffect(() => {
        if (shown.current === chosen) return;
        shown.current = chosen;
        if (document.activeElement === null || document.activeElement === document.body) forRef.current?.focus();
    }, [chosen]);

    const forPick = (chunks: ReactNode) =>
        fixed ? (
            chunks
        ) : (
            <Pick
                ref={forRef}
                label={t('sentence.forLabel', { value: textOf(chunks) })}
                invalid={forBad}
                describedBy={forBad ? ids.for : undefined}
                onPick={() => tail.ask('for')}
            >
                {chunks}
            </Pick>
        );

    return (
        <div className="split-sentence">
            <p className="split-sentence__line split-sentence__line--for">
                {!tail.isShared ? (
                    t.rich('sentence.forMe', { pick: forPick })
                ) : group ? (
                    <With group={group} pick={forPick} />
                ) : (
                    t.rich('sentence.withNone', { pick: forPick })
                )}
            </p>
            {group && <SplitLine group={group} tail={tail} tried={tried} ids={ids} />}
            {forBad && (
                <Notice tone="danger" role="alert" id={ids.for}>
                    {t('withMissing')}
                </Notice>
            )}
        </div>
    );
};

// The group or friend it is shared in, by the name the screens give it
const With = (props: WithProps) => {
    const { group, pick } = props;
    const t = useTranslations('groups.share');
    const words = useGroupWords(group);

    return t.rich('sentence.with', { name: words.title, pick });
};

// Who paid and how it is split, with what is left to fix in either
const SplitLine = (props: SplitLineProps) => {
    const { group, tail, tried, ids } = props;
    const t = useTranslations('groups.share');
    const words = useGroupWords(group);
    const problemText = useSplitProblemText(group, tail);
    const payerBad = tried && tail.payer === null;
    const splitBad = tried && problemText !== null;
    const mode = t(`sentence.${tail.mode}`, { count: tail.inCount });

    const payerPick = (chunks: ReactNode) => (
        <Pick
            label={t('sentence.payerLabel', { value: textOf(chunks) })}
            invalid={payerBad}
            describedBy={tail.payerGone ? ids.payer : undefined}
            onPick={() => tail.ask('payer')}
        >
            {chunks}
        </Pick>
    );

    return (
        <>
            <p className="split-sentence__line">
                <span className="split-sentence__part">
                    {tail.payer === null
                        ? t.rich('sentence.payerNone', { pick: payerPick })
                        : tail.payerIsMe
                          ? t.rich('sentence.youPaid', { pick: payerPick })
                          : t.rich('sentence.paid', { name: words.nameOf(tail.payer), pick: payerPick })}
                    <span aria-hidden="true">·</span>
                </span>
                <span className="split-sentence__part">
                    <Pick
                        label={t('sentence.splitLabel', { value: mode })}
                        invalid={splitBad}
                        describedBy={splitBad ? ids.split : undefined}
                        onPick={() => tail.ask('split')}
                    >
                        {mode}
                    </Pick>
                </span>
            </p>
            {tail.payerGone && !tried && (
                <p className="hint" id={ids.payer}>
                    {t('payerLeft')}
                </p>
            )}
            {payerBad && (
                <Notice tone="danger" role="alert" id={ids.payer}>
                    {t('payerLeft')}
                </Notice>
            )}
            {splitBad && (
                <Notice tone="danger" role="alert" id={ids.split}>
                    {problemText}
                </Notice>
            )}
        </>
    );
};

export { SplitSentence, type SplitSentenceProps };
