import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { PolymarketAuth } from './auth';
import { 
  OrderRequest, 
  Order, 
  Trade, 
  OrderBook, 
  MarketInfo, 
  SignedOrder 
} from './types';

export class PolymarketClient {
  private http: AxiosInstance;
  private auth: PolymarketAuth;
  private apiKey?: string;

  constructor(
    private baseURL: string,
    private privateKey: string,
    private chainId: number
  ) {
    this.auth = new PolymarketAuth(privateKey, chainId);
    this.http = axios.create({
      baseURL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    // Add request interceptor to inject API key
    this.http.interceptors.request.use((config) => {
      if (this.apiKey) {
        config.headers['Authorization'] = `Bearer ${this.apiKey}`;
      }
      return config;
    });
  }

  public async initialize(): Promise<void> {
    await this.createApiKey();
  }

  private async createApiKey(): Promise<void> {
    try {
      const { signature, timestamp } = await this.auth.signApiKey();
      
      const response = await this.http.post('/auth/api-key', {
        address: this.auth.getAddress(),
        signature,
        timestamp
      });
      
      this.apiKey = response.data.apiKey;
    } catch (error) {
      throw new Error(`Failed to create API key: ${error}`);
    }
  }

  public async getMarketInfo(marketId: string): Promise<MarketInfo> {
    try {
      const response = await this.http.get(`/markets/${marketId}`);
      return response.data;
    } catch (error) {
      throw new Error(`Failed to get market info: ${error}`);
    }
  }

  public async getOrderBook(tokenId: string): Promise<OrderBook> {
    try {
      const response = await this.http.get(`/book?token_id=${tokenId}`);
      return {
        market: tokenId,
        bids: response.data.bids || [],
        asks: response.data.asks || [],
        timestamp: Date.now()
      };
    } catch (error) {
      throw new Error(`Failed to get order book: ${error}`);
    }
  }

  public async placeLimitOrder(
    tokenId: string,
    side: 'BUY' | 'SELL',
    size: string,
    price: string
  ): Promise<Order> {
    try {
      const order = await this.buildOrder(tokenId, side, size, price);
      const signedOrder = await this.auth.signOrder(order);
      
      const response = await this.http.post('/order', signedOrder);
      return response.data;
    } catch (error) {
      throw new Error(`Failed to place limit order: ${error}`);
    }
  }

  public async placeMarketOrder(
    tokenId: string,
    side: 'BUY' | 'SELL',
    size: string
  ): Promise<Order> {
    try {
      const book = await this.getOrderBook(tokenId);
      const price = side === 'BUY' 
        ? book.asks[0]?.price || '0.01'
        : book.bids[0]?.price || '0.99';
      
      return await this.placeLimitOrder(tokenId, side, size, price);
    } catch (error) {
      throw new Error(`Failed to place market order: ${error}`);
    }
  }

  public async cancelOrder(orderId: string): Promise<void> {
    try {
      await this.http.delete(`/order/${orderId}`);
    } catch (error) {
      throw new Error(`Failed to cancel order: ${error}`);
    }
  }

  public async getOrder(orderId: string): Promise<Order> {
    try {
      const response = await this.http.get(`/order/${orderId}`);
      return response.data;
    } catch (error) {
      throw new Error(`Failed to get order: ${error}`);
    }
  }

  public async getOpenOrders(): Promise<Order[]> {
    try {
      const response = await this.http.get('/orders');
      return response.data.orders || [];
    } catch (error) {
      throw new Error(`Failed to get open orders: ${error}`);
    }
  }

  public async getTrades(): Promise<Trade[]> {
    try {
      const response = await this.http.get('/trades');
      return response.data.trades || [];
    } catch (error) {
      throw new Error(`Failed to get trades: ${error}`);
    }
  }

  private async buildOrder(
    tokenId: string,
    side: 'BUY' | 'SELL',
    size: string,
    price: string
  ): Promise<any> {
    const salt = Math.floor(Math.random() * 1000000000).toString();
    const expiration = Math.floor((Date.now() + 24 * 60 * 60 * 1000) / 1000).toString(); // Expires after 24 hours
    
    return {
      salt,
      maker: this.auth.getAddress(),
      signer: this.auth.getAddress(),
      taker: '0x0000000000000000000000000000000000000000',
      tokenId,
      makerAmount: side === 'BUY' ? (parseFloat(price) * parseFloat(size)).toString() : size,
      takerAmount: side === 'BUY' ? size : (parseFloat(price) * parseFloat(size)).toString(),
      expiration,
      nonce: Date.now().toString(),
      feeRateBps: '0',
      side: side === 'BUY' ? 0 : 1,
      signatureType: 0
    };
  }

  public getAddress(): string {
    return this.auth.getAddress();
  }
}