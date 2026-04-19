#!/usr/bin/env python3
"""
市场数据获取脚本 - 多源降级
优先级: 1) NASDAQ 2) Yahoo Finance
"""
import sys
import json
import os

# 优先使用NASDAQ (无需认证，限流宽松)
HAS_NASDAQ = True
HAS_YF = True

try:
    import yfinance as yf
except ImportError:
    HAS_YF = False

def get_quote_nasdaq(symbol):
    """NASDAQ API - 主数据源（实时报价 + 历史K线）"""
    try:
        url = f"https://api.nasdaq.com/api/quote/{symbol}/info?assetclass=stocks"
        headers = {"Accept": "application/json", "User-Agent": "Mozilla/5.0"}
        import urllib.request
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read())
        
        pd = data.get('data', {}).get('primaryData', {})
        price_str = pd.get('lastSalePrice', '$0').replace('$', '').replace(',', '')
        change_str = pd.get('netChange', '0').replace('+', '')
        pct_str = pd.get('percentageChange', '0').replace('%', '').replace('+', '')
        
        price = float(price_str)
        change = float(change_str)
        pct = float(pct_str)
        
        return {
            "success": True,
            "source": "nasdaq",
            "data": {
                "symbol": symbol,
                "last_done": price,
                "prev_close": price - change,
                "open": price,  # NASDAQ info doesn't have pre-open
                "high": price,
                "low": price,
                "volume": 0,
                "turnover": 0,
                "change": change,
                "change_pct": pct,
            }
        }
    except Exception as e:
        return {"success": False, "error": f"NASDAQ: {str(e)[:60]}"}

def get_candlesticks_nasdaq(symbol, period="day", count=30):
    """NASDAQ 历史K线"""
    try:
        url = f"https://api.nasdaq.com/api/quote/{symbol}/historical?assetclass=stocks&limit={count}&todate=2026-04-19&fromdate=2025-01-01"
        headers = {"Accept": "application/json", "User-Agent": "Mozilla/5.0"}
        import urllib.request
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read())
        
        rows = data.get('data', {}).get('tradesTable', {}).get('rows', [])
        if not rows:
            return {"success": False, "error": "No rows"}
        
        candles = []
        for row in rows[:count]:
            try:
                candles.append({
                    "timestamp": 0,
                    "open": float(row.get('open', '0').replace('$', '').replace(',', '')),
                    "high": float(row.get('high', '0').replace('$', '').replace(',', '')),
                    "low": float(row.get('low', '0').replace('$', '').replace(',', '')),
                    "close": float(row.get('close', '0').replace('$', '').replace(',', '')),
                    "volume": int(row.get('volume', '0').replace(',', '')),
                    "turnover": 0,
                })
            except:
                pass
        
        return {"success": True, "data": candles}
    except Exception as e:
        return {"success": False, "error": f"NASDAQ K线: {str(e)[:60]}"}

def get_quote_yf(symbol):
    """Yahoo Finance - 备用数据源"""
    if not HAS_YF:
        return {"success": False, "error": "yfinance not available"}
    try:
        ticker = yf.Ticker(symbol)
        info = ticker.fast_info
        hist = ticker.history(period="2d", auto_adjust=True)
        
        if hist.empty:
            return {"success": False, "error": "No data"}
        
        last = hist.iloc[-1]
        prev = hist.iloc[-2] if len(hist) > 1 else last
        price = float(last["Close"])
        prev_close = float(prev["Close"])
        
        return {
            "success": True,
            "source": "yfinance",
            "data": {
                "symbol": symbol,
                "last_done": price,
                "prev_close": prev_close,
                "open": float(last["Open"]),
                "high": float(last["High"]),
                "low": float(last["Low"]),
                "volume": int(last["Volume"]),
                "turnover": price * int(last["Volume"]),
            }
        }
    except Exception as e:
        return {"success": False, "error": f"yfinance: {str(e)[:60]}"}

def get_candlesticks_yf(symbol, period="day", count=30):
    """Yahoo Finance 历史K线"""
    if not HAS_YF:
        return {"success": False, "error": "yfinance not available"}
    try:
        ticker = yf.Ticker(symbol)
        hist = ticker.history(period=f"{count}d", auto_adjust=True)
        
        if hist.empty:
            return {"success": False, "error": "No data"}
        
        candles = []
        for idx, row in hist.iterrows():
            candles.append({
                "timestamp": int(idx.timestamp() * 1000),
                "open": round(float(row["Open"]), 2),
                "high": round(float(row["High"]), 2),
                "low": round(float(row["Low"]), 2),
                "close": round(float(row["Close"]), 2),
                "volume": int(row["Volume"]),
                "turnover": round(float(row["Close"]) * int(row["Volume"]), 2),
            })
        
        return {"success": True, "data": candles[-count:]}
    except Exception as e:
        return {"success": False, "error": f"yfinance K线: {str(e)[:60]}"}

# === 主入口 ===
if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "quote"
    args = sys.argv[2:]
    
    if cmd == "quote" and len(args) > 0:
        # 先试 NASDAQ
        result = get_quote_nasdaq(args[0])
        if not result["success"]:
            # 降级到 Yahoo Finance
            result = get_quote_yf(args[0])
    
    elif cmd == "quotes" and len(args) > 0:
        results = []
        for sym in args[0].split(","):
            r = get_quote_nasdaq(sym)
            if not r["success"]:
                r = get_quote_yf(sym)
            if r["success"]:
                results.append(r["data"])
        result = {"success": True, "data": results}
    
    elif cmd == "candlesticks" and len(args) > 0:
        symbol = args[0]
        period = args[1] if len(args) > 1 else "day"
        count = int(args[2]) if len(args) > 2 else 30
        # 先试 NASDAQ K线
        result = get_candlesticks_nasdaq(symbol, period, count)
        if not result["success"]:
            # 降级到 Yahoo Finance K线
            result = get_candlesticks_yf(symbol, period, count)
    
    else:
        result = {"success": False, "error": "Usage: quote.py quote SYMBOL | quotes SYM1,SYM2 | candlesticks SYMBOL [period] [count]"}
    
    print(json.dumps(result, ensure_ascii=False))
