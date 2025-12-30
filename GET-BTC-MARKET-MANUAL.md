# Manual BTC Market Data Extraction

Since the market exists at:
https://polymarket.com/event/btc-updown-15m-1767095100?tid=1767095723267

But my automated tools can't extract it properly, here's how to get the data manually:

## 🛠️ Step-by-Step Instructions

### 1. Open Browser Developer Tools
1. Go to https://polymarket.com/event/btc-updown-15m-1767095100?tid=1767095723267
2. Press `F12` or right-click → "Inspect"
3. Go to the **Network** tab
4. Refresh the page

### 2. Find Market Data API Call
Look for API requests containing market data. Common patterns:
- `/markets?event_id=1767095100`
- `/events/1767095100`
- Any request with JSON response containing token addresses

### 3. Extract Required Information
From the API response, find:

```json
{
  "condition_id": "0x...",
  "tokens": [
    {
      "outcome": "UP" / "YES" / "Higher",
      "token_id": "0x..."
    },
    {
      "outcome": "DOWN" / "NO" / "Lower", 
      "token_id": "0x..."
    }
  ]
}
```

### 4. Alternative: Console Method
1. Open **Console** tab in dev tools
2. Run this code to find the market data:
```javascript
// Look for market data in page variables
console.log(window.__NEXT_DATA__);
console.log(window.polymarket);

// Or search for specific patterns
document.body.innerHTML.match(/condition_?id["\s:]*([0x0-9]+)/gi);
document.body.innerHTML.match(/token_?id["\s:]*([0x0-9]+)/gi);
```

## ⚙️ Once You Have The Data

Update your `.env` file:
```env
# BTC UP/DOWN 15m Market
BTC_MARKET_ID=0x...condition_id...
UP_TOKEN_ADDRESS=0x...up_token...
DOWN_TOKEN_ADDRESS=0x...down_token...

# Enable Real Trading
SIMULATION_MODE=false
USE_REAL_MARKET_DATA=true

# Your Wallet
PRIVATE_KEY=your_ethereum_private_key_here
```

## 🚀 Test Configuration

After updating `.env`:
```bash
npm run dev
```

You should see:
- "Starting Polymarket Trading Bot [LIVE]"
- Real market data for BTC UP/DOWN
- WebSocket connections to the actual market

## ⚠️ Important Notes

1. **Verify Market is Active** - Check that the market is still accepting orders
2. **Check End Time** - Make sure the market hasn't expired
3. **Confirm Token Addresses** - Wrong addresses will cause transaction failures
4. **Test with Small Amount** - Set `MAX_POSITION_SIZE=10` for initial testing

## 🆘 If You Get Stuck

Paste the market data you find here and I'll help configure it properly!