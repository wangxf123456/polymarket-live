import { EventEmitter } from 'events';
import { MarketData, MarketPrice, Side } from '../strategy/types';

interface PriceSimulationConfig {
  basePrice: number;
  volatility: number;
  trendStrength: number;
  crashProbability: number;
  crashMagnitude: number;
  updateIntervalMs: number;
}

export class SimulatedDataGenerator extends EventEmitter {
  private config: PriceSimulationConfig;
  private currentUpPrice: number;
  private currentDownPrice: number;
  private isRunning = false;
  private intervalId?: NodeJS.Timeout;
  private lastUpdateTime = 0;

  constructor(config?: Partial<PriceSimulationConfig>) {
    super();
    
    this.config = {
      basePrice: 0.5,
      volatility: 0.02, // 2% standard volatility
      trendStrength: 0.001,
      crashProbability: 0.005, // 0.5% probability of major drop
      crashMagnitude: 0.20, // 20% decline
      updateIntervalMs: 500, // Update every 500ms
      ...config
    };
    
    this.currentUpPrice = this.config.basePrice;
    this.currentDownPrice = 1 - this.config.basePrice; // Ensure total sum is 1
  }

  public start(): void {
    if (this.isRunning) return;
    
    this.isRunning = true;
    this.lastUpdateTime = Date.now();
    
    console.log('[SimData] Starting simulated market data generation');
    
    this.intervalId = setInterval(() => {
      this.generateNextPriceUpdate();
    }, this.config.updateIntervalMs);
    
    // Generate first data point immediately
    this.generateNextPriceUpdate();
  }

  public stop(): void {
    if (!this.isRunning) return;
    
    this.isRunning = false;
    
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
    
    console.log('[SimData] Stopping simulated data generation');
  }

  private generateNextPriceUpdate(): void {
    const timestamp = Date.now();
    const timeDelta = (timestamp - this.lastUpdateTime) / 1000; // seconds
    
    // Generate random price changes
    const upPriceChange = this.generatePriceChange(timeDelta);
    const downPriceChange = this.generatePriceChange(timeDelta);
    
    // Update price (ensure within valid range)
    this.currentUpPrice = this.clampPrice(this.currentUpPrice + upPriceChange);
    this.currentDownPrice = this.clampPrice(this.currentDownPrice + downPriceChange);
    
    // Normalize prices to sum close to 1（but allow some deviation to simulate real market）
    const total = this.currentUpPrice + this.currentDownPrice;
    if (total > 0) {
      const factor = (0.95 + Math.random() * 0.1) / total; // Random factor of 0.95-1.05
      this.currentUpPrice *= factor;
      this.currentDownPrice *= factor;
    }
    
    // Generate bid-ask spread
    const upSpread = 0.01 + Math.random() * 0.02; // 1-3% spread
    const downSpread = 0.01 + Math.random() * 0.02;
    
    // Build market data
    const marketData: MarketData = {
      up: this.createMarketPrice(Side.UP, this.currentUpPrice, upSpread, timestamp),
      down: this.createMarketPrice(Side.DOWN, this.currentDownPrice, downSpread, timestamp),
      timestamp
    };
    
    this.lastUpdateTime = timestamp;
    
    // Send price update event
    this.emit('price_update', {
      token: 'UP_TOKEN',
      bid: marketData.up.bid,
      ask: marketData.up.ask,
      lastPrice: marketData.up.lastPrice,
      timestamp: timestamp,
      spread: marketData.up.ask - marketData.up.bid
    });
    
    this.emit('price_update', {
      token: 'DOWN_TOKEN', 
      bid: marketData.down.bid,
      ask: marketData.down.ask,
      lastPrice: marketData.down.lastPrice,
      timestamp: timestamp,
      spread: marketData.down.ask - marketData.down.bid
    });
    
    this.emit('market_data', marketData);
  }

  private generatePriceChange(timeDelta: number): number {
    // Basic random volatility
    const randomChange = (Math.random() - 0.5) * this.config.volatility * Math.sqrt(timeDelta);
    
    // Trend component
    const trend = (Math.random() - 0.5) * this.config.trendStrength * timeDelta;
    
    // Check if price crash occurs
    const crashChance = Math.random();
    if (crashChance < this.config.crashProbability) {
      const crashDirection = Math.random() < 0.5 ? -1 : 1;
      const crashAmount = crashDirection * this.config.crashMagnitude * (0.5 + Math.random() * 0.5);
      console.log(`[SimData] 🚨 Simulated price crash: ${(crashAmount * 100).toFixed(1)}%`);
      return crashAmount;
    }
    
    return randomChange + trend;
  }

  private createMarketPrice(side: Side, midPrice: number, spread: number, timestamp: number): MarketPrice {
    const halfSpread = spread / 2;
    const bid = Math.max(0.001, midPrice - halfSpread);
    const ask = Math.min(0.999, midPrice + halfSpread);
    
    return {
      side,
      bid: this.roundPrice(bid),
      ask: this.roundPrice(ask),
      lastPrice: this.roundPrice(midPrice),
      timestamp,
      priceChange: 0, // Will be calculated by PriceMonitor
      priceChangeAbs: 0
    };
  }

  private clampPrice(price: number): number {
    return Math.max(0.001, Math.min(0.999, price));
  }

  private roundPrice(price: number): number {
    return Math.round(price * 10000) / 10000; // 4 decimal places
  }

  public getCurrentPrices(): { up: number; down: number } {
    return {
      up: this.currentUpPrice,
      down: this.currentDownPrice
    };
  }

  public triggerCrash(side: Side, magnitude: number = 0.2): void {
    console.log(`[SimData] 🎯 Manually trigger${side}price crash: ${(magnitude * 100).toFixed(1)}%`);
    
    if (side === Side.UP) {
      this.currentUpPrice = this.clampPrice(this.currentUpPrice * (1 - magnitude));
    } else {
      this.currentDownPrice = this.clampPrice(this.currentDownPrice * (1 - magnitude));
    }
  }

  public setVolatility(volatility: number): void {
    this.config.volatility = Math.max(0, Math.min(0.1, volatility));
    console.log(`[SimData] Set volatility: ${(volatility * 100).toFixed(1)}%`);
  }

  public setCrashProbability(probability: number): void {
    this.config.crashProbability = Math.max(0, Math.min(0.05, probability));
    console.log(`[SimData] Set crash probability: ${(probability * 100).toFixed(2)}%`);
  }
}