import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { createTranslator } from 'use-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import en from '@/assets/locales/en.json';
import { openAddForm } from '@/lib/testing/add-form';
import { createFakeApi } from '@/lib/testing/fake-api';
import { sampleGroup } from '@/lib/testing/groups';
import { renderApp, stubApi } from '@/lib/testing/render-app';
import { stubPageScroll } from '@/lib/testing/scroll';
import { stubViewport } from '@/lib/testing/viewport';

const t = createTranslator({ locale: 'en', messages: en });

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('header', () => {
    function link(name: string) {
        return screen.getByRole('link', { name });
    }

    async function home(path = '/') {
        stubApi(createFakeApi().handler);
        renderApp({ path });
        await screen.findByRole('navigation', { name: en.nav.label });
    }

    it('puts Expenses first, then the logo, then Groups, Summary and Settings', async () => {
        await home();

        const nav = within(screen.getByRole('banner')).getByRole('navigation', { name: en.nav.label });
        expect(
            within(nav)
                .getAllByRole('link')
                .map((item) => item.textContent)
        ).toEqual([en.nav.expenses, 'Tarja', en.nav.groups, en.nav.summary, en.nav.settings]);
        expect(link(en.nav.expenses).getAttribute('href')).toBe('/');
        expect(link('Tarja').getAttribute('href')).toBe('/');
    });

    it('holds the "Add expense" action in the header, between Expenses and the logo, ahead of the screen', async () => {
        await home();

        const header = screen.getByRole('banner');
        const action = within(header).getByRole('button', { name: en.nav.add });

        expect(action.textContent).toBe(en.nav.add);
        const stops = within(header)
            .getAllByRole('link')
            .map((item) => item.textContent);
        expect(stops.slice(0, 2)).toEqual([en.nav.expenses, 'Tarja']);
        expect(link(en.nav.expenses).compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(action.compareDocumentPosition(link('Tarja')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(
            action.compareDocumentPosition(screen.getByRole('main')) & Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
    });

    it('opens the form of a new expense from the header action, on a screen of no section', async () => {
        await home('/summary');

        fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: en.nav.add }));

        expect(await screen.findByRole('form', { name: en.expenses.form.title })).toBeDefined();
        await waitFor(() => expect(underlined()).toEqual([]));
        expect(within(screen.getByRole('banner')).queryAllByRole('link', { current: 'true' })).toEqual([]);
        expect(
            within(screen.getByRole('banner')).getByRole('button', { name: en.nav.add }).hasAttribute('aria-current')
        ).toBe(false);
    });

    it('leads home from another screen with no form open, from Expenses and from the logo', async () => {
        await home('/summary');

        fireEvent.click(link(en.nav.expenses));
        await screen.findByText(en.expenses.list.empty);
        expect(screen.queryByRole('form', { name: en.expenses.form.title })).toBeNull();

        fireEvent.click(link(en.nav.settings));
        await screen.findByRole('heading', { name: en.settings.title });
        fireEvent.click(link('Tarja'));
        await screen.findByText(en.expenses.list.empty);
        expect(screen.queryByRole('form', { name: en.expenses.form.title })).toBeNull();
    });

    function underlined() {
        return [...document.querySelectorAll('.root__underline')].map((mark) => mark.closest('a')!.textContent);
    }

    it('underlines Expenses at home, with a mark that is only decoration', async () => {
        await home();

        expect(underlined()).toEqual([en.nav.expenses]);
        expect(document.querySelector('.root__underline')!.getAttribute('aria-hidden')).toBe('true');
    });

    it('moves the underline to the screen that was opened', async () => {
        await home();

        fireEvent.click(link(en.nav.summary));
        await screen.findByRole('heading', { name: en.summary.title });
        expect(underlined()).toEqual([en.nav.summary]);

        fireEvent.click(link(en.nav.settings));
        await screen.findByRole('heading', { name: en.settings.title });
        expect(underlined()).toEqual([en.nav.settings]);
    });

    it('opens Groups from its word, underlines only it and marks it as current', async () => {
        await home();

        fireEvent.click(link(en.nav.groups));

        expect(await screen.findByRole('heading', { level: 1, name: en.groups.title })).toBeDefined();
        expect(await screen.findByText(en.groups.empty)).toBeDefined();
        expect(underlined()).toEqual([en.nav.groups]);
        expect(link(en.nav.groups).getAttribute('aria-current')).toBe('page');
    });

    it('opens the Groups screen straight from its address', async () => {
        await home('/groups');

        expect(await screen.findByRole('heading', { level: 1, name: en.groups.title })).toBeDefined();
        expect(underlined()).toEqual([en.nav.groups]);
    });

    it.each([
        ['/summary/trends', en.nav.summary, en.summary.tabs.trends],
        ['/summary/budgets', en.nav.summary, en.budgets.title],
        ['/settings/appearance', en.nav.settings, en.settings.appearance.title],
        ['/settings/categories', en.nav.settings, en.categoryManager.title],
        ['/settings/account', en.nav.settings, en.settings.account.title],
    ])('underlines the section %s is reached from, which it marks as current', async (path, section, title) => {
        await home(path);
        await screen.findByRole('heading', { name: title });

        expect(underlined()).toEqual([section]);
        expect(link(section).getAttribute('aria-current')).toBe('true');
        expect(link(en.nav.expenses).hasAttribute('aria-current')).toBe(false);
    });

    it.each(['/', '/groups', '/summary', '/settings', '/summary/trends', '/summary/budgets', '/settings/categories'])(
        'never underlines the logo, on %s or on the way home from it',
        async (path) => {
            await home(path);
            expect(underlined()).toHaveLength(1);
            expect(link('Tarja').querySelector('.root__underline')).toBeNull();

            fireEvent.click(link('Tarja'));

            await screen.findByText(en.expenses.list.empty);
            expect(underlined()).toEqual([en.nav.expenses]);
            expect(link('Tarja').querySelector('.root__underline')).toBeNull();
        }
    );
});

describe('an address the app does not know', () => {
    it('says so inside the layout, under a title of its own, with a link home', async () => {
        stubApi(createFakeApi().handler);
        renderApp({ path: '/nowhere' });

        expect(await screen.findByRole('heading', { level: 1, name: en.notFound.title })).toBeDefined();
        expect(screen.getByText(en.notFound.text)).toBeDefined();
        expect(screen.getByRole('link', { name: en.notFound.home }).getAttribute('href')).toBe('/');
        expect(document.title).toBe(`${en.notFound.title} – Tarja`);
        expect(screen.getByRole('banner')).toBeDefined();
    });
});

describe('prerelease logo', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    async function open(wide: boolean) {
        stubViewport(wide);
        stubApi(createFakeApi().handler);
        renderApp({ path: '/' });
        await screen.findByRole('navigation', { name: en.nav.label });
    }

    it.each([true, false])('names the logo Tarja-pre in the prerelease build (wide: %s)', async (wide) => {
        vi.stubEnv('VITE_PRERELEASE', 'true');

        await open(wide);

        expect(screen.getByRole('link', { name: 'Tarja-pre' }).getAttribute('href')).toBe('/');
        expect(screen.queryByRole('link', { name: 'Tarja' })).toBeNull();
    });

    it.each([true, false])('keeps the plain Tarja in production (wide: %s)', async (wide) => {
        await open(wide);

        expect(screen.getByRole('link', { name: 'Tarja' }).getAttribute('href')).toBe('/');
        expect(screen.queryByRole('link', { name: 'Tarja-pre' })).toBeNull();
    });
});

describe('bottom navigation', () => {
    const TABS = [en.nav.expenses, en.nav.groups, en.nav.summary, en.nav.settings];

    function tab(name: string) {
        return within(screen.getByRole('navigation', { name: en.nav.label })).getByRole('link', { name });
    }

    async function phone(path = '/') {
        const viewport = stubViewport(false);
        stubApi(createFakeApi().handler);
        renderApp({ path });
        await screen.findByRole('navigation', { name: en.nav.label });
        return viewport;
    }

    it('has one navigation, the bar, and only the logo in the header', async () => {
        await phone();

        expect(screen.getAllByRole('navigation', { name: en.nav.label })).toHaveLength(1);
        const links = within(screen.getByRole('navigation', { name: en.nav.label })).getAllByRole('link');
        expect(links.map((item) => item.textContent)).toEqual(TABS);
        expect(links.map((item) => item.getAttribute('href'))).toEqual(['/', '/groups', '/summary', '/settings']);
        const header = within(screen.getByRole('banner'));
        expect(header.getAllByRole('link').map((item) => item.textContent)).toEqual(['Tarja']);
        expect(document.querySelectorAll('.root__underline')).toHaveLength(0);
    });

    it.each([
        ['/', en.nav.expenses],
        ['/groups', en.nav.groups],
        ['/summary', en.nav.summary],
        ['/settings', en.nav.settings],
        ['/summary/trends', en.nav.summary],
        ['/summary/budgets', en.nav.summary],
        ['/settings/appearance', en.nav.settings],
        ['/settings/categories', en.nav.settings],
        ['/settings/account', en.nav.settings],
        ['/nowhere', en.nav.expenses],
    ])('marks only the tab %s is reached from', async (path, name) => {
        await phone(path);

        const marked = within(screen.getByRole('navigation', { name: en.nav.label }))
            .getAllByRole('link')
            .filter((item) => item.getAttribute('aria-current') === 'page')
            .map((item) => item.textContent);
        expect(marked).toEqual([name]);
    });

    it('moves to another tab and goes back to Expenses', async () => {
        await phone();

        fireEvent.click(tab(en.nav.groups));
        expect(await screen.findByRole('heading', { level: 1, name: en.groups.title })).toBeDefined();
        expect(tab(en.nav.groups).getAttribute('aria-current')).toBe('page');

        fireEvent.click(tab(en.nav.expenses));
        expect(await screen.findByText(en.expenses.list.empty)).toBeDefined();
        expect(tab(en.nav.expenses).getAttribute('aria-current')).toBe('page');
    });

    it('scrolls to the top when the current tab is pressed, without leaving the screen', async () => {
        await phone('/summary');
        await screen.findByRole('heading', { name: en.summary.title });
        const scrollTo = vi.spyOn(window, 'scrollTo');

        fireEvent.click(tab(en.nav.summary));

        expect(scrollTo).toHaveBeenCalledWith({ top: 0 });
        expect(screen.getByRole('heading', { name: en.summary.title })).toBeDefined();
    });

    it('leaves the scroll alone on a tab that is not the current one', async () => {
        await phone('/summary');
        await screen.findByRole('heading', { name: en.summary.title });
        const scrollTo = vi.spyOn(window, 'scrollTo');

        fireEvent.click(tab(en.nav.settings));
        await screen.findByRole('heading', { name: en.settings.title });

        expect(scrollTo).not.toHaveBeenCalledWith({ top: 0 });
    });

    it.each([
        ['without a media query to ask', undefined],
        ['that answers the media query', stubViewport],
    ])('draws no bar on a wide screen %s', async (_, stub) => {
        stub?.(true);
        stubApi(createFakeApi().handler);
        renderApp();
        await screen.findByRole('navigation', { name: en.nav.label });

        expect(document.querySelector('.bottom-nav')).toBeNull();
        expect(within(screen.getByRole('banner')).getAllByRole('link')).toHaveLength(5);
    });

    function swipe(dx: number) {
        const main = document.querySelector('main')!;
        const init = { bubbles: true, isPrimary: true, pointerId: 1, pointerType: 'touch', clientY: 300 };
        main.dispatchEvent(new PointerEvent('pointerdown', { ...init, clientX: 500 }));
        main.dispatchEvent(new PointerEvent('pointerup', { ...init, clientX: 500 + dx }));
    }

    it('goes to the next tab on a swipe to the left and back on a swipe to the right', async () => {
        await phone();
        await screen.findByText(en.expenses.list.empty);

        act(() => swipe(-400));
        expect(await screen.findByRole('heading', { level: 1, name: en.groups.title })).toBeDefined();

        act(() => swipe(-400));
        expect(await screen.findByRole('heading', { name: en.summary.title })).toBeDefined();

        act(() => swipe(400));
        act(() => swipe(400));
        expect(await screen.findByText(en.expenses.list.empty)).toBeDefined();
        expect(tab(en.nav.expenses).getAttribute('aria-current')).toBe('page');
    });

    it('leaves the screen below a tab where it is on a swipe', async () => {
        await phone('/settings/appearance');
        const heading = await screen.findByRole('heading', { level: 1 });

        act(() => swipe(-400));

        expect(screen.getByRole('heading', { level: 1 })).toBe(heading);
        expect(tab(en.nav.settings).getAttribute('aria-current')).toBe('page');
    });

    it('takes no swipe on a wide screen', async () => {
        stubViewport(true);
        stubApi(createFakeApi().handler);
        renderApp();
        await screen.findByText(en.expenses.list.empty);

        act(() => swipe(-400));

        expect(screen.getByText(en.expenses.list.empty)).toBeDefined();
    });

    it('swaps the bar for the header words when the screen widens', async () => {
        const viewport = await phone();

        act(() => viewport.setWide(true));

        expect(document.querySelector('.bottom-nav')).toBeNull();
        const words = within(screen.getByRole('banner')).getAllByRole('link');
        expect(words.map((item) => item.textContent)).toEqual([en.nav.expenses, 'Tarja', ...TABS.slice(1)]);

        act(() => viewport.setWide(false));

        expect(screen.getAllByRole('navigation', { name: en.nav.label })).toHaveLength(1);
        expect(document.querySelector('.bottom-nav')).not.toBeNull();
    });

    it('shows the header over the add form once the screen widens, keeping what was typed', async () => {
        const viewport = await phone();
        const form = await openAddForm();
        fireEvent.change(within(form).getByLabelText(en.expenses.form.text), { target: { value: 'Lunch' } });

        act(() => viewport.setWide(true));

        expect(document.querySelector('.bottom-nav')).toBeNull();
        expect(within(screen.getByRole('banner')).getAllByRole('link').length).toBeGreaterThan(0);
        expect((screen.getByLabelText(en.expenses.form.text) as HTMLInputElement).value).toBe('Lunch');

        act(() => viewport.setWide(false));

        expect(screen.queryByRole('banner')).toBeNull();
        expect(document.querySelector('.bottom-nav')).toBeNull();
        expect((screen.getByLabelText(en.expenses.form.text) as HTMLInputElement).value).toBe('Lunch');
    });
});

describe('the header while the page scrolls', () => {
    async function open(wide: boolean) {
        stubViewport(wide);
        const page = stubPageScroll(3000);
        stubApi(createFakeApi().handler);
        renderApp();
        await screen.findByRole('navigation', { name: en.nav.label });
        const header = screen.getByRole('banner');
        const scroll = (top: number) => act(() => page.scrollTo(top));
        return { header, scroll };
    }

    it.each([
        ['a wide screen', true],
        ['a phone', false],
    ])('slides out on a scroll down and back on a scroll up on %s', async (_, wide) => {
        const { header, scroll } = await open(wide);
        expect(header.classList.contains('root__header--hidden')).toBe(false);

        scroll(400);
        expect(header.classList.contains('root__header--hidden')).toBe(true);

        scroll(380);
        expect(header.classList.contains('root__header--hidden')).toBe(false);
    });

    it.each([
        ['a wide screen', true],
        ['a phone', false],
    ])('keeps its links in the page and in the tab order while it is out on %s', async (_, wide) => {
        const { header, scroll } = await open(wide);

        scroll(400);

        expect(header.classList.contains('root__header--hidden')).toBe(true);
        expect(header.hasAttribute('hidden')).toBe(false);
        expect(header.hasAttribute('inert')).toBe(false);
        expect(header.closest('[aria-hidden], [inert], [hidden]')).toBeNull();
        const logo = within(header).getByRole('link', { name: 'Tarja' });
        logo.focus();
        expect(document.activeElement).toBe(logo);
    });

    it('comes back when the page is at the top again', async () => {
        const { header, scroll } = await open(false);
        scroll(400);
        expect(header.classList.contains('root__header--hidden')).toBe(true);

        scroll(0);

        expect(header.classList.contains('root__header--hidden')).toBe(false);
    });
});

describe('the way back on a phone', () => {
    const group = sampleGroup({ name: 'Lisbon' });
    const other = sampleGroup({ name: 'Porto' });

    async function phone(path: string) {
        const viewport = stubViewport(false);
        stubApi(createFakeApi({ groups: [group, other] }).handler);
        renderApp({ path });
        const header = within(await screen.findByRole('banner'));
        return { header, viewport };
    }

    function backName(place: string) {
        return t('nav.back', { place });
    }

    it.each([
        ['/settings/appearance', en.nav.settings, '/settings'],
        ['/settings/categories', en.nav.settings, '/settings'],
        ['/settings/account', en.nav.settings, '/settings'],
        ['/summary/budgets/edit?month=2026-09', en.nav.budgets, '/summary/budgets?month=2026-09'],
        [`/groups/${group.id}`, en.nav.groups, '/groups'],
        ['/groups/new', en.nav.groups, '/groups'],
        [`/groups/${group.id}/edit`, en.nav.group, `/groups/${group.id}`],
    ])('leads from %s back to %s', async (path, place, href) => {
        const { header } = await phone(path);

        const link = header.getByRole('link', { name: backName(place) });
        expect(link.getAttribute('href')).toBe(href);
        expect(link.textContent).toBe(place);
        expect(header.getAllByRole('link')).toHaveLength(2);
    });

    it('takes the group of the address, not another one', async () => {
        const { header } = await phone(`/groups/${other.id}/edit`);

        expect(header.getByRole('link', { name: backName(en.nav.group) }).getAttribute('href')).toBe(
            `/groups/${other.id}`
        );
    });

    it('comes first in the header, ahead of the logo, with a chevron that is only decoration', async () => {
        const { header } = await phone('/settings/appearance');

        const links = header.getAllByRole('link');
        expect(links.map((item) => item.textContent)).toEqual([en.nav.settings, 'Tarja']);
        const chevron = links[0]!.querySelector('svg')!;
        expect(chevron.getAttribute('data-icon')).toBe('chevron_left');
        expect(chevron.getAttribute('aria-hidden')).toBe('true');
    });

    it('is named for the place it leads to, with the words that show in it', async () => {
        const { header } = await phone('/settings/account');

        const link = header.getByRole('link', { name: backName(en.nav.settings) });
        expect(link.getAttribute('aria-label')).toContain(link.textContent);
    });

    it.each([
        ['the home screen', '/'],
        ['Groups', '/groups'],
        ['Summary', '/summary'],
        ['the budgets tab', '/summary/budgets'],
        ['the trends tab', '/summary/trends'],
        ['Settings', '/settings'],
        ['the page of an invitation', `/join/${group.id}.token`],
        ['a page that does not exist', '/nowhere'],
    ])('has none on %s', async (_, path) => {
        const { header } = await phone(path);

        expect(header.getAllByRole('link').map((item) => item.textContent)).toEqual(['Tarja']);
    });

    it('goes to the parent whatever the history, from a screen opened by its address', async () => {
        await phone(`/groups/${group.id}/edit`);

        fireEvent.click(screen.getByRole('link', { name: backName(en.nav.group) }));
        expect(await screen.findByRole('heading', { level: 1, name: group.name! })).toBeDefined();

        fireEvent.click(screen.getByRole('link', { name: backName(en.nav.groups) }));
        expect(await screen.findByRole('heading', { level: 1, name: en.groups.title })).toBeDefined();
        expect(screen.queryByRole('link', { name: backName(en.nav.groups) })).toBeNull();
    });

    it('goes from a page of the settings to the settings', async () => {
        await phone('/settings/appearance');

        fireEvent.click(screen.getByRole('link', { name: backName(en.nav.settings) }));

        expect(await screen.findByRole('heading', { name: en.settings.title })).toBeDefined();
        expect(screen.queryByRole('link', { name: backName(en.nav.settings) })).toBeNull();
    });

    it('is on a phone only: a wide screen has none, and gets it back when it narrows', async () => {
        const { header, viewport } = await phone('/settings/appearance');
        expect(header.queryByRole('link', { name: backName(en.nav.settings) })).not.toBeNull();

        act(() => viewport.setWide(true));

        expect(screen.queryByRole('link', { name: backName(en.nav.settings) })).toBeNull();

        act(() => viewport.setWide(false));

        expect(screen.queryByRole('link', { name: backName(en.nav.settings) })).not.toBeNull();
    });

    it('is not drawn when the browser cannot tell the width', async () => {
        stubApi(createFakeApi().handler);
        renderApp({ path: '/settings/appearance' });
        await screen.findByRole('navigation', { name: en.nav.label });

        expect(screen.queryByRole('link', { name: backName(en.nav.settings) })).toBeNull();
    });
});
