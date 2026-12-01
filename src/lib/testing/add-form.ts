import { fireEvent, screen, waitFor } from '@testing-library/react';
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

// Opens the split of a shared expense when it is folded, for a test about who paid and who is in
const openSplit = (): void => {
    const toggle = screen.queryByRole('button', {
        name: new RegExp(`^(${en.groups.share.split}|${es.groups.share.split})`),
    });
    if (toggle?.getAttribute('aria-expanded') === 'false') fireEvent.click(toggle);
};

// Presses Close on the form that is shown and waits for the screen it goes back to
const leaveAddForm = async (): Promise<void> => {
    fireEvent.click(screen.getByRole('button', { name: en.expenses.form.close }));
    await waitFor(() => expect(theForm()).toBeNull());
};

export { ensureAddForm, leaveAddForm, openAddForm, openMoreOptions, openSplit };
