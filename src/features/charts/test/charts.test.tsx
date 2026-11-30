import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import es from '@/assets/locales/es.json';
import {
    breakdown,
    columns,
    expense,
    EXPENSES,
    open,
    plot,
    readout,
    rowOf,
    rows,
    shareOf,
    slots,
    t,
    tEs,
    text,
    totalLine,
} from '@/lib/testing/charts';
import { createFakeApi } from '@/lib/testing/fake-api';
import { stubLanguages } from '@/lib/testing/languages';
import { renderApp, stubApi } from '@/lib/testing/render-app';
import { formatAmount } from '@core/basics/money';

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

describe('spending by day', () => {
    it('is what the page starts with, for the whole month, a row for every day', async () => {
        await open();

        expect(rows()).toHaveLength(31);
        expect(rows()[0]!.textContent).toContain('Oct 1');
        expect(rows().at(-1)!.textContent).toContain('Oct 31');
    });

    it('shows what is still to be charged later in the month, the way the summary counts it', async () => {
        await open([expense({ amountCents: 1800, date: '2026-09-20', payment: 'credit', chargeDate: '2026-10-28' })]);

        expect(rowOf('Oct 28').textContent).toContain('€18.00');
        expect(totalLine().textContent).toContain('€18.00');
    });

    it('names each day with its weekday, and the year only when the range needs it', async () => {
        await open();

        expect(rows()[24]!.textContent).toContain('Sun, Oct 25');
        expect(rows()[0]!.textContent).toContain('Thu, Oct 1');
        expect(rows()[24]!.textContent).not.toContain('2026');
    });

    it('adds up each day, leaving the quiet ones at zero', async () => {
        await open();

        expect(rowOf('Oct 25').textContent).toContain('€48.99');
        expect(rowOf('Oct 24').textContent).toContain('€12.50');
        expect(rowOf('Oct 3').textContent).toContain('€0.00');
    });

    it('says the total of the period, deleted expenses and other months left out', async () => {
        await open();

        expect(totalLine().textContent).toContain('€89.49');
    });

    it('draws a column for every day, as a share of the top of the scale, and none for an empty day', async () => {
        await open();

        expect(columns()).toHaveLength(31);
        expect(shareOf(columns()[24]!)).toBeCloseTo(4899 / 5000, 5);
        expect(shareOf(columns()[23]!)).toBeCloseTo(1250 / 5000, 5);
        expect(shareOf(columns()[2]!)).toBe(0);
    });

    it('draws nothing when there is nothing to compare', async () => {
        await open([]);

        for (const column of columns()) {
            expect(shareOf(column)).toBe(0);
        }
    });

    it('keeps a column with anything spent above the baseline, however small', async () => {
        await open([
            expense({ amountCents: 1, date: '2026-10-02' }),
            expense({ amountCents: 100_000, date: '2026-10-03' }),
        ]);

        expect(columns()[1]!.classList.contains('spending-chart__column--spent')).toBe(true);
        expect(columns()[2]!.classList.contains('spending-chart__column--spent')).toBe(true);
        expect(columns()[0]!.classList.contains('spending-chart__column--spent')).toBe(false);
    });
});

describe('the chart', () => {
    it('labels a round scale in whole euros when the steps are whole euros', async () => {
        await open();

        const ticks = [...document.querySelectorAll('.spending-chart__tick')];
        expect(ticks.map((tick) => tick.textContent)).toEqual(['€0', '€25', '€50']);
        expect(ticks[0]!.closest('[aria-hidden="true"]')).not.toBeNull();
    });

    it('keeps the cents on the scale when the steps need them', async () => {
        await open([expense({ amountCents: 30, date: '2026-10-25' })]);

        expect([...document.querySelectorAll('.spending-chart__tick')].map((tick) => tick.textContent)).toEqual([
            '€0.00',
            '€0.10',
            '€0.20',
            '€0.30',
        ]);
    });

    it('draws a hairline at every tick but the baseline', async () => {
        await open();

        expect(plot().querySelectorAll('.spending-chart__grid')).toHaveLength(2);
    });

    it('names the first and the last row under the chart', async () => {
        await open();

        expect([...document.querySelectorAll('.spending-chart__axis > *')].map((label) => label.textContent)).toEqual([
            'Oct 1',
            'Oct 31',
        ]);
    });

    it('marks the biggest column with a cap and today with a frame, by shape', async () => {
        await open();

        const peak = plot().querySelectorAll<SVGRectElement>('.spending-chart__peak');
        const today = plot().querySelectorAll<SVGRectElement>('.spending-chart__today');
        expect(peak).toHaveLength(1);
        expect(Number(peak[0]!.getAttribute('x'))).toBe(Number(columns()[24]!.getAttribute('x')));
        expect(Number(peak[0]!.getAttribute('width'))).toBe(Number(columns()[24]!.getAttribute('width')));
        expect(today).toHaveLength(1);
        expect(Number(today[0]!.getAttribute('x'))).toBe(24);
    });

    it('paints the columns in the accent with square corners, while the category icons keep their colors', async () => {
        await open();

        for (const mark of plot().querySelectorAll('rect')) {
            expect(mark.getAttribute('rx')).toBeNull();
            expect(mark.getAttribute('ry')).toBeNull();
            expect(mark.getAttribute('fill')).toBeNull();
            expect(mark.getAttribute('class')).not.toMatch(/category/);
        }
        expect(breakdown()[0]!.querySelector('.category-badge--green')).not.toBeNull();
    });
});

describe('the text alternative', () => {
    it('sums the chart up in its label: how many rows, the total and the biggest', async () => {
        await open();

        expect(plot().getAttribute('aria-label')).toBe(
            t('charts.chartSummary', {
                span: t('charts.chartSpan', { granularity: 'day', count: 31 }),
                total: '€89.49',
                biggest: '€48.99',
                label: 'Sun, Oct 25',
            })
        );
    });

    it('is a group described as a chart, not an image, since it takes the focus and the arrow keys', async () => {
        await open();

        expect(plot().getAttribute('aria-roledescription')).toBe(text.chartRole);
        expect(document.querySelector('svg[role="img"]')).toBeNull();
    });

    it('says nothing was spent when nothing was', async () => {
        await open([]);

        expect(plot().getAttribute('aria-label')).toBe(
            t('charts.chartSummaryEmpty', { span: t('charts.chartSpan', { granularity: 'day', count: 31 }) })
        );
    });

    it('keeps the numbers behind a closed disclosure until asked for', async () => {
        await open();

        const toggle = screen.getByRole('button', { name: text.showNumbers });
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
        expect(screen.queryByRole('table')).toBeNull();

        fireEvent.click(toggle);

        expect(screen.getByRole('table', { name: text.spendingTitle })).toBeDefined();
    });
});

describe('the data', () => {
    it('includes what is saved on the device and not yet synced', async () => {
        const app = await open([]);

        await app.outbox.put(expense({ amountCents: 700, date: '2026-10-25' }));

        await waitFor(() => expect(rowOf('Oct 25').textContent).toContain('€7.00'));
    });
});

describe('in Spanish', () => {
    beforeEach(() => localStorage.setItem('tarja:locale', 'es'));
    afterEach(() => localStorage.clear());

    it('writes the days and the amounts the Spanish way, and reads a column so', async () => {
        stubApi(createFakeApi({ expenses: EXPENSES }).handler);
        renderApp({ path: '/summary' });
        await screen.findByRole('heading', { name: es.summary.title });
        await waitFor(() => expect(slots()[24]).toBeDefined());

        fireEvent.click(slots()[24]!);

        expect(readout().textContent).toBe(
            tEs('charts.readout', { label: 'dom, 25 oct', amount: formatAmount(4899, 'EUR', 'es') })
        );
        fireEvent.click(screen.getByRole('button', { name: es.charts.showNumbers }));
        expect(screen.getAllByText(/dom, 25 oct/).length).toBeGreaterThan(0);
    });
});
