import { useId, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { useTranslations } from 'use-intl';

import { Button } from '@/components/button/button';
import { ChoiceGroup, type ChoiceOption } from '@/components/choice-group/choice-group';
import { Dialog } from '@/components/dialog/dialog';
import { useGroupWords } from '@/features/groups/words/use-group-words';
import { useWide } from '@/lib/viewport';

import { SharedPeople, type SharedTailState } from './shared-tail';
import { useGroupOptions } from './use-group-options';

import type { SharedGroup } from '@core/groups/shared-group';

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
    onPick: (value: string) => void;
    onClose: () => void;
}

interface WithDialogProps {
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
// one too, or Enter or Space on it picks it and closes the dialog, and Escape or Close keep what was chosen.
const ChoiceDialog = (props: ChoiceDialogProps) => {
    const { open, title, closeLabel, options, value, onPick, onClose } = props;
    const variant = useVariant();
    const name = useId();
    const optionsRef = useRef<HTMLDivElement>(null);
    // Where the arrow keys are, until something is picked or the dialog closes; each opening starts on the one chosen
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
        pick(event.target.value);
    };

    return (
        <Dialog
            open={open}
            variant={variant}
            title={title}
            closeLabel={closeLabel}
            initialFocus={() =>
                optionsRef.current?.querySelector<HTMLElement>('input:checked') ??
                optionsRef.current?.querySelector<HTMLElement>('input') ??
                null
            }
            onClose={() => {
                setMoved(null);
                onClose();
            }}
        >
            <div ref={optionsRef} onClick={onClick} onKeyDown={onKeyDown}>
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

// The groups and friends the expense can be shared with
const WithDialog = (props: WithDialogProps) => {
    const { tail } = props;
    const t = useTranslations('groups.share.dialogs');
    const options = useGroupOptions(tail.choices).map((option) => ({ value: option.value, label: option.label }));
    const value = tail.group?.id ?? '';

    return (
        <ChoiceDialog
            open={tail.asking === 'with'}
            title={t('with')}
            closeLabel={t('close')}
            options={options}
            value={value}
            onPick={(groupId) => (groupId === value ? tail.ask(null) : tail.pickGroup(groupId))}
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

// How it is split and who is in, with Done under them
const SplitDialog = (props: SplitDialogProps) => {
    const { group, tail, tried } = props;
    const t = useTranslations('groups.share.dialogs');
    const variant = useVariant();

    return (
        <Dialog
            open={tail.asking === 'split'}
            variant={variant}
            title={t('split')}
            closeLabel={t('close')}
            actions={
                <Button ghost onClick={() => tail.ask(null)}>
                    {t('done')}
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
    const { group } = tail;

    if (tail.choices.length === 0) return null;

    return (
        <>
            <WithDialog tail={tail} />
            {group && <PayerDialog group={group} tail={tail} />}
            {group && <SplitDialog group={group} tail={tail} tried={tried} />}
        </>
    );
};

export {
    ChoiceDialog,
    PayerDialog,
    SplitDialog,
    SplitDialogs,
    WithDialog,
    type ChoiceDialogProps,
    type PayerDialogProps,
    type SplitDialogProps,
    type SplitDialogsProps,
    type WithDialogProps,
};
