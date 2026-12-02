import { onlineManager } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GROUPS_KEY, groupEntriesKey } from '@/lib/api';
import { randomSeed } from '@/lib/random';
import { openSplitDialog, pickFor, pickOf, pickPayer, sentencePart, tapChoice } from '@/lib/testing/add-form';
import { createFakeApi } from '@/lib/testing/fake-api';
import { seedFavouring } from '@/lib/testing/favouring-seed';
import { sampleEntry } from '@/lib/testing/groups';
import { renderApp, stubApi } from '@/lib/testing/render-app';
import {
    addButton,
    addIsRefused,
    bea,
    checkbox,
    euros,
    fill,
    form,
    friend,
    openHome,
    paidSaid,
    pickMode,
    share,
    shareField,
    t,
    theForm,
    trip,
    you,
} from '@/lib/testing/share-expense';

vi.mock('@/lib/random', () => ({ randomSeed: vi.fn() }));

const sentence = share.sentence;

const dialogs = share.dialogs;

const described = (part: HTMLElement) => {
    return document.getElementById(part.getAttribute('aria-describedby') ?? '')?.textContent;
};

beforeEach(() => {
    vi.mocked(randomSeed).mockReturnValue(seedFavouring(0));
});

afterEach(() => {
    localStorage.clear();
    onlineManager.setOnline(true);
    vi.unstubAllGlobals();
    vi.mocked(randomSeed).mockReset();
});

describe('the sentence of the split', () => {
    it('for and paid by are different words', async () => {
        await openHome([trip()]);

        pickFor('Trip');

        expect(
            screen.getByRole('button', { name: t('groups.share.sentence.forLabel', { value: 'Trip' }) })
        ).toBeDefined();
        expect(
            screen.getByRole('button', { name: t('groups.share.sentence.payerLabel', { value: paidSaid(null) }) })
        ).toBeDefined();
        expect(
            screen.getByRole('button', {
                name: t('groups.share.sentence.splitLabel', { value: t('groups.share.sentence.equal', { count: 3 }) }),
            })
        ).toBeDefined();
        expect(within(theForm()).queryByRole('combobox', { name: /with|paid/i })).toBeNull();
        const parts = (['for', 'payer', 'split'] as const).map(sentencePart);
        const follows = (first: Element, second: Element) =>
            (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
        expect(follows(parts[0]!, parts[1]!) && follows(parts[1]!, parts[2]!)).toBe(true);
        expect(follows(parts[2]!, within(theForm()).getByLabelText(form.amount))).toBe(true);
    });

    it('says who paid in the part with the verb, and names every part by the words it shows', async () => {
        await openHome([trip(), friend('Dani')]);
        expect(sentencePart('for').getAttribute('aria-label')).toBe(
            t('groups.share.sentence.forLabel', { value: pickOf(sentence.forMe) })
        );

        pickFor('Trip');

        expect(sentencePart('payer').textContent).toBe(paidSaid(null));
        pickPayer('Bea');
        expect(sentencePart('payer').textContent).toBe(paidSaid('Bea'));
        for (const part of (['for', 'payer', 'split'] as const).map(sentencePart)) {
            expect(part.getAttribute('aria-label')).toContain(part.textContent);
        }
    });

    it('pick who paid', async () => {
        const group = trip();
        const { app } = await openHome([group]);
        onlineManager.setOnline(false);
        pickFor('Trip');
        fill({ amount: '10' });

        fireEvent.click(sentencePart('payer'));
        const dialog = screen.getByRole('dialog', { name: dialogs.payer });
        tapChoice(dialog, 'Bea');

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(sentencePart('payer').getAttribute('aria-label')).toBe(
            t('groups.share.sentence.payerLabel', { value: paidSaid('Bea') })
        );
        fireEvent.click(addButton());
        await waitFor(() => expect(app.groupOutbox.getState().pending).toHaveLength(1));
        expect(app.groupOutbox.getState().pending[0]!.paidBy).toBe(bea.id);
    });

    it('pick who it is for', async () => {
        await openHome([trip(), friend('Dani')]);
        pickFor('Trip');

        fireEvent.click(sentencePart('for'));
        const dialog = screen.getByRole('dialog', { name: dialogs.for });
        expect(
            within(dialog)
                .getAllByRole('radio')
                .map((radio) => radio.closest('label')?.textContent)
        ).toEqual([dialogs.justMe, 'Trip', 'Dani']);
        tapChoice(dialog, 'Dani');

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(sentencePart('for').textContent).toBe('Dani');
    });

    it('arrow keys move among who paid without closing, and Enter picks and closes', async () => {
        await openHome([trip()]);
        pickFor('Trip');

        fireEvent.click(sentencePart('payer'));
        const dialog = screen.getByRole('dialog', { name: dialogs.payer });
        const radio = (name: string) => within(dialog).getByRole<HTMLInputElement>('radio', { name });
        expect(document.activeElement).toBe(radio(you));
        fireEvent.click(radio('Bea'));

        expect(screen.getByRole('dialog', { name: dialogs.payer })).toBe(dialog);
        expect(radio('Bea').checked).toBe(true);
        expect(sentencePart('payer').textContent).toBe(paidSaid(null));
        fireEvent.keyDown(radio('Bea'), { key: 'Enter' });

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(sentencePart('payer').textContent).toBe(paidSaid('Bea'));
    });

    it('Space picks when it is let go, so its release does not reach the part the focus goes back to', async () => {
        await openHome([trip()]);
        pickFor('Trip');
        fireEvent.click(sentencePart('payer'));
        const dialog = screen.getByRole('dialog', { name: dialogs.payer });
        const bea = within(dialog).getByRole<HTMLInputElement>('radio', { name: 'Bea' });

        const pressed = fireEvent.keyDown(bea, { key: ' ' });

        expect(pressed).toBe(false);
        expect(screen.getByRole('dialog', { name: dialogs.payer })).toBe(dialog);
        expect(sentencePart('payer').textContent).toBe(paidSaid(null));
        const released = fireEvent.keyUp(bea, { key: ' ' });

        expect(released).toBe(false);
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(sentencePart('payer').textContent).toBe(paidSaid('Bea'));
    });

    it('a Space let go over an option, with no press of it, picks nothing', async () => {
        await openHome([trip()]);
        pickFor('Trip');
        fireEvent.click(sentencePart('payer'));
        const dialog = screen.getByRole('dialog', { name: dialogs.payer });

        fireEvent.keyUp(within(dialog).getByRole('radio', { name: 'Bea' }), { key: ' ' });

        expect(screen.getByRole('dialog', { name: dialogs.payer })).toBe(dialog);
        expect(sentencePart('payer').textContent).toBe(paidSaid(null));
    });

    it('tapping the chosen one closes, and Close keeps it after the arrow keys moved', async () => {
        await openHome([trip()]);
        pickFor('Trip');

        fireEvent.click(sentencePart('payer'));
        tapChoice(screen.getByRole('dialog', { name: dialogs.payer }), you);

        expect(screen.queryByRole('dialog')).toBeNull();
        fireEvent.click(sentencePart('payer'));
        const dialog = screen.getByRole('dialog', { name: dialogs.payer });
        fireEvent.click(within(dialog).getByRole('radio', { name: 'Cris' }));
        fireEvent.click(within(dialog).getByRole('button', { name: dialogs.close }));
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(sentencePart('payer').textContent).toBe(paidSaid(null));
        fireEvent.click(sentencePart('payer'));
        expect(
            within(screen.getByRole('dialog', { name: dialogs.payer })).getByRole<HTMLInputElement>('radio', {
                name: you,
            }).checked
        ).toBe(true);
    });

    it('keeps the focus on the for part as a choice redraws it', async () => {
        await openHome([trip(), friend('Dani')]);

        for (const name of ['Dani', dialogs.justMe]) {
            const part = sentencePart('for');
            part.focus();
            fireEvent.click(part);
            tapChoice(screen.getByRole('dialog', { name: dialogs.for }), name);

            expect(screen.queryByRole('dialog')).toBeNull();
            await waitFor(() => expect(document.activeElement).toBe(sentencePart('for')));
        }
        expect(sentencePart('for').textContent).toBe(pickOf(sentence.forMe));
    });

    it('split dialog keeps the shares', async () => {
        const { app } = await openHome([trip()]);
        onlineManager.setOnline(false);
        pickFor('Trip');
        fill({ amount: '10' });

        const dialog = openSplitDialog();
        fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Cris' }));
        fireEvent.click(within(dialog).getByRole('button', { name: dialogs.done }));

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(sentencePart('split').textContent).toBe(t('groups.share.sentence.equal', { count: 2 }));
        fireEvent.click(addButton());
        await waitFor(() => expect(app.groupOutbox.getState().pending).toHaveLength(1));
        expect(app.groupOutbox.getState().pending[0]!.shares).toHaveLength(2);
    });

    it('Close in who it is for keeps Just me, with no group guessed', async () => {
        await openHome([trip(), friend('Dani')]);

        fireEvent.click(sentencePart('for'));
        fireEvent.click(
            within(screen.getByRole('dialog', { name: dialogs.for })).getByRole('button', { name: dialogs.close })
        );

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(sentencePart('for').textContent).toBe(pickOf(sentence.forMe));
    });

    it('add with the group gone marks the for part', async () => {
        const dani = friend('Dani');
        const { app } = await openHome([trip(), dani]);
        pickFor('Dani');
        fill({ amount: '10' });
        act(() => app.queryClient.setQueryData(GROUPS_KEY, [trip()]));
        await waitFor(() => expect(sentencePart('for').textContent).toBe(pickOf(sentence.withNone)));

        await addIsRefused();

        const part = sentencePart('for');
        expect(part.getAttribute('aria-invalid')).toBe('true');
        expect(document.activeElement).toBe(part);
        expect(described(part)).toBe(share.withMissing);
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it("split that doesn't add up marks the split part", async () => {
        await openHome([trip()]);
        pickFor('Trip');
        fill({ amount: '10' });
        pickMode('exact');
        fireEvent.change(shareField('Cris', 'amountOf'), { target: { value: '2.33' } });

        await addIsRefused();

        const part = sentencePart('split');
        expect(part.getAttribute('aria-invalid')).toBe('true');
        expect(document.activeElement).toBe(part);
        expect(described(part)).toBe(t('groups.share.unassigned', { amount: euros(100) }));
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(checkbox('Cris').checked).toBe(true);
    });

    it('fixed group shows with as text', async () => {
        const group = trip();
        const api = createFakeApi({ groups: [group], entries: [sampleEntry(group)] });
        stubApi(api.handler);
        const app = renderApp({ path: `/groups/${group.id}` });
        await waitFor(() => expect(app.queryClient.getQueryState(groupEntriesKey(group.id))?.status).toBe('success'));
        const ledger = await waitFor(() => document.querySelector<HTMLElement>('.group-ledger')!);
        fireEvent.click(within(ledger).getByText('Dinner').closest('button')!);
        fireEvent.click(screen.getByRole('button', { name: t('expenses.list.editItem', { name: 'Dinner' }) }));
        const edit = await screen.findByRole('form', { name: form.editTitle });

        expect(
            within(edit).queryByRole('button', { name: new RegExp(`^${sentence.forLabel.split('{value}')[0]}`) })
        ).toBeNull();
        expect(edit.querySelector('.split-sentence__line')?.textContent).toBe(
            t.markup('groups.share.sentence.with', { name: 'Trip', pick: (chunks) => chunks })
        );
        expect(sentencePart('payer')).toBeDefined();
    });

    it('Escape in a dialog of the split closes only the dialog, and leaves the form', async () => {
        const { app } = await openHome([trip()]);
        pickFor('Trip');
        const dialog = openSplitDialog();

        fireEvent.keyDown(within(dialog).getAllByRole('checkbox')[0]!, { key: 'Escape' });

        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(app.router.state.location.pathname).toBe('/add');
        expect(theForm()).toBeDefined();
    });

    it('leaving closes an open split dialog', async () => {
        const { app } = await openHome([trip()]);
        pickFor('Trip');
        openSplitDialog();

        await act(async () => app.router.history.back());

        await waitFor(() => expect(app.router.state.location.pathname).not.toBe('/add'));
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(document.querySelector('dialog[open]')).toBeNull();
    });
});
