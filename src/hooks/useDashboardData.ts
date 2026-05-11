import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Ausgabenerfassung } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [ausgabenerfassung, setAusgabenerfassung] = useState<Ausgabenerfassung[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [ausgabenerfassungData] = await Promise.all([
        LivingAppsService.getAusgabenerfassung(),
      ]);
      setAusgabenerfassung(ausgabenerfassungData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [ausgabenerfassungData] = await Promise.all([
          LivingAppsService.getAusgabenerfassung(),
        ]);
        setAusgabenerfassung(ausgabenerfassungData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  return { ausgabenerfassung, setAusgabenerfassung, loading, error, fetchAll };
}