import { useId, useMemo, useState } from 'react';
import { useTranslations } from 'use-intl';

import { Button } from '@/components/button/button';
import { Checkbox } from '@/components/checkbox/checkbox';
import { FieldBox } from '@/components/field/field';
import { SpokenHint } from '@/components/field/spoken-hint';
import { Notice } from '@/components/notice/notice';
import { PaymentFields, type PaymentState } from '@/features/expenses/form/payment-fields';
import { newEntry } from '@/features/groups/data/new-entry';
import { useGroups } from '@/features/groups/data/use-ledgers';
import { useGroupWords } from '@/features/groups/words/use-group-words';
import { useAmountPlaceholder, useMoney } from '@/lib/amounts';
import { useUser } from '@/lib/auth';
import { useLocale } from '@/lib/i18n';
import { readSharedWith } from '@/lib/offline';
import { randomSeed } from '@/lib/random';
import { formatAmountInput, parseAmount } from '@core/basics/money';
import { SPLIT_MODES } from '@core/groups/shared-entry';
import { canonicalMember } from '@core/groups/shared-member';
import {
    HUNDRED_PERCENT,
    equalPercents,
    percentLeft,
    percentsOf,
    splitByPercent,
    splitEqually,
    splitExactly,
    unassignedCents,
} from '@core/groups/split';

import { groupsFirst } from './use-group-options';

import type { Share, SharedEntry, SplitMode } from '@core/groups/shared-entry';
import type { SharedExpenseEntry } from '@core/groups/shared-expense';
import type { SharedGroup } from '@core/groups/shared-group';

import './shared-tail.css';

// The shared tail as the form holds it while it is open. The group and who is out are ids, which may stop naming
// somebody who can take part: a group that closes is none until another is picked, and a member who left is no longer
// counted as out. A payer who stops being there is not replaced.
interface SharedDraft {
    // Picked in For; null is none
    groupId: string | null;
    // Null is the person
    paidBy: string | null;
    mode: SplitMode;
    // The members left out
    out: readonly string[];
    // What was typed in the percentages or the amounts since the mode was chosen
    typed: TypedShares | null;
    // The shares of the entry being edited, kept while nothing of the split is touched, as splitting its percentages
    // again may move a cent. A copy is a new expense and has none.
    saved: SavedShares | null;
}

// The shares of an entry, for the total they add up to
interface SavedShares {
    amountCents: number;
    shares: Share[];
}

// An expense of the group that the form edits, or copies into a new one
interface EntrySource {
    entry: SharedExpenseEntry;
    copy: boolean;
}

// The shares as typed, by member, valid only for the members who were in, and for amounts the total, when typed
interface TypedShares {
    key: string;
    values: Readonly<Record<string, string>>;
}

// What the head of the form says of the expense
interface SharedHead {
    text: string;
    categoryId: string;
    amountCents: number;
    date: string;
}

interface SharedPeopleProps {
    group: SharedGroup;
    tail: SharedTailState;
    tried: boolean;
}

interface SharedPaymentProps {
    tail: SharedTailState;
    payment: PaymentState;
}

type SharedTailState = ReturnType<typeof useSharedTail>;

// A part of the sentence of the split, each with a dialog of its own (ADR-0052, ADR-0053)
type SplitPart = 'for' | 'payer' | 'split';

// Why the shares can't be saved yet. `left` is what is left to assign, or over it when negative: hundredths of a percent
// by percent, cents by amount.
type SplitProblem = { kind: 'nobody' } | { kind: 'invalid'; ids: readonly string[] } | { kind: 'left'; left: number };

const START: SharedDraft = {
    groupId: null,
    paidBy: null,
    mode: 'equal',
    out: [],
    typed: null,
    saved: null,
};

// A percentage as typed, in hundredths of a percent, the way an amount is read in cents; none past 100 %
const parsePercent = (text: string, locale: string): number | null => {
    const basisPoints = parseAmount(text.replace(/%/g, ''), locale);
    return basisPoints !== null && basisPoints <= HUNDRED_PERCENT ? basisPoints : null;
};

// The shares worked out in cents for the mode, or why they can't be yet
const splitOf = (
    mode: SplitMode,
    amount: number | null,
    values: ReadonlyArray<{ memberId: string; value: number | null }>,
    seed: number
): { shares: Share[] | null; problem: SplitProblem | null } => {
    if (values.length === 0) return { shares: null, problem: { kind: 'nobody' } };
    const ids = values.map((item) => item.memberId);
    if (mode === 'equal') return { shares: amount === null ? null : splitEqually(amount, ids, seed), problem: null };
    // The amounts wait for the total they are typed against
    if (mode === 'exact' && amount === null) return { shares: null, problem: null };

    const invalid = values.filter((item) => item.value === null).map((item) => item.memberId);
    if (invalid.length > 0) return { shares: null, problem: { kind: 'invalid', ids: invalid } };
    const typed = values.map((item) => ({ memberId: item.memberId, value: item.value ?? 0 }));

    if (mode === 'percent') {
        const percents = typed.map((item) => ({ memberId: item.memberId, basisPoints: item.value }));
        const left = percentLeft(percents);
        if (left !== 0) return { shares: null, problem: { kind: 'left', left } };
        return { shares: amount === null ? null : splitByPercent(amount, percents, seed), problem: null };
    }

    const parts = typed.map((item) => ({ memberId: item.memberId, cents: item.value }));
    const left = unassignedCents(amount ?? 0, parts);
    if (left !== 0) return { shares: null, problem: { kind: 'left', left } };
    return { shares: splitExactly(amount ?? 0, parts), problem: null };
};

// Where the tail of an entry starts: its payer, its mode and who is in, with the percentages as its shares over the
// amount and the amounts as saved. A merged placeholder is read as its target, and somebody who left can't take part,
// so an edit keeps the saved shares only when everybody in them still can. A copy keeps none: its cents left are drawn.
const draftOfEntry = (group: SharedGroup, entry: SharedExpenseEntry, copy: boolean, locale: string): SharedDraft => {
    const present = group.members.filter((member) => member.leftAt === null).map((member) => member.id);
    const cents = new Map<string, number>();
    for (const share of entry.shares) {
        const memberId = canonicalMember(group.members, share.memberId);
        cents.set(memberId, (cents.get(memberId) ?? 0) + share.cents);
    }
    const inIds = present.filter((memberId) => cents.has(memberId));
    const shares = inIds.map((memberId) => ({ memberId, cents: cents.get(memberId)! }));
    const keptCents = shares.reduce((sum, share) => sum + share.cents, 0);
    const texts = (values: readonly number[]) =>
        Object.fromEntries(inIds.map((memberId, index) => [memberId, formatAmountInput(values[index]!, locale)]));

    const typed: TypedShares | null =
        entry.split === 'percent'
            ? {
                  key: inIds.join(),
                  values: texts(percentsOf(keptCents, shares).map((percent) => percent.basisPoints)),
              }
            : entry.split === 'exact'
              ? { key: `${entry.amountCents}:${inIds.join()}`, values: texts(shares.map((share) => share.cents)) }
              : null;

    return {
        groupId: group.id,
        paidBy: canonicalMember(group.members, entry.paidBy),
        mode: entry.split,
        out: present.filter((memberId) => !cents.has(memberId)),
        typed,
        saved: !copy && keptCents === entry.amountCents ? { amountCents: entry.amountCents, shares } : null,
    };
};

// The open groups, then the open friends, as the Groups tab lists them
const openChoices = (groups: readonly SharedGroup[]): SharedGroup[] => {
    return groupsFirst(groups.filter((group) => group.closed === null));
};

// The tail of a shared expense: whether the expense is shared at all, the group or friend, who paid and how it is split,
// in cents. Given a group, it is shared there; otherwise in one of the person's open groups and friends, from the one
// it starts in, if any, else Just me. Given an entry of that group too, it starts from it.
const useSharedTail = (
    fixed: SharedGroup | undefined,
    totalCents: number | null,
    payment: PaymentState,
    source: EntrySource | null = null,
    startGroupId?: string
) => {
    const { groups } = useGroups();
    const { locale } = useLocale();
    const [initial] = useState<SharedDraft>(() =>
        fixed && source
            ? draftOfEntry(fixed, source.entry, source.copy, locale)
            : { ...START, groupId: fixed?.id ?? startGroupId ?? null }
    );
    const [draft, setDraft] = useState<SharedDraft>(initial);
    const startsShared = initial.groupId !== null;
    // Shared, or Just me, as the first part of the sentence says
    const [isShared, setShared] = useState(startsShared);
    // The part of the sentence of the split whose dialog is open, if any
    const [asking, setAsking] = useState<SplitPart | null>(null);
    // Picks who gets the cents left of an equal split: drawn once per expense, so the amounts don't move as it is typed
    const [seed, setSeed] = useState(randomSeed);
    const user = useUser();
    const [remembered, setRemembered] = useState(() => readSharedWith(user.id));
    const choices = useMemo(() => (fixed ? [fixed] : openChoices(groups)), [fixed, groups]);

    // The one picked, never guessed: none when it closed while the form is open (ADR-0053)
    const group = choices.find((item) => item.id === draft.groupId);
    // Those who can take part: a member who left, or was merged, can't
    const present = group?.members.filter((member) => member.leftAt === null) ?? [];
    const me = group?.me ?? null;
    // As they are listed: the person first, the others in the order of the group
    const people = [...present.filter((member) => member.id === me), ...present.filter((member) => member.id !== me)];
    // Null is nobody yet: the one who paid is gone, and a payer is never guessed
    const payer = draft.paidBy === null ? me : (present.find((member) => member.id === draft.paidBy)?.id ?? null);
    const payerGone = draft.paidBy !== null && payer === null;
    const payerIsMe = payer !== null && payer === me;
    const inIds = present.filter((member) => !draft.out.includes(member.id)).map((member) => member.id);
    const amount = totalCents !== null && totalCents >= 1 ? totalCents : null;

    // The percentages start from 100 % split evenly, the amounts from the equal split, until one is typed
    const key = draft.mode === 'exact' ? `${amount}:${inIds.join()}` : inIds.join();
    const startTexts = (): string[] => {
        if (draft.mode === 'percent') {
            return equalPercents(inIds, seed).map((percent) => formatAmountInput(percent.basisPoints, locale));
        }
        if (amount === null) return inIds.map(() => '');
        const equally = splitEqually(amount, inIds, seed) ?? [];
        return inIds.map((memberId) =>
            formatAmountInput(equally.find((share) => share.memberId === memberId)?.cents ?? 0, locale)
        );
    };
    const texts: Readonly<Record<string, string>> =
        draft.mode === 'equal'
            ? {}
            : draft.typed?.key === key
              ? draft.typed.values
              : Object.fromEntries(startTexts().map((text, index) => [inIds[index]!, text]));
    const parse = draft.mode === 'percent' ? parsePercent : parseAmount;
    const split = splitOf(
        draft.mode,
        amount,
        inIds.map((memberId) => ({ memberId, value: parse(texts[memberId] ?? '', locale) })),
        seed
    );
    const kept = draft.saved !== null && draft.saved.amountCents === amount ? draft.saved.shares : null;
    const shares = kept ?? split.shares;
    const problem = kept ? null : split.problem;
    // The schema's rule: whoever pays by card has a share
    const cardWithoutYou =
        payerIsMe &&
        payment.payment !== 'direct' &&
        (shares ? !shares.some((share) => share.memberId === me) : !inIds.includes(me));
    const valid =
        group !== undefined &&
        payer !== null &&
        shares !== null &&
        shares.length > 0 &&
        problem === null &&
        !cardWithoutYou;

    // What each member who can take part shows: nothing when out or when their part comes to nothing; else, split
    // equally, their share once there is an amount, and otherwise what is typed for them
    const rows = people.map((member) => {
        const isIn = inIds.includes(member.id);
        const share = shares?.find((item) => item.memberId === member.id)?.cents ?? 0;
        return {
            id: member.id,
            isIn,
            cents: isIn && draft.mode === 'equal' && share > 0 ? share : null,
            text: isIn && draft.mode !== 'equal' ? (texts[member.id] ?? '') : null,
            invalid: problem?.kind === 'invalid' && problem.ids.includes(member.id),
        };
    });

    return {
        isShared,
        choices,
        group,
        // The group or friend used last on the device, while it is still one to choose
        lastUsed: choices.some((item) => item.id === remembered) ? remembered : null,
        people,
        payer,
        payerGone,
        payerIsMe,
        cardWithoutYou,
        rows,
        mode: draft.mode,
        problem,
        valid,
        inCount: inIds.length,
        asking,
        ask: setAsking,
        // The day the payer's card charges it; only the payer says how they paid
        chargeDate: payerIsMe ? payment.chargeDate : null,
        // Shared in a group: the one it was in keeps what was typed for it
        pickGroup: (groupId: string) => {
            if (groupId !== group?.id) setDraft({ ...START, mode: draft.mode, groupId });
            setShared(true);
            setAsking(null);
        },
        // Just me: the shared tail is kept, out of sight, for a way back
        pickMe: () => {
            setShared(false);
            setAsking(null);
        },
        // Somebody else pays now: only the payer says how they paid
        pickPayer: (memberId: string) => {
            setDraft({ ...draft, paidBy: memberId });
            setAsking(null);
            if (memberId !== me) payment.reset();
        },
        pickMode: (mode: SplitMode) => setDraft({ ...draft, mode, typed: null, saved: null }),
        type: (memberId: string, text: string) => {
            setDraft({ ...draft, typed: { key, values: { ...texts, [memberId]: text } }, saved: null });
        },
        take: (memberId: string, isIn: boolean) => {
            const out = draft.out.filter((id) => id !== memberId);
            setDraft({ ...draft, out: isIn ? out : [...out, memberId], saved: null });
        },
        // The entry, with the group to write it in, while it can be saved. An edit keeps the id, the day it was made and
        // the card of a payer who isn't the person, and is later than the version it replaces (ADR-0005).
        entryOf: (head: SharedHead): { group: SharedGroup; entry: SharedEntry } | null => {
            if (!group || !valid || payer === null || shares === null) return null;
            const edited = source && !source.copy ? source.entry : null;
            const theirCard = edited !== null && !payerIsMe && payer === canonicalMember(group.members, edited.paidBy);
            const fields = {
                kind: 'expense' as const,
                ...head,
                paidBy: payer,
                split: draft.mode,
                shares,
                payment: payerIsMe ? payment.payment : theirCard ? edited.payment : 'direct',
                chargeDate: payerIsMe ? payment.chargeDate : theirCard ? edited.chargeDate : null,
            };
            if (!edited) return { group, entry: newEntry(group, fields) };
            const entry = {
                ...fields,
                id: edited.id,
                currency: edited.currency,
                createdAt: edited.createdAt,
                updatedAt: Math.max(Date.now(), edited.updatedAt + 1),
                deletedAt: null,
            };
            return { group, entry };
        },
        // Back to where it starts, in the same group, for a new expense with a seed of its own
        reset: () => {
            setDraft({ ...START, groupId: group?.id ?? null });
            setShared(startsShared);
            setRemembered(readSharedWith(user.id));
            setSeed(randomSeed());
            setAsking(null);
        },
    };
};

// Why the shares can't be saved yet, in words: nobody in, a value that is no number, or what is left or over
const useSplitProblemText = (group: SharedGroup | undefined, tail: SharedTailState): string | null => {
    const t = useTranslations('groups.share');
    const { locale } = useLocale();
    const format = useMoney();
    const percentFormat = useMemo(
        () => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 }),
        [locale]
    );
    const { mode, problem } = tail;
    if (!group || !problem) return null;

    const byPercent = mode === 'percent';
    if (problem.kind === 'nobody') return t('nobody');
    if (problem.kind === 'invalid') return t(byPercent ? 'percentInvalid' : 'amountInvalid');
    const left = Math.abs(problem.left);
    if (byPercent) {
        const percent = percentFormat.format(left / HUNDRED_PERCENT);
        return problem.left > 0 ? t('percentLeft', { percent }) : t('percentOver', { percent });
    }
    const amount = format(left, group.currency);
    return problem.left > 0 ? t('unassigned', { amount }) : t('over', { amount });
};

// Who is in and how it is split, with the share of each and what keeps it from adding up
const SharedPeople = (props: SharedPeopleProps) => {
    const { group, tail, tried } = props;
    const t = useTranslations('groups.share');
    const words = useGroupWords(group);
    const id = useId();
    const { mode, problem } = tail;
    const byPercent = mode === 'percent';
    // Once Add was pressed, shares that don't add up are each marked, as what is left is an error then
    const sumBad = tried && problem?.kind === 'left';
    const format = useMoney();
    const amountPlaceholder = useAmountPlaceholder();
    const problemText = useSplitProblemText(group, tail);
    // What is left to assign is said quietly while typing, and as an error once Add was pressed
    const leftQuiet = problem?.kind === 'left' && problem.left > 0 && !tried;
    // The symbol the amounts are drawn with, the one the person chose for the app's currency
    const currencySign =
        format(0, group.currency)
            .split('')
            .filter((char) => !/[\d\s.,\u00a0\u202f-]/.test(char))
            .join('') || group.currency;
    const money = (cents: number) => format(cents, group.currency);

    return (
        <>
            <fieldset className="shared-people">
                <legend className="shared-people__legend">{t('people')}</legend>
                {/* How it is split, by the sign of each mode, at the end of the row of the legend */}
                <div className="shared-people__modes" role="group" aria-label={t('mode')}>
                    {SPLIT_MODES.map((value) => (
                        <Button
                            key={value}
                            ghost
                            glyph
                            className="shared-people__mode"
                            aria-label={t(`modes.${value}`)}
                            aria-pressed={mode === value}
                            onClick={() => tail.pickMode(value)}
                        >
                            [{value === 'equal' ? '=' : value === 'percent' ? t('percentUnit') : currencySign}]
                        </Button>
                    ))}
                </div>
                <ul className="shared-people__list" role="list">
                    {tail.rows.map((row) => (
                        <li key={row.id} className="shared-people__row">
                            <Checkbox
                                label={words.nameInList(row.id)}
                                checked={row.isIn}
                                onChange={(checked) => tail.take(row.id, checked)}
                            />
                            {row.cents !== null && <span>{money(row.cents)}</span>}
                            {row.text !== null && (
                                <FieldBox suffix={byPercent ? t('percentUnit') : undefined}>
                                    <input
                                        className="shared-people__input"
                                        aria-describedby={row.invalid || sumBad ? `${id}-problem` : undefined}
                                        aria-invalid={row.invalid || sumBad}
                                        aria-label={t(byPercent ? 'percentOf' : 'amountOf', {
                                            name: words.nameInList(row.id),
                                        })}
                                        autoComplete="off"
                                        inputMode="decimal"
                                        placeholder={byPercent ? '0' : amountPlaceholder}
                                        type="text"
                                        value={row.text}
                                        onChange={(event) => tail.type(row.id, event.target.value)}
                                    />
                                </FieldBox>
                            )}
                        </li>
                    ))}
                </ul>
            </fieldset>

            {problemText && !leftQuiet && (
                <Notice tone="danger" role="alert" id={`${id}-problem`}>
                    {problemText}
                </Notice>
            )}
            <SpokenHint>{leftQuiet ? (problemText ?? undefined) : undefined}</SpokenHint>
        </>
    );
};

// How the person paid, only when they did; the form folds it under More options
const SharedPayment = (props: SharedPaymentProps) => {
    const { tail, payment } = props;
    const t = useTranslations('groups.share');

    if (!tail.group || !tail.payerIsMe) return null;

    return (
        <PaymentFields
            label={t('howYouPaid')}
            hint={t('othersNow')}
            error={tail.cardWithoutYou ? t('cardNeedsYou') : null}
            state={payment}
        />
    );
};

export {
    SharedPayment,
    SharedPeople,
    useSplitProblemText,
    useSharedTail,
    type EntrySource,
    type SharedPaymentProps,
    type SharedPeopleProps,
    type SharedTailState,
    type SplitPart,
};
