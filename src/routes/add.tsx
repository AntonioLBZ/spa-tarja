import { createFileRoute } from '@tanstack/react-router';

import { AddExpenseScreen } from '@/features/expenses/add/add-expense-screen';

interface AddSearch {
    group?: string;
}

const validateSearch = (search: Record<string, unknown>): AddSearch => {
    return typeof search.group === 'string' ? { group: search.group } : {};
};

// The form of an expense: a new one, or the one being edited or duplicated
const AddExpense = () => {
    const { group } = Route.useSearch();

    return <AddExpenseScreen startGroupId={group} />;
};

export const Route = createFileRoute('/add')({ component: AddExpense, validateSearch });
