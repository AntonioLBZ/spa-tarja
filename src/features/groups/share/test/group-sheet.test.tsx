import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import en from '@/assets/locales/en.json';
import { GROUPS_KEY } from '@/lib/api';
import {
    choicesOf,
    leaveAddForm,
    openAddForm,
    pickFor,
    pickMe,
    pickOf,
    querySentencePart,
    sentencePart,
} from '@/lib/testing/add-form';
import { createFakeApi } from '@/lib/testing/fake-api';
import { person, sampleGroup } from '@/lib/testing/groups';
import { renderApp, stubApi } from '@/lib/testing/render-app';

import type { SharedGroup } from '@core/groups/shared-group';

const form = en.expenses.form;

const ana = person('Ana', { role: 'owner' });
const bea = person('Bea');

const trip = (overrides: Partial<SharedGroup> = {}) => {
    return sampleGroup({ name: 'Trip', members: [ana, bea], me: ana.id, ...overrides });
};

const flat = () => sampleGroup({ name: 'Flat', members: [ana, bea], me: ana.id });

const open = async (path: string, groups: SharedGroup[]) => {
    stubApi(createFakeApi({ groups }).handler);
    const app = renderApp({ path });
    await screen.findAllByRole('button', { name: en.nav.add });
    await waitFor(() => expect(app.queryClient.getQueryState(GROUPS_KEY)?.status).toBe('success'));
    return app;
};

const said = () => sentencePart('for').textContent;

const me = pickOf(en.groups.share.sentence.forMe);

const goToGroup = async (name: string) => {
    fireEvent.click(screen.getByRole('link', { name: en.nav.groups }));
    fireEvent.click(await screen.findByRole('link', { name: new RegExp(name) }));
    await screen.findByRole('heading', { name });
};

afterEach(() => {
    vi.restoreAllMocks();
});

describe('the plus inside a group', () => {
    it('starts a shared expense in the group of the screen, which For can still change', async () => {
        const group = trip();
        await open(`/groups/${group.id}`, [group]);

        await openAddForm();

        expect(said()).toBe('Trip');
        expect(choicesOf('for')).toEqual({ names: [en.groups.share.dialogs.justMe, 'Trip'], chosen: 'Trip' });
    });

    it('does the same from the settings of the group', async () => {
        const group = trip();
        await open(`/groups/${group.id}/edit`, [group, flat()]);

        await openAddForm();

        expect(said()).toBe('Trip');
    });

    it('lets the person switch to another group or to Just me', async () => {
        const group = trip();
        await open(`/groups/${group.id}`, [group, flat()]);
        await openAddForm();

        pickFor('Flat');
        expect(said()).toBe('Flat');

        pickMe();
        expect(said()).toBe(me);
        expect(querySentencePart('payer')).toBeNull();
    });

    it('starts as before in a closed group', async () => {
        const group = trip({ closed: 'deleted' });
        await open(`/groups/${group.id}`, [group, flat()]);

        await openAddForm();

        expect(said()).toBe(me);
    });

    it('starts as before on a screen that is not a group', async () => {
        await open('/settings', [trip()]);

        await openAddForm();

        expect(said()).toBe(me);
    });

    it('drops a draft typed elsewhere once closed, and starts in the group of the screen', async () => {
        const group = trip();
        await open('/', [group]);
        const dialog = await openAddForm();
        fireEvent.change(within(dialog).getByLabelText(form.amount), { target: { value: '12' } });
        await leaveAddForm();

        await goToGroup('Trip');
        const again = await openAddForm();

        expect((within(again).getByLabelText(form.amount) as HTMLInputElement).value).toBe('');
        expect(said()).toBe('Trip');
    });

    it('takes the group of the screen it is opened from while nothing is typed', async () => {
        const group = trip();
        await open(`/groups/${group.id}`, [group, flat()]);
        await openAddForm();
        await leaveAddForm();

        await goToGroup('Flat');
        await openAddForm();

        expect(said()).toBe('Flat');
    });

    it('guesses no other group when the start group is closed meanwhile', async () => {
        const group = trip();
        const other = flat();
        const app = await open(`/groups/${group.id}`, [group, other]);
        await openAddForm();

        act(() => app.queryClient.setQueryData(GROUPS_KEY, [{ ...group, closed: 'deleted' }, other]));

        await waitFor(() => expect(said()).not.toBe('Trip'));
        expect(said()).toBe(me);
    });
});
