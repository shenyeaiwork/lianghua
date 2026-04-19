#!/usr/bin/env node
/**
 * LongBridge SDK 子进程包装器
 * 通过 stdin/stdout 与主进程通信
 */
const { Config, QuoteContext, TradeContext } = require('longbridge');

let quoteCtx = null;
let tradeCtx = null;

// 处理命令
process.stdin.on('data', async (chunk) => {
  const lines = chunk.toString().trim().split('\n');
  
  for (const line of lines) {
    if (!line) continue;
    
    try {
      const cmd = JSON.parse(line);
      const { id, action, params } = cmd;
      
      let result;
      let error = null;
      
      try {
        switch (action) {
          case 'connect': {
            const { appKey, appSecret, accessToken } = params;
            const config = new Config({ appKey, appSecret, accessToken });
            quoteCtx = await QuoteContext.new(config);
            tradeCtx = await TradeContext.new(config);
            result = { success: true };
            break;
          }
          
          case 'quote': {
            if (!quoteCtx) throw new Error('Not connected');
            const symbols = Array.isArray(params) ? params : [params];
            const quotes = await quoteCtx.quote(symbols);
            result = quotes.map(q => ({
              symbol: q.symbol,
              lastDone: q.last_done?.toString(),
              prevClose: q.prev_close?.toString(),
              open: q.open?.toString(),
              high: q.high?.toString(),
              low: q.low?.toString(),
              volume: q.volume?.toString(),
              turnover: q.turnover?.toString(),
              timestamp: q.timestamp?.getTime()
            }));
            break;
          }
          
          case 'account': {
            if (!tradeCtx) throw new Error('Not connected');
            const balances = await tradeCtx.accountBalance();
            result = balances.map(b => ({
              currency: b.currency,
              totalCash: b.total_cash?.toString(),
              availableCash: b.available_cash?.toString(),
              buyPower: b.buy_power?.toString()
            }));
            break;
          }
          
          case 'positions': {
            if (!tradeCtx) throw new Error('Not connected');
            const positions = await tradeCtx.stockPositions();
            result = (positions.channels || []).map(p => ({
              symbol: p.symbol,
              quantity: p.quantity,
              averageCost: p.average_cost?.toString(),
              currentPrice: p.current_price?.toString(),
              marketValue: p.market_value?.toString(),
              unrealizedPnL: p.unrealized_pnL?.toString()
            }));
            break;
          }
          
          default:
            throw new Error(`Unknown action: ${action}`);
        }
      } catch (e) {
        error = e.message;
        result = null;
      }
      
      const response = JSON.stringify({ id, result, error });
      process.stdout.write(response + '\n');
      
    } catch (e) {
      console.error('Parse error:', e.message);
    }
  }
});

process.stdin.resume();
