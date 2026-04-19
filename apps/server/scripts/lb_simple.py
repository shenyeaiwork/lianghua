#!/usr/bin/env python3
"""LongBridge CLI 行情接口"""
import os
import sys
import json
import subprocess

# 使用完整路径
LONGBRIDGE_CLI = '/usr/local/bin/longbridge'

def get_quote(symbol):
    try:
        result = subprocess.run(
            [LONGBRIDGE_CLI, 'quote', '--format', 'json', symbol],
            capture_output=True, text=True, timeout=30,
            cwd='/root'
        )
        if result.returncode != 0:
            return {'success': False, 'error': result.stderr}
        
        data = json.loads(result.stdout)
        if isinstance(data, list) and len(data) > 0:
            item = data[0]
            return {
                'success': True,
                'symbol': item.get('symbol'),
                'last_done': float(item.get('last', 0) or 0),
                'prev_close': float(item.get('prev_close', 0) or 0),
                'open': float(item.get('open', 0) or 0),
                'high': float(item.get('high', 0) or 0),
                'low': float(item.get('low', 0) or 0),
            }
        return {'success': False, 'error': 'No data'}
    except Exception as e:
        return {'success': False, 'error': str(e)}

def get_positions():
    """获取持仓"""
    try:
        result = subprocess.run(
            [LONGBRIDGE_CLI, 'positions', '--format', 'json'],
            capture_output=True, text=True, timeout=30,
            cwd='/root'
        )
        if result.returncode != 0:
            return {'success': False, 'error': result.stderr}
        
        data = json.loads(result.stdout)
        if isinstance(data, list):
            positions = []
            for item in data:
                positions.append({
                    'symbol': item.get('symbol', ''),
                    'quantity': item.get('quantity', 0),
                    'average_cost': float(item.get('cost_price', 0) or 0),
                    'current_price': float(item.get('last_price', 0) or 0),
                    'market_value': float(item.get('market_value', 0) or 0),
                    'unrealized_pnl': float(item.get('profit', 0) or 0),
                })
            return {'success': True, 'data': positions}
        return {'success': True, 'data': []}
    except Exception as e:
        return {'success': False, 'error': str(e)}

def get_account():
    """获取账户信息"""
    try:
        result = subprocess.run(
            [LONGBRIDGE_CLI, 'assets', '--format', 'json'],
            capture_output=True, text=True, timeout=30,
            cwd='/root'
        )
        if result.returncode != 0:
            return {'success': False, 'error': result.stderr}
        
        data = json.loads(result.stdout)
        return {'success': True, 'data': data}
    except Exception as e:
        return {'success': False, 'error': str(e)}

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'quote'
    
    if cmd == 'quote':
        symbol = sys.argv[2] if len(sys.argv) > 2 else 'AAPL'
        result = get_quote(symbol)
        print(json.dumps(result, ensure_ascii=False))
    elif cmd == 'positions':
        result = get_positions()
        print(json.dumps(result, ensure_ascii=False))
    elif cmd == 'account':
        result = get_account()
        print(json.dumps(result, ensure_ascii=False))
    else:
        print(json.dumps({'success': False, 'error': f'Unknown command: {cmd}'}))
