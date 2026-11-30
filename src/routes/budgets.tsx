import { createFileRoute, redirect } from '@tanstack/react-router';

// The budgets are a tab of the Summary; an address saved before still leads there
export const Route = createFileRoute('/budgets')({
    beforeLoad: () => {
        throw redirect({ to: '/summary/budgets', replace: true });
    },
});
