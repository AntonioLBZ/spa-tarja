import { useScreenGroup } from '@/features/groups/screen/use-screen-group';

import { useAddExpense } from './add-expense-state';

// What the "+" does: opens the form on a new expense, starting in the group of the screen when it is in one
const useOpenAdd = (): (() => void) => {
    const { openAdd } = useAddExpense();
    const group = useScreenGroup();

    return () => openAdd({ group });
};

export { useOpenAdd };
