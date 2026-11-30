import { fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import en from '@/assets/locales/en.json';
import {
    changeLine,
    columns,
    expense,
    EXPENSES,
    open,
    percent,
    period,
    pick,
    plot,
    readout,
    slots,
    t,
    text,
    totalLine,
} from '@/lib/testing/charts';
import { stubLanguages } from '@/lib/testing/languages';

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 25, 12));
    stubLanguages(['en-GB']);
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('reading a column', () => {
    const readoutOf = (label: string, amount: string) => t('charts.readout', { label, amount });

    it('says how to pick a column until one is picked', async () => {
        await open();

        expect(readout().textContent).toBe(text.readoutHint);
        expect(readout().getAttribute('aria-live')).toBe('polite');
    });

    it('is one tab stop', async () => {
        await open();

        expect(plot().getAttribute('tabindex')).toBe('0');
        expect(plot().querySelectorAll('[tabindex]')).toHaveLength(0);
        expect(document.querySelectorAll('.spending-chart [tabindex]')).toHaveLength(1);
    });

    it('moves along the columns with the arrows, and jumps to the ends with Home and End', async () => {
        await open();

        fireEvent.keyDown(plot(), { key: 'ArrowRight' });
        expect(readout().textContent).toBe(readoutOf('Thu, Oct 1', '€0.00'));

        fireEvent.keyDown(plot(), { key: 'ArrowRight' });
        expect(readout().textContent).toBe(readoutOf('Fri, Oct 2', '€8.00'));

        fireEvent.keyDown(plot(), { key: 'End' });
        expect(readout().textContent).toBe(readoutOf('Sat, Oct 31', '€0.00'));

        fireEvent.keyDown(plot(), { key: 'ArrowRight' });
        expect(readout().textContent).toBe(readoutOf('Sat, Oct 31', '€0.00'));

        fireEvent.keyDown(plot(), { key: 'ArrowLeft' });
        expect(readout().textContent).toBe(readoutOf('Fri, Oct 30', '€0.00'));

        fireEvent.keyDown(plot(), { key: 'Home' });
        expect(readout().textContent).toBe(readoutOf('Thu, Oct 1', '€0.00'));

        fireEvent.keyDown(plot(), { key: 'ArrowLeft' });
        expect(readout().textContent).toBe(readoutOf('Thu, Oct 1', '€0.00'));
    });

    it('starts from the last column with the left arrow', async () => {
        await open();

        fireEvent.keyDown(plot(), { key: 'ArrowLeft' });

        expect(readout().textContent).toBe(readoutOf('Sat, Oct 31', '€0.00'));
    });

    it('leaves the page alone on the keys it answers, and answers no other', async () => {
        await open();

        expect(fireEvent.keyDown(plot(), { key: 'ArrowRight' })).toBe(false);
        expect(fireEvent.keyDown(plot(), { key: 'ArrowDown' })).toBe(true);
        expect(fireEvent.keyDown(plot(), { key: 'a' })).toBe(true);
        expect(readout().textContent).toBe(readoutOf('Thu, Oct 1', '€0.00'));
    });

    it('leaves the arrows to the browser while Alt, Ctrl or Meta is held', async () => {
        await open();

        for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
            expect(fireEvent.keyDown(plot(), { key: 'ArrowLeft', [modifier]: true })).toBe(true);
            expect(fireEvent.keyDown(plot(), { key: 'Home', [modifier]: true })).toBe(true);
        }
        expect(readout().textContent).toBe(text.readoutHint);
    });

    it('picks the column whose slot is tapped, and marks it', async () => {
        await open();

        fireEvent.click(slots()[24]!);

        expect(readout().textContent).toBe(readoutOf('Sun, Oct 25', '€48.99'));
        expect(slots()[24]!.classList.contains('spending-chart__slot--selected')).toBe(true);
        expect(columns()[24]!.classList.contains('spending-chart__column--selected')).toBe(true);
        expect(document.querySelectorAll('.spending-chart__slot--selected')).toHaveLength(1);

        fireEvent.keyDown(plot(), { key: 'ArrowLeft' });

        expect(readout().textContent).toBe(readoutOf('Sat, Oct 24', '€12.50'));
    });

    it('names the category picked, and keeps the column when the category changes', async () => {
        await open();
        fireEvent.click(slots()[24]!);

        pick(en.categories.food);

        expect(readout().textContent).toBe(
            t('charts.readoutCategory', { label: 'Sun, Oct 25', category: en.categories.food, amount: '€3.00' })
        );
    });
});

describe('the stat row', () => {
    const SO_FAR = period(new Date(2026, 9, 1), new Date(2026, 9, 25));
    const SAME_DAYS = period(new Date(2026, 8, 1), new Date(2026, 8, 25));

    it('compares a running month up to today with the same days of the month before, naming both sides', async () => {
        await open([...EXPENSES, expense({ amountCents: 700, date: '2026-09-10' })]);

        expect(totalLine().textContent).toContain('€89.49');
        expect(changeLine().textContent).toBe(
            `↑${t('charts.vsPreviousSoFar', { change: percent(8249 / 700), current: SO_FAR, period: SAME_DAYS })}`
        );
        expect(changeLine().querySelector('[aria-hidden="true"]')!.textContent).toBe('↑');
    });

    it('compares only the days so far, while the total holds the whole range', async () => {
        vi.setSystemTime(new Date(2026, 9, 3, 12));
        await open([
            expense({ amountCents: 500, date: '2026-10-02' }),
            expense({ amountCents: 4000, date: '2026-10-20' }),
            expense({ amountCents: 1000, date: '2026-09-02' }),
            expense({ amountCents: 7000, date: '2026-09-10' }),
        ]);

        expect(totalLine().textContent).toContain('€45.00');
        expect(changeLine().textContent).toBe(
            `↓${t('charts.vsPreviousSoFar', {
                change: percent(-0.5),
                current: period(new Date(2026, 9, 1), new Date(2026, 9, 3)),
                period: period(new Date(2026, 8, 1), new Date(2026, 8, 3)),
            })}`
        );
    });

    it('compares the same category on both sides', async () => {
        await open([...EXPENSES, expense({ amountCents: 700, date: '2026-09-10' })]);

        pick(en.categories.food);

        expect(totalLine().textContent).toContain('€15.50');
        expect(changeLine().textContent).toContain(percent(850 / 700));
    });

    it('shows a fall with the arrow down and the sign', async () => {
        await open([
            expense({ amountCents: 500, date: '2026-10-05' }),
            expense({ amountCents: 1000, date: '2026-09-15' }),
        ]);

        expect(changeLine().textContent).toBe(
            `↓${t('charts.vsPreviousSoFar', { change: percent(-0.5), current: SO_FAR, period: SAME_DAYS })}`
        );
    });

    it('shows no arrow when nothing changed', async () => {
        await open([
            expense({ amountCents: 500, date: '2026-10-05' }),
            expense({ amountCents: 500, date: '2026-09-15' }),
        ]);

        expect(changeLine().textContent).toBe(
            t('charts.vsPreviousSoFar', { change: percent(0), current: SO_FAR, period: SAME_DAYS })
        );
        expect(changeLine().querySelector('[aria-hidden="true"]')).toBeNull();
    });

    it('says when there is nothing to compare with, and which days it looked at', async () => {
        await open();

        pick(en.categories.leisure);

        expect(changeLine().textContent).toBe(t('charts.noPreviousSoFar', { current: SO_FAR, period: SAME_DAYS }));
        expect(changeLine().querySelector('[aria-hidden="true"]')).toBeNull();
    });
});
