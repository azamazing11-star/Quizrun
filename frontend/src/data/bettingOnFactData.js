// 배팅온팩트 (Betting on Fact) - 2016~2025 연도별 10개씩 총 100개 심화 뉴스 데이터셋
// 모든 뉴스에 일반 경제 기사 + 초등학생용 쉬운 뉴스(easyHeadline, easySummary) 포함

import { NEWS_2016_2020 } from './bettingNews_2016_2020';
import { NEWS_2021_2025 } from './bettingNews_2021_2025';
import { BETTING_STOCK_DETAILS } from './bettingStockPrices';

export const BETTING_CATEGORIES = [
    { id: 'ALL', label: '전체 섹터', icon: '🌐', color: '#3b82f6' },
    { id: 'IT_AI', label: 'IT · AI · 반도체', icon: '🤖', color: '#8b5cf6' },
    { id: 'DEFENSE_AERO', label: '방산 · 우주항공', icon: '🛡️', color: '#0f766e' },
    { id: 'SHIP_HEAVY', label: '조선 · 중공업 · 건설', icon: '🚢', color: '#0369a1' },
    { id: 'ENERGY_MOBILITY', label: '에너지 · 모빌리티', icon: '⚡', color: '#06b6d4' },
    { id: 'BIO_HEALTH', label: '바이오 · 헬스', icon: '🧬', color: '#10b981' },
    { id: 'RETAIL_COMMERCE', label: '유통 · 이커머스 · 뷰티', icon: '🛍️', color: '#e11d48' },
    { id: 'FOOD_CONSUMER', label: '소비 · 식품', icon: '🍜', color: '#f59e0b' },
    { id: 'GAME_PLATFORM', label: '게임 · 플랫폼 · 통신', icon: '🎮', color: '#4f46e5' },
    { id: 'ENTERTAINMENT', label: '엔터 · 콘텐츠', icon: '🎬', color: '#ec4899' },
    { id: 'GLOBAL_FINANCE', label: '국제 · 금융', icon: '🏦', color: '#ef4444' }
];

export const BETTING_YEARS = [
    'ALL', '2016', '2017', '2018', '2019', '2020', '2021', '2022', '2023', '2024', '2025'
];

export const DEFAULT_BETTING_NEWS = [
    ...NEWS_2016_2020,
    ...NEWS_2021_2025
].map(item => {
    const detail = BETTING_STOCK_DETAILS[item.id];
    if (!detail) return item;
    return {
        ...item,
        stockName: detail.stockName || item.stockName,
        priceAtNews: detail.priceAtNews || '',
        priceAfter: detail.priceAfter || '',
        relatedStocks: detail.relatedStocks || []
    };
});

const CUSTOM_NEWS_STORAGE_KEY = 'quizrun_betting_on_fact_custom_news';

export function getSavedBettingNews() {
    try {
        const raw = localStorage.getItem(CUSTOM_NEWS_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return [...parsed, ...DEFAULT_BETTING_NEWS];
            }
        }
    } catch (e) {
        console.warn('Failed to load custom betting news:', e);
    }
    return DEFAULT_BETTING_NEWS;
}

export function addCustomBettingNews(newsItem) {
    try {
        const raw = localStorage.getItem(CUSTOM_NEWS_STORAGE_KEY);
        const existing = raw ? JSON.parse(raw) : [];
        const updated = [newsItem, ...(Array.isArray(existing) ? existing : [])];
        localStorage.setItem(CUSTOM_NEWS_STORAGE_KEY, JSON.stringify(updated));
        return updated;
    } catch (e) {
        console.error('Failed to save custom betting news:', e);
        return [];
    }
}
