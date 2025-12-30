# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview
This is a high-frequency trading bot for Polymarket's "BTC 15-minute UP/DOWN" prediction markets, implementing a Two-Leg Cycle arbitrage strategy.

## Technology Stack
- **Runtime**: Node.js with TypeScript
- **API Client**: Custom Polymarket CLOB API client with EIP-712 signatures
- **WebSocket**: Real-time market data streaming
- **UI**: Terminal interface using blessed library
- **Architecture**: Event-driven modular design

## Core Strategy: Two-Leg Cycle
1. **Leg 1 (Crash Detection)**: Monitor for 15%+ price drops in 3-second windows
2. **Leg 2 (Arbitrage Lock)**: Execute hedge when total cost < $0.95 to lock profit
3. **State Management**: Finite state machine managing cycle transitions

## Development Commands
```bash
# Install dependencies
npm install

# Development with hot reload
npm run dev

# Build for production
npm run build

# Run production build
npm start

# Lint code
npm run lint

# Run tests
npm test
```

## Environment Setup
1. Copy `.env.example` to `.env`
2. Configure required variables:
   - `PRIVATE_KEY`: Ethereum wallet private key
   - `BTC_MARKET_ID`: Target market identifier
   - `POLYMARKET_API_URL`: CLOB API endpoint
   - `POLYMARKET_WS_URL`: WebSocket endpoint

## Architecture Overview

### Core Modules
- **`src/api/`**: Polymarket CLOB API client with EIP-712 signing
- **`src/websocket/`**: Real-time WebSocket data stream management
- **`src/strategy/`**: Two-leg cycle strategy implementation
  - `stateMachine.ts`: Core FSM managing trading states
  - `priceMonitor.ts`: Price change detection and trigger logic
- **`src/trading/`**: Order execution and portfolio management
- **`src/ui/`**: Terminal dashboard with real-time updates
- **`src/config/`**: Configuration management and validation

### Key Components
- **TwoLegStateMachine**: Manages IDLE → OBSERVING → LEG1_TRIGGERED → LEG2_WAITING → CYCLE_COMPLETE flow
- **PriceMonitor**: Detects 15%+ drops in 3-second windows using rolling price history
- **TradingExecutor**: Handles order placement, monitoring, and position tracking
- **TradingDashboard**: Terminal UI showing market data, strategy state, and logs

### State Flow
```
IDLE → OBSERVING (15min window) → LEG1_TRIGGERED → LEG2_WAITING → CYCLE_COMPLETE
  ↑                                    ↓                ↓              ↓
  ←──────────── FAILED ←───────────────┴────────────────┴──────────────┘
```

## Safety Features
- Emergency stop functionality (cancels all orders)
- Configuration validation on startup
- Comprehensive error handling and logging
- Risk management with position size limits
- Graceful shutdown on system signals

## Risk Parameters
- `MOVE_PCT`: Trigger threshold (default 0.15 = 15%)
- `SUM_TARGET`: Total cost target (default 0.95 = $0.95)
- `WINDOW_MIN`: Observation window (default 15 minutes)
- `MAX_POSITION_SIZE`: Maximum USD position size

## Monitoring
The terminal UI provides real-time visibility into:
- Current market prices and spreads for UP/DOWN tokens
- Strategy state and cycle progress
- Active orders and execution status
- System logs and error messages

## Security Notes
- Private keys are loaded from environment variables only
- API authentication uses EIP-712 signed messages
- No sensitive data is logged or committed to repository