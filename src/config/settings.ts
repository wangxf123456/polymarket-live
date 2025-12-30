import * as config from 'config';
import { config as dotenvConfig } from 'dotenv';
import { AppConfig } from './types';

dotenvConfig();

export const appConfig: AppConfig = {
  api: {
    apiUrl: process.env.POLYMARKET_API_URL || 'https://clob.polymarket.com',
    wsUrl: process.env.POLYMARKET_WS_URL || 'wss://ws-subscriptions-clob.polymarket.com/ws/market',
    privateKey: process.env.PRIVATE_KEY || '',
    chainId: parseInt(process.env.CHAIN_ID || '137'),
    rpcUrl: process.env.RPC_URL || 'https://polygon-rpc.com'
  },
  trading: {
    windowMin: parseInt(process.env.WINDOW_MIN || '15'),
    movePct: parseFloat(process.env.MOVE_PCT || '0.15'),
    sumTarget: parseFloat(process.env.SUM_TARGET || '0.95'),
    maxPositionSize: parseInt(process.env.MAX_POSITION_SIZE || '100')
  },
  market: {
    // Market configuration is now auto-discovered
    // Legacy env vars are ignored in favor of dynamic discovery
  },
  simulation: {
    enabled: process.env.SIMULATION_MODE === 'true',
    useRealMarketData: process.env.USE_REAL_MARKET_DATA === 'true',
    initialBalance: parseInt(process.env.INITIAL_BALANCE || '1000')
  },
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file: process.env.LOG_FILE || './logs/trading.log'
  },
  nodeEnv: process.env.NODE_ENV || 'development',
  debug: process.env.DEBUG === 'true'
};

export const validateConfig = (): boolean => {
  const errors: string[] = [];
  
  // Skip key verification in simulation mode
  if (!appConfig.simulation.enabled) {
    if (!appConfig.api.privateKey || appConfig.api.privateKey.includes('your_ethereum_private_key_here')) {
      errors.push('PRIVATE_KEY is required for real trading mode');
    }
    
    if (!appConfig.market.marketId || appConfig.market.marketId.includes('your_btc_15min_market_id')) {
      errors.push('BTC_MARKET_ID is required for real trading mode');
    }
  }
  
  if (appConfig.trading.movePct <= 0 || appConfig.trading.movePct >= 1) {
    errors.push('MOVE_PCT must be between 0 and 1');
  }
  
  if (appConfig.trading.sumTarget <= 0 || appConfig.trading.sumTarget >= 1) {
    errors.push('SUM_TARGET must be between 0 and 1');
  }
  
  if (appConfig.simulation.enabled && appConfig.simulation.initialBalance <= 0) {
    errors.push('INITIAL_BALANCE must be greater than 0 for simulation mode');
  }
  
  if (errors.length > 0) {
    console.error('Configuration validation failed:');
    errors.forEach(error => console.error(`  - ${error}`));
    return false;
  }
  
  return true;
};