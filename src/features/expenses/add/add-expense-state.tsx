import { useNavigate, useRouter, useRouterState } from '@tanstack/react-router';
import { createContext, use, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { focusHeading } from '@/lib/a11y';
import { ADD_PATH } from '@/lib/navigation';

import type { Expense } from '@core/expenses/expense';
import type { SharedExpenseEntry } from '@core/groups/shared-expense';
import type { SharedGroup } from '@core/groups/shared-group';

// What the form copies into a new expense: the expense, or every part of its plan. `serial` tells one press of
// Duplicate from the next, so pressing it again starts over.
interface Copy {
    parts: readonly Expense[];
    serial: number;
}

// A shared expense with its group, as the form edits it or copies it into a new one of that group
interface EntrySource {
    group: SharedGroup;
    entry: SharedExpenseEntry;
}

interface EntryCopy extends EntrySource {
    serial: number;
}

interface AddExpenseState {
    // Opens the form on a new expense. `group` is where a shared one starts, the open group of the screen.
    openAdd: (options?: { group?: SharedGroup | null }) => void;
    // Changes on every add, which starts a new, empty form
    addKey: number;
    // The path of the screen the form was opened from, which leaving it goes back to; null when it was not opened here
    origin: string | null;
    // The expense, or every part of its plan, that the form is editing; null while it adds a new one
    editing: readonly Expense[] | null;
    // Loads the expense into the form and opens it
    startEdit: (parts: readonly Expense[]) => void;
    // Back to adding. `refocus` hands the focus back to the row.
    endEdit: (options?: { refocus?: boolean }) => void;
    // What the form is copying into a new expense; null otherwise. Never together with `editing`.
    copying: Copy | null;
    // Loads the expense into the form as a new one and opens it
    startCopy: (parts: readonly Expense[]) => void;
    // Back to adding. `refocus` hands the focus back to the row copied.
    endCopy: (options?: { refocus?: boolean }) => void;
    // The shared expense of a row, with its group, that the form is editing or copying, never together with anything
    // else; `endEdit` and `endCopy` end them too
    editingEntry: EntrySource | null;
    startEditEntry: (source: EntrySource) => void;
    copyingEntry: EntryCopy | null;
    startCopyEntry: (source: EntrySource) => void;
    // The expense or entry was deleted: an edit or a copy of it is over
    forget: (id: string) => void;
    // The expense whose row should take the focus, until the list has given it
    refocus: string | null;
    // Asks for the focus on the row of an expense or entry, after something other than the form ended
    requestRefocus: (id: string) => void;
    clearRefocus: () => void;
    // The last expense the form has added, a new object each time; the list watches it to drop the filters that would
    // hide the new one
    added: { day: string } | null;
    noteAdded: (day: string) => void;
}

const AddExpenseContext = createContext<AddExpenseState | null>(null);

interface AddExpenseProviderProps {
    children: ReactNode;
}

// What the form of an expense is editing or copying, in memory only: a reload of the form shows a new, empty expense.
// It lives above the routes because the "+" opens the form from any screen. Leaving the form, however it is left,
// ends an edit or a copy and hands the focus back to its row.
const AddExpenseProvider = (props: AddExpenseProviderProps) => {
    const { children } = props;
    const router = useRouter();
    const navigate = useNavigate();
    const [addKey, setAddKey] = useState(0);
    const [editing, setEditing] = useState<readonly Expense[] | null>(null);
    const [copying, setCopying] = useState<Copy | null>(null);
    const [editingEntry, setEditingEntry] = useState<EntrySource | null>(null);
    const [copyingEntry, setCopyingEntry] = useState<EntryCopy | null>(null);
    const copies = useRef(0);
    const [origin, setOrigin] = useState<string | null>(null);
    // What had the focus when the form was opened, which takes it back when the form is left with no row to give it to
    const opener = useRef<Element | null>(null);
    const [returns, setReturns] = useState(0);
    const [refocus, setRefocus] = useState<string | null>(null);
    const [added, setAdded] = useState<{ day: string } | null>(null);

    // The screen shown, not the one being opened: the form ends once the screen it returns to is in the page
    const shown = useRouterState({ select: (state) => (state.resolvedLocation ?? state.location).pathname });
    const onForm = shown === ADD_PATH;
    const [wasOnForm, setWasOnForm] = useState(onForm);
    if (onForm !== wasOnForm) {
        setWasOnForm(onForm);
        if (!onForm) {
            const id = editing?.[0]?.id ?? editingEntry?.entry.id ?? copying?.parts[0]?.id ?? copyingEntry?.entry.id;
            // Only the screen the row is on gives the focus back to it, not any other the form was left for
            if (id === undefined) setReturns((count) => count + 1);
            else if (shown === origin) setRefocus(id);
            setEditing(null);
            setEditingEntry(null);
            setCopying(null);
            setCopyingEntry(null);
        }
    }

    // The "+" of a phone's bar left the page with its bar, and a tap may focus nothing: the heading of the screen takes
    // the focus instead
    useEffect(() => {
        if (returns === 0) return;
        const element = opener.current;
        opener.current = null;
        if (element instanceof HTMLElement && element !== document.body && element.isConnected) element.focus();
        else focusHeading();
    }, [returns]);

    const value = useMemo<AddExpenseState>(() => {
        const endEdit = (options: { refocus?: boolean } = {}) => {
            if (editing === null && editingEntry === null) return;
            const id = editing?.[0]!.id ?? editingEntry?.entry.id;
            if (options.refocus && id !== undefined) setRefocus(id);
            setEditing(null);
            setEditingEntry(null);
        };

        const endCopy = (options: { refocus?: boolean } = {}) => {
            if (copying === null && copyingEntry === null) return;
            const id = copying?.parts[0]!.id ?? copyingEntry?.entry.id;
            if (options.refocus && id !== undefined) setRefocus(id);
            setCopying(null);
            setCopyingEntry(null);
        };

        // Whatever the form was editing or copying gives way to what it starts now
        const clear = () => {
            setEditing(null);
            setCopying(null);
            setEditingEntry(null);
            setCopyingEntry(null);
        };

        // A second "+" on the form starts it over in place, with no second step back to the same form
        const goToForm = (group?: string) => {
            const { pathname } = router.state.location;
            const onTheForm = pathname === ADD_PATH;
            if (!onTheForm) {
                setOrigin(pathname);
                opener.current = document.activeElement;
            }
            void navigate({ to: ADD_PATH, search: group === undefined ? {} : { group }, replace: onTheForm });
        };

        return {
            openAdd: (options) => {
                clear();
                setAddKey((key) => key + 1);
                goToForm(options?.group?.id);
            },
            addKey,
            origin,
            editing,
            startEdit: (parts: readonly Expense[]) => {
                clear();
                setEditing(parts);
                goToForm();
            },
            endEdit,
            copying,
            startCopy: (parts: readonly Expense[]) => {
                clear();
                setCopying({ parts, serial: ++copies.current });
                goToForm();
            },
            endCopy,
            editingEntry,
            startEditEntry: (source: EntrySource) => {
                clear();
                setEditingEntry(source);
                goToForm();
            },
            copyingEntry,
            startCopyEntry: (source: EntrySource) => {
                clear();
                setCopyingEntry({ ...source, serial: ++copies.current });
                goToForm();
            },
            forget: (id: string) => {
                if (editing?.[0]?.id === id || editingEntry?.entry.id === id) endEdit();
                if (copying?.parts[0]?.id === id || copyingEntry?.entry.id === id) endCopy();
            },
            refocus,
            requestRefocus: (id: string) => setRefocus(id),
            clearRefocus: () => setRefocus(null),
            added,
            noteAdded: (day: string) => setAdded({ day }),
        };
    }, [router, navigate, addKey, origin, editing, copying, editingEntry, copyingEntry, refocus, added]);

    return <AddExpenseContext value={value}>{children}</AddExpenseContext>;
};

const useAddExpense = (): AddExpenseState => {
    const value = use(AddExpenseContext);
    if (value === null) throw new Error('useAddExpense needs an AddExpenseProvider');
    return value;
};

export { AddExpenseProvider, useAddExpense, type AddExpenseProviderProps, type AddExpenseState };
