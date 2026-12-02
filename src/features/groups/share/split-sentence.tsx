import clsx from 'clsx';
import { useEffect, useId, useRef, useState, type ReactNode, type Ref } from 'react';
import { useTranslations } from 'use-intl';

import { Notice } from '@/components/notice/notice';
import { useGroupWords } from '@/features/groups/words/use-group-words';

import { useSplitProblemText, type SharedTailState, type SplitPart } from './shared-tail';

import type { SharedGroup } from '@core/groups/shared-group';

import './split-sentence.css';

interface SplitSentenceProps {
    tail: SharedTailState;
    /** On the screen of a group, the one it is shared in, with nothing to choose: With is said, not asked */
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

interface SentenceProps extends SplitSentenceProps {
    group: SharedGroup;
    ids: Record<SplitPart, string>;
    // It replaces the sentence with no group, whose part had the focus
    chosenNow: boolean;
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

// The split of a shared expense said in one sentence, who it is with, who paid and how it is split, each part a button
// that opens its own dialog (ADR-0052)
const SplitSentence = (props: SplitSentenceProps) => {
    const { tail, fixed, tried } = props;
    const t = useTranslations('groups.share');
    const id = useId();
    const ids = { with: `${id}-with`, payer: `${id}-payer`, split: `${id}-split` };
    const withBad = tried && !tail.group;
    const groupId = tail.group?.id;
    const [shownGroupId, setShownGroupId] = useState(groupId);
    const [chosenNow, setChosenNow] = useState(false);
    if (shownGroupId !== groupId) {
        setShownGroupId(groupId);
        setChosenNow(shownGroupId === undefined);
    }

    if (tail.choices.length === 0) {
        return (
            <Notice tone={tried ? 'danger' : 'quiet'} role={tried ? 'alert' : undefined}>
                {t('none')}
            </Notice>
        );
    }

    if (tail.group) {
        return <Sentence group={tail.group} tail={tail} fixed={fixed} tried={tried} ids={ids} chosenNow={chosenNow} />;
    }

    return (
        <div className="split-sentence">
            <p className="split-sentence__line">
                {t.rich('sentence.withNone', {
                    pick: (chunks) => (
                        <Pick
                            label={t('sentence.withLabel', { value: textOf(chunks) })}
                            invalid={withBad}
                            describedBy={withBad ? ids.with : undefined}
                            onPick={() => tail.ask('with')}
                        >
                            {chunks}
                        </Pick>
                    ),
                })}
            </p>
            {withBad && (
                <Notice tone="danger" role="alert" id={ids.with}>
                    {t('withMissing')}
                </Notice>
            )}
        </div>
    );
};

const Sentence = (props: SentenceProps) => {
    const { group, tail, fixed, tried, ids, chosenNow } = props;
    const t = useTranslations('groups.share');
    const words = useGroupWords(group);
    const problemText = useSplitProblemText(group, tail);
    const payerBad = tried && tail.payer === null;
    const splitBad = tried && problemText !== null;
    const mode = t(`sentence.${tail.mode}`, { count: tail.inCount });
    const withRef = useRef<HTMLButtonElement>(null);

    // The first group chosen replaces the part that asked for it, which had the focus: it goes to the part that says it
    useEffect(() => {
        if (!chosenNow) return;
        if (document.activeElement === null || document.activeElement === document.body) withRef.current?.focus();
    }, [chosenNow]);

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
        <div className="split-sentence">
            <p className="split-sentence__line split-sentence__line--with">
                {t.rich('sentence.with', {
                    name: words.title,
                    pick: (chunks) =>
                        fixed ? (
                            chunks
                        ) : (
                            <Pick
                                ref={withRef}
                                label={t('sentence.withLabel', { value: textOf(chunks) })}
                                invalid={false}
                                onPick={() => tail.ask('with')}
                            >
                                {chunks}
                            </Pick>
                        ),
                })}
            </p>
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
        </div>
    );
};

export { SplitSentence, type SplitSentenceProps };
