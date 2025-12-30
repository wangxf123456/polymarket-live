import { EventEmitter } from 'events';
import { PolymarketClient } from '../api/client';
import { MarketConfig, TradingConfig } from '../config/types';
import { Side, Position } from '../strategy/types';
import { TradeRequest, ExecutionResult, OrderStatus } from './types';

export class TradingExecutor extends EventEmitter {
  private client: PolymarketClient | any; // Allow simulation client
  private marketConfig: MarketConfig;
  private tradingConfig: TradingConfig;
  private activeOrders: Map<string, OrderStatus> = new Map();
  private orderCheckInterval?: NodeJS.Timeout;

  constructor(
    client: any,
    marketConfig: MarketConfig,
    tradingConfig: TradingConfig
  ) {
    super();
    this.client = client;
    this.marketConfig = marketConfig;
    this.tradingConfig = tradingConfig;
    
    // Start order status monitoring
    this.startOrderMonitoring();
  }

  public async executeTrade(request: TradeRequest): Promise<ExecutionResult> {
    const timestamp = Date.now();
    
    try {
      console.log(`[Executor] Executing ${request.isLeg1 ? 'Leg1' : 'Leg2'} trade: ${request.side} at $${request.price}`);
      
      // Get corresponding token ID
      const tokenId = this.getTokenId(request.side);
      if (!tokenId) {
        throw new Error(`Invalid token ID for side: ${request.side}`);
      }

      // Calculate trade size
      const tradeSize = request.size || this.calculateTradeSize(request.price);
      
      // Execute market order (for speed)
      const order = await this.client.placeMarketOrder(
        tokenId,
        'BUY', // Always buy (because we always buy results in prediction markets)
        tradeSize.toString()
      );

      const orderId = order.id;
      
      // Record order status
      this.activeOrders.set(orderId, {
        orderId,
        status: 'PENDING',
        filledSize: 0,
        remainingSize: parseFloat(tradeSize.toString()),
        averagePrice: 0,
        lastUpdate: timestamp
      });

      console.log(`[Executor] Order placed: ${orderId} for ${tradeSize} shares`);
      
      const result: ExecutionResult = {
        success: true,
        orderId,
        timestamp
      };

      this.emit('trade_submitted', {
        orderId,
        request,
        timestamp
      });

      return result;

    } catch (error) {
      console.error('[Executor] Trade execution failed:', error);
      
      const result: ExecutionResult = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp
      };

      this.emit('trade_failed', {
        request,
        error: result.error,
        timestamp
      });

      return result;
    }
  }

  public async cancelOrder(orderId: string): Promise<boolean> {
    try {
      await this.client.cancelOrder(orderId);
      
      const orderStatus = this.activeOrders.get(orderId);
      if (orderStatus) {
        orderStatus.status = 'CANCELLED';
        orderStatus.lastUpdate = Date.now();
      }
      
      console.log(`[Executor] Order cancelled: ${orderId}`);
      return true;
    } catch (error) {
      console.error(`[Executor] Failed to cancel order ${orderId}:`, error);
      return false;
    }
  }

  public getOrderStatus(orderId: string): OrderStatus | undefined {
    return this.activeOrders.get(orderId);
  }

  public getActiveOrders(): OrderStatus[] {
    return Array.from(this.activeOrders.values()).filter(
      order => order.status === 'PENDING'
    );
  }

  private dynamicTokens: { up?: string; down?: string } = {};
  
  public updateMarketTokens(upToken: string, downToken: string): void {
    this.dynamicTokens.up = upToken;
    this.dynamicTokens.down = downToken;
  }

  private getTokenId(side: Side): string | undefined {
    switch (side) {
      case Side.UP:
        return this.dynamicTokens.up || this.marketConfig.upTokenAddress;
      case Side.DOWN:
        return this.dynamicTokens.down || this.marketConfig.downTokenAddress;
      default:
        return undefined;
    }
  }

  private calculateTradeSize(price: number): number {
    // Calculate trade quantity based on maximum position size and price
    // Ensure not exceeding risk limits
    const maxUsdAmount = this.tradingConfig.maxPositionSize;
    const shareCount = Math.floor(maxUsdAmount / price);
    
    // Minimum trade size check
    return Math.max(shareCount, 1);
  }

  private startOrderMonitoring(): void {
    this.orderCheckInterval = setInterval(async () => {
      await this.checkOrderStatuses();
    }, 2000); // Check order status every 2 seconds
  }

  private async checkOrderStatuses(): Promise<void> {
    const pendingOrders = this.getActiveOrders();
    
    for (const orderStatus of pendingOrders) {
      try {
        const order = await this.client.getOrder(orderStatus.orderId);
        
        const wasUpdated = this.updateOrderStatus(orderStatus, order);
        
        if (wasUpdated && order.status === 'FILLED') {
          // Order completely filled
          const position: Position = {
            side: this.getPositionSide(order.market),
            size: parseFloat(order.filledSize || order.size),
            price: parseFloat(order.price),
            timestamp: Date.now(),
            orderId: order.id
          };

          console.log(`[Executor] Order filled: ${order.id} - ${position.side} ${position.size} shares at $${position.price}`);
          
          this.emit('position_filled', position);
        }
        
      } catch (error) {
        console.error(`[Executor] Failed to check order ${orderStatus.orderId}:`, error);
        
        // Mark as Failed status
        orderStatus.status = 'FAILED';
        orderStatus.lastUpdate = Date.now();
        
        this.emit('order_failed', {
          orderId: orderStatus.orderId,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
  }

  private updateOrderStatus(orderStatus: OrderStatus, apiOrder: any): boolean {
    let wasUpdated = false;
    
    if (apiOrder.status !== orderStatus.status) {
      orderStatus.status = apiOrder.status;
      wasUpdated = true;
    }
    
    const filledSize = parseFloat(apiOrder.filledSize || '0');
    if (filledSize !== orderStatus.filledSize) {
      orderStatus.filledSize = filledSize;
      wasUpdated = true;
    }
    
    const remainingSize = parseFloat(apiOrder.remainingSize || apiOrder.size);
    if (remainingSize !== orderStatus.remainingSize) {
      orderStatus.remainingSize = remainingSize;
      wasUpdated = true;
    }
    
    if (filledSize > 0) {
      const avgPrice = parseFloat(apiOrder.price);
      if (avgPrice !== orderStatus.averagePrice) {
        orderStatus.averagePrice = avgPrice;
        wasUpdated = true;
      }
    }
    
    if (wasUpdated) {
      orderStatus.lastUpdate = Date.now();
    }
    
    return wasUpdated;
  }

  private getPositionSide(tokenAddress: string): Side {
    if (tokenAddress === this.marketConfig.upTokenAddress) {
      return Side.UP;
    } else if (tokenAddress === this.marketConfig.downTokenAddress) {
      return Side.DOWN;
    } else {
      throw new Error(`Unknown token address: ${tokenAddress}`);
    }
  }

  public stop(): void {
    if (this.orderCheckInterval) {
      clearInterval(this.orderCheckInterval);
    }
    this.orderCheckInterval = undefined;
    console.log('[Executor] Trading executor stopped');
  }

  public async emergencyStop(): Promise<void> {
    console.log('[Executor] Emergency stop - cancelling all active orders');
    
    const activeOrders = this.getActiveOrders();
    const cancelPromises = activeOrders.map(order => 
      this.cancelOrder(order.orderId)
    );
    
    await Promise.allSettled(cancelPromises);
    
    this.stop();
    this.emit('emergency_stopped');
  }
}