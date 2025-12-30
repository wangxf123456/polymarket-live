// English message constants to avoid encoding issues
export const MESSAGES = {
  STARTUP: {
    STARTING_BOT: '🚀 Starting Polymarket Trading Bot',
    SIMULATION_MODE: '[SIMULATION]',
    LIVE_MODE: '[LIVE TRADING]',
    INIT_UI: '📊 Initializing terminal interface...',
    INIT_SIM: '🎮 Initializing simulation environment...',
    INIT_API: '🔌 Connecting to Polymarket API...',
    INIT_WS: '📡 Connecting to WebSocket...',
    INIT_COMPONENTS: '⚙️ Initializing trading components...',
    SYSTEM_STARTING: 'System starting...',
    SIM_API_CONNECTED: 'Simulation API connected',
    SIM_BALANCE: 'Simulation balance',
    USING_REAL_DATA: 'Using real market data for simulation',
    USING_SIM_DATA: 'Using simulated market data',
    STRATEGY_STARTING: '🎯 Starting trading strategy...',
    BOT_READY: 'Trading bot is ready!'
  },
  
  TRADING: {
    LEG1_TRIGGERED: 'Leg 1 triggered',
    LEG2_TRIGGERED: 'Leg 2 triggered', 
    CYCLE_COMPLETE: 'Cycle complete!',
    CYCLE_FAILED: 'Cycle failed',
    ORDER_FILLED: 'Order filled',
    ORDER_CANCELLED: 'Order cancelled',
    TRADE_EXECUTED: 'Trade executed',
    POSITION_OPENED: 'Position opened',
    POSITION_CLOSED: 'Position closed'
  },
  
  CONNECTION: {
    WS_CONNECTED: 'WebSocket connected',
    WS_DISCONNECTED: 'WebSocket disconnected',
    WS_ERROR: 'WebSocket error',
    WS_RECONNECTING: 'WebSocket reconnecting...',
    API_CONNECTED: 'API connected',
    API_ERROR: 'API error'
  },
  
  ERRORS: {
    CONFIG_FAILED: 'Configuration validation failed',
    STARTUP_FAILED: 'Startup failed',
    TRADE_FAILED: 'Trade execution failed',
    CONNECTION_FAILED: 'Connection failed',
    INSUFFICIENT_BALANCE: 'Insufficient balance'
  },
  
  STATUS: {
    IDLE: 'IDLE',
    OBSERVING: 'OBSERVING', 
    LEG1_TRIGGERED: 'LEG1_TRIGGERED',
    LEG2_WAITING: 'LEG2_WAITING',
    LEG2_TRIGGERED: 'LEG2_TRIGGERED',
    CYCLE_COMPLETE: 'CYCLE_COMPLETE',
    FAILED: 'FAILED'
  }
};

// Market data labels
export const MARKET_LABELS = {
  UP: 'UP',
  DOWN: 'DOWN', 
  PRICE: 'Price',
  BID: 'BID',
  ASK: 'ASK',
  SPREAD: 'Spread',
  CHANGE: 'Change',
  VOLUME: 'Volume',
  TIMESTAMP: 'Time'
};

// UI labels
export const UI_LABELS = {
  MARKET_DATA: 'Market Data',
  STRATEGY_STATUS: 'Strategy Status',
  ACTIVE_ORDERS: 'Active Orders',
  LOGS: 'Logs',
  BALANCE: 'Balance',
  POSITIONS: 'Positions',
  TOTAL_COST: 'Total Cost',
  EXPECTED_PROFIT: 'Expected Profit',
  TIME_REMAINING: 'Time Remaining',
  ROUND: 'Round'
};