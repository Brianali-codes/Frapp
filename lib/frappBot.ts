import AsyncStorage from '@react-native-async-storage/async-storage';
import { FreeGiveaway } from '@/types';

export type BotStep = 'MAIN_MENU' | 'AWAITING_GAME_SEARCH';

export interface QuickOption {
  id: string;
  label: string;
  action: string;
}

export interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  deals?: FreeGiveaway[];
  isGiveawayList?: boolean;
  options?: QuickOption[];
}

export interface BotActionResult {
  reply: Omit<ChatMessage, 'id' | 'sender'>;
  nextStep: BotStep;
  navigateTo?: string;
  toggleTheme?: boolean;
}

const HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'FrappApp/1.1 (React Native)',
};

const STORE_IDS: Record<string, string> = {
  steam: '1',
  gmg: '3',
  gog: '7',
  humble: '11',
  epic: '25',
};

export const MAIN_MENU_OPTIONS: QuickOption[] = [
  { id: 'rec', label: 'Recommend a Deal', action: 'FLOW_RECOMMEND' },
  { id: 'nav', label: 'Navigation', action: 'FLOW_NAV' },
  { id: 'search', label: 'Search for a Game', action: 'FLOW_SEARCH' },
];

const RECOMMEND_OPTIONS: QuickOption[] = [
  { id: 'rec_top', label: 'Top Rated Under $10', action: 'FETCH_TOP_RATED' },
  { id: 'rec_free', label: '100% Free Right Now', action: 'FETCH_FREEBIES' },
  { id: 'rec_deep', label: '80%+ Off Steals', action: 'FETCH_DEEP_DISCOUNTS' },
  { id: 'back', label: 'Main Menu', action: 'MAIN_MENU' },
];

const NAV_OPTIONS: QuickOption[] = [
  { id: 'nav_home', label: 'Home / Freebies', action: 'NAV:/(tabs)' },
  { id: 'nav_deals', label: 'Game Deals', action: 'NAV:/(tabs)/deals' },
  { id: 'nav_saved', label: 'My Library', action: 'NAV:/(tabs)/saved' },
  { id: 'nav_settings', label: 'Settings', action: 'NAV:/(tabs)/settings' },
  { id: 'nav_theme', label: 'Toggle Theme', action: 'ACTION_TOGGLE_THEME' },
  { id: 'back', label: 'Main Menu', action: 'MAIN_MENU' },
];

const POST_RESULT_OPTIONS: QuickOption[] = [
  { id: 'search_again', label: 'Search Another', action: 'FLOW_SEARCH' },
  { id: 'more_deals', label: 'More Deals', action: 'FLOW_RECOMMEND' },
  { id: 'back', label: '⬅Main Menu', action: 'MAIN_MENU' },
];

// Normalize CheapShark deals into Frapp's FreeGiveaway shape
function normalizeCheapSharkDeals(rawDeals: any[]): FreeGiveaway[] {
  return rawDeals.map((deal: any, index: number) => {
    const pctSavings = deal.savings ? Math.round(parseFloat(deal.savings)) : 0;
    const salePriceNum = parseFloat(deal.salePrice || '0');
    return {
      id: deal.dealID || `bot-deal-${index}-${Date.now()}`,
      title: deal.title || 'Unknown Title',
      thumbnail: deal.thumb || '',
      image: deal.thumb || '',
      description: `Deal Rating: ${deal.dealRating || 'N/A'}/10 • Save ${pctSavings}% off $${deal.normalPrice || '0.00'}.`,
      open_giveaway_url: `https://www.cheapshark.com/redirect?dealID=${deal.dealID}`,
      worth: salePriceNum === 0 ? 'FREE' : `$${deal.salePrice}`,
      platform: deal.storeID,
      storeID: deal.storeID,
      normalPrice: deal.normalPrice,
      salePrice: deal.salePrice,
      savings: pctSavings.toString(),
    } as FreeGiveaway;
  });
}

async function getSavedIds(): Promise<Set<string | number>> {
  try {
    const stored = await AsyncStorage.getItem('saved_giveaways');
    if (!stored) return new Set();
    const parsed: FreeGiveaway[] = JSON.parse(stored);
    return new Set(parsed.map((item) => item.id));
  } catch {
    return new Set();
  }
}

export async function getInitialGreeting(): Promise<ChatMessage> {
  const savedIds = await getSavedIds();
  const savedHint =
    savedIds.size > 0
      ? ` You currently have ${savedIds.size} saved item${savedIds.size === 1 ? '' : 's'} in your library.`
      : '';

  return {
    id: `bot-init-${Date.now()}`,
    sender: 'bot',
    text: `Hey! I'm Frapp Assistant.${savedHint} What would you like to do?`,
    options: MAIN_MENU_OPTIONS,
  };
}

export async function handleBotAction(action: string): Promise<BotActionResult> {
  if (action === 'MAIN_MENU') {
    return {
      reply: { text: 'Back to the main menu. Pick an option or type a game name:', options: MAIN_MENU_OPTIONS },
      nextStep: 'MAIN_MENU',
    };
  }

  if (action === 'FLOW_RECOMMEND') {
    return {
      reply: { text: 'What kind of deal are you in the mood for?', options: RECOMMEND_OPTIONS },
      nextStep: 'MAIN_MENU',
    };
  }

  if (action === 'FLOW_NAV') {
    return {
      reply: { text: 'Where would you like to jump to?', options: NAV_OPTIONS },
      nextStep: 'MAIN_MENU',
    };
  }

  if (action === 'FLOW_SEARCH') {
    return {
      reply: {
        text: 'Type the name of any PC game below (e.g., "Witcher 3", "Hades", "Cyberpunk") and I’ll find the lowest live price.',
        options: [{ id: 'cancel', label: 'Main Menu', action: 'MAIN_MENU' }],
      },
      nextStep: 'AWAITING_GAME_SEARCH',
    };
  }

  if (action === 'ACTION_TOGGLE_THEME') {
    return {
      reply: { text: 'Switched your app theme!', options: MAIN_MENU_OPTIONS },
      nextStep: 'MAIN_MENU',
      toggleTheme: true,
    };
  }

  if (action.startsWith('NAV:')) {
    const route = action.replace('NAV:', '');
    return {
      reply: { text: 'Taking you there now!', options: MAIN_MENU_OPTIONS },
      nextStep: 'MAIN_MENU',
      navigateTo: route,
    };
  }

  // --- API FETCH ACTIONS ---
  const savedIds = await getSavedIds();

  if (action === 'FETCH_FREEBIES') {
    try {
      const res = await fetch('https://www.gamerpower.com/api/giveaways?type=game&sort-by=popularity', {
        headers: HEADERS,
      });
      const data: FreeGiveaway[] = await res.json();
      const fresh = Array.isArray(data)
        ? data.filter((g) => !savedIds.has(g.id)).slice(0, 4)
        : [];

      return {
        reply: {
          text:
            fresh.length > 0
              ? 'Here are the hottest 100% free games you haven’t saved yet:'
              : 'Looks like you’ve already saved the top freebies! Check back soon.',
          deals: fresh,
          isGiveawayList: true,
          options: POST_RESULT_OPTIONS,
        },
        nextStep: 'MAIN_MENU',
      };
    } catch {
      return {
        reply: { text: 'Could not reach GamerPower right now. Try again in a moment.', options: MAIN_MENU_OPTIONS },
        nextStep: 'MAIN_MENU',
      };
    }
  }

  if (action === 'FETCH_TOP_RATED' || action === 'FETCH_DEEP_DISCOUNTS') {
    try {
      const query =
        action === 'FETCH_TOP_RATED'
          ? 'sortBy=DealRating&steamRating=85&upperPrice=10&onSale=1&pageSize=8'
          : 'sortBy=Savings&onSale=1&pageSize=8';

      const res = await fetch(`https://www.cheapshark.com/api/1.0/deals?${query}`, { headers: HEADERS });
      const raw = await res.json();
      const normalized = Array.isArray(raw)
        ? normalizeCheapSharkDeals(raw).filter((d) => !savedIds.has(d.id)).slice(0, 4)
        : [];

      return {
        reply: {
          text:
            action === 'FETCH_TOP_RATED'
              ? 'Top-rated PC games under $10 right now:'
              : 'Deepest discounts live right now:',
          deals: normalized,
          options: POST_RESULT_OPTIONS,
        },
        nextStep: 'MAIN_MENU',
      };
    } catch {
      return {
        reply: { text: 'Could not reach CheapShark right now. Please try again.', options: MAIN_MENU_OPTIONS },
        nextStep: 'MAIN_MENU',
      };
    }
  }

  return {
    reply: { text: 'Pick an option below:', options: MAIN_MENU_OPTIONS },
    nextStep: 'MAIN_MENU',
  };
}

export async function handleUserText(input: string, currentStep: BotStep): Promise<BotActionResult> {
  const clean = input.trim();
  const lower = clean.toLowerCase();

  // 1. If we are explicitly waiting for a game title, search immediately
  if (currentStep === 'AWAITING_GAME_SEARCH') {
    return searchGameByTitle(clean);
  }

  // 2. Quick navigation keywords
  if (lower.includes('saved') || lower.includes('library') || lower.includes('favorite')) {
    return handleBotAction('NAV:/(tabs)/saved');
  }
  if (lower.includes('setting') || lower.includes('language')) {
    return handleBotAction('NAV:/(tabs)/settings');
  }
  if (lower.includes('dark mode') || lower.includes('light mode') || lower.includes('theme')) {
    return handleBotAction('ACTION_TOGGLE_THEME');
  }
  if (lower.includes('free') || lower.includes('giveaway')) {
    return handleBotAction('FETCH_FREEBIES');
  }

  // 3. Budget + Store extraction (e.g., "steam under 5", "deals under $10")
  const priceMatch = lower.match(/(?:under|below|<|\$)\s*(\d+)/);
  const matchedStoreKey = Object.keys(STORE_IDS).find((k) => lower.includes(k));

  if (priceMatch || matchedStoreKey) {
    const upperPrice = priceMatch ? priceMatch[1] : '15';
    const storeParam = matchedStoreKey ? `&storeID=${STORE_IDS[matchedStoreKey]}` : '';

    try {
      const res = await fetch(
        `https://www.cheapshark.com/api/1.0/deals?upperPrice=${upperPrice}${storeParam}&sortBy=DealRating&onSale=1&pageSize=4`,
        { headers: HEADERS }
      );
      const raw = await res.json();
      const deals = Array.isArray(raw) ? normalizeCheapSharkDeals(raw) : [];

      return {
        reply: {
          text:
            deals.length > 0
              ? `Found top deals under $${upperPrice}${matchedStoreKey ? ` on ${matchedStoreKey.toUpperCase()}` : ''}:`
              : `No deals found under $${upperPrice} right now.`,
          deals,
          options: POST_RESULT_OPTIONS,
        },
        nextStep: 'MAIN_MENU',
      };
    } catch {
      return {
        reply: { text: 'Network error fetching deals. Please try again.', options: MAIN_MENU_OPTIONS },
        nextStep: 'MAIN_MENU',
      };
    }
  }

  // 4. Default fallback: treat free text as a game title search
  return searchGameByTitle(clean);
}

async function searchGameByTitle(query: string): Promise<BotActionResult> {
  try {
    const res = await fetch(
      `https://www.cheapshark.com/api/1.0/deals?title=${encodeURIComponent(query)}&sortBy=Price&pageSize=4`,
      { headers: HEADERS }
    );
    const raw = await res.json();
    const deals = Array.isArray(raw) ? normalizeCheapSharkDeals(raw) : [];

    if (deals.length === 0) {
      return {
        reply: {
          text: `I couldn't find any live deals for "${query}". Try a shorter title or pick from the menu:`,
          options: MAIN_MENU_OPTIONS,
        },
        nextStep: 'MAIN_MENU',
      };
    }

    return {
      reply: {
        text: `Cheapest live deals found for "${query}":`,
        deals,
        options: POST_RESULT_OPTIONS,
      },
      nextStep: 'MAIN_MENU',
    };
  } catch {
    return {
      reply: { text: 'Search failed—check your connection and try again.', options: MAIN_MENU_OPTIONS },
      nextStep: 'MAIN_MENU',
    };
  }
}