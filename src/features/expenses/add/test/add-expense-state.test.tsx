import {
    Outlet,
    RouterProvider,
    createMemoryHistory,
    createRootRoute,
    createRoute,
    createRouter,
} from '@tanstack/react-router';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AddExpenseProvider, useAddExpense, type AddExpenseState } from '@/features/expenses/add/add-expense-state';
import { sampleEntry, sampleGroup } from '@/lib/testing/groups';

import type { SharedRowSource } from '@/features/groups/share/use-shared-expense-rows';
import type { Expense } from '@core/expenses/expense';

const expense = (id: string): Expense => {
    return {
        id,
        categoryId: 'food',
        text: 'Lunch',
        amountCents: 1250,
        currency: 'EUR',
        date: '2026-10-24',
        createdAt: 1_000,
        updatedAt: 1_000,
        deletedAt: null,
    };
};

const sourceOf = (): SharedRowSource => {
    const group = sampleGroup();
    const entry = sampleEntry(group);
    if (entry.kind !== 'expense') throw new Error('an expense was expected');
    return { group, entry: { ...entry, createdBy: null, updatedBy: null } };
};

const setup = async (path = '/') => {
    const state: { current: AddExpenseState | null } = { current: null };
    const Probe = () => {
        state.current = useAddExpense();
        return null;
    };
    const root = createRootRoute({
        component: () => (
            <AddExpenseProvider>
                <Probe />
                <Outlet />
            </AddExpenseProvider>
        ),
    });
    const home = createRoute({ getParentRoute: () => root, path: '/', component: () => <p>Home</p> });
    const form = createRoute({ getParentRoute: () => root, path: '/add', component: () => <p>Form</p> });
    const other = createRoute({ getParentRoute: () => root, path: '/other', component: () => <p>Other</p> });
    const router = createRouter({
        routeTree: root.addChildren([home, form, other]),
        history: createMemoryHistory({ initialEntries: [path] }),
    });
    render(<RouterProvider router={router} />);
    await screen.findByText(path === '/add' ? 'Form' : 'Home');
    const result = {
        get current() {
            return state.current!;
        },
    };
    const shown = () => router.state.location.pathname;
    const back = async () => {
        act(() => router.history.back());
        await screen.findByText('Home');
    };
    return { result, router, shown, back };
};

describe('AddExpenseProvider', () => {
    it('starts adding', async () => {
        const { result } = await setup();

        expect(result.current.editing).toBeNull();
        expect(result.current.copying).toBeNull();
        expect(result.current.editingEntry).toBeNull();
        expect(result.current.copyingEntry).toBeNull();
        expect(result.current.origin).toBeNull();
    });

    it('throws outside its provider', () => {
        expect(() => renderHook(() => useAddExpense())).toThrow('useAddExpense needs an AddExpenseProvider');
    });

    it('opens the form on openAdd, from the screen it remembers, with the group in the address', async () => {
        const group = sampleGroup();
        const { result, router, shown } = await setup();

        act(() => result.current.openAdd({ group }));

        await waitFor(() => expect(shown()).toBe('/add'));
        expect(router.state.location.search).toEqual({ group: group.id });
        expect(result.current.origin).toBe('/');
    });

    it('starts a new form on every openAdd, in place while the form is shown', async () => {
        const { result, shown, back } = await setup();

        act(() => result.current.openAdd());
        await waitFor(() => expect(shown()).toBe('/add'));
        const first = result.current.addKey;
        act(() => result.current.openAdd());
        await waitFor(() => expect(result.current.addKey).toBeGreaterThan(first));

        await back();
        expect(shown()).toBe('/');
    });

    it('opens the form with the expense on startEdit and with the copy on startCopy', async () => {
        const parts = [expense('a')];
        const { result, shown } = await setup();

        act(() => result.current.startEdit(parts));
        await waitFor(() => expect(shown()).toBe('/add'));
        expect(result.current.editing).toBe(parts);

        act(() => result.current.startCopy(parts));
        expect(result.current.editing).toBeNull();
        expect(result.current.copying?.parts).toBe(parts);
    });

    it('ends an edit when the form is left, with the row to take the focus', async () => {
        const { result, shown, back } = await setup();
        act(() => result.current.startEdit([expense('a')]));
        await waitFor(() => expect(shown()).toBe('/add'));

        await back();

        await waitFor(() => expect(result.current.editing).toBeNull());
        expect(result.current.refocus).toBe('a');
    });

    it('gives no row the focus when the form is left for another screen than the one it came from', async () => {
        const { result, router, shown } = await setup();
        act(() => result.current.startEdit([expense('a')]));
        await waitFor(() => expect(shown()).toBe('/add'));

        act(() => router.history.push('/other'));

        await screen.findByText('Other');
        await waitFor(() => expect(result.current.editing).toBeNull());
        expect(result.current.refocus).toBeNull();
    });

    it('ends a copy when the form is left, with the row it was copied from to take the focus', async () => {
        const { result, shown, back } = await setup();
        act(() => result.current.startCopy([expense('a')]));
        await waitFor(() => expect(shown()).toBe('/add'));

        await back();

        await waitFor(() => expect(result.current.copying).toBeNull());
        expect(result.current.refocus).toBe('a');
    });

    it('ends the edit and the copy of a shared expense when the form is left', async () => {
        const source = sourceOf();
        const { result, shown, back } = await setup();

        act(() => result.current.startEditEntry(source));
        await waitFor(() => expect(shown()).toBe('/add'));
        expect(result.current.editingEntry).toBe(source);
        await back();
        await waitFor(() => expect(result.current.editingEntry).toBeNull());
        expect(result.current.refocus).toBe(source.entry.id);

        act(() => result.current.startCopyEntry(source));
        await waitFor(() => expect(shown()).toBe('/add'));
        expect(result.current.copyingEntry?.entry).toBe(source.entry);
        await back();
        await waitFor(() => expect(result.current.copyingEntry).toBeNull());
    });

    it('only clears the edit or the copy on endEdit and endCopy, staying on the form', async () => {
        const { result, shown } = await setup();
        act(() => result.current.startEdit([expense('a')]));
        await waitFor(() => expect(shown()).toBe('/add'));

        act(() => result.current.endEdit());
        expect(result.current.editing).toBeNull();
        expect(result.current.refocus).toBeNull();

        act(() => result.current.startCopy([expense('a')]));
        act(() => result.current.endCopy({ refocus: true }));
        expect(result.current.copying).toBeNull();
        expect(result.current.refocus).toBe('a');
        expect(shown()).toBe('/add');
    });

    it('adds on openAdd after an edit', async () => {
        const { result } = await setup();

        act(() => result.current.startEdit([expense('a')]));
        act(() => result.current.openAdd());

        expect(result.current.editing).toBeNull();
    });

    it('forgets only the edit or copy of the expense that was deleted', async () => {
        const { result } = await setup();

        act(() => result.current.startEdit([expense('a')]));
        act(() => result.current.forget('b'));
        expect(result.current.editing).not.toBeNull();

        act(() => result.current.forget('a'));
        expect(result.current.editing).toBeNull();
    });

    it('shows an empty new expense on a form opened by its address', async () => {
        const { result } = await setup('/add');

        expect(result.current.editing).toBeNull();
        expect(result.current.copying).toBeNull();
        expect(result.current.origin).toBeNull();
    });

    it('asks for the focus on a row, until it is given', async () => {
        const { result } = await setup();

        act(() => result.current.requestRefocus('a'));
        expect(result.current.refocus).toBe('a');

        act(() => result.current.clearRefocus());
        expect(result.current.refocus).toBeNull();
    });

    it('keeps the day of the last expense added, for the list to watch', async () => {
        const { result } = await setup();

        act(() => result.current.noteAdded('2026-10-25'));

        expect(result.current.added).toEqual({ day: '2026-10-25' });
    });
});
