import { onlineManager } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { createTranslator } from 'use-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import en from '@/assets/locales/en.json';
import { leaveAddForm, openAddForm, pickOf, querySentencePart, sentencePart } from '@/lib/testing/add-form';
import { list, open as openList, rowNames, search, searchBox } from '@/lib/testing/expense-list';
import { createFakeApi } from '@/lib/testing/fake-api';
import { dinner, open as openLedger, rowNames as ledgerRowNames, theLedger, trip } from '@/lib/testing/group-ledger';
import { renderApp, stubApi } from '@/lib/testing/render-app';
import { stubViewport } from '@/lib/testing/viewport';

import type { Expense } from '@core/expenses/expense';

const t = createTranslator({ locale: 'en', messages: en });

const expense = (overrides: Partial<Expense> = {}): Expense => {
    return {
        id: crypto.randomUUID(),
        categoryId: 'food',
        text: 'Lunch',
        amountCents: 1250,
        currency: 'EUR',
        date: '2026-10-24',
        createdAt: 1_000,
        updatedAt: 1_000,
        deletedAt: null,
        ...overrides,
    };
};

const amountIn = (form: HTMLElement) => {
    return within(form).getByLabelText(en.expenses.form.amount) as HTMLInputElement;
};

const fill = (form: HTMLElement, amount: string, text: string) => {
    fireEvent.change(amountIn(form), { target: { value: amount } });
    fireEvent.change(within(form).getByLabelText(en.expenses.form.text), { target: { value: text } });
};

const add = async (amount: string, text: string) => {
    const form = await openAddForm();
    fill(form, amount, text);
    fireEvent.click(screen.getByRole('button', { name: en.expenses.form.submit }));
};

const pathname = (app: ReturnType<typeof renderApp>) => app.router.state.location.pathname;

const formGone = () => {
    return waitFor(() => expect(document.querySelector('.add-expense')).toBeNull());
};

const openRow = (name: string) => {
    fireEvent.click(screen.getByText(name, { selector: '.expense-item__text' }).closest('button')!);
};

const pressEdit = async (name: string) => {
    openRow(name);
    fireEvent.click(screen.getByRole('button', { name: t('expenses.list.editItem', { name }) }));
    await screen.findByRole('form', { name: en.expenses.form.editTitle });
};

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 25, 12));
    localStorage.clear();
});

afterEach(() => {
    onlineManager.setOnline(true);
    vi.useRealTimers();
    vi.restoreAllMocks();
    localStorage.clear();
});

describe('the screen of the add form', () => {
    it('is opened by the plus at /add, a screen of its own with no dialog', async () => {
        stubApi(createFakeApi().handler);
        const app = renderApp();

        const form = await openAddForm();

        expect(pathname(app)).toBe('/add');
        expect(screen.getByRole('heading', { level: 1, name: en.expenses.form.title })).toBeDefined();
        expect(screen.queryByRole('dialog')).toBeNull();
        await waitFor(() => expect(document.activeElement).toBe(amountIn(form)));
    });

    it('returns to the screen it came from after a save, with no form left in the history', async () => {
        stubApi(createFakeApi().handler);
        const app = renderApp({ path: '/groups' });
        await screen.findByRole('heading', { level: 1, name: en.groups.title });

        await add('12', 'Lunch');

        await waitFor(() => expect(pathname(app)).toBe('/groups'));
        expect(await screen.findByText(en.expenses.form.added)).toBeDefined();

        await openAddForm();
        act(() => app.router.history.back());
        await waitFor(() => expect(pathname(app)).toBe('/groups'));
    });

    it('closes home when it was opened by its address', async () => {
        stubApi(createFakeApi().handler);
        const app = renderApp({ path: '/add' });
        await screen.findByRole('form', { name: en.expenses.form.title });

        await leaveAddForm();

        expect(pathname(app)).toBe('/');
    });

    it('starts as Just me when the group in the address is unknown', async () => {
        stubApi(createFakeApi({ groups: [trip()] }).handler);
        renderApp({ path: '/add?group=nope' });

        await screen.findByRole('form', { name: en.expenses.form.title });

        await waitFor(() => expect(sentencePart('for').textContent).toBe(pickOf(en.groups.share.sentence.forMe)));
        expect(querySentencePart('payer')).toBeNull();
    });

    it('starts shared in the group its address names', async () => {
        const group = trip();
        stubApi(createFakeApi({ groups: [group] }).handler);
        renderApp({ path: `/add?group=${group.id}` });

        await screen.findByRole('form', { name: en.expenses.form.title });

        await waitFor(() => expect(sentencePart('for').textContent).toBe('Trip'));
        expect(sentencePart('payer')).toBeDefined();
    });

    it('leaves on Escape, and drops what was typed', async () => {
        stubApi(createFakeApi().handler);
        const app = renderApp();
        const form = await openAddForm();
        fireEvent.change(amountIn(form), { target: { value: '12' } });

        fireEvent.keyDown(document.body, { key: 'Escape' });
        await formGone();
        expect(pathname(app)).toBe('/');
        const again = await openAddForm();

        expect(amountIn(again).value).toBe('');
    });

    it('keeps Escape in a list of the form for the list, which closes it and leaves the form open', async () => {
        stubApi(createFakeApi().handler);
        const app = renderApp();
        const form = await openAddForm();
        fireEvent.change(amountIn(form), { target: { value: '12' } });

        const category = within(form).getByRole('combobox', { name: en.expenses.form.category });
        fireEvent.keyDown(category, { key: 'Escape' });
        fireEvent.keyDown(category.querySelector('option')!, { key: 'Escape' });

        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(pathname(app)).toBe('/add');
        expect(amountIn(form).value).toBe('12');
    });

    it('keeps Escape that cancels a composition of text for the composition', async () => {
        stubApi(createFakeApi().handler);
        const app = renderApp();
        const form = await openAddForm();
        const text = within(form).getByLabelText(en.expenses.form.text);

        fireEvent.keyDown(text, { key: 'Escape', isComposing: true });

        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(pathname(app)).toBe('/add');
    });

    it('starts the form over on a second plus, in place', async () => {
        stubApi(createFakeApi().handler);
        const app = renderApp();
        const form = await openAddForm();
        fireEvent.change(amountIn(form), { target: { value: '12' } });

        fireEvent.click(screen.getByRole('button', { name: en.nav.add }));

        await waitFor(() =>
            expect(amountIn(screen.getByRole('form', { name: en.expenses.form.title })).value).toBe('')
        );
        act(() => app.router.history.back());
        await waitFor(() => expect(pathname(app)).toBe('/'));
    });

    it('gives the focus back to the plus of the header once it is left', async () => {
        stubViewport(true);
        stubApi(createFakeApi().handler);
        renderApp({ path: '/settings' });
        const plus = await screen.findByRole('button', { name: en.nav.add });
        plus.focus();

        await add('3', 'Tea');

        await formGone();
        await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: en.nav.add })));
    });

    it('gives the focus to the title of the screen on a phone, whose bar came back with a new plus', async () => {
        stubViewport(false);
        stubApi(createFakeApi().handler);
        renderApp({ path: '/settings' });
        await screen.findByRole('heading', { level: 1, name: en.settings.title });

        await add('3', 'Tea');

        await formGone();
        await waitFor(() =>
            expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: en.settings.title }))
        );
    });

    it('tells assistive technology that the amount is required, with no bubble of the browser', async () => {
        stubApi(createFakeApi().handler);
        renderApp();

        const form = await openAddForm();

        expect(amountIn(form).required).toBe(true);
        expect((form as HTMLFormElement).noValidate).toBe(true);
    });

    it('goes back to the list after an expense is added, and the expense is in it', async () => {
        stubApi(createFakeApi().handler);
        renderApp();

        await add('12.50', 'Lunch');

        expect(await screen.findByText('Lunch')).toBeDefined();
        await formGone();
    });

    it('starts the next expense empty', async () => {
        stubApi(createFakeApi().handler);
        renderApp();
        await add('12.50', 'Lunch');
        await screen.findByText('Lunch');

        const form = await openAddForm();

        expect(amountIn(form).value).toBe('');
    });

    it('says the expense was added away from the home screen', async () => {
        stubApi(createFakeApi().handler);
        renderApp({ path: '/settings' });

        await add('12.50', 'Lunch');

        expect(await screen.findByText(en.expenses.form.added)).toBeDefined();
    });

    it('shows no toast on the home screen, where the row shows in the list', async () => {
        stubApi(createFakeApi().handler);
        renderApp();

        await add('12.50', 'Lunch');
        await screen.findByText('Lunch');

        expect(document.querySelector('.toast')).toBeNull();
    });

    it('says so on the home screen through a status that is hidden on screen, for assistive technology', async () => {
        stubApi(createFakeApi().handler);
        renderApp();

        await add('12.50', 'Lunch');
        await screen.findByText('Lunch');

        const status = await screen.findByText(en.expenses.form.added);
        expect(status.getAttribute('role')).toBe('status');
        expect(status.classList.contains('visually-hidden')).toBe(true);
    });

    it('says each expense that is added, also the second in a row', async () => {
        stubApi(createFakeApi().handler);
        renderApp();

        await add('12.50', 'Lunch');
        await screen.findByText(en.expenses.form.added);
        await add('3', 'Tea');
        await screen.findByText('Tea');

        expect(await screen.findByText(en.expenses.form.added)).toBeDefined();
    });

    it('opens and saves with no connection', async () => {
        stubApi(createFakeApi().handler);
        renderApp();
        await screen.findByRole('button', { name: en.nav.add });
        onlineManager.setOnline(false);

        await add('12.50', 'Lunch');

        expect(await screen.findByText('Lunch')).toBeDefined();
        expect(await screen.findByText(en.expenses.list.pending)).toBeDefined();
    });
});

describe('Edit and Duplicate', () => {
    const lunch = expense();

    it('open the form with the expense, the focus on its title and not on a field', async () => {
        stubApi(createFakeApi({ expenses: [lunch] }).handler);
        renderApp();
        await screen.findByText('Lunch');

        await pressEdit('Lunch');

        const form = await screen.findByRole('form', { name: en.expenses.form.editTitle });
        expect(amountIn(form).value).toBe('12.50');
        await waitFor(() =>
            expect(document.activeElement).toBe(
                screen.getByRole('heading', { level: 1, name: en.expenses.form.editTitle })
            )
        );
    });

    it('end an edit when the form is left, so the plus adds an empty form', async () => {
        stubApi(createFakeApi({ expenses: [lunch] }).handler);
        renderApp();
        await screen.findByText('Lunch');
        await pressEdit('Lunch');

        await leaveAddForm();
        const form = await openAddForm();

        expect(amountIn(form).value).toBe('');
    });

    it('open a copy of the expense as a new one', async () => {
        stubApi(createFakeApi({ expenses: [lunch] }).handler);
        renderApp();
        await screen.findByText('Lunch');

        openRow('Lunch');
        fireEvent.click(screen.getByRole('button', { name: t('expenses.list.duplicateItem', { name: 'Lunch' }) }));
        await screen.findByRole('form', { name: en.expenses.form.copyTitle });

        const form = await screen.findByRole('form', { name: en.expenses.form.copyTitle });
        expect(amountIn(form).value).toBe('12.50');
    });

    it('keep the filters of the list, and give the focus back to the row', async () => {
        stubApi(createFakeApi({ expenses: [lunch, expense({ text: 'Pizza', createdAt: 2_000 })] }).handler);
        renderApp();
        await screen.findByText('Pizza');
        search('pizza');
        await waitFor(() => expect(rowNames()).toEqual(['Pizza']));

        await pressEdit('Pizza');
        fireEvent.click(screen.getByRole('button', { name: en.expenses.form.cancel }));
        await formGone();

        expect(searchBox().value).toBe('pizza');
        await waitFor(() =>
            expect(document.activeElement).toBe(
                screen.getByText('Pizza', { selector: '.expense-item__text' }).closest('button')
            )
        );
    });
});

describe('the screen it returns to after an add', () => {
    it('drops the search of the home list that would hide the new expense', async () => {
        await openList(list);
        search('cafe');
        await waitFor(() => expect(rowNames()).toEqual(['Café con leche']));

        await add('7', 'Tapas');
        await formGone();

        await screen.findByText('Tapas', { selector: '.expense-item__text' });
        expect(searchBox().value).toBe('');
        expect(rowNames()).toContain('Café con leche');
    });

    it('drops the search of the ledger that would hide the new expense', async () => {
        const group = trip();
        await openLedger(group, [dinner(group, { text: 'Dinner', createdAt: 4 })]);
        fireEvent.click(within(theLedger()).getByRole('button', { name: /^Search and filters/ }));
        const sheet = screen.getByText(en.expenses.filters.title, { selector: 'h2' }).closest('dialog')!;
        fireEvent.change(within(sheet).getByRole('searchbox', { name: en.expenses.filters.search }), {
            target: { value: 'dinner' },
        });
        fireEvent.click(within(sheet).getByRole('button', { name: en.expenses.filters.close }));
        await waitFor(() => expect(ledgerRowNames()).toEqual(['Dinner']));

        await add('9', 'Tapas');
        await formGone();

        await screen.findByText('Tapas', { selector: '.expense-item__text' });
        expect(ledgerRowNames()).toEqual(['Tapas', 'Dinner']);
    });
});

describe('the way to the form', () => {
    it('leaves the logo and Expenses only leading home', async () => {
        stubApi(createFakeApi().handler);
        renderApp({ path: '/settings' });

        fireEvent.click(await screen.findByRole('link', { name: 'Tarja' }));
        await screen.findByText(en.expenses.list.empty);
        expect(document.querySelector('.add-expense')).toBeNull();

        fireEvent.click(screen.getByRole('link', { name: en.nav.settings }));
        fireEvent.click(await screen.findByRole('link', { name: en.nav.expenses }));
        await screen.findByText(en.expenses.list.empty);
        expect(document.querySelector('.add-expense')).toBeNull();
    });

    it('is the text action of the header on a wide screen, and the only "+"', async () => {
        stubViewport(true);
        stubApi(createFakeApi().handler);
        renderApp();

        const button = await screen.findByRole('button', { name: en.nav.add });

        expect(button.closest('header')).not.toBeNull();
        expect(button.textContent).toBe(en.nav.add);
        expect(screen.getAllByRole('button', { name: en.nav.add })).toHaveLength(1);
        expect(document.querySelector('.bottom-nav')).toBeNull();
    });

    it('is the middle item of the bar on a phone', async () => {
        stubViewport(false);
        stubApi(createFakeApi().handler);
        renderApp();

        const nav = await screen.findByRole('navigation', { name: en.nav.label });
        const items = within(nav).getAllByRole('listitem');

        expect(items).toHaveLength(5);
        const button = within(items[2]!).getByRole('button', { name: en.nav.add });
        expect(button.textContent).toBe(en.nav.addWord);
        expect(screen.getAllByRole('button', { name: en.nav.add })).toHaveLength(1);
    });

    it('opens the add form from the bar of a phone', async () => {
        stubViewport(false);
        stubApi(createFakeApi().handler);
        renderApp();

        const form = await openAddForm();

        expect(amountIn(form)).toBeDefined();
    });
});

describe('the add form on a phone', () => {
    const lunch = expense();

    it('has the whole screen, with no header or bar, Close first in its title row and Add at its end', async () => {
        stubViewport(false);
        stubApi(createFakeApi().handler);
        renderApp();

        await openAddForm();

        await waitFor(() => expect(screen.queryByRole('navigation', { name: en.nav.label })).toBeNull());
        expect(document.querySelector('.root__header')).toBeNull();
        const head = document.querySelector<HTMLElement>('.add-expense__head')!;
        expect(
            within(head)
                .getAllByRole('button')
                .map((button) => button.getAttribute('aria-label') ?? button.textContent)
        ).toEqual([en.expenses.form.close, en.expenses.form.submit]);
        expect(document.querySelector('.add-expense__foot')).toBeNull();
    });

    it('adds the expense from the button of the title row', async () => {
        stubViewport(false);
        const api = createFakeApi();
        stubApi(api.handler);
        renderApp();

        await add('5', 'Coffee');

        await waitFor(() => expect(api.writes).toHaveLength(1));
        expect(await screen.findByText('Coffee')).toBeDefined();
    });

    it('ends an edit with Close, as Cancel does, with no Cancel of its own', async () => {
        stubViewport(false);
        stubApi(createFakeApi({ expenses: [lunch] }).handler);
        renderApp();
        await screen.findByText('Lunch');
        await pressEdit('Lunch');

        expect(screen.queryByRole('button', { name: en.expenses.form.cancel })).toBeNull();
        expect(screen.getByRole('button', { name: en.expenses.form.save })).toBeDefined();
        await leaveAddForm();

        await waitFor(() =>
            expect(document.activeElement).toBe(
                screen.getByText('Lunch', { selector: '.expense-item__text' }).closest('button')
            )
        );
    });

    it('is a screen under the header from 40 rem, with Add at its foot', async () => {
        stubViewport(true);
        stubApi(createFakeApi().handler);
        renderApp();

        await openAddForm();

        expect(document.querySelector('.root__header')).not.toBeNull();
        const foot = document.querySelector<HTMLElement>('.add-expense__foot')!;
        expect(within(foot).getByRole('button', { name: en.expenses.form.submit })).toBeDefined();
    });
});
