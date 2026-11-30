import { createFileRoute, redirect } from '@tanstack/react-router';

// The charts are the Trends tab of the Summary; an address saved before still leads there
export const Route = createFileRoute('/charts')({
    beforeLoad: () => {
        throw redirect({ to: '/summary/trends', replace: true });
    },
});
