"use strict";
/**
 * LongBridge SDK 封装
 * 注意：v4 API 有变化，使用 REST API 封装
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LongBridgeClient = void 0;
exports.createLongBridgeClient = createLongBridgeClient;
const https_1 = __importDefault(require("https"));
const http_1 = __importDefault(require("http"));
/**
 * HTTP 请求封装
 */
function httpRequest(url, options = {}) {
    return new Promise((resolve, reject) => {
        const client = url.startsWith('https') ? https_1.default : http_1.default;
        const req = client.request(url, options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve(JSON.parse(data));
                }
                catch {
                    resolve(data);
                }
            });
        });
        req.on('error', reject);
        if (options.body)
            req.write(options.body);
        req.end();
    });
}
class LongBridgeClient {
    config;
    connected = false;
    // 模拟数据
    simPositions = [
        { symbol: 'NVDA', name: 'NVIDIA Corp', quantity: 100, avgCost: 800, currentPrice: 850, marketValue: 85000, floatPnl: 5000 },
        { symbol: 'AAPL', name: 'Apple Inc', quantity: 200, avgCost: 150, currentPrice: 170, marketValue: 34000, floatPnl: 4000 },
        { symbol: 'MSFT', name: 'Microsoft', quantity: 50, avgCost: 350, currentPrice: 380, marketValue: 19000, floatPnl: 1500 },
    ];
    constructor(config) {
        this.config = config;
    }
    async connect() {
        // 模拟连接
        this.connected = true;
        console.log('LongBridge client connected (simulated)');
    }
    async disconnect() {
        this.connected = false;
    }
    async getAccount() {
        return {
            accountNo: 'SIM001',
            balance: 100000,
            available: 100000,
            currency: 'USD',
            marketValue: 138000,
        };
    }
    async getPositions() {
        // 更新当前价格（模拟波动）
        return this.simPositions.map(p => ({
            ...p,
            currentPrice: p.currentPrice * (0.95 + Math.random() * 0.1),
            marketValue: p.quantity * p.currentPrice,
            floatPnl: (p.currentPrice - p.avgCost) * p.quantity,
        }));
    }
    async getQuote(symbol) {
        const mockQuotes = {
            'NVDA': { symbol: 'NVDA', name: 'NVIDIA Corp', price: 850, change: 25, changePercent: 3.0, open: 820, high: 860, low: 815, volume: 45000000, amount: 38000000000, timestamp: Date.now() },
            'AAPL': { symbol: 'AAPL', name: 'Apple Inc', price: 170, change: -2, changePercent: -1.2, open: 172, high: 175, low: 168, volume: 52000000, amount: 8800000000, timestamp: Date.now() },
            'MSFT': { symbol: 'MSFT', name: 'Microsoft', price: 380, change: 5, changePercent: 1.3, open: 375, high: 385, low: 374, volume: 22000000, amount: 8300000000, timestamp: Date.now() },
            'GOOGL': { symbol: 'GOOGL', name: 'Alphabet', price: 140, change: 3, changePercent: 2.2, open: 137, high: 142, low: 136, volume: 18000000, amount: 2500000000, timestamp: Date.now() },
            'TSLA': { symbol: 'TSLA', name: 'Tesla Inc', price: 245, change: -8, changePercent: -3.2, open: 253, high: 255, low: 240, volume: 95000000, amount: 23000000000, timestamp: Date.now() },
        };
        return mockQuotes[symbol] || null;
    }
    async getQuotes(symbols) {
        const quotes = [];
        for (const sym of symbols) {
            const q = await this.getQuote(sym);
            if (q)
                quotes.push(q);
        }
        return quotes;
    }
    async submitOrder(order) {
        const orderId = `ORD${Date.now()}`;
        console.log('Submit order:', order);
        return {
            orderId,
            status: 'filled',
            message: '订单提交成功（模拟）',
        };
    }
    async cancelOrder(orderId) {
        console.log('Cancel order:', orderId);
        return true;
    }
    async getOrders() {
        return [];
    }
}
exports.LongBridgeClient = LongBridgeClient;
function createLongBridgeClient(config) {
    return new LongBridgeClient(config);
}
//# sourceMappingURL=client.js.map