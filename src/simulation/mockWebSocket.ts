import { EventEmitter } from 'events';
import { SimulatedDataGenerator } from './dataGenerator';

export class MockPolymarketWebSocket extends EventEmitter {
  private dataGenerator: SimulatedDataGenerator;
  private connected = false;
  private subscriptions = new Set<string>();

  constructor() {
    super();
    
    this.dataGenerator = new SimulatedDataGenerator({
      updateIntervalMs: 1000, // Update every second
      volatility: 0.03, // 3%volatility
      crashProbability: 0.008 // 0.8%crash probability
    });
    
    this.setupDataGeneratorEvents();
  }

  private setupDataGeneratorEvents(): void {
    this.dataGenerator.on('price_update', (priceUpdate) => {
      if (this.connected) {
        this.emit('price_update', priceUpdate);
      }
    });

    this.dataGenerator.on('market_data', (marketData) => {
      if (this.connected) {
        this.emit('market_data', marketData);
      }
    });
  }

  public async connect(): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(() => {
        this.connected = true;
        console.log('[MockWS] Mock WebSocket connected');
        
        this.emit('connected');
        
        // Start data generation
        this.dataGenerator.start();
        
        resolve();
      }, 100); // Simulate 100ms connection delay
    });
  }

  public disconnect(): void {
    this.connected = false;
    this.dataGenerator.stop();
    this.subscriptions.clear();
    
    console.log('[MockWS] Mock WebSocket disconnected');
    this.emit('disconnected', { code: 1000, reason: 'Client disconnect' });
  }

  public subscribeToBook(tokenId: string): void {
    const subscription = `book:${tokenId}`;
    
    if (this.subscriptions.has(subscription)) {
      return;
    }

    this.subscriptions.add(subscription);
    console.log(`[MockWS] Subscribe to mock order book: ${tokenId}`);
    
    // Send initial price update immediately
    setTimeout(() => {
      if (this.connected) {
        const prices = tokenId === 'UP_TOKEN' 
          ? { bid: 0.49, ask: 0.51, lastPrice: 0.50 }
          : { bid: 0.49, ask: 0.51, lastPrice: 0.50 };
          
        this.emit('price_update', {
          token: tokenId,
          ...prices,
          timestamp: Date.now(),
          spread: prices.ask - prices.bid
        });
      }
    }, 50);
  }

  public subscribeToTrades(tokenId: string): void {
    const subscription = `trades:${tokenId}`;
    
    if (this.subscriptions.has(subscription)) {
      return;
    }

    this.subscriptions.add(subscription);
    console.log(`[MockWS] Subscribe to mock trade data: ${tokenId}`);
    
    // Generate simulated trades periodically
    this.generateMockTrades(tokenId);
  }

  public unsubscribe(channel: string, tokenId?: string): void {
    const subscription = tokenId ? `${channel}:${tokenId}` : channel;
    
    if (this.subscriptions.has(subscription)) {
      this.subscriptions.delete(subscription);
      console.log(`[MockWS] Unsubscribe from: ${subscription}`);
    }
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public getConnectionState() {
    return {
      connected: this.connected,
      reconnecting: false,
      subscriptions: this.subscriptions,
      lastHeartbeat: Date.now(),
      connectionAttempts: 1
    };
  }

  // Simulation-specific methods
  public triggerCrash(side: 'UP' | 'DOWN', magnitude = 0.2): void {
    console.log(`[MockWS] 🚨 Trigger simulated price crash: ${side} ${(magnitude * 100).toFixed(1)}%`);
    this.dataGenerator.triggerCrash(side as any, magnitude);
  }

  public setVolatility(volatility: number): void {
    this.dataGenerator.setVolatility(volatility);
  }

  public setCrashProbability(probability: number): void {
    this.dataGenerator.setCrashProbability(probability);
  }

  private generateMockTrades(tokenId: string): void {
    if (!this.connected) return;
    
    // Generate a simulated trade every 2-10 seconds
    const delay = 2000 + Math.random() * 8000;
    
    setTimeout(() => {
      if (this.connected && this.subscriptions.has(`trades:${tokenId}`)) {
        const side = Math.random() < 0.5 ? 'BUY' : 'SELL';
        const size = (1 + Math.random() * 10).toFixed(0); // 1-10 shares
        const basePrice = tokenId === 'UP_TOKEN' ? 0.50 : 0.50;
        const price = basePrice + (Math.random() - 0.5) * 0.04; // ±2% price change
        
        this.emit('trade', {
          token: tokenId,
          side,
          size: parseFloat(size),
          price: Math.max(0.01, Math.min(0.99, price)),
          timestamp: Date.now()
        });
        
        // Continue generating next trade
        this.generateMockTrades(tokenId);
      }
    }, delay);
  }

  // Simulate special events
  public simulateConnectionLoss(): void {
    if (!this.connected) return;
    
    console.log('[MockWS] Simulated connection loss');
    this.connected = false;
    this.dataGenerator.stop();
    
    this.emit('disconnected', { code: 1006, reason: 'Connection lost' });
    
    // Auto-reconnect after 3 seconds
    setTimeout(() => {
      this.reconnect();
    }, 3000);
  }

  private async reconnect(): Promise<void> {
    console.log('[MockWS] Attempting to reconnect...');
    
    try {
      await this.connect();
      
      // Re-subscribing to all channels
      for (const subscription of Array.from(this.subscriptions)) {
        const [channel, tokenId] = subscription.split(':');
        console.log(`[MockWS] Re-subscribing to: ${subscription}`);
        
        if (channel === 'book') {
          this.subscribeToBook(tokenId);
        } else if (channel === 'trades') {
          this.subscribeToTrades(tokenId);
        }
      }
      
    } catch (error) {
      console.error('[MockWS] Reconnection failed:', error);
    }
  }

  // Get current simulated prices（for debugging)
  public getCurrentPrices(): { up: number; down: number } {
    return this.dataGenerator.getCurrentPrices();
  }
}