export enum TradingState {
  IDLE = 'IDLE',                           // Idle waiting for new round
  OBSERVING = 'OBSERVING',                 // Leg1 observation period
  LEG1_TRIGGERED = 'LEG1_TRIGGERED',       // Leg1 triggered, awaiting execution confirmation
  LEG2_WAITING = 'LEG2_WAITING',           // Waiting for Leg2 opportunity
  LEG2_TRIGGERED = 'LEG2_TRIGGERED',       // Leg2 triggered
  CYCLE_COMPLETE = 'CYCLE_COMPLETE',       // Cycle complete
  FAILED = 'FAILED'                        // Failed state
}

export enum Side {
  UP = 'UP',
  DOWN = 'DOWN'
}

export interface MarketPrice {
  side: Side;
  bid: number;
  ask: number;
  lastPrice: number;
  timestamp: number;
  priceChange: number;     // Price change percentage
  priceChangeAbs: number;  // Absolute price change
}

export interface MarketData {
  up: MarketPrice;
  down: MarketPrice;
  timestamp: number;
}

export interface Position {
  side: Side;
  size: number;
  price: number;
  timestamp: number;
  orderId?: string;
}

export interface CycleState {
  state: TradingState;
  roundNumber: number;
  startTime: number;
  leg1Position?: Position | undefined;
  leg2Position?: Position | undefined;
  totalCost: number;
  expectedProfit: number;
  windowTimeRemaining: number;
}

export interface TriggerEvent {
  type: 'LEG1_TRIGGER' | 'LEG2_TRIGGER' | 'TIMEOUT' | 'ERROR';
  data: {
    side?: Side;
    price?: number;
    reason?: string;
    timestamp: number;
  };
}

export interface RiskLimits {
  maxDailyLoss: number;
  maxPositionSize: number;
  maxConcurrentCycles: number;
  cooldownPeriod: number;  // Cooldown period after failure (seconds)
}