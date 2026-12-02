import { useId, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { useTranslations } from 'use-intl';

import { Button } from '@/components/button/button';
import { ChoiceGroup, type ChoiceOption } from '@/components/choice-group/choice-group';
import { Dialog } from '@/components/dialog/dialog';
import { Icon } from '@/components/icon/icon';
import { useGroupWords } from '@/features/groups/words/use-group-words';
import { useWide } from '@/lib/viewport';

import { SharedPeople, type SharedTailState } from './shared-tail';
import { useGroupOptions } from './use-group-options';

import type { SharedGroup } from '@core/groups/shared-group';

import './split-dialogs.css';

interface SplitDialogsProps {
    tail: SharedTailState;
    /** Add was pressed: what is left to assign is said as an error */
    tried: boolean;
}

interface ChoiceDialogProps {
    open: boolean;
    title: string;
    closeLabel: string;
    options: readonly ChoiceOption<string>[];
    /** The one chosen, '' for none */
    value: string;
    /** Where the focus starts when it is not the one chosen */
    startOn?: string;
    onPick: (value: string) => void;
    onClose: () => void;
}

interface ForDialogProps {
    tail: SharedTailState;
}

interface PayerDialogProps {
    group: SharedGroup;
    tail: SharedTailState;
}

interface SplitDialogProps {
    group: SharedGroup;
    tail: SharedTailState;
    tried: boolean;
}

// A sheet on a phone, the dialog itself from 40 rem
const useVariant = () => (useWide() ? 'dialog' : 'sheet');

// One choice among a few, in a dialog of its own. The arrow keys only move among the options; a tap on one, the chosen
// one too, or Enter on it, or Space let go over it, picks it and closes the dialog, and Escape or Close keep what was
// chosen. Each opening starts on the one chosen, or on the one it is told to. Space picks on its release because the
// focus goes back to the part that opened the dialog, which a release of the key that finds it there would press again.
const ChoiceDialog = (props: ChoiceDialogProps) => {
    const { open, title, closeLabel, options, value, startOn, onPick, onClose } = props;
    const variant = useVariant();
    const name = useId();
    const optionsRef = useRef<HTMLDivElement>(null);
    const spacePressed = useRef<HTMLInputElement | null>(null);
    // Where the arrow keys are, until something is picked or the dialog closes
    const [moved, setMoved] = useState<string | null>(null);
    const [wasOpen, setWasOpen] = useState(open);
    if (wasOpen !== open) {
        setWasOpen(open);
        setMoved(null);
    }

    const pick = (picked: string) => {
        setMoved(null);
        onPick(picked);
    };

    // A press of the pointer, not the click a browser sends as the arrow keys move among the options
    const onClick = (event: MouseEvent<HTMLDivElement>) => {
        if (event.detail === 0 || !(event.target instanceof Element)) return;
        const input = event.target.closest('label')?.querySelector<HTMLInputElement>('input[type="radio"]');
        if (input) pick(input.value);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        if (!(event.target instanceof HTMLInputElement) || event.target.type !== 'radio') return;
        event.preventDefault();
        if (event.key === 'Enter') pick(event.target.value);
        else spacePressed.current = event.target;
    };

    const onKeyUp = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== ' ') return;
        const pressed = spacePressed.current;
        spacePressed.current = null;
        if (event.target !== pressed) return;
        event.preventDefault();
        pick((event.target as HTMLInputElement).value);
    };

    return (
        <Dialog
            half
            open={open}
            variant={variant}
            title={title}
            closeLabel={closeLabel}
            initialFocus={() => {
                const inputs = [...(optionsRef.current?.querySelectorAll<HTMLInputElement>('input') ?? [])];
                return (
                    inputs.find((input) => startOn !== undefined && input.value === startOn) ??
                    inputs.find((input) => input.checked) ??
                    inputs[0] ??
                    null
                );
            }}
            onClose={() => {
                setMoved(null);
                onClose();
            }}
        >
            <div ref={optionsRef} onClick={onClick} onKeyDown={onKeyDown} onKeyUp={onKeyUp}>
                <ChoiceGroup
                    legendHidden
                    legend={title}
                    name={name}
                    options={options}
                    value={moved ?? value}
                    onChange={setMoved}
                />
            </div>
        </Dialog>
    );
};

// The value of Just me among the ids of the groups
const ME = 'me';

// Who the expense is for: Just me, then the groups and friends it can be shared with. While it is Just me, it starts on
// the one used last, a tap away (ADR-0053).
const ForDialog = (props: ForDialogProps) => {
    const { tail } = props;
    const t = useTranslations('groups.share.dialogs');
    const groups = useGroupOptions(tail.choices).map((option) => ({ value: option.value, label: option.label }));
    const options = [{ value: ME, label: t('justMe') }, ...groups];
    const value = tail.isShared ? (tail.group?.id ?? '') : ME;

    return (
        <ChoiceDialog
            open={tail.asking === 'for'}
            title={t('for')}
            closeLabel={t('close')}
            options={options}
            value={value}
            startOn={tail.isShared ? undefined : (tail.lastUsed ?? undefined)}
            onPick={(picked) => (picked === ME ? tail.pickMe() : tail.pickGroup(picked))}
            onClose={() => tail.ask(null)}
        />
    );
};

// Who paid, among those who can take part, the person first
const PayerDialog = (props: PayerDialogProps) => {
    const { group, tail } = props;
    const t = useTranslations('groups.share.dialogs');
    const words = useGroupWords(group);
    const options = tail.people.map((member) => ({ value: member.id, label: words.nameInList(member.id) }));
    const value = tail.payer ?? '';

    return (
        <ChoiceDialog
            open={tail.asking === 'payer'}
            title={t('payer')}
            closeLabel={t('close')}
            options={options}
            value={value}
            onPick={(memberId) => (memberId === value ? tail.ask(null) : tail.pickPayer(memberId))}
            onClose={() => tail.ask(null)}
        />
    );
};

// How it is split and who is in. What is changed counts at once, so the check that ends its title row only closes it.
const SplitDialog = (props: SplitDialogProps) => {
    const { group, tail, tried } = props;
    const t = useTranslations('groups.share.dialogs');
    const variant = useVariant();

    return (
        <Dialog
            half
            open={tail.asking === 'split'}
            variant={variant}
            title={t('split')}
            headAction={
                <Button
                    ghost
                    glyph
                    className="split-dialog__done"
                    aria-label={t('done')}
                    onClick={() => tail.ask(null)}
                >
                    <Icon name="check" />
                </Button>
            }
            onClose={() => tail.ask(null)}
        >
            <SharedPeople group={group} tail={tail} tried={tried} />
        </Dialog>
    );
};

// The dialogs the parts of the sentence of the split open, one at a time (ADR-0052)
const SplitDialogs = (props: SplitDialogsProps) => {
    const { tail, tried } = props;
    const group = tail.isShared ? tail.group : undefined;

    return (
        <>
            <ForDialog tail={tail} />
            {group && <PayerDialog group={group} tail={tail} />}
            {group && <SplitDialog group={group} tail={tail} tried={tried} />}
        </>
    );
};

export {
    ChoiceDialog,
    ForDialog,
    PayerDialog,
    SplitDialog,
    SplitDialogs,
    type ChoiceDialogProps,
    type ForDialogProps,
    type PayerDialogProps,
    type SplitDialogProps,
    type SplitDialogsProps,
};
