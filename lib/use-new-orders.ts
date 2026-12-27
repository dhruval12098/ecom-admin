import { useEffect, useState } from 'react';
import { API_BASE_URL, apiFetch } from '@/lib/api-client';

const LAST_SEEN_KEY = 'adminOrdersLastSeenAt';

/** How many orders came in since the orders page was last open. Asks every 30 seconds while the page is in view. */
export const useNewOrders = (pathname: string) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const refresh = async () => {
      if (document.hidden) return;
      const lastSeen = Number(localStorage.getItem(LAST_SEEN_KEY));
      if (!(lastSeen > 0)) {
        localStorage.setItem(LAST_SEEN_KEY, String(Date.now()));
        setCount(0);
        return;
      }
      try {
        const response = await apiFetch(`${API_BASE_URL}/api/orders/new-count?since=${lastSeen}`, { cache: 'no-store' });
        const result = await response.json();
        if (result?.success) setCount(result.data.count);
      } catch {
        // Keep the number that is shown until the next try.
      }
    };
    const onStorage = (event: StorageEvent) => event.key === LAST_SEEN_KEY && refresh();

    refresh();
    const timer = setInterval(refresh, 30_000);
    window.addEventListener('admin-orders-seen-updated', refresh);
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('admin-orders-seen-updated', refresh);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [pathname]);

  return count;
};
