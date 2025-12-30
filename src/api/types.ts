export interface OrderRequest {
  market: string;
  side: 'BUY' | 'SELL';
  type: 'MARKET' | 'LIMIT';
  size: string;
  price?: string;
  timeInForce?: 'GTC' | 'IOC' | 'FOK';
  postOnly?: boolean;
  reduceOnly?: boolean;
  clientOrderId?: string;
}

export interface Order {
  id: string;
  market: string;
  side: 'BUY' | 'SELL';
  type: 'MARKET' | 'LIMIT';
  size: string;
  price: string;
  status: 'OPEN' | 'FILLED' | 'CANCELLED' | 'PARTIALLY_FILLED';
  timeInForce: 'GTC' | 'IOC' | 'FOK';
  createdAt: string;
  updatedAt: string;
  clientOrderId?: string;
  filledSize?: string;
  remainingSize?: string;
}

export interface Trade {
  id: string;
  orderId: string;
  market: string;
  side: 'BUY' | 'SELL';
  size: string;
  price: string;
  fee: string;
  timestamp: string;
}

export interface BookLevel {
  price: string;
  size: string;
}

export interface OrderBook {
  market: string;
  bids: BookLevel[];
  asks: BookLevel[];
  timestamp: number;
}

export interface MarketInfo {
  id: string;
  question: string;
  tokens: TokenInfo[];
  active: boolean;
  closed: boolean;
  archived: boolean;
  new: boolean;
  acceptingOrders: boolean;
  minimumOrderSize: string;
  minimumTickSize: string;
}

export interface TokenInfo {
  tokenId: string;
  outcome: string;
  price: string;
  winner?: boolean;
}

export interface Signature {
  r: string;
  s: string;
  v: number;
}

export interface SignedOrder extends OrderRequest {
  salt: string;
  maker: string;
  signer: string;
  taker: string;
  tokenId: string;
  makerAmount: string;
  takerAmount: string;
  expiration: string;
  nonce: string;
  feeRateBps: string;
  signature: Signature;
}