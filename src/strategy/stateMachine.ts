import { EventEmitter } from 'events';
import { 
  TradingState, 
  Side, 
  CycleState, 
  Position, 
  TriggerEvent, 
  MarketData 
} from './types';
import { TradingConfig } from '../config/types';

export class TwoLegStateMachine extends EventEmitter {
  private state: CycleState = {
    state: TradingState.IDLE,
    roundNumber: 0,
    startTime: 0,
    totalCost: 0,
    expectedProfit: 0,
    windowTimeRemaining: 0
  };

  private config: TradingConfig;
  private cycleTimer?: NodeJS.Timeout;
  private windowStartTime: number = 0;

  constructor(config: TradingConfig) {
    super();
    this.config = config;
  }

  public start(): void {
    if (this.state.state !== TradingState.IDLE) {
      return;
    }

    this.startNewCycle();
  }

  public stop(): void {
    this.clearTimers();
    this.setState(TradingState.IDLE);
  }

  public getCurrentState(): CycleState {
    return { ...this.state };
  }

  public handleTriggerEvent(event: TriggerEvent): void {
    switch (event.type) {
      case 'LEG1_TRIGGER':
        this.handleLeg1Trigger(event);
        break;
      case 'LEG2_TRIGGER':
        this.handleLeg2Trigger(event);
        break;
      case 'TIMEOUT':
        this.handleTimeout();
        break;
      case 'ERROR':
        this.handleError(event.data.reason || 'Unknown error');
        break;
    }
  }

  public onPositionFilled(position: Position, isLeg1: boolean): void {
    if (isLeg1) {
      this.state.leg1Position = position;
      this.state.totalCost = position.price * position.size;
      this.setState(TradingState.LEG2_WAITING);
      
      // Leg1 filled
      this.emit('leg1_filled', position);
    } else {
      this.state.leg2Position = position;
      this.state.totalCost += position.price * position.size;
      this.state.expectedProfit = 1.0 - this.state.totalCost; // Assuming total prize is $1
      
      this.setState(TradingState.CYCLE_COMPLETE);
      console.log(`✅ CYCLE COMPLETE! Cost: $${this.state.totalCost.toFixed(4)}, Profit: $${this.state.expectedProfit.toFixed(4)}`);
      
      this.emit('cycle_complete', {
        leg1: this.state.leg1Position,
        leg2: this.state.leg2Position,
        totalCost: this.state.totalCost,
        expectedProfit: this.state.expectedProfit
      });
      
      // Wait briefly before starting new cycle
      setTimeout(() => this.startNewCycle(), 2000);
    }
  }

  public checkLeg2Opportunity(marketData: MarketData): void {
    if (this.state.state !== TradingState.LEG2_WAITING || !this.state.leg1Position) {
      return;
    }

    const leg1Side = this.state.leg1Position.side;
    const leg1Price = this.state.leg1Position.price;
    const oppositeSide = leg1Side === Side.UP ? marketData.down : marketData.up;
    const totalCost = leg1Price + oppositeSide.ask;

    if (totalCost <= this.config.sumTarget) {
      const triggerEvent: TriggerEvent = {
        type: 'LEG2_TRIGGER',
        data: {
          side: leg1Side === Side.UP ? Side.DOWN : Side.UP,
          price: oppositeSide.ask,
          reason: `Total cost$${totalCost.toFixed(4)} <= target$${this.config.sumTarget}`,
          timestamp: Date.now()
        }
      };

      this.emit('trigger', triggerEvent);
    }
  }

  private startNewCycle(): void {
    this.state = {
      state: TradingState.OBSERVING,
      roundNumber: this.state.roundNumber + 1,
      startTime: Date.now(),
      totalCost: 0,
      expectedProfit: 0,
      windowTimeRemaining: this.config.windowMin * 60 * 1000
    };

    this.windowStartTime = Date.now();
    
    // Set observation window timer
    this.cycleTimer = setTimeout(() => {
      this.handleTimeout();
    }, this.config.windowMin * 60 * 1000);

    // Start countdown update
    this.startCountdown();

    console.log(`🔄 Cycle #${this.state.roundNumber} started`);
    this.emit('cycle_started', this.state);
  }

  private startCountdown(): void {
    const updateInterval = setInterval(() => {
      if (this.state.state === TradingState.IDLE || this.state.state === TradingState.CYCLE_COMPLETE) {
        clearInterval(updateInterval);
        return;
      }

      const elapsed = Date.now() - this.windowStartTime;
      const windowDuration = this.config.windowMin * 60 * 1000;
      this.state.windowTimeRemaining = Math.max(0, windowDuration - elapsed);

      this.emit('countdown_update', this.state.windowTimeRemaining);

      if (this.state.windowTimeRemaining === 0) {
        clearInterval(updateInterval);
      }
    }, 1000);
  }

  private handleLeg1Trigger(event: TriggerEvent): void {
    if (this.state.state !== TradingState.OBSERVING) {
      // Leg1 trigger ignored - not observing
      return;
    }

    this.setState(TradingState.LEG1_TRIGGERED);
    
    // Leg1 triggered
    
    this.emit('execute_trade', {
      side: event.data.side!,
      price: event.data.price!,
      isLeg1: true,
      reason: event.data.reason
    });
  }

  private handleLeg2Trigger(event: TriggerEvent): void {
    if (this.state.state !== TradingState.LEG2_WAITING) {
      // Leg2 trigger ignored
      return;
    }

    this.setState(TradingState.LEG2_TRIGGERED);
    
    // Leg2 triggered
    
    this.emit('execute_trade', {
      side: event.data.side!,
      price: event.data.price!,
      isLeg1: false,
      reason: event.data.reason
    });
  }

  private handleTimeout(): void {
    if (this.state.state === TradingState.OBSERVING) {
      console.log('⏱️ Window timeout - no triggers');
    } else if (this.state.state === TradingState.LEG2_WAITING) {
      console.log('⏱️ Leg2 timeout - no arbitrage');
    }

    this.setState(TradingState.FAILED);
    this.emit('cycle_failed', {
      reason: 'timeout',
      state: this.state.state,
      leg1Position: this.state.leg1Position
    });

    // Wait briefly before starting new cycle
    setTimeout(() => this.startNewCycle(), 2000);
  }

  private handleError(reason: string): void {
    console.error(`[StateMachine] Error: ${reason}`);
    this.setState(TradingState.FAILED);
    
    this.emit('cycle_failed', {
      reason: 'error',
      error: reason,
      state: this.state.state,
      leg1Position: this.state.leg1Position,
      leg2Position: this.state.leg2Position
    });

    // Wait briefly before starting new cycle
    setTimeout(() => this.startNewCycle(), 5000);
  }

  private setState(newState: TradingState): void {
    const oldState = this.state.state;
    this.state.state = newState;
    
    // State change
    this.emit('state_change', { from: oldState, to: newState, state: this.state });
  }

  private clearTimers(): void {
    if (this.cycleTimer) {
      clearTimeout(this.cycleTimer);
      this.cycleTimer = undefined;
    }
  }

  public isActive(): boolean {
    return this.state.state !== TradingState.IDLE;
  }

  public getCurrentRound(): number {
    return this.state.roundNumber;
  }
}