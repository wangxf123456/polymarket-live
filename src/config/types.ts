export interface TradingConfig {
  windowMin: number;      // Observation window time (minutes)
  movePct: number;        // Trigger threshold percentage
  sumTarget: number;      // Total cost target
  maxPositionSize: number; // Maximum position size
}

export interface MarketConfig {
  marketId?: string;       // Market ID (optional - auto-discovered)
  upTokenAddress?: string; // UP token contract address (optional - auto-discovered)
  downTokenAddress?: string; // DOWN token contract address (optional - auto-discovered)
}

export interface SimulationConfig {
  enabled: boolean;       // Whether to enable simulation mode
  useRealMarketData: boolean; // Whether to use real market data
  initialBalance: number; // Initial simulation funds
}

export interface ApiConfig {
  apiUrl: string;         // CLOB API URL
  wsUrl: string;          // WebSocket URL
  privateKey: string;     // Private key
  chainId: number;        // Chain ID
  rpcUrl: string;         // RPC URL
}

export interface AppConfig {
  api: ApiConfig;
  trading: TradingConfig;
  market: MarketConfig;
  simulation: SimulationConfig;
  logging: {
    level: string;
    file: string;
  };
  nodeEnv: string;
  debug: boolean;
}