import { ADD_PATH } from './use-detour-state';

import type { ParsedLocation } from '@tanstack/react-router';

// How deep a screen sits in the app: moving to a deeper one slides forward, to a shallower one slides back
const DEPTHS: Record<string, number> = {
    '/': 0,
    '/settings': 1,
    '/summary': 1,
    '/summary/budgets': 1,
    '/summary/trends': 1,
    '/summary/budgets/edit': 2,
    '/groups': 1,
    '/groups/new': 2,
    '/settings/appearance': 2,
    '/settings/categories': 2,
    '/settings/account': 2,
    '/settings/account/print': 3,
};

const GROUP_PATH = /^\/groups\/[^/]+$/;
// The settings of a group and its table to export, both reached from the group
const GROUP_PAGE_PATH = /^\/groups\/([^/]+)\/(?:edit|export)$/;

// The screens of one group, and the page of an invitation, by the shape of their path
const PATH_DEPTHS: ReadonlyArray<readonly [RegExp, number]> = [
    [GROUP_PATH, 2],
    [GROUP_PAGE_PATH, 3],
    [/^\/join\/[^/]+$/, 1],
];

const routeDepth = (pathname: string): number => {
    return DEPTHS[pathname] ?? PATH_DEPTHS.find(([shape]) => shape.test(pathname))?.[1] ?? 0;
};

type NavSection = '/' | '/groups' | '/summary' | '/settings';

// The header word a screen falls under, which carries the underline: a deeper screen falls under the one it is reached
// from
const SECTIONS: Record<string, NavSection> = {
    '/groups': '/groups',
    '/summary': '/summary',
    '/summary/budgets': '/summary',
    '/summary/trends': '/summary',
    '/summary/budgets/edit': '/summary',
    '/settings': '/settings',
    '/settings/appearance': '/settings',
    '/settings/categories': '/settings',
    '/settings/account': '/settings',
    '/settings/account/print': '/settings',
};

const navSection = (pathname: string): NavSection => {
    const underGroups = pathname.startsWith('/groups/') || pathname.startsWith('/join/');
    return SECTIONS[pathname] ?? (underGroups ? '/groups' : '/');
};

type BackTarget =
    | { to: NavSection | '/settings/account' | '/summary/budgets' }
    | { to: '/groups/$groupId'; params: { groupId: string } };

// Where the link back of a screen deeper than a tab leads: its parent, whatever the history, so it is the same after
// the screen was opened from a link. A group's settings and its export lead to the group, the printable view of the
// expenses to the account; the others to the tab they fall under.
const backTarget = (pathname: string): BackTarget | undefined => {
    if (routeDepth(pathname) < 2) return undefined;
    if (pathname === '/settings/account/print') return { to: '/settings/account' };
    if (pathname === '/summary/budgets/edit') return { to: '/summary/budgets' };
    const groupId = GROUP_PAGE_PATH.exec(pathname)?.[1];
    return groupId ? { to: '/groups/$groupId', params: { groupId } } : { to: navSection(pathname) };
};

interface LocationChange {
    fromLocation?: ParsedLocation;
    toLocation: ParsedLocation;
    pathChanged: boolean;
}

// The sections in the order of the bar, which a change of section slides along
const SECTION_ORDER: readonly NavSection[] = ['/', '/groups', '/summary', '/settings'];

// The tabs of the Summary, in the order of its row: the month, its budgets and the trends over longer spans
const SUMMARY_TABS = ['/summary', '/summary/budgets', '/summary/trends'] as const;
type SummaryTab = (typeof SUMMARY_TABS)[number];

const summaryTabIndex = (pathname: string) => SUMMARY_TABS.findIndex((tab) => tab === pathname);

// The view transition types of a navigation, which the styles turn into a slide: `next` and `previous` between two
// sections, in the order of the bar; `forward` and `back` to a deeper or shallower screen of the same section, and to
// and from the form of an expense; `level`, a fade, between two screens of one section at the same depth. False for no
// transition.
const slideTypes = (change: LocationChange): string[] | false => {
    const { fromLocation, toLocation, pathChanged } = change;
    if (!fromLocation || !pathChanged) return false;
    if (toLocation.pathname === ADD_PATH) return ['forward'];
    if (fromLocation.pathname === ADD_PATH) return ['back'];
    const fromSection = SECTION_ORDER.indexOf(navSection(fromLocation.pathname));
    const toSection = SECTION_ORDER.indexOf(navSection(toLocation.pathname));
    if (fromSection !== toSection) return [toSection > fromSection ? 'next' : 'previous'];
    const fromTab = summaryTabIndex(fromLocation.pathname);
    const toTab = summaryTabIndex(toLocation.pathname);
    if (fromTab !== -1 && toTab !== -1) return [toTab > fromTab ? 'next' : 'previous', 'tabs'];
    const from = routeDepth(fromLocation.pathname);
    const to = routeDepth(toLocation.pathname);
    if (from === to) return ['level'];
    return [to > from ? 'forward' : 'back'];
};

type SwipeDirection = 'next' | 'previous';

// A screen a swipe leads to: a section, and on Expenses the tab of a pinned group (null for Expenses itself)
interface SwipeStop {
    to: NavSection | SummaryTab;
    group: string | null;
    types: string[];
}

interface SwipeFrom {
    pathname: string;
    // The pinned group shown under its tab, null on Expenses itself
    shown: string | null;
    pinned: readonly string[];
    // The tab of Expenses shown last, where the bar's Expenses leads
    lastHomeTab: string | null;
}

// The screens a swipe moves along: the tabs of Expenses, in the order of its title, then the sections in the order of
// the bar, the Summary through each of its tabs. Only from the screen of a section or a tab: a deeper one, or a page
// outside the bar, has no neighbours.
const swipeTarget = (from: SwipeFrom, direction: SwipeDirection): SwipeStop | undefined => {
    const { pathname, shown, pinned, lastHomeTab } = from;
    const step = direction === 'next' ? 1 : -1;
    const tabIndex = summaryTabIndex(pathname);
    if (tabIndex !== -1) {
        const tab = SUMMARY_TABS[tabIndex + step];
        if (tab !== undefined) return { to: tab, group: null, types: [direction, 'tabs'] };
    }
    const section = tabIndex === -1 ? SECTION_ORDER.find((candidate) => candidate === pathname) : '/summary';
    if (section === undefined) return undefined;
    if (section === '/') {
        const tabs = [null, ...pinned];
        const tab = tabs[tabs.indexOf(shown) + step];
        if (tab !== undefined) return { to: '/', group: tab, types: [direction, 'tabs'] };
    }
    const to = SECTION_ORDER[SECTION_ORDER.indexOf(section) + step];
    if (to === undefined) return undefined;
    // The Summary is entered from Settings at its last tab, so the strip reads the same both ways
    if (to === '/summary' && direction === 'previous')
        return { to: '/summary/trends', group: null, types: [direction] };
    const group = to === '/' && lastHomeTab !== null && pinned.includes(lastHomeTab) ? lastHomeTab : null;
    return { to, group, types: [direction] };
};

export {
    SUMMARY_TABS,
    backTarget,
    navSection,
    routeDepth,
    slideTypes,
    swipeTarget,
    type BackTarget,
    type LocationChange,
    type NavSection,
    type SwipeDirection,
    type SwipeFrom,
    type SwipeStop,
    type SummaryTab,
};
