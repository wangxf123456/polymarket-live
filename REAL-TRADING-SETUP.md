# 真实交易配置指南

## 🚨 风险警告
**真实交易涉及资金损失风险！请先充分测试和理解策略。**

## 📋 需要的信息

### 1. 以太坊钱包
- **私钥**: 你的以太坊钱包私钥 
- **USDC余额**: 用于交易的USDC（在Polygon网络）
- **MATIC**: 少量MATIC作为gas费

### 2. BTC市场信息
需要从Polymarket获取当前活跃的BTC预测市场：

**获取步骤：**
1. 访问 https://polymarket.com/
2. 搜索 "BTC" 找到活跃的短期预测市场
3. 打开浏览器开发者工具(F12) → Network标签
4. 刷新页面，查找包含市场数据的请求
5. 获取以下信息：
   - 市场ID (conditionId)
   - UP token地址
   - DOWN token地址

## ⚙️ 配置步骤

编辑 `.env` 文件：

```env
# 1. 填入你的私钥
PRIVATE_KEY=0x你的完整私钥

# 2. 填入从Polymarket获取的市场信息  
BTC_MARKET_ID=0x市场ID
UP_TOKEN_ADDRESS=0xUP代币地址
DOWN_TOKEN_ADDRESS=0xDOWN代币地址

# 3. 启用真实交易
SIMULATION_MODE=false
USE_REAL_MARKET_DATA=true

# 4. 风险控制（建议小额开始）
MAX_POSITION_SIZE=50
```

## 🚀 启动真实交易

```bash
npm run dev
```

确认终端显示：
- "Starting Polymarket Trading Bot [LIVE]" 
- 真实市场数据更新
- WebSocket连接成功

## 🛡️ 安全建议

1. **小额测试**: 先用$50-100测试
2. **监控运行**: 密切观察策略执行
3. **紧急停止**: 随时可按 Ctrl+C 停止
4. **备份私钥**: 安全保存私钥备份

## ❓ 故障排除

- **API连接失败**: 检查网络和私钥格式
- **余额不足**: 确认USDC和MATIC余额
- **市场不存在**: 重新获取活跃市场信息
- **交易失败**: 检查token地址和市场状态