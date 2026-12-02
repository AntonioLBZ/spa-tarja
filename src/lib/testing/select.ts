import { fireEvent, screen, within } from '@testing-library/react';

import { closeChoiceDialog, openMoreOptions } from './add-form';

// Drives a select the way a person does, by the label of its field

// A select that is not in the page is one of the add form, maybe folded under More options; a dialog of the split over
// the form is closed first
const trigger = (label: string): HTMLElement => {
    closeChoiceDialog();
    const found = screen.queryByRole('combobox', { name: label });
    if (found) return found;
    openMoreOptions();
    return screen.getByRole('combobox', { name: label });
};

const optionsOf = (field: HTMLElement): HTMLOptionElement[] => within(field).getAllByRole<HTMLOptionElement>('option');

// The name of the option the field shows
const chosenOption = (label: string): string => {
    return optionsOf(trigger(label)).find((option) => option.selected)?.textContent ?? '';
};

// The names of every option, in order
const optionNames = (label: string): string[] => {
    return optionsOf(trigger(label)).map((option) => option.textContent ?? '');
};

const pickOption = (label: string, name: string): void => {
    const field = trigger(label);
    const option = within(field).getByRole<HTMLOptionElement>('option', { name });
    fireEvent.change(field, { target: { value: option.value } });
};

export { chosenOption, optionNames, pickOption, trigger };
