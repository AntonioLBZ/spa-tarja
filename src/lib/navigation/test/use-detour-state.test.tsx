import { onlineManager } from '@tanstack/react-query';
import {
    Outlet,
    RouterProvider,
    createMemoryHistory,
    createRootRoute,
    createRoute,
    createRouter,
} from '@tanstack/react-router';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import en from '@/assets/locales/en.json';
import { ADD_PATH, useDetourState } from '@/lib/navigation';
import { cafe, list, open, rowNames, search, searchBox } from '@/lib/testing/expense-list';
import { expense } from '@/lib/testing/expenses';
import {
    bea,
    chooseOrder,
    dinner,
    ledger,
    open as openLedger,
    rowNames as ledgerRowNames,
    theLedger,
    trip,
} from '@/lib/testing/group-ledger';

import type { AnyRouter } from '@tanstack/react-router';
import type { ReactNode } from 'react';

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 25, 12));
    localStorage.clear();
});

afterEach(() => {
    onlineManager.setOnline(true);
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
});

const go = (router: AnyRouter, path: string) => {
    act(() => router.history.push(path));
};

const back = async (router: AnyRouter) => {
    await act(async () => router.history.back());
};

describe('useDetourState', () => {
    const Counter = () => {
        const [count, setCount] = useDetourState('counter', 0);
        const [name] = useDetourState('name', () => 'start');
        return (
            <>
                <button onClick={() => setCount((current) => current + 1)}>{`count ${count}`}</button>
                <p>{name}</p>
            </>
        );
    };

    const renderRouter = () => {
        const root = createRootRoute({ component: Outlet });
        const page = (path: string, component: () => ReactNode) =>
            createRoute({ getParentRoute: () => root, path, component });
        const router = createRouter({
            routeTree: root.addChildren([
                page('/', Counter),
                page('/add', () => <p>the form</p>),
                page('/settings', () => <p>the settings</p>),
            ]),
            history: createMemoryHistory({ initialEntries: ['/'] }),
        });
        render(<RouterProvider router={router} />);
        return router;
    };

    const press = () => fireEvent.click(screen.getByRole('button', { name: /^count/ }));

    it('starts with its initial value, given as a value or as a function', async () => {
        renderRouter();

        expect(await screen.findByRole('button', { name: 'count 0' })).toBeDefined();
        expect(screen.getByText('start')).toBeDefined();
    });

    it('keeps the value across a trip to /add and back', async () => {
        const router = renderRouter();
        await screen.findByRole('button', { name: 'count 0' });
        press();
        press();

        go(router, ADD_PATH);
        await screen.findByText('the form');
        await back(router);

        expect(await screen.findByRole('button', { name: 'count 2' })).toBeDefined();
    });

    it('keeps the value when the way back is a new visit to the screen, not a step back', async () => {
        const router = renderRouter();
        await screen.findByRole('button', { name: 'count 0' });
        press();

        go(router, ADD_PATH);
        await screen.findByText('the form');
        go(router, '/');

        expect(await screen.findByRole('button', { name: 'count 1' })).toBeDefined();
    });

    it('drops the value on any other trip', async () => {
        const router = renderRouter();
        await screen.findByRole('button', { name: 'count 0' });
        press();
        press();

        go(router, '/settings');
        await screen.findByText('the settings');
        go(router, '/');

        expect(await screen.findByRole('button', { name: 'count 0' })).toBeDefined();
    });

    it('drops the value when the trip to /add does not end back on the screen', async () => {
        const router = renderRouter();
        await screen.findByRole('button', { name: 'count 0' });
        press();

        go(router, ADD_PATH);
        await screen.findByText('the form');
        go(router, '/settings');
        await screen.findByText('the settings');
        go(router, '/');

        expect(await screen.findByRole('button', { name: 'count 0' })).toBeDefined();
    });

    it('drops the value of a screen that was not there when the form was left for another place', async () => {
        const router = renderRouter();
        await screen.findByRole('button', { name: 'count 0' });
        press();
        press();

        go(router, ADD_PATH);
        await screen.findByText('the form');
        go(router, '/settings');
        await screen.findByText('the settings');
        go(router, ADD_PATH);
        await screen.findByText('the form');
        go(router, '/');

        expect(await screen.findByRole('button', { name: 'count 0' })).toBeDefined();
    });

    it('hands the value back once, and drops it when the screen is left for another place afterwards', async () => {
        const router = renderRouter();
        await screen.findByRole('button', { name: 'count 0' });
        press();
        go(router, ADD_PATH);
        await screen.findByText('the form');
        go(router, '/');
        await screen.findByRole('button', { name: 'count 1' });
        press();

        go(router, '/settings');
        await screen.findByText('the settings');
        go(router, ADD_PATH);
        await screen.findByText('the form');
        go(router, '/');

        expect(await screen.findByRole('button', { name: 'count 0' })).toBeDefined();
    });

    it('keeps what the screen last held after several trips', async () => {
        const router = renderRouter();
        await screen.findByRole('button', { name: 'count 0' });
        press();
        go(router, ADD_PATH);
        await screen.findByText('the form');
        await back(router);
        await screen.findByRole('button', { name: 'count 1' });
        press();

        go(router, ADD_PATH);
        await screen.findByText('the form');
        await back(router);

        expect(await screen.findByRole('button', { name: 'count 2' })).toBeDefined();
    });
});

describe('the list of the home screen', () => {
    it('keeps its search across a trip to /add', async () => {
        const { app } = await open(list);
        search('cafe');
        expect(rowNames()).toEqual([cafe.text]);

        go(app.router, ADD_PATH);
        await waitFor(() => expect(screen.queryByRole('searchbox', { name: en.expenses.filters.search })).toBeNull());
        await back(app.router);

        await screen.findByRole('searchbox', { name: en.expenses.filters.search });
        expect(searchBox().value).toBe('cafe');
        expect(rowNames()).toEqual([cafe.text]);
    });

    it('keeps its Show more across a trip to /add', async () => {
        const many = Array.from({ length: 230 }, (_, index) =>
            expense({ text: `Item ${String(index).padStart(3, '0')}`, amountCents: 100, createdAt: 10_000 + index })
        );
        const { app } = await open(many, 'Item 229');
        fireEvent.click(screen.getByRole('button', { name: en.expenses.list.showMore }));
        expect(rowNames()).toHaveLength(200);

        go(app.router, ADD_PATH);
        await waitFor(() => expect(screen.queryByRole('searchbox', { name: en.expenses.filters.search })).toBeNull());
        await back(app.router);

        await screen.findByRole('searchbox', { name: en.expenses.filters.search });
        expect(rowNames()).toHaveLength(200);
    });

    it('opens as it always does after any other trip', async () => {
        const { app } = await open(list);
        const all = rowNames();
        search('cafe');

        go(app.router, '/settings');
        await screen.findByRole('heading', { level: 1, name: en.settings.title });
        go(app.router, '/');

        await screen.findByRole('searchbox', { name: en.expenses.filters.search });
        expect(searchBox().value).toBe('');
        expect(rowNames()).toEqual(all);
    });
});

describe('the ledger of a group', () => {
    const seed = (group: ReturnType<typeof trip>) => [
        dinner(group, { text: 'Dinner', date: '2026-10-24', createdAt: 4 }),
        dinner(group, { text: 'Taxi', date: '2026-10-25', paidBy: bea.id, createdAt: 3 }),
        dinner(group, { text: 'Museum', date: '2026-10-26', createdAt: 2 }),
    ];

    const filtersToggle = () => within(theLedger()).getByRole('button', { name: /^Search and filters/ });

    const lookUp = (value: string) => {
        fireEvent.click(filtersToggle());
        const sheet = screen.getByText(en.expenses.filters.title, { selector: 'h2' }).closest('dialog')!;
        fireEvent.change(within(sheet).getByRole('searchbox', { name: en.expenses.filters.search }), {
            target: { value },
        });
        fireEvent.click(within(sheet).getByRole('button', { name: en.expenses.filters.close }));
    };

    it('keeps its order and its search across a trip to /add', async () => {
        const group = trip();
        const { app } = await openLedger(group, seed(group));
        chooseOrder(ledger.order.date);
        lookUp('taxi');
        await waitFor(() => expect(ledgerRowNames()).toEqual(['Taxi']));

        go(app.router, ADD_PATH);
        await waitFor(() => expect(document.querySelector('.group-ledger')).toBeNull());
        await back(app.router);

        await screen.findByText('Taxi', { selector: '.expense-item__text' });
        expect(ledgerRowNames()).toEqual(['Taxi']);
        expect(within(theLedger()).getByRole('radio', { name: ledger.order.date, checked: true })).toBeDefined();
        expect(filtersToggle().textContent).toContain('1');
    });

    it('keeps its Show more across a trip to /add', async () => {
        const group = trip();
        const many = Array.from({ length: 150 }, (_, index) =>
            dinner(group, { text: `Row ${index}`, createdAt: 1_000 - index })
        );
        const { app } = await openLedger(group, many);
        fireEvent.click(within(theLedger()).getByRole('button', { name: en.expenses.list.showMore }));
        expect(ledgerRowNames()).toHaveLength(150);

        go(app.router, ADD_PATH);
        await waitFor(() => expect(document.querySelector('.group-ledger')).toBeNull());
        await back(app.router);

        await screen.findByText('Row 149', { selector: '.expense-item__text' });
        expect(ledgerRowNames()).toHaveLength(150);
    });

    it('opens as it always does after any other trip', async () => {
        const group = trip();
        const { app } = await openLedger(group, seed(group));
        chooseOrder(ledger.order.date);

        go(app.router, '/settings');
        await screen.findByRole('heading', { level: 1, name: en.settings.title });
        go(app.router, `/groups/${group.id}`);

        await screen.findByText('Taxi', { selector: '.expense-item__text' });
        expect(within(theLedger()).getByRole('radio', { name: ledger.order.added, checked: true })).toBeDefined();
    });
});
