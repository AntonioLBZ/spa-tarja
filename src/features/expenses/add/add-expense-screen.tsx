import { useNavigate, useRouter } from '@tanstack/react-router';
import { useEffect, useEffectEvent, useId, useRef } from 'react';
import { useTranslations } from 'use-intl';

import { Actions } from '@/components/actions/actions';
import { useAnnounce } from '@/components/announcer/announcer';
import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { ScreenTitle } from '@/components/screen-title/screen-title';
import { useToast } from '@/components/toast/toast';
import { ExpenseForm } from '@/features/expenses/form/expense-form';
import { useGroups } from '@/features/groups/data/use-ledgers';
import { markUndone } from '@/lib/a11y';
import { useWide } from '@/lib/viewport';

import { useAddExpense } from './add-expense-state';

import './add-expense-screen.css';

interface AddExpenseScreenProps {
    /** The id of the group a new expense starts shared in, as the address gives it */
    startGroupId?: string;
}

// Whether something that matches the selector is in the page; false where the browser doesn't know the selector
const isIn = (selector: string) => {
    try {
        return document.querySelector(selector) !== null;
    } catch {
        return false;
    }
};

// The form of an expense on a screen of its own (ADR-0052). Every "+" starts a new, empty form, so leaving it drops
// what was typed (ADR-0026). Editing or duplicating an expense loads it into the same form, which a new key puts back
// to adding once that is over. Leaving goes back to the screen it was opened from, else home.
const AddExpenseScreen = (props: AddExpenseScreenProps) => {
    const { startGroupId } = props;
    const t = useTranslations('expenses.form');
    const toast = useToast();
    const announce = useAnnounce();
    const router = useRouter();
    const navigate = useNavigate();
    const { addKey, editing, copying, editingEntry, copyingEntry, origin, noteAdded } = useAddExpense();
    const { groups } = useGroups();
    const formId = useId();
    const body = useRef<HTMLDivElement>(null);
    const left = useRef(false);
    // An expense was added: the screen it returns to says that, not its own name
    const saved = useRef(false);
    const wide = useWide();

    const isEdit = editing !== null || editingEntry !== null;
    const isCopy = copying !== null || copyingEntry !== null;
    const title = isEdit ? t('editTitle') : isCopy ? t('copyTitle') : t('title');
    // A shared expense is changed or copied in its group, which the form then holds fixed
    const entry = editingEntry ?? copyingEntry;
    const wanted = startGroupId?.toLowerCase();
    const startGroup =
        isEdit || isCopy || wanted === undefined
            ? undefined
            : groups.find((group) => group.id === wanted && group.closed === null);
    const key =
        editing?.[0]!.id ??
        editingEntry?.entry.id ??
        (copying
            ? `copy-${copying.serial}`
            : copyingEntry
              ? `copy-${copyingEntry.serial}`
              : `new-${addKey}-${startGroup?.id ?? ''}`);

    // Once: a save, Close and Escape can come together
    const leave = () => {
        if (left.current) return;
        left.current = true;
        if (saved.current) markUndone();
        if (router.history.canGoBack()) router.history.back();
        else void navigate({ to: '/' });
    };

    // What is open over the form, or being typed into, keeps Escape for itself: a dialog, the list of a select, a
    // composition of text
    const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
        if (event.target instanceof Element && event.target.closest('select')) return;
        if (isIn('dialog[open]') || isIn('select:open') || isIn(':popover-open')) return;
        leave();
    });

    useEffect(() => {
        const listener = (event: KeyboardEvent) => onKeyDown(event);
        document.addEventListener('keydown', listener);
        return () => document.removeEventListener('keydown', listener);
    }, []);

    // A new expense starts on Amount; an edit or a copy leaves the focus on the title, so a phone opens no keyboard
    useEffect(() => {
        if (isEdit || isCopy) return;
        body.current?.querySelector<HTMLInputElement>('input:not([type="radio"])')?.focus();
    }, [key, isEdit, isCopy]);

    // The list shows a new expense on the home screen, so no toast is drawn there and the status says it for assistive
    // technology; anywhere else a toast says it was added. A budget warning that comes right after replaces the toast.
    const handleAdded = (day: string) => {
        noteAdded(day);
        saved.current = true;
        const returnsHome = origin === '/' || (origin === null && !router.history.canGoBack());
        if (returnsHome) announce(t('added'));
        else toast.show({ icon: 'check', message: t('added') });
        if (!isCopy) leave();
    };

    const close = (
        <Button ghost glyph className="add-expense__close" aria-label={t('close')} title={t('close')} onClick={leave}>
            <Icon name="close" />
        </Button>
    );

    const check = (
        <Button
            ghost
            glyph
            className="add-expense__check"
            aria-label={isEdit ? t('save') : t('submit')}
            form={formId}
            type="submit"
        >
            <Icon name="check" />
        </Button>
    );

    return (
        <section className="add-expense">
            {/* The form's button stays in sight (ADR-0026): at the end of the title row of a phone, which stays at the
                top while the form scrolls under it, and stuck to the foot of the view from 40 rem */}
            <div className="add-expense__head">
                {!wide && close}
                <ScreenTitle className="add-expense__title">{title}</ScreenTitle>
                {wide ? close : check}
            </div>
            <div ref={body}>
                <ExpenseForm
                    key={key}
                    id={formId}
                    title={title}
                    group={entry?.group}
                    startGroup={startGroup}
                    editing={editing}
                    copying={copying?.parts ?? null}
                    editingEntry={editingEntry?.entry ?? null}
                    copyingEntry={copyingEntry?.entry ?? null}
                    onDone={leave}
                    onAdded={handleAdded}
                />
            </div>
            {wide && (
                <Actions className="add-expense__foot">
                    <Button className="add-expense__submit" variant="primary" form={formId} type="submit">
                        {isEdit ? t('save') : t('submit')}
                    </Button>
                    {(isEdit || isCopy) && (
                        <Button ghost onClick={leave}>
                            {t('cancel')}
                        </Button>
                    )}
                </Actions>
            )}
        </section>
    );
};

export { AddExpenseScreen, type AddExpenseScreenProps };
