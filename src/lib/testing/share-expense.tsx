import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { createTranslator } from 'use-intl';
import { expect } from 'vitest';

import en from '@/assets/locales/en.json';
import { CATEGORIES_KEY, GROUPS_KEY, groupEntriesKey } from '@/lib/api';
import { closeChoiceDialog, openAddForm, openChoiceDialog, openSplitDialog } from '@/lib/testing/add-form';
import { createFakeApi } from '@/lib/testing/fake-api';
import { person, sampleGroup } from '@/lib/testing/groups';
import { renderApp, stubApi } from '@/lib/testing/render-app';
import { spokenText } from '@/lib/testing/spoken-text';
import { formatAmount } from '@core/basics/money';

import type { SharedGroup } from '@core/groups/shared-group';

const t = createTranslator({ locale: 'en', messages: en });

const form = en.expenses.form;

const share = en.groups.share;

const you = t('groups.names.you', { name: 'Ana' });

const euros = (cents: number) => {
    return formatAmount(cents, 'EUR', 'en');
};

const ana = person('Ana', { role: 'owner' });

const bea = person('Bea');

const cris = person('Cris');

const trip = (overrides: Partial<SharedGroup> = {}) => {
    return sampleGroup({ name: 'Trip', members: [ana, bea, cris], me: ana.id, ...overrides });
};

const friend = (name: string, overrides: Partial<SharedGroup> = {}) => {
    const me = person('Ana', { role: 'owner' });
    return sampleGroup({ kind: 'direct', name: null, members: [me, person(name)], me: me.id, ...overrides });
};

const openHome = async (groups: SharedGroup[], options: Parameters<typeof createFakeApi>[0] = {}) => {
    const api = createFakeApi({ groups, ...options });
    stubApi(api.handler);
    const app = renderApp();
    await screen.findByRole('button', { name: en.nav.add });
    await waitFor(() => expect(app.queryClient.getQueryState(GROUPS_KEY)?.status).toBe('success'));
    await waitFor(() => expect(app.queryClient.getQueryState(CATEGORIES_KEY)?.status).toBe('success'));
    await openAddForm();
    return { api, app };
};

const openGroup = async (group: SharedGroup) => {
    const api = createFakeApi({ groups: [group] });
    stubApi(api.handler);
    const app = renderApp({ path: `/groups/${group.id}` });
    await screen.findByRole('heading', { name: 'Trip' });
    await waitFor(() => expect(app.queryClient.getQueryState(groupEntriesKey(group.id))?.status).toBe('success'));
    return { api, app };
};

const spokenLeft = () => {
    return within(openSplitDialog()).getByRole('status').textContent;
};

const balance = () => {
    return spokenText(
        within(screen.getByRole('main'))
            .getAllByRole('status')
            .find((region) => region.textContent !== '')
    );
};

// What the part of the sentence that says who paid reads, the words inside the pick alone, whose name is null for the
// person
const paidSaid = (name: string | null) => {
    const marked = (chunks: string) => `\u0000${chunks}\u0000`;
    const said =
        name === null
            ? t.markup('groups.share.sentence.youPaid', { pick: marked })
            : t.markup('groups.share.sentence.paid', { name, pick: marked });
    return said.split('\u0000')[1]!;
};

const forChoice = (name: string) => {
    closeChoiceDialog();
    return screen.getByRole('radio', { name }) as HTMLInputElement;
};

// A field of the form, under a dialog of the split that is closed first
const field = (label: string) => {
    closeChoiceDialog();
    return within(theForm()).getByLabelText(label) as HTMLInputElement;
};

const fill = ({ amount, text = '' }: { amount: string; text?: string }) => {
    fireEvent.change(field(form.amount), { target: { value: amount } });
    fireEvent.change(field(form.text), { target: { value: text } });
};

const addButton = () => {
    closeChoiceDialog();
    return screen.getByRole('button', { name: form.submit }) as HTMLButtonElement;
};

const addIsRefused = async () => {
    const amount = field(form.amount).value;
    expect(addButton().disabled).toBe(false);
    fireEvent.click(addButton());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(openChoiceDialog()).toBeNull();
    expect(screen.getByRole('form', { name: form.title })).toBeDefined();
    expect((within(theForm()).getByLabelText(form.amount) as HTMLInputElement).value).toBe(amount);
};

const people = () => {
    return within(openSplitDialog()).getByRole('group', { name: share.people });
};

const rows = () => {
    return within(people())
        .getAllByRole('listitem')
        .map((row) => row.textContent);
};

const theForm = () => {
    return screen.getByRole('form', { name: form.title });
};

const shareField = (name: string, kind: 'percentOf' | 'amountOf') => {
    return within(people()).getByRole('textbox', { name: t(`groups.share.${kind}`, { name }) }) as HTMLInputElement;
};

const shareValues = () => {
    return within(people())
        .queryAllByRole('textbox')
        .map((input) => (input as HTMLInputElement).value);
};

const pickMode = (mode: 'equal' | 'percent' | 'exact') => {
    fireEvent.click(within(openSplitDialog()).getByRole('button', { name: share.modes[mode] }));
};

const percent = (basisPoints: number, locale = 'en') => {
    return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 }).format(basisPoints / 10_000);
};

const checkbox = (name: string) => {
    return within(people()).getByRole('checkbox', { name }) as HTMLInputElement;
};

const amountsShown = () => {
    return rows().map((text) => {
        const amount = /\d[\d,.]*$/.exec(text ?? '')?.[0] ?? '0';
        return Math.round(Number(amount.replace(/,/g, '')) * 100);
    });
};

export {
    addButton,
    addIsRefused,
    amountsShown,
    ana,
    balance,
    bea,
    checkbox,
    cris,
    euros,
    field,
    fill,
    forChoice,
    form,
    friend,
    openGroup,
    openHome,
    paidSaid,
    people,
    percent,
    pickMode,
    rows,
    share,
    shareField,
    shareValues,
    spokenLeft,
    t,
    theForm,
    trip,
    you,
};
