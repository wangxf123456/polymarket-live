import { EventEmitter } from 'events';

export interface MarketInfo {
  conditionId: string;
  upTokenAddress: string;
  downTokenAddress: string;
  marketUrl: string;
  timestamp: number;
  question?: string;
  active: boolean;
  endDate?: string;
}

export class MarketDiscoveryService extends EventEmitter {
  private currentMarket: MarketInfo | null = null;
  private updateInterval: NodeJS.Timeout | null = null;
  private readonly intervalMinutes = 15;
  
  constructor() {
    super();
  }

  public async start(): Promise<void> {
    console.log('🔍 Starting market discovery service...');
    
    // Find initial market
    await this.findLatestMarket();
    
    // Set up periodic updates (check every 1 minute for new markets)
    this.updateInterval = setInterval(async () => {
      await this.checkForNewMarket();
    }, 1 * 60 * 1000);
    
    console.log('✅ Market discovery service started');
  }

  public stop(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
    console.log('🛑 Market discovery service stopped');
  }

  public getCurrentMarket(): MarketInfo | null {
    return this.currentMarket;
  }

  private async findLatestMarket(): Promise<void> {
    const now = Math.floor(Date.now() / 1000);
    const interval = this.intervalMinutes * 60; // 15 minutes in seconds
    
    // For prediction markets, find the next 15-minute interval to predict
    const currentInterval = Math.floor(now / interval) * interval;
    const nextInterval = currentInterval + interval;
    
    const intervals = [nextInterval, currentInterval + (2 * interval)];
    console.log('Target prediction market:', new Date(nextInterval * 1000).toLocaleString());
    
    console.log('🕐 Searching recent 15-minute intervals...');
    
    for (const timestamp of intervals) {
      const marketInfo = await this.checkMarketInterval(timestamp);
      if (marketInfo) {
        await this.setCurrentMarket(marketInfo);
        this.emit('marketChanged', marketInfo);
        return;
      }
    }
    
    console.log('❌ No active BTC markets found in recent intervals');
    throw new Error('No active BTC markets available');
  }

  private async checkForNewMarket(): Promise<void> {
    const now = Math.floor(Date.now() / 1000);
    const interval = this.intervalMinutes * 60;
    const currentInterval = Math.floor(now / interval) * interval;
    
    console.log(`🔄 Checking for new market... Current time interval: ${new Date(currentInterval * 1000).toLocaleTimeString()}`);
    
    if (this.currentMarket) {
      console.log(`Current market time: ${new Date(this.currentMarket.timestamp * 1000).toLocaleTimeString()}`);
    }
    
    // Always check for newer markets - check future intervals starting from current market + 1
    const startInterval = this.currentMarket ? 
      this.currentMarket.timestamp + interval : 
      currentInterval;
    
    // Try multiple future intervals to find the newest available market
    for (let i = 0; i <= 4; i++) {
      const checkInterval = startInterval + (i * interval);
      console.log(`🔍 Checking interval: ${new Date(checkInterval * 1000).toLocaleTimeString()}`);
      
      const newMarket = await this.checkMarketInterval(checkInterval);
      if (newMarket) {
        console.log(`🆕 Found newer market for ${new Date(checkInterval * 1000).toLocaleTimeString()}! Switching...`);
        await this.setCurrentMarket(newMarket);
        this.emit('marketChanged', newMarket);
        return;
      }
    }
    
    console.log('⚠️ No newer market found, keeping current market');
  }

  private async checkMarketInterval(timestamp: number): Promise<MarketInfo | null> {
    const marketUrl = `https://polymarket.com/event/btc-updown-15m-${timestamp}`;
    const marketTime = new Date(timestamp * 1000).toLocaleString();
    
    try {
      console.log(`🌐 Checking: ${marketTime}`);
      
      // Use gamma API instead of HTML parsing
      const slug = `btc-updown-15m-${timestamp}`;
      const response = await fetch(`https://gamma-api.polymarket.com/markets/slug/${slug}`);
      
      if (!response.ok) {
        throw new Error(`Market not found: ${response.status}`);
      }

      const marketData = await response.json() as any;
      
      const tokenIds = JSON.parse(marketData.clobTokenIds);
      console.log(`🎯 Token IDs:`, tokenIds);
      
      if (tokenIds && tokenIds.length >= 2) {
        console.log(`✅ Found valid market: ${marketTime}`);
        console.log(`🔸 UP Token: ${tokenIds[0]}`);
        console.log(`🔸 DOWN Token: ${tokenIds[1]}`);
        
        return {
          conditionId: marketData.conditionId || slug,
          upTokenAddress: tokenIds[0],
          downTokenAddress: tokenIds[1],
          marketUrl: `https://polymarket.com/event/${slug}`,
          timestamp,
          active: true
        };
      } else {
        console.log(`⚠️ Market found but missing token data: ${marketTime}`);
      }
      
    } catch (error) {
      // Market not found or not accessible
      console.log(`❌ No market for: ${marketTime}`);
    }
    
    return null;
  }


  private async setCurrentMarket(marketInfo: MarketInfo): Promise<void> {
    const wasNewMarket = !this.currentMarket || 
      this.currentMarket.conditionId !== marketInfo.conditionId;
    
    this.currentMarket = marketInfo;
    
    if (wasNewMarket) {
      console.log('\n🎯 Current Market:');
      console.log('═'.repeat(60));
      console.log(`URL: ${marketInfo.marketUrl}`);
      console.log(`Condition ID: ${marketInfo.conditionId}`);
      console.log(`UP Token: ${marketInfo.upTokenAddress.slice(0, 20)}...`);
      console.log(`DOWN Token: ${marketInfo.downTokenAddress.slice(0, 20)}...`);
      console.log(`Timestamp: ${new Date(marketInfo.timestamp * 1000).toLocaleString()}`);
      console.log('═'.repeat(60));
      
      // Emit market change event
      this.emit('marketChanged', marketInfo);
    }
  }

  // Public method to manually refresh market
  public async refreshMarket(): Promise<void> {
    console.log('🔄 Manually refreshing market...');
    await this.findLatestMarket();
  }
}