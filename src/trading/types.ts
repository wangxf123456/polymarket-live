import { Side } from '../strategy/types';

export interface TradeRequest {
  side: Side;
  price: number;
  isLeg1: boolean;
  reason?: string;
  size?: number;
}

export interface ExecutionResult {
  success: boolean;
  orderId?: string;
  executedPrice?: number;
  executedSize?: number;
  error?: string;
  timestamp: number;
}

export interface PortfolioPosition {
  tokenId: string;
  side: Side;
  size: number;
  averagePrice: number;
  unrealizedPnl: number;
  realizedPnl: number;
  lastUpdate: number;
}

export interface RiskMetrics {
  totalExposure: number;
  maxDrawdown: number;
  dailyPnl: number;
  positionCount: number;
  availableBalance: number;
  marginUsed: number;
}

export interface OrderStatus {
  orderId: string;
  status: 'PENDING' | 'FILLED' | 'CANCELLED' | 'FAILED';
  filledSize: number;
  remainingSize: number;
  averagePrice: number;
  lastUpdate: number;
}