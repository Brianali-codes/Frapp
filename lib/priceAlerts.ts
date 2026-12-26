import AsyncStorage from '@react-native-async-storage/async-storage';
import { getNotifee } from '@/lib/notifications';

const ALERTS_STORAGE_KEY = '@frapp_price_alerts';

export interface PriceAlert {
  id: string;           // dealID or gameID fallback
  gameID?: string;      // CheapShark gameID (used for multi-store batch checks)
  title: string;
  targetPrice: number;
  initialPrice: number;
  thumbnail?: string;
  createdAt: number;
}

export async function getAllPriceAlerts(): Promise<PriceAlert[]> {
  try {
    const raw = await AsyncStorage.getItem(ALERTS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (error) {
    console.error('Failed to read price alerts:', error);
    return [];
  }
}

export async function getPriceAlertForGame(id: string, gameID?: string): Promise<PriceAlert | null> {
  const alerts = await getAllPriceAlerts();
  return alerts.find((a) => a.id === id || (gameID && a.gameID === gameID)) || null;
}

export async function savePriceAlert(alert: PriceAlert): Promise<void> {
  const alerts = await getAllPriceAlerts();
  const filtered = alerts.filter(
    (a) => a.id !== alert.id && (!alert.gameID || a.gameID !== alert.gameID)
  );
  filtered.push(alert);
  await AsyncStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(filtered));
}

export async function removePriceAlert(id: string, gameID?: string): Promise<void> {
  const alerts = await getAllPriceAlerts();
  const filtered = alerts.filter(
    (a) => a.id !== id && (!gameID || a.gameID !== gameID)
  );
  await AsyncStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(filtered));
}

/**
 * Checks all saved price alerts against CheapShark in a single batch call.
 * Fires a Notifee notification if any game dips to or below its targetPrice.
 */
export async function checkPriceAlerts(): Promise<void> {
  const mod = getNotifee();
  if (!mod) return; // Safe no-op in Expo Go / Web

  const notifee = mod.default;
  const { AndroidImportance } = mod;

  const alerts = await getAllPriceAlerts();
  if (alerts.length === 0) return;

  const gameIds = alerts.map((a) => a.gameID).filter(Boolean) as string[];
  if (gameIds.length === 0) return;

  try {
    const channelId = await notifee.createChannel({
      id: 'price-drops',
      name: 'Price Drop Alerts',
      importance: AndroidImportance.HIGH,
    });

    // CheapShark supports checking up to 25 gameIDs in one request
    const res = await fetch(
      `https://www.cheapshark.com/api/1.0/games?ids=${gameIds.slice(0, 25).join(',')}`,
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'FrappApp/1.1 (React Native)',
        },
      }
    );

    if (!res.ok) return;
    const data: Record<string, { deals?: { price: string; dealID: string }[] }> = await res.json();

    const remainingAlerts: PriceAlert[] = [];

    for (const alert of alerts) {
      const gameEntry = alert.gameID ? data[alert.gameID] : null;
      const cheapestDeal = gameEntry?.deals?.[0];
      const currentLowest = cheapestDeal ? parseFloat(cheapestDeal.price) : null;

      if (currentLowest !== null && !Number.isNaN(currentLowest) && currentLowest <= alert.targetPrice) {
        await notifee.displayNotification({
          id: `price-drop-${alert.gameID || alert.id}`,
          title: `📉 Price Drop: ${alert.title}`,
          body: `Now $${currentLowest.toFixed(2)} (your target was $${alert.targetPrice.toFixed(2)})! Tap to claim.`,
          android: {
            channelId,
            pressAction: { id: 'default' },
          },
          data: {
            dealID: cheapestDeal?.dealID || alert.id,
          },
        });
      } else {
        remainingAlerts.push(alert);
      }
    }

    if (remainingAlerts.length !== alerts.length) {
      await AsyncStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(remainingAlerts));
    }
  } catch (error) {
    console.warn('Price alert check failed:', error);
  }
}