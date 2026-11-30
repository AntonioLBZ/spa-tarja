import { createFileRoute } from '@tanstack/react-router';

import { Trends } from '@/features/trends/trends';

export const Route = createFileRoute('/summary/trends')({ component: Trends });
