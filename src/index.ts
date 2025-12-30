import { config } from 'dotenv';
import { appConfig, validateConfig } from './config/settings';
import { PolymarketClient } from './api/client';
import { PolymarketWebSocket } from './websocket/client';
import { MockPolymarketClient } from './simulation/mockClient';
import { MockPolymarketWebSocket } from './simulation/mockWebSocket';
import { MarketDiscoveryService } from './services/marketDiscovery';
import { TwoLegStateMachine } from './strategy/stateMachine';
import { PriceMonitor } from './strategy/priceMonitor';
import { TradingExecutor } from './trading/executor';
// import { TradingDashboard } from './ui/dashboard';
import { MarketData, MarketPrice, Side } from './strategy/types';
import { TradeRequest } from './trading/types';
import { MESSAGES } from './utils/messages';

// Load environment variables
config();

class PolymarketTradingBot {
  private client?: PolymarketClient | MockPolymarketClient;
  private ws?: PolymarketWebSocket | MockPolymarketWebSocket;
  private marketDiscovery?: MarketDiscoveryService;
  private stateMachine?: TwoLegStateMachine;
  private priceMonitor?: PriceMonitor;
  private executor?: TradingExecutor;
  // private dashboard?: TradingDashboard;
  
  private isRunning = false;
  private currentMarketData?: MarketData;
  private currentMarketInfo?: any; // Store current market token addresses
  private lastPriceLogTime = 0; // Track price log timing
  private isSimulationMode = false;

  constructor() {
    // Setup global error handling
    this.setupErrorHandlers();
  }

  public async start(): Promise<void> {
    try {
      this.isSimulationMode = appConfig.simulation.enabled;
      
      console.log(`${MESSAGES.STARTUP.STARTING_BOT} ${this.isSimulationMode ? MESSAGES.STARTUP.SIMULATION_MODE : MESSAGES.STARTUP.LIVE_MODE}...`);
      
      // 1. Validate configuration
      if (!validateConfig()) {
        throw new Error(MESSAGES.ERRORS.CONFIG_FAILED);
      }

      // 2. Skip terminal UI for cleaner output
      console.log(`🚀 ${this.isSimulationMode ? '🎮 SIMULATION MODE' : '💰 LIVE TRADING MODE'}`);

      if (this.isSimulationMode) {
        // Simulation trading
        console.log(MESSAGES.STARTUP.INIT_SIM);
        this.client = new MockPolymarketClient(appConfig.simulation);
        await this.client.initialize();
        console.log(`✅ API connected (Address: ${this.client.getAddress()})`);

        if (appConfig.simulation.useRealMarketData) {
          // Use real market data with auto-discovery
          console.log('🔍 Initializing market discovery...');
          this.marketDiscovery = new MarketDiscoveryService();
          
          // Setup market change handler
          this.marketDiscovery.on('marketChanged', (marketInfo) => {
            this.currentMarketInfo = marketInfo; // Store current market info
            console.log(`🆕 Switched to new market: ${new Date(marketInfo.timestamp * 1000).toLocaleTimeString()}`);
            
            // Initialize trading components on first market discovery
            if (!this.executor) {
              this.initializeTradingComponents();
            }
            
            // Update executor with new token addresses
            if (this.executor) {
              this.executor.updateMarketTokens(marketInfo.upTokenAddress, marketInfo.downTokenAddress);
            }
            
            // Reconnect WebSocket with new market
            this.reconnectWithNewMarket(marketInfo);
          });
          
          await this.marketDiscovery.start();
          
          // WebSocket will be initialized in reconnectWithNewMarket when market is discovered
        } else {
          // Use simulated data
          console.log('📊 Using simulated market data...');
          this.ws = new MockPolymarketWebSocket();
          await this.setupWebSocketHandlers();
          await this.ws.connect();
        }
      } else {
        // Live trading mode  
        console.log(MESSAGES.STARTUP.INIT_API);
        this.client = new PolymarketClient(
          appConfig.api.apiUrl,
          appConfig.api.privateKey,
          appConfig.api.chainId
        );
        await this.client.initialize();
        console.log(`✅ API connected (${this.client.getAddress()})`);

        console.log(MESSAGES.STARTUP.INIT_WS);
        this.ws = new PolymarketWebSocket(appConfig.api.wsUrl);
        await this.setupWebSocketHandlers();
        await this.ws.connect();
      }

      // 5. For simulation mode without real market data, initialize components immediately
      if (!appConfig.simulation.useRealMarketData) {
        this.initializeTradingComponents();
      }
      
      this.isRunning = true;
      console.log('✅ Trading bot ready!');
      console.log(`✅ ${MESSAGES.STARTUP.BOT_READY}`);

    } catch (error) {
      console.error(`❌ ${MESSAGES.ERRORS.STARTUP_FAILED}:`, error);
      console.error(`❌ ${MESSAGES.ERRORS.STARTUP_FAILED}:`, error);
      await this.stop();
      process.exit(1);
    }
  }

  public async stop(): Promise<void> {
    console.log('🛑 StoppingTradebot...');
    
    this.isRunning = false;

    // Stop strategy
    this.stateMachine?.stop();
    
    // Emergency stop TradingExecutor (Cancel all orders)
    if (this.executor) {
      await this.executor.emergencyStop();
    }

    // Disconnect WebSocket connection
    this.ws?.disconnect();

    // Destroy UI
    // Dashboard destroyed

    console.log('✅ Trade bot safely stopped');
  }

  private setupErrorHandlers(): void {
    process.on('uncaughtException', (error) => {
      console.error('Uncaught exception:', error);
      
      this.gracefulShutdown();
    });

    process.on('unhandledRejection', (reason, promise) => {
      console.error('Unhandled Promise rejection:', reason);
      
      this.gracefulShutdown();
    });

    process.on('SIGINT', () => {
      console.log('\nReceived SIGINT signal, gracefully shutting down...');
      this.gracefulShutdown();
    });

    process.on('SIGTERM', () => {
      console.log('Received SIGTERM signal，Graceful shutdown...');
      this.gracefulShutdown();
    });
  }

  private initializeTradingComponents(): void {
    console.log('⚙️ Initializing trading components...');
    
    // Initialize core components
    this.priceMonitor = new PriceMonitor(appConfig.trading.movePct);
    this.executor = new TradingExecutor(this.client!, appConfig.market, appConfig.trading);
    this.stateMachine = new TwoLegStateMachine(appConfig.trading);

    // Setup event handlers
    this.setupEventHandlers();

    // Subscribe to market data
    console.log('📈 Subscribing to market data...');
    this.subscribeToMarketData();

    // Start strategy
    console.log('🎯 Starting trading strategy...');
    this.stateMachine.start();
    
    console.log('✅ Trading bot ready!');
  }

  private async gracefulShutdown(): Promise<void> {
    try {
      await this.stop();
      process.exit(0);
    } catch (error) {
      console.error('Graceful shutdown failed:', error);
      process.exit(1);
    }
  }

  private async setupWebSocketHandlers(): Promise<void> {
    if (!this.ws) return;

    this.ws.on('connected', () => {
      
    });

    this.ws.on('disconnected', () => {
      
    });

    this.ws.on('error', (error) => {
      
    });

    this.ws.on('price_update', (priceUpdate) => {
      this.handlePriceUpdate(priceUpdate);
    });

    this.ws.on('trade', (trade) => {
      
    });
  }

  private setupEventHandlers(): void {
    if (!this.priceMonitor || !this.stateMachine || !this.executor) return;

    // Price monitoring events
    this.priceMonitor.on('trigger', (event) => {
      this.stateMachine?.handleTriggerEvent(event);
    });

    this.priceMonitor.on('price_update', (marketData: MarketData) => {
      
      this.stateMachine?.checkLeg2Opportunity(marketData);
    });

    // State machine events
    this.stateMachine.on('state_change', (stateChange) => {
      
    });

    this.stateMachine.on('execute_trade', (request: TradeRequest) => {
      this.executeTrade(request);
    });

    this.stateMachine.on('cycle_complete', (result) => {
      console.log(`✅ CYCLE COMPLETE! Cost: $${result.totalCost}, Profit: $${result.expectedProfit}`);
    });

    this.stateMachine.on('cycle_failed', (failure) => {
      
    });

    this.stateMachine.on('countdown_update', (timeRemaining) => {
      // UI countdown handled in updateStrategyState
    });

    // TradingExecutor events
    this.executor.on('position_filled', (position) => {
      const isLeg1 = this.stateMachine?.getCurrentState().state === 'LEG1_TRIGGERED';
      this.stateMachine?.onPositionFilled(position, isLeg1);
      
    });

    this.executor.on('trade_failed', (failure) => {
      
      this.stateMachine?.handleTriggerEvent({
        type: 'ERROR',
        data: {
          reason: failure.error,
          timestamp: Date.now()
        }
      });
    });

    this.executor.on('emergency_stopped', () => {
      
    });
  }

  private subscribeToMarketData(): void {
    if (!this.ws) return;
    
    // Get current market from discovery service or fallback to config
    const currentMarket = this.marketDiscovery?.getCurrentMarket();
    
    if (currentMarket && appConfig.simulation.useRealMarketData) {
      // Use auto-discovered market
      this.ws.subscribeToBook(currentMarket.upTokenAddress);
      this.ws.subscribeToBook(currentMarket.downTokenAddress);
      
      this.ws.subscribeToTrades(currentMarket.upTokenAddress);
      this.ws.subscribeToTrades(currentMarket.downTokenAddress);
    } else if (appConfig.market.upTokenAddress && appConfig.market.downTokenAddress) {
      // Fallback to config (legacy)
      this.ws.subscribeToBook(appConfig.market.upTokenAddress);
      this.ws.subscribeToBook(appConfig.market.downTokenAddress);
      
      this.ws.subscribeToTrades(appConfig.market.upTokenAddress);
      this.ws.subscribeToTrades(appConfig.market.downTokenAddress);
    } else {
      console.log('⚠️ No market data available for subscription');
    }
  }

  private async reconnectWithNewMarket(marketInfo: any): Promise<void> {
    try {
      // Disconnect current WebSocket
      if (this.ws) {
        await this.ws.disconnect();
      }
      
      // Create or reconnect WebSocket
      if (!this.ws) {
        this.ws = new PolymarketWebSocket(appConfig.api.wsUrl);
        await this.setupWebSocketHandlers();
      }
      
      await this.ws.connect();
      
      // Subscribe to new market data
      this.ws.subscribeToBook(marketInfo.upTokenAddress);
      this.ws.subscribeToBook(marketInfo.downTokenAddress);
      
      this.ws.subscribeToTrades(marketInfo.upTokenAddress);
      this.ws.subscribeToTrades(marketInfo.downTokenAddress);
      
      console.log('✅ Connected to market WebSocket');
    } catch (error) {
      console.error('❌ Error connecting to new market:', error);
    }
  }

  private handlePriceUpdate(priceUpdate: any): void {
    // Clean price updates without debug output
    
    // Build market data
    if (!this.currentMarketData) {
      this.currentMarketData = {
        up: this.createEmptyMarketPrice(Side.UP),
        down: this.createEmptyMarketPrice(Side.DOWN),
        timestamp: Date.now()
      };
    }

    // Update corresponding token price using dynamic market info
    if (this.currentMarketInfo) {
      if (priceUpdate.token === this.currentMarketInfo.upTokenAddress) {
        this.updateMarketPrice(this.currentMarketData.up, priceUpdate);
      } else if (priceUpdate.token === this.currentMarketInfo.downTokenAddress) {
        this.updateMarketPrice(this.currentMarketData.down, priceUpdate);
      }
    }

    this.currentMarketData.timestamp = Date.now();

    // Send to price monitor
    this.priceMonitor?.updateMarketData(this.currentMarketData);
  }

  private displayPriceUpdate(side: string, priceUpdate: any): void {
    // Price display now handled by PriceMonitor
  }

  private createEmptyMarketPrice(side: Side): MarketPrice {
    return {
      side,
      bid: 0,
      ask: 1,
      lastPrice: 0.5,
      timestamp: Date.now(),
      priceChange: 0,
      priceChangeAbs: 0
    };
  }

  private updateMarketPrice(marketPrice: MarketPrice, priceUpdate: any): void {
    marketPrice.bid = priceUpdate.bid;
    marketPrice.ask = priceUpdate.ask;
    if (priceUpdate.lastPrice > 0) {
      marketPrice.lastPrice = priceUpdate.lastPrice;
    }
    marketPrice.timestamp = priceUpdate.timestamp;
  }

  private async executeTrade(request: TradeRequest): Promise<void> {
    if (!this.executor) return;

    try {
      
      
      const result = await this.executor.executeTrade(request);
      
      if (!result.success) {
        throw new Error(result.error);
      }
      
      // Update active orders display
      const activeOrders = this.executor.getActiveOrders();
      
      
    } catch (error) {
      
    }
  }
}

// Start bot
async function main() {
  const bot = new PolymarketTradingBot();
  await bot.start();
}

// Only start when running this file directly
if (require.main === module) {
  main().catch(console.error);
}

export { PolymarketTradingBot };