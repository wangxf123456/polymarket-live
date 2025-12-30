export interface WSMessage {
  type: string;
  data: any;
  timestamp?: number;
}

export interface SubscribeMessage {
  type: 'subscribe';
  channel: string;
  market?: string;
  token?: string;
}

export interface UnsubscribeMessage {
  type: 'unsubscribe';
  channel: string;
  market?: string;
  token?: string;
}

export interface BookUpdateMessage {
  type: 'book_update';
  data: {
    market: string;
    token: string;
    bids: Array<[string, string]>; // [price, size]
    asks: Array<[string, string]>; // [price, size]
    timestamp: number;
  };
}

export interface TradeMessage {
  type: 'trade';
  data: {
    market: string;
    token: string;
    side: 'BUY' | 'SELL';
    size: string;
    price: string;
    timestamp: number;
  };
}

export interface PriceUpdate {
  token: string;
  bid: number;
  ask: number;
  lastPrice: number;
  timestamp: number;
  spread: number;
}

export interface WSConnectionState {
  connected: boolean;
  reconnecting: boolean;
  subscriptions: Set<string>;
  lastHeartbeat: number;
  connectionAttempts: number;
}