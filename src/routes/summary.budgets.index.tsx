import { createFileRoute } from '@tanstack/react-router';

import { BudgetsOverview } from '@/features/budgets/budgets-overview';

export const Route = createFileRoute('/summary/budgets/')({ component: BudgetsOverview });
