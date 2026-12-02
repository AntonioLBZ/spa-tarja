import { useId } from 'react';
import { useTranslations } from 'use-intl';

import { Button } from '@/components/button/button';
import { ChoiceGroup } from '@/components/choice-group/choice-group';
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

// The groups and friends the expense can be shared with; picking one closes it
const WithDialog = (props: WithDialogProps) => {
    const { tail } = props;
    const t = useTranslations('groups.share.dialogs');
    const variant = useVariant();
    const name = useId();
    const options = useGroupOptions(tail.choices).map((option) => ({ value: option.value, label: option.label }));

    return (
        <Dialog
            open={tail.asking === 'with'}
            variant={variant}
            title={t('with')}
            closeLabel={t('close')}
            onClose={() => tail.ask(null)}
        >
            <ChoiceGroup
                legendHidden
                legend={t('with')}
                name={name}
                options={options}
                value={tail.group?.id ?? ''}
                onChange={tail.pickGroup}
            />
        </Dialog>
    );
};

// Who paid, among those who can take part, the person first; picking one closes it
const PayerDialog = (props: PayerDialogProps) => {
    const { group, tail } = props;
    const t = useTranslations('groups.share.dialogs');
    const words = useGroupWords(group);
    const variant = useVariant();
    const name = useId();
    const options = tail.people.map((member) => ({ value: member.id, label: words.nameInList(member.id) }));

    return (
        <Dialog
            open={tail.asking === 'payer'}
            variant={variant}
            title={t('payer')}
            closeLabel={t('close')}
            onClose={() => tail.ask(null)}
        >
            <ChoiceGroup
                legendHidden
                legend={t('payer')}
                name={name}
                options={options}
                value={tail.payer ?? ''}
                onChange={tail.pickPayer}
            />
        </Dialog>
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
    PayerDialog,
    SplitDialog,
    SplitDialogs,
    WithDialog,
    type PayerDialogProps,
    type SplitDialogProps,
    type SplitDialogsProps,
    type WithDialogProps,
};
