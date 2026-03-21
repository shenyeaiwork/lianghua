/**
 * LongBridge SDK 封装
 * 注意：v4 API 有变化，使用 REST API 封装
 */
export interface LongBridgeConfig {
    appKey: string;
    appSecret: string;
    accessToken?: string;
}
export interface Quote {
    symbol: string;
    name: string;
    price: number;
    change: number;
    changePercent: number;
    open: number;
    high: number;
    low: number;
    volume: number;
    amount: number;
    timestamp: number;
}
export interface AccountInfo {
    accountNo: string;
    balance: number;
    available: number;
    currency: string;
    marketValue: number;
}
export interface PositionInfo {
    symbol: string;
    name: string;
    quantity: number;
    avgCost: number;
    currentPrice: number;
    marketValue: number;
    floatPnl: number;
}
export interface OrderRequest {
    symbol: string;
    direction: 'buy' | 'sell';
    type: 'market' | 'limit';
    price?: number;
    quantity: number;
}
export interface OrderResult {
    orderId: string;
    status: string;
    message?: string;
}
export declare class LongBridgeClient {
    private config;
    private connected;
    private simPositions;
    constructor(config: LongBridgeConfig);
    connect(): Promise<void>;
    disconnect(): Promise<void>;
    getAccount(): Promise<AccountInfo>;
    getPositions(): Promise<PositionInfo[]>;
    getQuote(symbol: string): Promise<Quote | null>;
    getQuotes(symbols: string[]): Promise<Quote[]>;
    submitOrder(order: OrderRequest): Promise<OrderResult>;
    cancelOrder(orderId: string): Promise<boolean>;
    getOrders(): Promise<any[]>;
}
export declare function createLongBridgeClient(config: LongBridgeConfig): LongBridgeClient;
//# sourceMappingURL=client.d.ts.map