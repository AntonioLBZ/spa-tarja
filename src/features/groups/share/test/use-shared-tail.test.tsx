import { act, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { usePayment } from '@/features/expenses/form/payment-fields';
import { useSharedTail } from '@/features/groups/share/shared-tail';
import { rememberSharedWith } from '@/lib/offline';
import { createFakeApi } from '@/lib/testing/fake-api';
import { TEST_USER } from '@/lib/testing/fake-auth';
import { sampleGroup } from '@/lib/testing/groups';
import { renderAppHook, stubApi } from '@/lib/testing/render-app';

const renderTail = (groups: ReturnType<typeof sampleGroup>[]) => {
    stubApi(createFakeApi({ groups }).handler);
    return renderAppHook(() => {
        const payment = usePayment({ payment: 'direct', chargeDate: null }, '2026-12-02');
        return useSharedTail(undefined, null, payment);
    });
};

afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
});

describe('useSharedTail', () => {
    it('reads the group used last again when the form starts over, not only when it opens', async () => {
        const trip = sampleGroup({ name: 'Trip' });
        const flat = sampleGroup({ name: 'Flat' });
        rememberSharedWith(TEST_USER.id, flat.id);
        const { result } = renderTail([trip, flat]);
        await waitFor(() => expect(result.current.choices).toHaveLength(2));
        expect(result.current.lastUsed).toBe(flat.id);

        rememberSharedWith(TEST_USER.id, trip.id);
        act(() => result.current.reset());

        expect(result.current.lastUsed).toBe(trip.id);
    });

    it('has no group used last when it has closed since', async () => {
        const trip = sampleGroup({ name: 'Trip' });
        const old = sampleGroup({ name: 'Old flat', closed: 'deleted' });
        rememberSharedWith(TEST_USER.id, old.id);
        const { result } = renderTail([trip, old]);
        await waitFor(() => expect(result.current.choices).toHaveLength(1));

        expect(result.current.lastUsed).toBeNull();
    });
});
