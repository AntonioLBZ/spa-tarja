import { Link, Outlet, createRootRoute, useNavigate, useRouter, useRouterState } from '@tanstack/react-router';
import clsx from 'clsx';
import { useRef, type RefObject } from 'react';
import { useTranslations } from 'use-intl';

import { AnnouncerProvider } from '@/components/announcer/announcer';
import { BannerProvider } from '@/components/banner/banner';
import { BottomNav, type BottomNavItem } from '@/components/bottom-nav/bottom-nav';
import { Brand } from '@/components/brand/brand';
import { ButtonLink } from '@/components/button/button-link';
import { Icon } from '@/components/icon/icon';
import { ScreenTitle } from '@/components/screen-title/screen-title';
import { ToastProvider } from '@/components/toast/toast';
import { AddExpenseButton } from '@/features/expenses/add/add-expense-button';
import { AddExpenseProvider } from '@/features/expenses/add/add-expense-state';
import { useOpenAdd } from '@/features/expenses/add/use-open-add';
import { usePinnedGroups } from '@/features/groups/pins/pinned-groups';
import { NoticeBanner } from '@/features/notices/notice-banner';
import { PushSync } from '@/features/notifications/push-sync';
import { NicknamePrompt } from '@/features/profile/nickname-prompt';
import { AppUpdate } from '@/features/pwa/app-update';
import { markSwiped, markUndone } from '@/lib/a11y';
import { isPrerelease } from '@/lib/app-info';
import {
    ADD_PATH,
    backTarget,
    followSlide,
    navSection,
    skipNextSlide,
    swipeTarget,
    useScreenArrivals,
    useSwipe,
    type BackTarget,
    type NavSection,
    type SwipeDirection,
} from '@/lib/navigation';
import { useLastHomeTab } from '@/lib/offline';
import { useHideOnScroll, useWide } from '@/lib/viewport';

import type { MouseEvent, ReactNode } from 'react';

import './root.css';

// A click that opens the link in another tab or window, which leaves the page as it is
const opensElsewhere = (event: MouseEvent) => {
    return event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey;
};

// The path of the screen already shown, not of the one being opened: the header has to be in its old state when the
// view transition takes its first picture (the underline would not slide otherwise), and changes inside it
const useShownPathname = () => {
    return useRouterState({ select: (state) => (state.resolvedLocation ?? state.location).pathname });
};

// The form of an expense is opened from any section and falls under none
const useSection = (): NavSection | null => {
    const pathname = useShownPathname();
    return pathname === ADD_PATH ? null : navSection(pathname);
};

// On a phone a swipe across the screen of a section goes to its neighbour, as along the tabs of Expenses and the bar,
// the screen following the finger
const useSwipeNavigation = (main: RefObject<HTMLElement | null>, on: boolean) => {
    const router = useRouter();
    const navigate = useNavigate();
    const pinned = usePinnedGroups();
    const lastHomeTab = useLastHomeTab();

    const begin = (direction: SwipeDirection) => {
        const { pathname, search } = router.state.location;
        const asked = (search as { group?: string }).group?.toLowerCase();
        const ids = pinned.map((group) => group.id);
        const shown = ids.find((id) => id === asked) ?? null;
        const stop = swipeTarget({ pathname, shown, pinned: ids, lastHomeTab }, direction);
        if (!stop) return undefined;
        const viewTransition = { types: stop.types };
        const go = () => {
            markSwiped();
            if (stop.to === '/') {
                void navigate({ to: '/', search: stop.group === null ? {} : { group: stop.group }, viewTransition });
            } else {
                void navigate({ to: stop.to, viewTransition });
            }
        };
        const undo = () => {
            return new Promise<void>((resolve) => {
                const off = router.subscribe('onResolved', () => {
                    off();
                    resolve();
                });
                skipNextSlide();
                markUndone();
                router.history.back();
            });
        };
        return followSlide({ go, undo });
    };

    useSwipe(main, begin, on);
};

const RootLayout = () => {
    const t = useTranslations('toast');
    const wide = useWide();
    // On a phone the form of an expense takes the whole screen, with no header and no bar (ADR-0052)
    const shown = useShownPathname();
    const onForm = !wide && shown === ADD_PATH;
    const rootClsx = clsx('root', { 'root--tabs': !wide && !onForm, 'root--form': onForm });
    const main = useRef<HTMLElement>(null);
    useSwipeNavigation(main, !wide);
    useScreenArrivals();

    return (
        <AddExpenseProvider>
            <AnnouncerProvider>
                <ToastProvider dismissLabel={t('dismiss')}>
                    <BannerProvider dismissLabel={t('dismiss')}>
                        <div className={rootClsx}>
                            {wide ? <RootHeader /> : !onForm && <RootPhoneHeader />}
                            <main className="root__main" ref={main}>
                                <Outlet />
                            </main>
                            {!wide && !onForm && <RootTabs />}
                            <AppUpdate />
                            <NicknamePrompt />
                            <NoticeBanner />
                            <PushSync />
                        </div>
                    </BannerProvider>
                </ToastProvider>
            </AnnouncerProvider>
        </AddExpenseProvider>
    );
};

interface RootBannerProps {
    children: ReactNode;
}

// The header on both screens: it slides out of sight when the page goes down and comes back when it goes up. It stays
// in the page and in the tab order while it is out (the styles move it, nothing takes it away).
const RootBanner = (props: RootBannerProps) => {
    const { children } = props;
    const header = useRef<HTMLElement>(null);
    const hidden = useHideOnScroll(header);
    const headerClsx = clsx('root__header', { 'root__header--hidden': hidden });

    return (
        <header className={headerClsx} ref={header}>
            {children}
        </header>
    );
};

// Home is the tab of the Expenses screen shown last
const useHomeSearch = () => {
    const last = useLastHomeTab();
    return last === null ? {} : { group: last };
};

// The logo leads home. It is never underlined.
const RootBrand = () => {
    const homeSearch = useHomeSearch();

    return (
        <Link className="root__brand" to="/" search={homeSearch} activeOptions={{ exact: true }} data-keeps-focus>
            <Brand prerelease={isPrerelease()} />
        </Link>
    );
};

const BACK_WORDS = {
    '/': 'expenses',
    '/groups': 'groups',
    '/groups/$groupId': 'group',
    '/summary': 'summary',
    '/summary/budgets': 'budgets',
    '/settings': 'settings',
    '/settings/account': 'account',
} as const satisfies Record<BackTarget['to'], string>;

// The link back to the parent of a screen deeper than a tab, named for the place it leads to
const RootBack = () => {
    const t = useTranslations('nav');
    const target = backTarget(useShownPathname());

    if (!target) return null;
    const place = t(BACK_WORDS[target.to]);
    const content = (
        <>
            <Icon name="chevron_left" />
            {place}
        </>
    );

    return 'params' in target ? (
        <ButtonLink
            ghost
            small
            className="root__back"
            to={target.to}
            params={target.params}
            aria-label={t('back', { place })}
        >
            {content}
        </ButtonLink>
    ) : (
        // The search goes along, so the tabs of the Summary come back on the month shown
        <ButtonLink ghost small className="root__back" to={target.to} search={true} aria-label={t('back', { place })}>
            {content}
        </ButtonLink>
    );
};

// On a phone the header holds the logo in the middle and, below a tab, the link back at its left; the destinations are
// the bar at the bottom
const RootPhoneHeader = () => {
    return (
        <RootBanner>
            <RootBack />
            <RootBrand />
        </RootBanner>
    );
};

// Expenses and the action that adds on the left, the logo in the middle, the other screens on the right. Both Expenses
// and the logo lead home.
const RootHeader = () => {
    const t = useTranslations('nav');
    const section = useSection();
    const homeSearch = useHomeSearch();

    // The router marks only the link of its own path; a deeper screen marks the section it is reached from
    const current = (target: NavSection) => {
        return section === target ? 'true' : undefined;
    };

    const underline = (target: NavSection) => {
        return section === target && <span aria-hidden className="root__underline" />;
    };

    return (
        <RootBanner>
            <nav aria-label={t('label')} className="root__nav">
                <div className="root__start">
                    <Link
                        className="root__link"
                        to="/"
                        search={homeSearch}
                        activeOptions={{ exact: true }}
                        aria-current={current('/')}
                    >
                        {t('expenses')}
                        {underline('/')}
                    </Link>
                    <AddExpenseButton />
                </div>
                <RootBrand />
                <div className="root__group">
                    <Link className="root__link" to="/groups" aria-current={current('/groups')}>
                        {t('groups')}
                        {underline('/groups')}
                    </Link>
                    <Link
                        className="root__link"
                        to="/summary"
                        activeOptions={{ exact: true }}
                        aria-current={current('/summary')}
                    >
                        {t('summary')}
                        {underline('/summary')}
                    </Link>
                    <Link
                        className="root__link"
                        to="/settings"
                        activeOptions={{ exact: true }}
                        aria-current={current('/settings')}
                    >
                        {t('settings')}
                        {underline('/settings')}
                    </Link>
                </div>
            </nav>
        </RootBanner>
    );
};

const TABS = [
    { to: '/', word: 'expenses', icon: 'receipt_long' },
    { to: '/groups', word: 'groups', icon: 'groups' },
    { to: '/summary', word: 'summary', icon: 'bar_chart' },
    { to: '/settings', word: 'settings', icon: 'settings' },
] as const satisfies readonly { to: NavSection; word: string; icon: BottomNavItem['icon'] }[];

// Pressing the tab of the screen already shown scrolls it to the top; the "+" opens the form of a new expense
const RootTabs = () => {
    const t = useTranslations('nav');
    const openAdd = useOpenAdd();
    const section = useSection();
    const homeSearch = useHomeSearch();

    const items = TABS.map((tab): BottomNavItem => {
        return {
            to: tab.to,
            search: tab.to === '/' ? homeSearch : undefined,
            label: t(tab.word),
            icon: tab.icon,
            current: section === tab.to,
            onClick: (event) => {
                if (opensElsewhere(event)) return;
                if (section === tab.to) window.scrollTo({ top: 0 });
            },
        };
    });

    return (
        <BottomNav
            label={t('label')}
            items={items}
            action={{ label: t('add'), word: t('addWord'), icon: 'add', onPress: openAdd }}
        />
    );
};

// What an address the app doesn't know shows, inside the layout, with the way home
const RootNotFound = () => {
    const t = useTranslations('notFound');

    return (
        <section className="root__not-found">
            <ScreenTitle>{t('title')}</ScreenTitle>
            <p className="hint">{t('text')}</p>
            <ButtonLink block to="/">
                {t('home')}
            </ButtonLink>
        </section>
    );
};

export const Route = createRootRoute({ component: RootLayout, notFoundComponent: RootNotFound });
