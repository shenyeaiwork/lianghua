/**
 * 市场时间工具 - 美股/港股交易时间检查
 * 支持：regular trading / pre-market / after-hours / holidays
 */

export interface MarketConfig {
  name: string;
  symbol: string; // e.g., "US", "HK"
  timezone: string; // IANA timezone
  regularHours: { open: string; close: string }; // "HH:mm" in market local time
  preMarketHours?: { open: string; close: string };
  afterHours?: { open: string; close: string };
}

// 美股标准时间（美东时间 ET）
const US_MARKET: MarketConfig = {
  name: 'US Stock Market (NYSE/NASDAQ)',
  symbol: 'US',
  timezone: 'America/New_York',
  regularHours: { open: '09:30', close: '16:00' },
  preMarketHours: { open: '04:00', close: '09:30' },
  afterHours: { open: '16:00', close: '20:00' },
};

// 港股标准时间（香港时间 HKT = UTC+8，无夏令时）
const HK_MARKET: MarketConfig = {
  name: 'HK Stock Market (HKEX)',
  symbol: 'HK',
  timezone: 'Asia/Hong_Kong',
  regularHours: { open: '09:30', close: '12:00' },
  // 午休 12:00-13:00，下午 13:00-16:00
  // 这里把港股分成两个时段
};

/**
 * 解析 "HH:mm" 字符串为分钟数（从午夜开始）
 */
function parseTimeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/**
 * 检查某日期是否是美股节假日（基于固定规则 + 动态查芬诺德 API）
 */
async function isUSHoliday(date: Date): Promise<boolean> {
  const year = date.getFullYear();

  // 美国federal holidays（固定规则）
  const usFederalHolidays = [
    // New Year's Day: Jan 1 (or observed)
    { month: 0, day: 1 },
    // MLK Day: 3rd Monday of Jan
    // Presidents Day: 3rd Monday of Feb
    // Good Friday: variable (March/April) - skip, use API
    // Memorial Day: last Monday of May
    // Juneteenth: June 19
    { month: 5, day: 19 },
    // Independence Day: July 4
    { month: 6, day: 4 },
    // Labor Day: 1st Monday of Sep
    // Thanksgiving: 4th Thursday of Nov
    // Christmas: Dec 25
    { month: 11, day: 25 },
  ];

  const month = date.getMonth(); // 0-indexed
  const day = date.getDate();
  const dow = date.getDay(); // 0=Sun

  // New Year's Day
  if (month === 0 && day === 1) return true;
  // Independence Day
  if (month === 6 && day === 4) return true;
  // Christmas
  if (month === 11 && day === 25) return true;
  // Juneteenth
  if (month === 5 && day === 19) return true;

  // MLK Day (3rd Monday of Jan: days 15-21)
  if (month === 0 && dow === 1 && day >= 15 && day <= 21) return true;
  // Presidents Day (3rd Monday of Feb)
  if (month === 1 && dow === 1 && day >= 15 && day <= 21) return true;
  // Memorial Day (last Monday of May: day 25-31)
  if (month === 4 && dow === 1 && day >= 25) return true;
  // Labor Day (1st Monday of Sep)
  if (month === 8 && dow === 1 && day <= 7) return true;
  // Thanksgiving (4th Thursday of Nov: days 22-28)
  if (month === 10 && dow === 4 && day >= 22 && day <= 28) return true;

  // 尝试从 Finnhub 获取真实节假日数据（节假日期间闭市）
  try {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const finnhubKey = process.env.FINNHUB_API_KEY;
    if (finnhubKey) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(
        `https://finnhub.io/api/v1/holiday?exchange=US&from=${dateStr}&to=${dateStr}&token=${finnhubKey}`,
        { signal: controller.signal }
      );
      clearTimeout(timeout);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.some((h: any) => h.holiday)) return true;
      }
    }
  } catch {
    // ignore timeout or network errors
  }

  return false;
}

/**
 * 检查某日期是否是港股节假日（简化版，基于农历，需要API补充）
 */
async function isHKHoliday(date: Date): Promise<boolean> {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();

  // 固定节假日
  if (month === 0 && day === 1) return true; // 元旦
  if (month === 3 && day === 5) return true; // 清明节（简化）
  if (month === 4 && day === 1) return true; // 劳动节
  if (month === 4 && day >= 1 && day <= 3) return true; // 劳动节假期
  if (month === 9 && day === 1) return true; // 国庆节
  if (month === 9 && day === 2) return true; // 国庆节翌日
  if (month === 11 && day === 25) return true; // 圣诞节
  if (month === 11 && day === 26) return true; // 圣诞节翌日

  return false;
}

export interface MarketStatus {
  market: string;
  isOpen: boolean;
  session: 'regular' | 'pre-market' | 'after-hours' | 'closed';
  nextOpen: Date;
  nextClose: Date;
  holiday: string | null;
}

/**
 * 获取某个市场的当前状态
 */
export async function getMarketStatus(market: 'US' | 'HK'): Promise<MarketStatus> {
  const config = market === 'US' ? US_MARKET : HK_MARKET;
  const now = new Date();

  // 检查是否是周末
  const dow = now.getUTCDay();
  if (dow === 0 || dow === 6) {
    return {
      market: config.name,
      isOpen: false,
      session: 'closed',
      nextOpen: getNextWeekday(now, market),
      nextClose: getNextWeekday(now, market),
      holiday: null,
    };
  }

  // 检查节假日
  const isHoliday = market === 'US' ? await isUSHoliday(now) : await isHKHoliday(now);
  if (isHoliday) {
    return {
      market: config.name,
      isOpen: false,
      session: 'closed',
      nextOpen: getNextWeekday(now, market),
      nextClose: getNextWeekday(now, market),
      holiday: market === 'US' ? 'US Holiday' : 'HK Holiday',
    };
  }

  // 转换当前时间为市场时区（使用 Intl API 避免时区偏移问题）
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: config.timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(now);
  const hour = parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10);
  const minute = parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10);
  const currentMinutes = hour * 60 + minute;

  const regOpen = parseTimeToMinutes(config.regularHours.open);
  const regClose = parseTimeToMinutes(config.regularHours.close);

  let session: MarketStatus['session'] = 'closed';

  if (market === 'US') {
    const preOpen = parseTimeToMinutes(config.preMarketHours!.open);
    const preClose = parseTimeToMinutes(config.preMarketHours!.close);
    const afterOpen = parseTimeToMinutes(config.afterHours!.open);
    const afterClose = parseTimeToMinutes(config.afterHours!.close);

    if (currentMinutes >= preOpen && currentMinutes < preClose) {
      session = 'pre-market';
    } else if (currentMinutes >= regOpen && currentMinutes < regClose) {
      session = 'regular';
    } else if (currentMinutes >= afterOpen && currentMinutes < afterClose) {
      session = 'after-hours';
    }
  } else {
    // 港股：分上下午
    const amOpen = parseTimeToMinutes('09:30');
    const amClose = parseTimeToMinutes('12:00');
    const pmOpen = parseTimeToMinutes('13:00');
    const pmClose = parseTimeToMinutes('16:00');

    if ((currentMinutes >= amOpen && currentMinutes < amClose) ||
        (currentMinutes >= pmOpen && currentMinutes < pmClose)) {
      session = 'regular';
    }
  }

  const isOpen = session !== 'closed';

  return {
    market: config.name,
    isOpen,
    session,
    nextOpen: isOpen ? now : getNextOpen(now, market, session),
    nextClose: isOpen ? getNextClose(now, market, session) : now,
    holiday: null,
  };
}

/**
 * 获取下一个工作日（跳过周末）
 */
function getNextWeekday(date: Date, market: 'US' | 'HK'): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + 1);
  while (next.getUTCDay() === 0 || next.getUTCDay() === 6) {
    next.setDate(next.getDate() + 1);
  }
  return next;
}

/**
 * 获取下一个开盘时间
 */
function getNextOpen(now: Date, market: 'US' | 'HK', currentSession: string): Date {
  const config = market === 'US' ? US_MARKET : HK_MARKET;
  const next = new Date(now);

  if (currentSession === 'closed') {
    // 找下一个开盘日
    while (next.getUTCDay() === 0 || next.getUTCDay() === 6) {
      next.setDate(next.getDate() + 1);
    }
    next.setUTCHours(market === 'US' ? 14 : 1, 30, 0, 0); // ET 9:30 = UTC 14:30; HKT 9:30 = UTC 1:30
  }
  return next;
}

function getNextClose(now: Date, market: 'US' | 'HK', session: string): Date {
  const next = new Date(now);
  if (market === 'US') {
    if (session === 'pre-market') next.setUTCHours(13, 30, 0, 0); // 9:30 ET = 14:30 UTC
    else if (session === 'regular') next.setUTCHours(20, 0, 0, 0); // 16:00 ET = 20:00 UTC
    else next.setDate(next.getDate() + 1);
  } else {
    if (session === 'regular') {
      // 假设是上午
      next.setUTCHours(8, 0, 0, 0); // 16:00 HKT = 08:00 UTC
    }
  }
  return next;
}

/**
 * 便捷函数：是否允许交易（仅检查是否在交易时段，不考虑流动性）
 */
export async function canTrade(symbol: string): Promise<{ canTrade: boolean; reason: string }> {
  // 判断市场
  const isHK = symbol.endsWith('.HK') || symbol.endsWith('.hk');
  const market: 'US' | 'HK' = isHK ? 'HK' : 'US';

  const status = await getMarketStatus(market);

  if (!status.isOpen) {
    const holidayStr = status.holiday ? ` (${status.holiday})` : '';
    return {
      canTrade: false,
      reason: `市场已休市${holidayStr}。${status.session === 'pre-market' ? '盘前' : status.session === 'after-hours' ? '盘后' : ''}时段不建议交易。${status.market}`,
    };
  }

  if (status.session === 'pre-market') {
    return {
      canTrade: false,
      reason: `当前为盘前交易时段（${status.market}）。建议在常规交易时段操作。`,
    };
  }

  if (status.session === 'after-hours') {
    return {
      canTrade: false,
      reason: `当前为盘后交易时段（${status.market}）。盘后流动性差，建议次日再操作。`,
    };
  }

  return { canTrade: true, reason: '正常交易时段' };
}
