import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect } from 'vitest';

import en from '@/assets/locales/en.json';
import es from '@/assets/locales/es.json';

// The "+" is in the bar or in the header, never inside a screen
const isPlus = (button: HTMLElement) => button.closest('main') === null;

const theForm = (): HTMLElement | null => {
    return document.querySelector<HTMLElement>('.add-expense form');
};

// Presses the "+" and gives the add form that opens on its screen
const openAddForm = async (): Promise<HTMLElement> => {
    const buttons = await screen.findAllByRole('button', { name: en.nav.add });
    fireEvent.click(buttons.find(isPlus)!);
    return screen.findByRole('form', { name: en.expenses.form.title });
};

// The form that is shown, for tests about the form, not about how it opens. The form is a screen the router opens
// after a tick, so a test opens it first with `openAddForm`.
const ensureAddForm = (): HTMLElement => {
    const shown = theForm();
    if (!shown) throw new Error('No add form is shown: open it first with openAddForm');
    return shown;
};

// Opens More options of the add form when it is folded, for a test about what it holds
const openMoreOptions = (): void => {
    const toggle = screen.queryByRole('button', {
        name: new RegExp(`^(${en.expenses.form.moreOptions}|${es.expenses.form.moreOptions})`),
    });
    if (toggle?.getAttribute('aria-expanded') === 'false') fireEvent.click(toggle);
};

const DIALOGS = [en.groups.share.dialogs, es.groups.share.dialogs];

type Part = 'for' | 'payer' | 'split';

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const either = (texts: string[]) => new RegExp(`^(${texts.map(escape).join('|')})$`);

// The open dialog of a part of the sentence of the split, For, Paid by or Split, if any; of the one given when there is one
const openChoiceDialog = (part?: Part): HTMLElement | null => {
    const parts: Part[] = part ? [part] : ['for', 'payer', 'split'];
    return screen.queryByRole('dialog', { name: either(DIALOGS.flatMap((words) => parts.map((key) => words[key]))) });
};

// Closes the dialog of a choice of the split, for a test that goes on in the form under it
const closeChoiceDialog = (): void => {
    const dialog = openChoiceDialog();
    if (!dialog) return;
    fireEvent.click(
        within(dialog).getByRole('button', { name: either(DIALOGS.flatMap((words) => [words.close, words.done])) })
    );
};

const partName = (part: Part) => {
    const key = `${part}Label` as const;
    const starts = [en, es].map((words) => escape(words.groups.share.sentence[key].split('{value}')[0]!));
    return new RegExp(`^(${starts.join('|')})`);
};

// The words a part of the sentence shows, as a message of the copy marks them
const pickOf = (message: string): string => /<pick>(.*?)<\/pick>/.exec(message)?.[1] ?? '';

// The part of the sentence of the split that opens a dialog, by the start of its name
const sentencePart = (part: Part): HTMLElement => screen.getByRole('button', { name: partName(part) });

const querySentencePart = (part: Part): HTMLElement | null => screen.queryByRole('button', { name: partName(part) });

// Opens the dialog of one part of the sentence of the split unless it is open already, and gives it
const openPart = (part: Part): HTMLElement => {
    const shown = openChoiceDialog(part);
    if (shown) return shown;
    closeChoiceDialog();
    fireEvent.click(sentencePart(part));
    return openChoiceDialog(part)!;
};

// Opens the dialog of how a shared expense is split, with who is in, for a test about them
const openSplitDialog = (): HTMLElement => openPart('split');

// Taps an option of a dialog of the split as a pointer does, which picks it; a click with no press of the pointer is
// what a browser sends as the arrow keys move
const tapChoice = (dialog: HTMLElement, name: string): void => {
    fireEvent.click(within(dialog).getByRole('radio', { name }).closest('label')!, { detail: 1 });
};

// Chooses who the expense is for, in its dialog: Just me, or the name of a group or friend to share it in
const pickFor = (name: string): void => {
    tapChoice(openPart('for'), name);
};

// Makes the expense Just me, in the dialog of who it is for
const pickMe = (): void => {
    pickFor(en.groups.share.dialogs.justMe);
};

// Chooses who paid the shared expense, in its dialog
const pickPayer = (name: string): void => {
    tapChoice(openPart('payer'), name);
};

// The choices of the For or the Paid by dialog, in order, and the one chosen; the dialog is closed again after
const choicesOf = (which: 'for' | 'payer'): { names: string[]; chosen: string } => {
    const dialog = openPart(which);
    const radios = within(dialog).getAllByRole<HTMLInputElement>('radio');
    const nameOf = (radio: HTMLInputElement) => radio.closest('label')?.textContent ?? '';
    const names = radios.map(nameOf);
    const checked = radios.find((radio) => radio.checked);
    closeChoiceDialog();
    return { names, chosen: checked ? nameOf(checked) : '' };
};

// Presses Close on the form that is shown and waits for the screen it goes back to
const leaveAddForm = async (): Promise<void> => {
    closeChoiceDialog();
    fireEvent.click(screen.getByRole('button', { name: en.expenses.form.close }));
    await waitFor(() => expect(theForm()).toBeNull());
};

export {
    choicesOf,
    closeChoiceDialog,
    ensureAddForm,
    leaveAddForm,
    openAddForm,
    openChoiceDialog,
    openMoreOptions,
    openSplitDialog,
    pickFor,
    pickMe,
    pickOf,
    pickPayer,
    querySentencePart,
    sentencePart,
    tapChoice,
};
