import { EventEmitter } from 'events';
import { Order, OrderBook, MarketInfo, Trade } from '../api/types';
import { SimulationConfig } from '../config/types';

interface SimulatedAccount {
  balance: number;
  positions: Map<string, number>; // tokenId -> quantity
  orders: Map<string, Order>;
  trades: Trade[];
}

export class MockPolymarketClient extends EventEmitter {
  private account: SimulatedAccount;
  private marketPrices: Map<string, { bid: number; ask: number }> = new Map();
  private orderCounter = 1;

  constructor(simulationConfig: SimulationConfig) {
    super();
    
    this.account = {
      balance: simulationConfig.initialBalance,
      positions: new Map(),
      orders: new Map(),
      trades: []
    };
    
    // Initialize simulated prices
    this.marketPrices.set('UP_TOKEN', { bid: 0.48, ask: 0.52 });
    this.marketPrices.set('DOWN_TOKEN', { bid: 0.48, ask: 0.52 });
    
    console.log(`[MockAPI] Initialize simulation account, balance: $${this.account.balance}`);
  }

  public async initialize(): Promise<void> {
    // Simulate API initialization delay
    await this.sleep(100);
    console.log('[MockAPI] Simulation API client initialized');
  }

  public getAddress(): string {
    return '0x1234567890123456789012345678901234567890'; // Simulated address
  }

  public async getMarketInfo(marketId: string): Promise<MarketInfo> {
    await this.sleep(50);
    
    return {
      id: marketId,
      question: 'Will BTC go up in the next 15 minutes? (SIMULATION)',
      tokens: [
        {
          tokenId: 'UP_TOKEN',
          outcome: 'UP',
          price: '0.50',
          winner: false
        },
        {
          tokenId: 'DOWN_TOKEN', 
          outcome: 'DOWN',
          price: '0.50',
          winner: false
        }
      ],
      active: true,
      closed: false,
      archived: false,
      new: false,
      acceptingOrders: true,
      minimumOrderSize: '1',
      minimumTickSize: '0.001'
    };
  }

  public async getOrderBook(tokenId: string): Promise<OrderBook> {
    await this.sleep(30);
    
    const prices = this.marketPrices.get(tokenId) || { bid: 0.50, ask: 0.50 };
    
    return {
      market: tokenId,
      bids: [
        { price: prices.bid.toFixed(4), size: '100' },
        { price: (prices.bid - 0.01).toFixed(4), size: '200' },
        { price: (prices.bid - 0.02).toFixed(4), size: '500' }
      ],
      asks: [
        { price: prices.ask.toFixed(4), size: '100' },
        { price: (prices.ask + 0.01).toFixed(4), size: '200' },
        { price: (prices.ask + 0.02).toFixed(4), size: '300' }
      ],
      timestamp: Date.now()
    };
  }

  public async placeMarketOrder(
    tokenId: string,
    side: 'BUY' | 'SELL',
    size: string
  ): Promise<Order> {
    await this.sleep(100);
    
    const orderId = `mock_order_${this.orderCounter++}`;
    const quantity = parseFloat(size);
    const prices = this.marketPrices.get(tokenId) || { bid: 0.50, ask: 0.50 };
    
    // For buy orders, use ask price; for sell orders, use bid price
    const price = side === 'BUY' ? prices.ask : prices.bid;
    const totalCost = quantity * price;
    
    // Check if funds are sufficient
    if (side === 'BUY' && totalCost > this.account.balance) {
      throw new Error(`Insufficient balance. Required: $${totalCost.toFixed(2)}, Available: $${this.account.balance.toFixed(2)}`);
    }
    
    const order: Order = {
      id: orderId,
      market: tokenId,
      side,
      type: 'MARKET',
      size: size,
      price: price.toFixed(4),
      status: 'FILLED', // Simulate immediate market order fill
      timeInForce: 'IOC',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      filledSize: size,
      remainingSize: '0'
    };
    
    // Update account status
    if (side === 'BUY') {
      this.account.balance -= totalCost;
      const currentPos = this.account.positions.get(tokenId) || 0;
      this.account.positions.set(tokenId, currentPos + quantity);
    } else {
      this.account.balance += totalCost;
      const currentPos = this.account.positions.get(tokenId) || 0;
      this.account.positions.set(tokenId, currentPos - quantity);
    }
    
    // Record trade
    const trade: Trade = {
      id: `trade_${this.orderCounter}`,
      orderId,
      market: tokenId,
      side,
      size: size,
      price: price.toFixed(4),
      fee: '0.00', // Simulate zero fees
      timestamp: new Date().toISOString()
    };
    
    this.account.trades.push(trade);
    this.account.orders.set(orderId, order);
    
    console.log(`[MockAPI] 🎯 Simulated trade execution: ${side} ${quantity} ${tokenId} @ $${price.toFixed(4)} (balance: $${this.account.balance.toFixed(2)})`);
    
    // Async notification of order fill
    setTimeout(() => {
      this.emit('order_filled', { orderId, order, trade });
    }, 50);
    
    return order;
  }

  public async placeLimitOrder(
    tokenId: string,
    side: 'BUY' | 'SELL',
    size: string,
    price: string
  ): Promise<Order> {
    // For simulation, limit orders convert to market orders
    return await this.placeMarketOrder(tokenId, side, size);
  }

  public async cancelOrder(orderId: string): Promise<void> {
    await this.sleep(50);
    
    const order = this.account.orders.get(orderId);
    if (order && order.status === 'OPEN') {
      order.status = 'CANCELLED';
      order.updatedAt = new Date().toISOString();
      console.log(`[MockAPI] Cancel order: ${orderId}`);
    }
  }

  public async getOrder(orderId: string): Promise<Order> {
    await this.sleep(30);
    
    const order = this.account.orders.get(orderId);
    if (!order) {
      throw new Error(`Order ${orderId} not found`);
    }
    
    return order;
  }

  public async getOpenOrders(): Promise<Order[]> {
    await this.sleep(50);
    
    return Array.from(this.account.orders.values()).filter(
      order => order.status === 'OPEN'
    );
  }

  public async getTrades(): Promise<Trade[]> {
    await this.sleep(50);
    return [...this.account.trades];
  }

  // Simulation-specific methods
  public updateMarketPrice(tokenId: string, bid: number, ask: number): void {
    this.marketPrices.set(tokenId, { bid, ask });
  }

  public getAccount(): {
    balance: number;
    positions: Record<string, number>;
    totalValue: number;
  } {
    const positions = Object.fromEntries(this.account.positions.entries());
    
    // Calculate total value (balance + position value）
    let totalPositionValue = 0;
    for (const [tokenId, quantity] of this.account.positions.entries()) {
      const prices = this.marketPrices.get(tokenId);
      if (prices && quantity > 0) {
        totalPositionValue += quantity * ((prices.bid + prices.ask) / 2);
      }
    }
    
    return {
      balance: this.account.balance,
      positions,
      totalValue: this.account.balance + totalPositionValue
    };
  }

  public getTradeHistory(): Trade[] {
    return [...this.account.trades];
  }

  public resetAccount(initialBalance?: number): void {
    const balance = initialBalance || 1000;
    this.account = {
      balance,
      positions: new Map(),
      orders: new Map(),
      trades: []
    };
    console.log(`[MockAPI] Reset simulation account，balance: $${balance}`);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Simulate network delay and occasional errors
  private shouldSimulateError(): boolean {
    return Math.random() < 0.01; // 1% error rate
  }

  private simulateNetworkDelay(): Promise<void> {
    const delay = 10 + Math.random() * 100; // 10-110ms random delay
    return this.sleep(delay);
  }
}