import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import en from '@/assets/locales/en.json';
import { EXPENSES_KEY, INCOME_KEY } from '@/lib/api';
import { expense } from '@/lib/testing/charts';
import { createFakeApi } from '@/lib/testing/fake-api';
import { stubLanguages } from '@/lib/testing/languages';
import { renderApp, stubApi } from '@/lib/testing/render-app';

const text = en.trends;

const open = async (options: Parameters<typeof createFakeApi>[0] = {}) => {
    stubApi(createFakeApi(options).handler);
    const app = renderApp({ path: '/summary/trends' });
    await screen.findByRole('heading', { name: en.summary.tabs.trends });
    await waitFor(() => {
        expect(app.queryClient.getQueryState(EXPENSES_KEY)?.status).toBe('success');
        expect(app.queryClient.getQueryState(INCOME_KEY)?.status).toBe('success');
    });
    return app;
};

const list = (name: string) => within(screen.getByRole('list', { name }));

const monthRows = (name: string) => list(name).getAllByRole('link');

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 25, 12));
    stubLanguages(['en-GB']);
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('the trends of a year', () => {
    it('open on this year with a row for each month up to this one, each leading to the month tab', async () => {
        await open({ expenses: [expense({ amountCents: 1_250 }), expense({ amountCents: 700, date: '2026-09-30' })] });

        expect(screen.getByText('2026')).toBeDefined();
        const rows = monthRows(text.spentByMonth);
        expect(rows).toHaveLength(10);
        expect(rows[8]!.textContent).toContain('€7.00');
        expect(rows[9]!.textContent).toContain('€12.50');
        expect(rows[8]!.getAttribute('href')).toBe('/summary?month=2026-09');
        expect(rows[9]!.getAttribute('href')).toBe('/summary');
    });

    it('show a later month once something is charged in it', async () => {
        await open({
            expenses: [expense({ amountCents: 900, payment: 'credit', date: '2026-10-20', chargeDate: '2026-12-05' })],
        });

        const rows = monthRows(text.spentByMonth);
        expect(rows).toHaveLength(12);
        expect(rows[11]!.textContent).toContain('€9.00');
    });

    it('move to the year before, with all its months', async () => {
        await open({ expenses: [expense({ amountCents: 400, date: '2025-03-02' })] });

        fireEvent.click(screen.getByRole('button', { name: text.previousYear }));

        expect(screen.getByText('2025')).toBeDefined();
        const rows = monthRows(text.spentByMonth);
        expect(rows).toHaveLength(12);
        expect(rows[2]!.textContent).toContain('€4.00');
        expect(rows[2]!.getAttribute('href')).toBe('/summary?month=2025-03');
    });

    it('save what is left of each month with an income, with its sign, and say which months have none', async () => {
        await open({
            expenses: [expense({ amountCents: 30_000, date: '2026-09-10' }), expense({ amountCents: 120_000 })],
            income: [
                { month: '2026-09', amountCents: 100_000, currency: 'EUR' },
                { month: '2026-10', amountCents: 100_000, currency: 'EUR' },
            ],
        });

        const rows = monthRows(text.savedByMonth);
        expect(rows[7]!.textContent).toContain(text.noIncome);
        expect(rows[8]!.textContent).toContain('€700.00');
        expect(rows[9]!.textContent).toContain('€200.00');
        expect(rows[9]!.closest('li')!.classList.contains('month-bars__row--below')).toBe(true);
        expect(rows[9]!.querySelector('.month-bars__track')?.getAttribute('aria-hidden')).toBe('true');
    });

    it('ask for an income instead of drawing savings when the year has none', async () => {
        await open({ expenses: [expense()] });

        expect(screen.queryByRole('list', { name: text.savedByMonth })).toBeNull();
        expect(screen.getByText(text.savedHint)).toBeDefined();
    });

    it('narrow what was spent each month to the category picked in the split', async () => {
        await open({
            expenses: [expense({ amountCents: 1_000 }), expense({ amountCents: 4_000, categoryId: 'leisure' })],
        });

        fireEvent.click(
            within(screen.getByRole('list', { name: en.charts.byCategory })).getByRole('button', {
                name: new RegExp(en.categories.leisure),
            })
        );

        expect(screen.getByRole('heading', { name: `Spent by month in ${en.categories.leisure}` })).toBeDefined();
        expect(monthRows(text.spentByMonth)[9]!.textContent).toContain('€40.00');
    });

    it('add the average of the months shown', async () => {
        await open({ expenses: [expense({ amountCents: 10_000 })] });

        expect(screen.getByText(text.average).closest('div')!.textContent).toContain('€10.00');
    });
});
