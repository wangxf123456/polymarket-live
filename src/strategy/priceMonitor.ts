import { EventEmitter } from 'events';
import { MarketData, MarketPrice, Side, TriggerEvent } from './types';

interface PriceHistory {
  price: number;
  timestamp: number;
}

export class PriceMonitor extends EventEmitter {
  private upPriceHistory: PriceHistory[] = [];
  private downPriceHistory: PriceHistory[] = [];
  private currentMarketData?: MarketData;
  private movePct: number;
  private historyWindowMs: number = 3000; // 3 second window
  private displayInterval?: NodeJS.Timeout;
  private lastTriggerTime: { [key: string]: number } = {};

  constructor(movePct: number) {
    super();
    this.movePct = movePct;
    this.startPriceDisplay();
  }

  private startPriceDisplay(): void {
    this.displayInterval = setInterval(() => {
      this.displayCurrentPrices();
    }, 1000); // Every second
  }

  private displayCurrentPrices(): void {
    if (!this.currentMarketData) return;

    const { up, down } = this.currentMarketData;
    const upChange = (up.priceChange * 100).toFixed(1);
    const downChange = (down.priceChange * 100).toFixed(1);

    // Debug price data
    // console.log(`[DEBUG] UP: bid=${up.bid}, ask=${up.ask}, priceChange=${up.priceChange}`);
    // console.log(`[DEBUG] DOWN: bid=${down.bid}, ask=${down.ask}, priceChange=${down.priceChange}`);
    
    console.log(`UP: $${up.ask.toFixed(3)} (${upChange}%) | DOWN: $${down.ask.toFixed(3)} (${downChange}%)`);
  }

  public stop(): void {
    if (this.displayInterval) {
      clearInterval(this.displayInterval);
      this.displayInterval = undefined;
    }
  }

  public updateMarketData(marketData: MarketData): void {
    const timestamp = Date.now();
    
    // Update price history
    this.updatePriceHistory(marketData.up, timestamp, 'UP');
    this.updatePriceHistory(marketData.down, timestamp, 'DOWN');
    
    // Save current market data
    this.currentMarketData = marketData;
    
    // Check trigger conditions
    this.checkTriggerConditions(timestamp);
    
    // Send price update event
    this.emit('price_update', marketData);
  }

  private updatePriceHistory(price: MarketPrice, timestamp: number, side: 'UP' | 'DOWN'): void {
    const history = side === 'UP' ? this.upPriceHistory : this.downPriceHistory;
    
    // Use ask price for calculation (the price we'd pay to buy)  
    const currentAskPrice = price.ask;
    
    // Don't add initial default values (ask=1, bid=0) to history
    if (currentAskPrice >= 0.999 && price.bid <= 0.001) {
      return; // Skip default initialization values
    }
    
    // console.log(`[DEBUG] Adding ${side} price to history: ${currentAskPrice}, history length: ${history.length}`);
    
    // Add new price record - real market data only
    history.push({
      price: currentAskPrice,
      timestamp
    });
    
    // Clean expired data (beyond 3-second window)
    const cutoffTime = timestamp - this.historyWindowMs; // 3000ms
    const startIndex = history.findIndex(h => h.timestamp > cutoffTime);
    if (startIndex > 0) {
      history.splice(0, startIndex);
    }
    
    // Calculate price changes using 3-second window
    if (history.length >= 2) {
      // Use the earliest price in our history (up to 3 seconds ago)
      const earliestInWindow = history[0];
      const timeSpan = timestamp - earliestInWindow.timestamp;
      
      // Only calculate if we have meaningful time span (at least 2 seconds)
      if (earliestInWindow.price > 0 && timeSpan >= 2000) {
        // Calculate price change from earliest point in window to now
        const priceChange = (currentAskPrice - earliestInWindow.price) / earliestInWindow.price;
        const priceChangeAbs = Math.abs(priceChange);
        
        // Clean calculation without debug output
        
        // Update price object with price change - show real data
        price.priceChange = priceChange;
        price.priceChangeAbs = priceChangeAbs;
      } else {
        // Not enough time elapsed or invalid price - show 0
        price.priceChange = 0;
        price.priceChangeAbs = 0;
      }
    } else {
      price.priceChange = 0;
      price.priceChangeAbs = 0;
    }
  }

  private checkTriggerConditions(timestamp: number): void {
    if (!this.currentMarketData) return;

    const { up, down } = this.currentMarketData;
    const cooldownPeriod = 5000; // 5 seconds cooldown between triggers
    
    // Check if UP direction meets trigger condition
    if (this.shouldTriggerLeg1(up, 'UP')) {
      const lastTrigger = this.lastTriggerTime['UP'] || 0;
      if (timestamp - lastTrigger > cooldownPeriod) {
        console.log(`🚨 UP TRIGGER: ${(up.priceChange * 100).toFixed(1)}% drop`);
        this.lastTriggerTime['UP'] = timestamp;
        
        const triggerEvent: TriggerEvent = {
          type: 'LEG1_TRIGGER',
          data: {
            side: Side.UP,
            price: up.ask,
            reason: `UP decline ${(up.priceChange * 100).toFixed(2)}% exceeds threshold ${(this.movePct * 100)}%`,
            timestamp
          }
        };
        this.emit('trigger', triggerEvent);
      }
    }
    
    // Check if DOWN direction meets trigger condition
    if (this.shouldTriggerLeg1(down, 'DOWN')) {
      const lastTrigger = this.lastTriggerTime['DOWN'] || 0;
      if (timestamp - lastTrigger > cooldownPeriod) {
        console.log(`🚨 DOWN TRIGGER: ${(down.priceChange * 100).toFixed(1)}% drop`);
        this.lastTriggerTime['DOWN'] = timestamp;
        
        const triggerEvent: TriggerEvent = {
          type: 'LEG1_TRIGGER',
          data: {
            side: Side.DOWN,
            price: down.ask,
            reason: `DOWN decline ${(down.priceChange * 100).toFixed(2)}% exceeds threshold ${(this.movePct * 100)}%`,
            timestamp
          }
        };
        this.emit('trigger', triggerEvent);
      }
    }
  }

  private shouldTriggerLeg1(price: MarketPrice, side: 'UP' | 'DOWN'): boolean {
    // Check if there is enough historical data for 3-second window
    const history = side === 'UP' ? this.upPriceHistory : this.downPriceHistory;
    if (history.length < 2) return false;
    
    // Ensure we have at least 3 seconds of data
    const timeWindow = Date.now() - history[0].timestamp;
    if (timeWindow < this.historyWindowMs) return false; // Need full 3-second window
    
    // Only consider if we have a valid price change calculation
    if (price.priceChange === 0) return false;
    
    // Check if price is falling (negative change)
    if (price.priceChange >= 0) return false;
    
    // Check if decline exceeds 15% threshold in 3-second window
    const dropPct = Math.abs(price.priceChange);
    if (dropPct < this.movePct) return false;
    
    return true;
  }

  public checkLeg2Opportunity(leg1Side: Side, leg1Price: number, sumTarget: number): boolean {
    if (!this.currentMarketData) return false;
    
    const oppositeSide = leg1Side === Side.UP ? this.currentMarketData.down : this.currentMarketData.up;
    const totalCost = leg1Price + oppositeSide.ask;
    
    return totalCost <= sumTarget;
  }

  public getCurrentMarketData(): MarketData | undefined {
    return this.currentMarketData;
  }

  public getPriceChange(side: Side): number {
    const history = side === Side.UP ? this.upPriceHistory : this.downPriceHistory;
    if (history.length < 2) return 0;
    
    const oldPrice = history[0]?.price || 0;
    const currentPrice = history[history.length - 1]?.price || 0;
    return oldPrice > 0 ? (currentPrice - oldPrice) / oldPrice : 0;
  }

  public resetHistory(): void {
    this.upPriceHistory = [];
    this.downPriceHistory = [];
    this.currentMarketData = undefined;
  }
}