import * as blessed from 'blessed';
import { TradingState, CycleState, MarketData, Position } from '../strategy/types';
import { OrderStatus } from '../trading/types';

export class TradingDashboard {
  private screen: blessed.Widgets.Screen;
  private boxes: {
    header: blessed.Widgets.BoxElement;
    market: blessed.Widgets.BoxElement;
    strategy: blessed.Widgets.BoxElement;
    orders: blessed.Widgets.BoxElement;
    log: blessed.Widgets.BoxElement;
  };

  private currentState?: CycleState;
  private currentMarketData?: MarketData;
  private logMessages: string[] = [];

  constructor() {
    this.screen = blessed.screen({
      smartCSR: true,
      title: 'Polymarket Trading Bot'
    });

    this.boxes = this.createLayout();
    this.setupKeyHandlers();
    this.render();
  }

  private createLayout() {
    // Header info
    const header = blessed.box({
      top: 0,
      left: 0,
      width: '100%',
      height: 3,
      content: 'Polymarket Trading Bot - BTC 15-min UP/DOWN',
      tags: true,
      border: {
        type: 'line'
      },
      style: {
        fg: 'white',
        bg: 'blue',
        border: {
          fg: '#f0f0f0'
        }
      }
    });

    // Market data area
    const market = blessed.box({
      label: ' Market Data ',
      top: 3,
      left: 0,
      width: '50%',
      height: 12,
      content: 'Waiting for data...',
      tags: true,
      border: {
        type: 'line'
      },
      style: {
        fg: 'white',
        border: {
          fg: '#f0f0f0'
        }
      }
    });

    // Strategy status area
    const strategy = blessed.box({
      label: ' Strategy Status ',
      top: 3,
      left: '50%',
      width: '50%',
      height: 12,
      content: 'Waiting to start...',
      tags: true,
      border: {
        type: 'line'
      },
      style: {
        fg: 'white',
        border: {
          fg: '#f0f0f0'
        }
      }
    });

    // Active orders area
    const orders = blessed.box({
      label: ' Active Orders ',
      top: 15,
      left: 0,
      width: '100%',
      height: 8,
      content: 'No active orders',
      tags: true,
      border: {
        type: 'line'
      },
      style: {
        fg: 'white',
        border: {
          fg: '#f0f0f0'
        }
      }
    });

    // Log area
    const log = blessed.box({
      label: ' Logs ',
      top: 23,
      left: 0,
      width: '100%',
      height: 10,
      tags: true,
      border: {
        type: 'line'
      },
      style: {
        fg: 'white',
        border: {
          fg: '#f0f0f0'
        }
      },
      scrollable: true,
      alwaysScroll: true
    });

    // Add to screen
    this.screen.append(header);
    this.screen.append(market);
    this.screen.append(strategy);
    this.screen.append(orders);
    this.screen.append(log);

    return { header, market, strategy, orders, log };
  }

  private setupKeyHandlers(): void {
    this.screen.key(['escape', 'q', 'C-c'], () => {
      this.log('User exit', 'info');
      process.exit(0);
    });

    this.screen.key(['r'], () => {
      this.render();
      this.log('Display refreshed', 'info');
    });
  }

  public updateMarketData(marketData: MarketData): void {
    this.currentMarketData = marketData;
    
    const upChange = marketData.up.priceChange * 100;
    const downChange = marketData.down.priceChange * 100;
    
    const upColor = upChange >= 0 ? '{green-fg}' : '{red-fg}';
    const downColor = downChange >= 0 ? '{green-fg}' : '{red-fg}';
    
    const content = [
      `{bold}UP{/bold}   Price: $${marketData.up.lastPrice.toFixed(4)} ${upColor}(${upChange >= 0 ? '+' : ''}${upChange.toFixed(2)}%){/}`,
      `      BID: $${marketData.up.bid.toFixed(4)}   ASK: $${marketData.up.ask.toFixed(4)}`,
      `      Spread: $${(marketData.up.ask - marketData.up.bid).toFixed(4)}`,
      '',
      `{bold}DOWN{/bold} Price: $${marketData.down.lastPrice.toFixed(4)} ${downColor}(${downChange >= 0 ? '+' : ''}${downChange.toFixed(2)}%){/}`,
      `      BID: $${marketData.down.bid.toFixed(4)}   ASK: $${marketData.down.ask.toFixed(4)}`,
      `      Spread: $${(marketData.down.ask - marketData.down.bid).toFixed(4)}`,
      '',
      `Updated: ${new Date(marketData.timestamp).toLocaleTimeString()}`
    ].join('\n');

    this.boxes.market.setContent(content);
    this.render();
  }

  public updateStrategyState(state: CycleState): void {
    this.currentState = state;
    
    const stateColor = this.getStateColor(state.state);
    const timeRemaining = this.formatTime(state.windowTimeRemaining);
    
    const content = [
      `Status: ${stateColor}${state.state}{/}`,
      `Round: #${state.roundNumber}`,
      `Time Remaining: ${timeRemaining}`,
      '',
      `{bold}Leg 1:{/bold}`,
      state.leg1Position ? 
        `  ✓ ${state.leg1Position.side} $${state.leg1Position.price.toFixed(4)} (${state.leg1Position.size} shares)` : 
        '  Waiting for trigger...',
      '',
      `{bold}Leg 2:{/bold}`,
      state.leg2Position ? 
        `  ✓ ${state.leg2Position.side} $${state.leg2Position.price.toFixed(4)} (${state.leg2Position.size} shares)` :
        state.state === 'LEG2_WAITING' ? '  Looking for arbitrage...' : '  -',
      '',
      `Total Cost: $${state.totalCost.toFixed(4)}`,
      `Expected Profit: $${state.expectedProfit.toFixed(4)}`
    ].join('\n');

    this.boxes.strategy.setContent(content);
    this.render();
  }

  public updateOrders(orders: OrderStatus[]): void {
    if (orders.length === 0) {
      this.boxes.orders.setContent('No active orders');
    } else {
      const content = orders.map(order => {
        const statusColor = this.getOrderStatusColor(order.status);
        return [
          `Order ${order.orderId.slice(0, 8)}... ${statusColor}${order.status}{/}`,
          `  Filled: ${order.filledSize}/${order.filledSize + order.remainingSize}`,
          `  Avg Price: $${order.averagePrice.toFixed(4)}`,
          `  Time: ${new Date(order.lastUpdate).toLocaleTimeString()}`
        ].join('\n');
      }).join('\n\n');
      
      this.boxes.orders.setContent(content);
    }
    
    this.render();
  }

  public log(message: string, level: 'info' | 'warn' | 'error' | 'success' = 'info'): void {
    const timestamp = new Date().toLocaleTimeString();
    const levelColor = this.getLogLevelColor(level);
    const formattedMessage = `[${timestamp}] ${levelColor}${level.toUpperCase()}{/}: ${message}`;
    
    this.logMessages.push(formattedMessage);
    
    // Keep logs within reasonable range
    if (this.logMessages.length > 100) {
      this.logMessages = this.logMessages.slice(-50);
    }
    
    // Update log area content
    this.boxes.log.setContent(this.logMessages.join('\n'));
    this.render();
  }

  public logTrade(position: Position, isLeg1: boolean): void {
    const legName = isLeg1 ? 'Leg1' : 'Leg2';
    this.log(`${legName} filled: ${position.side} ${position.size} shares @ $${position.price.toFixed(4)}`, 'success');
  }

  public logCycleComplete(leg1: Position, leg2: Position, totalCost: number, profit: number): void {
    this.log(`Cycle complete! Total cost: $${totalCost.toFixed(4)}, Profit: $${profit.toFixed(4)}`, 'success');
  }

  public logError(error: string): void {
    this.log(`Error: ${error}`, 'error');
  }

  private getStateColor(state: TradingState): string {
    switch (state) {
      case TradingState.IDLE: return '{gray-fg}';
      case TradingState.OBSERVING: return '{cyan-fg}';
      case TradingState.LEG1_TRIGGERED: return '{yellow-fg}';
      case TradingState.LEG2_WAITING: return '{blue-fg}';
      case TradingState.LEG2_TRIGGERED: return '{magenta-fg}';
      case TradingState.CYCLE_COMPLETE: return '{green-fg}';
      case TradingState.FAILED: return '{red-fg}';
      default: return '{white-fg}';
    }
  }

  private getOrderStatusColor(status: string): string {
    switch (status) {
      case 'PENDING': return '{yellow-fg}';
      case 'FILLED': return '{green-fg}';
      case 'CANCELLED': return '{gray-fg}';
      case 'FAILED': return '{red-fg}';
      default: return '{white-fg}';
    }
  }

  private getLogLevelColor(level: string): string {
    switch (level) {
      case 'info': return '{cyan-fg}';
      case 'warn': return '{yellow-fg}';
      case 'error': return '{red-fg}';
      case 'success': return '{green-fg}';
      default: return '{white-fg}';
    }
  }

  private formatTime(milliseconds: number): string {
    const totalSeconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }

  private render(): void {
    this.screen.render();
  }

  public destroy(): void {
    this.screen.destroy();
  }
}