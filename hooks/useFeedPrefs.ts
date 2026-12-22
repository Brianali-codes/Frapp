import { useEffect, useState, useCallback } from 'react';
import {
  FeedPrefs,
  getCachedFeedPrefs,
  hasLoadedFeedPrefs,
  loadFeedPrefs,
  subscribeFeedPrefs,
  updateFeedPrefs,
} from '@/lib/feedPrefs';

export function useFeedPrefs() {
  const [prefs, setPrefs] = useState<FeedPrefs>(getCachedFeedPrefs());
  const [loaded, setLoaded] = useState<boolean>(hasLoadedFeedPrefs());

  useEffect(() => {
    let mounted = true;
    const sync = () => {
      if (!mounted) return;
      setPrefs({ ...getCachedFeedPrefs() });
      setLoaded(true);
    };

    const unsubscribe = subscribeFeedPrefs(sync);
    loadFeedPrefs().then(sync);

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const setDefaultGiveawayPlatforms = useCallback(async (platforms: string[]) => {
    await updateFeedPrefs({ defaultGiveawayPlatforms: platforms });
  }, []);

  const setDefaultDealsStore = useCallback(async (storeId: string) => {
    await updateFeedPrefs({ defaultDealsStore: storeId });
  }, []);

  const setHideDlcs = useCallback(async (hide: boolean) => {
    await updateFeedPrefs({ hideDlcs: hide });
  }, []);

  return {
    prefs,
    loaded,
    setDefaultGiveawayPlatforms,
    setDefaultDealsStore,
    setHideDlcs,
  };
}