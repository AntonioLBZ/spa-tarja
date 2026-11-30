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

const part = (heading: string) => within(screen.getByRole('heading', { name: heading }).closest('section')!);

const numbers = (heading: string) => {
    const inside = part(heading);
    const toggle = inside.getByRole('button', { name: en.charts.showNumbers });
    if (toggle.getAttribute('aria-expanded') !== 'true') fireEvent.click(toggle);
    return inside.getAllByRole('row').slice(1);
};

const slots = () => [...document.querySelectorAll('.spending-chart__slot')];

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
    it('open on this year with a column for each month up to this one', async () => {
        await open({ expenses: [expense({ amountCents: 1_250 }), expense({ amountCents: 700, date: '2026-09-30' })] });

        expect(screen.getByText('2026')).toBeDefined();
        const rows = numbers(text.spentByMonth);
        expect(rows).toHaveLength(10);
        expect(rows[8]!.textContent).toContain('€7.00');
        expect(rows[9]!.textContent).toContain('€12.50');
    });

    it('open the month of the column picked on the month tab', async () => {
        await open({ expenses: [expense({ amountCents: 700, date: '2026-09-30' })] });

        fireEvent.click(slots()[8]!);

        const link = screen.getByRole('link', { name: 'Open September' });
        expect(link.getAttribute('href')).toBe('/summary?month=2026-09');
        fireEvent.click(slots()[9]!);
        expect(screen.getByRole('link', { name: 'Open October' }).getAttribute('href')).toBe('/summary');
    });

    it('show a later month once something is charged in it, and the months before it', async () => {
        await open({
            expenses: [expense({ amountCents: 900, payment: 'credit', date: '2026-10-20', chargeDate: '2026-12-05' })],
        });

        const rows = numbers(text.spentByMonth);
        expect(rows).toHaveLength(12);
        expect(rows[11]!.textContent).toContain('€9.00');
    });

    it('move to the year before, with all its months', async () => {
        await open({ expenses: [expense({ amountCents: 400, date: '2025-03-02' })] });

        fireEvent.click(screen.getByRole('button', { name: text.previousYear }));

        expect(screen.getByText('2025')).toBeDefined();
        const rows = numbers(text.spentByMonth);
        expect(rows).toHaveLength(12);
        expect(rows[2]!.textContent).toContain('€4.00');
    });

    it('draw what each month with an income saved on both sides of zero, with its numbers in a table', async () => {
        await open({
            expenses: [expense({ amountCents: 30_000, date: '2026-09-10' }), expense({ amountCents: 120_000 })],
            income: [
                { month: '2026-09', amountCents: 100_000, currency: 'EUR' },
                { month: '2026-10', amountCents: 100_000, currency: 'EUR' },
            ],
        });

        const bars = [...document.querySelectorAll('.saved-columns__bar')];
        expect(bars).toHaveLength(2);
        expect(bars[0]!.classList.contains('saved-columns__bar--below')).toBe(false);
        expect(bars[1]!.classList.contains('saved-columns__bar--below')).toBe(true);
        expect(document.querySelector('.saved-columns__plot')!.getAttribute('aria-hidden')).toBe('true');
        const rows = numbers(text.savedByMonth);
        expect(rows[7]!.textContent).toContain(text.noIncome);
        expect(rows[8]!.textContent).toContain('€700.00');
        expect(rows[9]!.textContent).toContain('€200.00');
        expect(screen.getByText(text.saved).closest('div')!.textContent).toContain('€500.00');
    });

    it('ask for an income instead of drawing savings when the year has none', async () => {
        await open({ expenses: [expense()] });

        expect(document.querySelector('.saved-columns')).toBeNull();
        expect(screen.getByText(text.savedHint)).toBeDefined();
    });

    it('cut each month into its categories, fading the others when one is picked', async () => {
        await open({
            expenses: [expense({ amountCents: 1_000 }), expense({ amountCents: 4_000, categoryId: 'leisure' })],
        });
        const october = () => [...document.querySelectorAll('.category-months__column')][9]!;
        expect(october().querySelectorAll('.category-months__part')).toHaveLength(2);

        fireEvent.click(
            within(screen.getByRole('list', { name: en.charts.byCategory })).getByRole('button', {
                name: new RegExp(en.categories.leisure),
            })
        );

        expect(october().querySelectorAll('.category-months__part--dim')).toHaveLength(1);
        const heading = `Spent by month in ${en.categories.leisure}`;
        expect(screen.getByRole('heading', { name: heading })).toBeDefined();
        expect(numbers(heading)[9]!.textContent).toContain('€40.00');
    });

    it('add the average of the months shown', async () => {
        await open({ expenses: [expense({ amountCents: 10_000 })] });

        expect(screen.getByText(text.average).closest('div')!.textContent).toContain('€10.00');
    });
});
