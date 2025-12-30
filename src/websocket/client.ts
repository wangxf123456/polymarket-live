import WebSocket from 'ws';
import { EventEmitter } from 'events';
import { 
  WSMessage, 
  SubscribeMessage, 
  UnsubscribeMessage, 
  BookUpdateMessage,
  TradeMessage,
  PriceUpdate,
  WSConnectionState 
} from './types';

export class PolymarketWebSocket extends EventEmitter {
  private ws?: WebSocket;
  private wsUrl: string;
  private state: WSConnectionState = {
    connected: false,
    reconnecting: false,
    subscriptions: new Set(),
    lastHeartbeat: 0,
    connectionAttempts: 0
  };
  
  private subscribedTokens: Set<string> = new Set();

  private reconnectInterval: number = 5000; // 5 seconds
  private maxReconnectAttempts: number = 10;
  private heartbeatInterval?: NodeJS.Timeout;
  private reconnectTimeout?: NodeJS.Timeout;

  constructor(wsUrl: string) {
    super();
    this.wsUrl = wsUrl;
  }

  public async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.wsUrl);
        
        this.ws.on('open', () => {
          this.state.connected = true;
          this.state.reconnecting = false;
          this.state.connectionAttempts = 0;
          this.state.lastHeartbeat = Date.now(); // Initialize heartbeat timestamp
          
          // Don't send subscription immediately - wait for token IDs
          // this.sendInitialSubscription();
          
          // Re-enable heartbeat with fixed timing
          this.startHeartbeat();
          
          this.emit('connected');
          resolve();
        });

        this.ws.on('message', (data: WebSocket.Data) => {
          try {
            const rawMessage = data.toString();
            
            // Skip non-JSON messages (like "INVALID OPERATION")
            if (!rawMessage.startsWith('{') && !rawMessage.startsWith('[')) {
              return; // Silently ignore non-JSON messages
            }
            
            const message: WSMessage = JSON.parse(rawMessage);
            this.handleMessage(message);
          } catch (error) {
            const rawMessage = data.toString();
            if (rawMessage !== 'INVALID OPERATION') {
              console.error('[WS] Failed to parse message:', error);
            }
            // Don't emit error for known invalid operations
          }
        });

        this.ws.on('close', (code: number, reason: string) => {
          console.log(`[WS] Connection closed: ${code} - ${reason}`);
          this.state.connected = false;
          this.stopHeartbeat();
          
          if (!this.state.reconnecting) {
            this.scheduleReconnect();
          }
          
          this.emit('disconnected', { code, reason });
        });

        this.ws.on('error', (error: Error) => {
          console.error('[WS] WebSocket error:', error);
          this.emit('error', error);
          
          if (!this.state.connected && !this.state.reconnecting) {
            reject(error);
          }
        });

        this.ws.on('pong', () => {
          this.state.lastHeartbeat = Date.now();
        });

      } catch (error) {
        reject(error);
      }
    });
  }

  public disconnect(): void {
    this.state.reconnecting = false;
    this.stopHeartbeat();
    
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }
    
    if (this.ws) {
      this.ws.close(1000, 'Client disconnect');
    }
    this.ws = undefined;
  }

  public subscribeToBook(tokenId: string): void {
    this.subscribedTokens.add(tokenId);
    
    // If already connected, send subscription update
    if (this.state.connected) {
      this.updateSubscriptions();
    }
  }

  public subscribeToTrades(tokenId: string): void {
    this.subscribedTokens.add(tokenId);
    
    // If already connected, send subscription update
    if (this.state.connected) {
      this.updateSubscriptions();
    }
  }

  private sendInitialSubscription(): void {
    const message = {
      type: 'MARKET',
      assets_ids: Array.from(this.subscribedTokens),
      auth: null, // No auth needed for public market data
    };
    
    this.send(message);
  }

  private updateSubscriptions(): void {
    const tokens = Array.from(this.subscribedTokens);
    if (tokens.length === 0) {
      return;
    }
    
    console.log(`[WS] Subscribing to ${tokens.length} tokens:`, tokens.map(t => t.slice(-8)));
    
    const message = {
      type: 'MARKET',
      assets_ids: tokens,
      auth: null,
    };
    
    console.log(`[WS] Sending subscription message:`, message);
    this.send(message);
  }

  public unsubscribe(channel: string, tokenId?: string): void {
    const subscription = tokenId ? `${channel}:${tokenId}` : channel;
    
    if (!this.state.subscriptions.has(subscription)) {
      return;
    }

    const message: UnsubscribeMessage = {
      type: 'unsubscribe',
      channel,
      ...(tokenId && { token: tokenId })
    };

    this.send(message);
    this.state.subscriptions.delete(subscription);
    console.log(`[WS] Unsubscribed from ${subscription}`);
  }

  private send(message: any): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }

    try {
      const messageStr = JSON.stringify(message);
      this.ws.send(messageStr);
    } catch (error) {
      console.error('[WS] Failed to send message:', error);
      this.emit('error', error);
    }
  }

  private handleMessage(message: any): void {
    // Handle Polymarket WebSocket message format
    if (Array.isArray(message)) {
      // Handle book events (array format)
      message.forEach(event => this.handlePolymarketEvent(event));
    } else if (message.event_type) {
      // Handle single events
      this.handlePolymarketEvent(message);
    } else {
      console.log(`[WS] Unknown message:`, message);
      this.emit('message', message);
    }
  }

  private handlePolymarketEvent(event: any): void {
    switch (event.event_type) {
      case 'book':
        this.handlePolymarketBook(event);
        break;
      case 'price_change':
        this.handlePolymarketPriceChange(event);
        break;
      case 'trade':
        this.handlePolymarketTrade(event);
        break;
      default:
        // Silently ignore unknown event types
        break;
    }
  }

  private handlePolymarketBook(event: any): void {
    // Simple debug - which token are we getting data for
    console.log(`[WS] Book update for token ${event.asset_id?.slice(-8)}: ${event.bids?.length || 0} bids, ${event.asks?.length || 0} asks`);
    
    // Use best bid/ask (first element should be best for orderbook)
    const bid = event.bids.length > 0 ? parseFloat(event.bids[0]?.price || '0') : 0;
    const ask = event.asks.length > 0 ? parseFloat(event.asks[0]?.price || '1') : 1;
    
    
    const priceUpdate: PriceUpdate = {
      token: event.asset_id,
      bid: bid,
      ask: ask,
      lastPrice: parseFloat(event.last_trade_price || '0'),
      timestamp: parseInt(event.timestamp),
      spread: ask - bid
    };
    
    this.emit('book_update', {
      token: event.asset_id,
      bids: event.bids,
      asks: event.asks,
      timestamp: event.timestamp
    });

    this.emit('price_update', priceUpdate);
  }

  private handlePolymarketPriceChange(event: any): void {
    // Handle price changes for each asset
    if (event.price_changes && Array.isArray(event.price_changes)) {
      event.price_changes.forEach((change: any) => {
        const priceUpdate: PriceUpdate = {
          token: change.asset_id,
          bid: parseFloat(change.best_bid || '0'),
          ask: parseFloat(change.best_ask || '1'),
          lastPrice: parseFloat(change.price || '0'),
          timestamp: parseInt(event.timestamp),
          spread: 0
        };
        
        priceUpdate.spread = priceUpdate.ask - priceUpdate.bid;
        
        this.emit('price_update', priceUpdate);
      });
    }
  }

  private handlePolymarketTrade(event: any): void {
    this.emit('trade', {
      token: event.asset_id,
      side: event.side,
      size: parseFloat(event.size || '0'),
      price: parseFloat(event.price || '0'),
      timestamp: parseInt(event.timestamp)
    });
  }

  private handleTrade(message: TradeMessage): void {
    const { data } = message;
    
    this.emit('trade', {
      token: data.token,
      side: data.side,
      size: parseFloat(data.size),
      price: parseFloat(data.price),
      timestamp: data.timestamp
    });
  }

  private handleHeartbeat(message: WSMessage): void {
    this.state.lastHeartbeat = Date.now();
    this.emit('heartbeat', message.data);
  }

  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.ping();
        
        // Check heartbeat timeout only if we have sent pings before
        const timeSinceLastHeartbeat = Date.now() - this.state.lastHeartbeat;
        if (this.state.lastHeartbeat > 0 && timeSinceLastHeartbeat > 60000) { // 60 second timeout
          console.warn('[WS] Heartbeat timeout, reconnecting...');
          this.reconnect();
        }
      }
    }, 20000); // Ping every 20 seconds (less aggressive)
  }

  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
    this.heartbeatInterval = undefined;
  }

  private scheduleReconnect(): void {
    if (this.state.reconnecting) {
      return;
    }

    if (this.state.connectionAttempts >= this.maxReconnectAttempts) {
      console.error('[WS] Max reconnection attempts reached');
      this.emit('max_reconnects_reached');
      return;
    }

    this.state.reconnecting = true;
    this.state.connectionAttempts++;

    const delay = Math.min(
      this.reconnectInterval * Math.pow(2, this.state.connectionAttempts - 1),
      30000
    );

    console.log(`[WS] Reconnecting in ${delay}ms (attempt ${this.state.connectionAttempts})`);

    this.reconnectTimeout = setTimeout(() => {
      this.reconnect();
    }, delay);
  }

  private async reconnect(): Promise<void> {
    if (this.ws) {
      this.ws.removeAllListeners();
      this.ws.close();
    }
    this.ws = undefined;

    try {
      await this.connect();
    } catch (error) {
      console.error('[WS] Reconnection failed:', error);
      this.scheduleReconnect();
    }
  }

  private resubscribeAll(): void {
    for (const subscription of this.state.subscriptions) {
      const [channel, token] = subscription.split(':');
      const message: SubscribeMessage = {
        type: 'subscribe',
        channel,
        ...(token && { token })
      };
      this.send(message);
    }
  }

  public isConnected(): boolean {
    return this.state.connected;
  }

  public getConnectionState(): WSConnectionState {
    return { ...this.state };
  }
}