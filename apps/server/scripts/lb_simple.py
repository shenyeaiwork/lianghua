#!/usr/bin/env python3
"""
LongBridge 数据获取 - 使用 CLI (自带token管理，自动刷新)
修复: 完整提取 volume/turnover + 支持K线
"""
import sys
import json
import os
import subprocess
import datetime

LB_CLI = '/usr/local/bin/longbridge'

def get_quote(symbol):
    """获取单个股票行情"""
    lb_sym = symbol if '.' in symbol else f"{symbol}.US"
    try:
        result = subprocess.run(
            [LB_CLI, 'quote', '--format', 'json', lb_sym],
            capture_output=True, text=True, timeout=30,
            cwd=os.path.expanduser("~")
        )
        if result.returncode != 0:
            return {'success': False, 'error': result.stderr or 'CLI error'}
        
        data = json.loads(result.stdout)
        if isinstance(data, list) and len(data) > 0:
            item = data[0]
            return {
                'success': True,
                'source': 'longbridge-cli',
                'symbol': item.get('symbol'),
                'last_done': float(item.get('last', 0) or 0),
                'prev_close': float(item.get('prev_close', 0) or 0),
                'open': float(item.get('open', 0) or 0),
                'high': float(item.get('high', 0) or 0),
                'low': float(item.get('low', 0) or 0),
                'volume': int(item.get('volume', 0) or 0),
                'turnover': float(item.get('turnover', 0) or 0),
            }
        return {'success': False, 'error': 'No data'}
    except Exception as e:
        return {'success': False, 'error': str(e)}

def get_positions():
    """获取持仓"""
    try:
        result = subprocess.run(
            [LB_CLI, 'positions', '--format', 'json'],
            capture_output=True, text=True, timeout=30,
            cwd=os.path.expanduser("~")
        )
        if result.returncode != 0:
            return {'success': False, 'error': result.stderr}
        
        data = json.loads(result.stdout)
        if isinstance(data, list):
            positions = [{
                'symbol': item.get('symbol', ''),
                'quantity': item.get('quantity', 0),
                'average_cost': float(item.get('cost_price', 0) or 0),
                'current_price': float(item.get('last_price', 0) or 0),
                'market_value': float(item.get('market_value', 0) or 0),
                'unrealized_pnl': float(item.get('profit', 0) or 0),
            } for item in data]
            return {'success': True, 'data': positions}
        return {'success': True, 'data': []}
    except Exception as e:
        return {'success': False, 'error': str(e)}

def get_account():
    """获取账户信息"""
    try:
        result = subprocess.run(
            [LB_CLI, 'assets', '--format', 'json'],
            capture_output=True, text=True, timeout=30,
            cwd=os.path.expanduser("~")
        )
        if result.returncode != 0:
            return {'success': False, 'error': result.stderr}
        
        data = json.loads(result.stdout)
        return {'success': True, 'data': data}
    except Exception as e:
        return {'success': False, 'error': str(e)}

def get_candlesticks(symbol, period='day', count=30):
    """获取K线历史数据 - 使用 CLI kline 命令"""
    lb_sym = symbol if '.' in symbol else f"{symbol}.US"
    
    # period 映射: CLI 格式
    period_map = {
        '1m': '1m', '5m': '5m', '15m': '15m', '30m': '30m',
        '60m': '1h', 'day': 'day', 'week': 'week', 'month': 'month'
    }
    lb_period = period_map.get(period, 'day')
    
    try:
        result = subprocess.run(
            [LB_CLI, 'kline', lb_sym, '--period', lb_period, '--count', str(count), '--format', 'json'],
            capture_output=True, text=True, timeout=30,
            cwd=os.path.expanduser("~")
        )
        if result.returncode != 0:
            return {'success': False, 'error': result.stderr or 'CLI error'}
        
        data = json.loads(result.stdout)
        if isinstance(data, list):
            candles = []
            for row in data:
                time_str = row.get('time', '')
                ts = 0
                if time_str:
                    try:
                        dt = datetime.datetime.strptime(time_str, '%Y-%m-%d %H:%M:%S')
                        ts = int(dt.timestamp() * 1000)
                    except:
                        ts = 0
                
                candles.append({
                    'timestamp': ts,
                    'open': float(row.get('open', 0) or 0),
                    'high': float(row.get('high', 0) or 0),
                    'low': float(row.get('low', 0) or 0),
                    'close': float(row.get('close', 0) or 0),
                    'volume': int(row.get('volume', 0) or 0),
                    'turnover': float(row.get('turnover', 0) or 0),
                })
            
            return {'success': True, 'source': 'longbridge-cli-kline', 'data': candles[-count:]}
        return {'success': False, 'error': 'Invalid data format'}
    except Exception as e:
        return {'success': False, 'error': str(e)}

# === 主入口 ===
if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'quote'
    args = sys.argv[2:]
    
    if cmd == 'quote' and len(args) > 0:
        result = get_quote(args[0])
    elif cmd == 'quotes' and len(args) > 0:
        results = []
        for sym in args[0].split(','):
            r = get_quote(sym)
            if r.get('success'):
                results.append(r)
        result = {'success': True, 'data': results}
    elif cmd == 'positions':
        result = get_positions()
    elif cmd == 'account':
        result = get_account()
    elif cmd == 'candlesticks' and len(args) > 0:
        symbol = args[0]
        period = args[1] if len(args) > 1 else 'day'
        count = int(args[2]) if len(args) > 2 else 30
        result = get_candlesticks(symbol, period, count)
    else:
        result = {'success': False, 'error': f'Usage: {sys.argv[0]} quote SYMBOL | candlesticks SYMBOL [period] [count]'}
    
    print(json.dumps(result, ensure_ascii=False))
