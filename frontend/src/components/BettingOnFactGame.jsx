import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
    TrendingUp, TrendingDown, Newspaper, Sparkles, Trophy, RotateCcw,
    ChevronRight, Flame, Users, CheckCircle2, XCircle, Plus, X, Filter, BarChart3,
    Volume2, VolumeX, Pause, Play, Square, Mic
} from 'lucide-react';
import Confetti from 'react-confetti';
import QRCode from 'react-qr-code';
import { playSound } from '../utils/audio';
import {
    BETTING_CATEGORIES,
    BETTING_YEARS,
    getSavedBettingNews,
    addCustomBettingNews
} from '../data/bettingOnFactData';
import { BettingTeamFloor, TeamSettlementBoard, MobileTeamBetPanel, TeamAssetHistoryChart, formatManwon, roundToWonManwon } from './BettingTeamFloor';
import BettingGuideModal from './BettingGuideModal';

const DRAMATIC_PCT_MULTIPLIER = 10;

const DISCUSSION_TIMER_OPTIONS = [
    { sec: 0, label: '타이머 없음' },
    { sec: 60, label: '60초' },
    { sec: 120, label: '2분' },
    { sec: 180, label: '3분' },
    { sec: 300, label: '5분' },
    { sec: 600, label: '10분' }
];

function formatTimerMMSS(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

// 뉴스 진행 중 종목명 노출 방지용: stockName에서 마스킹할 기업명/영문명/별칭 추출
const STOCK_MASK_SKIP_WORDS = new Set([
    '관련주', '배그 관련주', '배터리 사업부', '유상증자 발표', '해명 발표 직후',
    '올리브영 모회사', '5G 상용화 초기', '구', '현', '당시', '대표', '종목', '커스텀 종목'
]);

function extractStockAliases(newsObj) {
    const raw = String(newsObj?.stockName || '').trim();
    if (!raw) return [];
    const parts = raw
        .split(/[()\/·,&+]/)
        .map(s => s.replace(/^(구|현)\s+/, '').trim())
        .filter(Boolean);
    const aliases = new Set();
    for (const p of parts) {
        if (p.length < 2 || STOCK_MASK_SKIP_WORDS.has(p)) continue;
        if (/발표|초기|직후|관련주|사업부|모회사/.test(p) && p.split(/\s+/).length >= 2) continue;
        aliases.add(p);
        if (p.endsWith('지주') && p.length > 3) aliases.add(p.slice(0, -2));
        if (p.startsWith('SK') && p.length > 3) aliases.add(p.slice(2));
        if (p.startsWith('LG') && p.length > 3) aliases.add(p.slice(2));
        if (p.startsWith('HD') && p.length > 3) aliases.add(p.slice(2));
        if (p === '월트 디즈니') aliases.add('디즈니');
        if (p === 'JYP Ent.') aliases.add('JYP');
    }
    return [...aliases].sort((a, b) => b.length - a.length);
}

// 뉴스 본문/헤드라인/찌라시에 대표 종목 이름이 등장하면 화면용 'XX'(또는 TTS용 마커)로 치환
function maskStockNameInText(text, newsObj, replacement = 'XX') {
    let out = String(text || '');
    if (!out || !newsObj) return out;
    const aliases = extractStockAliases(newsObj);
    for (const alias of aliases) {
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const isAscii = /^[A-Za-z0-9.\-\s]+$/.test(alias);
        const re = isAscii ? new RegExp(`\\b${escaped}\\b`, 'gi') : new RegExp(escaped, 'gi');
        out = out.replace(re, replacement);
    }
    return out;
}

// 방송국 묵음 처리 '삐-' 효과음 (아나운서 TTS 낭독 시에만 재생)
let censorAudioCtx = null;
function playCensorBeep(durationMs = 280) {
    if (typeof window === 'undefined') return;
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!censorAudioCtx || censorAudioCtx.state === 'closed') {
            censorAudioCtx = new AudioCtx();
        }
        if (censorAudioCtx.state === 'suspended') {
            censorAudioCtx.resume().catch(() => {});
        }
        const now = censorAudioCtx.currentTime;
        const durSec = Math.max(0.12, durationMs / 1000);
        const osc = censorAudioCtx.createOscillator();
        const gain = censorAudioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1000, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
        gain.gain.setValueAtTime(0.18, now + durSec - 0.025);
        gain.gain.linearRampToValueAtTime(0.0001, now + durSec);
        osc.connect(gain);
        gain.connect(censorAudioCtx.destination);
        osc.start(now);
        osc.stop(now + durSec + 0.01);
    } catch (e) {}
}

// 주가 등락률 계산 (기본 1배 / 호스트 시크릿 10배 토글 시 10배)
function getEffectiveChangeInfo(newsObj, isBoosted10x = false) {
    const rawStr = String(newsObj?.changePct || '20');
    const rawPctNum = Math.abs(parseFloat(rawStr.replace(/[^0-9.\-]/g, '')) || 20);
    const mult = isBoosted10x ? DRAMATIC_PCT_MULTIPLIER : 1;
    const appliedPctNum = Number((rawPctNum * mult).toFixed(1));
    const isDown = newsObj?.answer === 'DOWN' || rawStr.trim().startsWith('-');
    const sign = isDown ? '-' : '+';
    return {
        rawPctNum,
        appliedPctNum,
        appliedPctText: `${sign}${appliedPctNum}%`,
        pctRatio: appliedPctNum / 100
    };
}

function getSecretRumorText(newsObj) {
    if (!newsObj) return '';
    if (newsObj.economicLesson) {
        return maskStockNameInText(`핵심 관전 포인트 — ${newsObj.economicLesson}`, newsObj, 'XX');
    }
    return `${newsObj.stockSector || '해당 섹터'} 관련 시장 핵심 변수에 주목하세요.`;
}

// 영문 약어/외래어/한자 -> 자연스러운 한국어 발음 변환 테이블 (TTS 오발음 및 다국어 음성 언어 전환 방지)
const TTS_HANJA_MAP = {
    '美': '미국',
    '中': '중국',
    '日': '일본',
    '韓': '한국',
    '英': '영국',
    '獨': '독일',
    '佛': '프랑스',
    '歐': '유럽',
    '北': '북한'
};

const TTS_TERM_RULES = [
    [/\bFA-50\b/gi, '에프에이 오십'],
    [/\bKF-21\b/gi, '케이에프 이십일'],
    [/\bLK-99\b/gi, '엘케이 구십구'],
    [/\bK-POP\b/gi, '케이팝'],
    [/\bK-/gi, '케이 '],
    [/\bK2\b/gi, '케이투'],
    [/\bK9\b/gi, '케이나인'],
    [/\b5G\b/gi, '파이브지'],
    [/\bDeepSeek\b/gi, '딥시크'],
    [/\bMMORPG\b/gi, '엠엠오알피지'],
    [/\bCAPEX\b/gi, '설비투자'],
    [/\bTHAAD\b/gi, '사드'],
    [/\bNature\b/gi, '네이처'],
    [/\bHertz\b/gi, '허츠'],
    [/\bUber\b/gi, '우버'],
    [/\bZoom\b/gi, '줌'],
    [/\bGold\b/gi, '골드'],
    [/\bmRNA\b/gi, '엠알엔에이'],
    [/\bCDMO\b/gi, '씨디엠오'],
    [/\bFOMC\b/gi, '에프오엠씨'],
    [/\bNATO\b/gi, '나토'],
    [/\bOPEC\b/gi, '오펙'],
    [/\bOLED\b/gi, '올레드'],
    [/\bSCFI\b/gi, '상하이컨테이너운임지수'],
    [/\bAWS\b/gi, '에이더블유에스'],
    [/\bBTS\b/gi, '비티에스'],
    [/\bCEO\b/gi, '씨이오'],
    [/\bCPI\b/gi, '씨피아이'],
    [/\bECB\b/gi, '유럽중앙은행'],
    [/\bESG\b/gi, '이에스지'],
    [/\bETF\b/gi, '이티에프'],
    [/\bFDA\b/gi, '에프디에이'],
    [/\bFed\b/g, '연준'],
    [/\bGDP\b/gi, '지디피'],
    [/\bGPT\b/gi, '지피티'],
    [/\bGPU\b/gi, '지피유'],
    [/\bHBM\b/gi, '에이치비엠'],
    [/\bHMR\b/gi, '에이치엠알'],
    [/\bIMO\b/gi, '아이엠오'],
    [/\bIPO\b/gi, '아이피오'],
    [/\bIRA\b/gi, '아이알에이'],
    [/\bLNG\b/gi, '엘엔지'],
    [/\bLTE\b/gi, '엘티이'],
    [/\bODM\b/gi, '오디엠'],
    [/\bOTT\b/gi, '오티티'],
    [/\bPBR\b/gi, '피비알'],
    [/\bPCR\b/gi, '피씨알'],
    [/\bPER\b/gi, '피이알'],
    [/\bSMR\b/gi, '에스엠알'],
    [/\bSNS\b/gi, '에스엔에스'],
    [/\bSUV\b/gi, '에스유브이'],
    [/\bSVB\b/gi, '실리콘밸리은행'],
    [/\bUSA\b/gi, '미국'],
    [/\bWHO\b/gi, '세계보건기구'],
    [/\bWTI\b/gi, '더블유티아이'],
    [/\bAI\b/gi, '에이아이'],
    [/\bAR\b/gi, '에이알'],
    [/\bEU\b/gi, '유럽연합'],
    [/\bEV\b/gi, '이브이'],
    [/\bGO\b/g, '고'],
    [/\bID\b/g, '아이디'],
    [/\bIP\b/g, '아이피'],
    [/\bIT\b/g, '아이티'],
    [/\bOS\b/g, '오에스'],
    [/\bPC\b/g, '피씨'],
    [/\bPF\b/g, '피에프'],
    [/\bvs\.?\b/gi, ' 대 ']
];

const TTS_LETTER_MAP = {
    A: '에이', B: '비', C: '씨', D: '디', E: '이', F: '에프', G: '지',
    H: '에이치', I: '아이', J: '제이', K: '케이', L: '엘', M: '엠', N: '엔',
    O: '오', P: '피', Q: '큐', R: '알', S: '에스', T: '티', U: '유',
    V: '브이', W: '더블유', X: '엑스', Y: '와이', Z: '제트'
};

// 아나운서 음성 정제: 괄호/특수기호 제거 + 한자/영문 약어를 한국어 발음으로 변환
function sanitizeForTTS(text) {
    let result = String(text || '')
        // 소괄호/대괄호/전각괄호 안의 내용 제거
        .replace(/\([^)]*\)/g, ' ')
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/（[^）]*）/g, ' ')
        // 한자 -> 한국어
        .replace(/[美中日韓英獨佛歐北]/g, ch => TTS_HANJA_MAP[ch] || ch)
        // 단위 및 기호 한국어화
        .replace(/%p\b/gi, '퍼센트포인트')
        .replace(/(\d)\s*km\b/gi, '$1킬로미터')
        .replace(/&/g, ' 앤 ');

    for (const [pattern, replacement] of TTS_TERM_RULES) {
        result = result.replace(pattern, replacement);
    }

    // 남은 단독 대문자 영문 약어(1~5글자)는 한국어 알파벳 발음으로 변환해 외국어 전환 방지
    result = result.replace(/\b[A-Z]{1,5}\b/g, token =>
        token.split('').map(ch => TTS_LETTER_MAP[ch] || ch).join('')
    );

    return result
        // 하이픈/마이너스/중점/말줄임/따옴표/특수기호 제거 (단, 소수점 숫자 0.75%는 유지)
        .replace(/[·…•~—–\-_\/\\|"'“”‘’*#@※★☆▶◀▲▼📈📉🎯📰💡🔥⚡🛡️🕵️]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

// 긴 아나운서 원고를 문장 단위로 안전하게 분할 (브라우저 TTS 장문 끊김/언어 깨짐 방지)
function splitTextForTTS(text) {
    const clean = String(text || '').trim();
    if (!clean) return [];
    const rawParts = clean.match(/[^.!?]+[.!?]*/g) || [clean];
    const chunks = [];
    let buffer = '';
    for (const raw of rawParts) {
        const part = raw.trim();
        if (!part) continue;
        if (buffer && (buffer.length + part.length > 110)) {
            chunks.push(buffer);
            buffer = part;
        } else {
            buffer = buffer ? `${buffer} ${part}` : part;
        }
    }
    if (buffer) chunks.push(buffer);
    return chunks;
}

// 연단위(12개월) 미니 주가 스파크라인 SVG (주가명과 가격 사이 콤팩트 표시)
function MiniYearSparkline({ seed = 'stock', width = 62, height = 20 }) {
    let h = 2166136261;
    const s = String(seed || 'stock');
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    const pts = [];
    let val = 50;
    for (let m = 0; m < 12; m++) {
        h = Math.imul(h ^ (m * 37 + 13), 16777619);
        const delta = ((h >>> 0) % 21) - 10;
        val = Math.max(12, Math.min(88, val + delta));
        pts.push(val);
    }
    const minV = Math.min(...pts) - 4;
    const maxV = Math.max(...pts) + 4;
    const range = Math.max(1, maxV - minV);
    const coords = pts.map((v, i) => ({
        x: 2 + (i / 11) * (width - 4),
        y: height - 2 - ((v - minV) / range) * (height - 4)
    }));
    const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const isPositive = pts[pts.length - 1] >= pts[0];
    const stroke = isPositive ? '#ef4444' : '#2563eb';
    const last = coords[coords.length - 1];

    return (
        <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            style={{ display: 'block', flexShrink: 0 }}
            title="최근 1년(연단위) 주가 흐름"
        >
            <line x1="2" y1={height / 2} x2={width - 2} y2={height / 2} stroke="#cbd5e1" strokeWidth="0.7" strokeDasharray="2 2" />
            <path d={linePath} fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={last.x} cy={last.y} r="2.1" fill={stroke} />
        </svg>
    );
}

// 화면 텍스트 내 'XX' 마스킹 부분을 검정 가림막 배지로 렌더링
function renderMaskedSegments(str, keyPrefix = 'm') {
    const text = String(str || '');
    if (!text.includes('XX')) return text;
    const parts = text.split(/(XX)/g);
    return parts.map((part, i) => (
        part === 'XX' ? (
            <span
                key={`${keyPrefix}_${i}`}
                title="결과 공개 시 실제 종목명이 나타납니다"
                style={{
                    display: 'inline-block',
                    background: '#0f172a',
                    color: '#fde047',
                    padding: '0 6px',
                    margin: '0 2px',
                    borderRadius: '5px',
                    fontWeight: '950',
                    letterSpacing: '0.08em',
                    boxShadow: 'inset 0 0 0 1px rgba(253, 224, 71, 0.45)'
                }}
            >
                XX
            </span>
        ) : (
            <React.Fragment key={`${keyPrefix}_${i}`}>{part}</React.Fragment>
        )
    ));
}

// 노래방 스타일 실시간 하이라이트 렌더러 (어절/구절 단위 + 'XX' 가림막 유지)
function renderKaraokeText(text, baseOffset, activeCharIdx, isActiveTts) {
    const str = String(text || '');
    if (!isActiveTts || activeCharIdx < 0) return renderMaskedSegments(str, 'idle');

    // 2~3어절 또는 문장부호 단위로 자연스러운 구절 분할
    const tokens = str.match(/\S+\s*/g) || [str];
    const phrases = [];
    let buf = '';
    let wordCount = 0;
    let cursor = baseOffset;

    for (let i = 0; i < tokens.length; i++) {
        buf += tokens[i];
        wordCount++;
        const endsClause = /[.,…!?;:·”"')]$/.test(tokens[i].trim());
        if (wordCount >= 2 && (endsClause || buf.length >= 10 || wordCount >= 3 || i === tokens.length - 1)) {
            phrases.push({ text: buf, start: cursor, end: cursor + buf.length });
            cursor += buf.length;
            buf = '';
            wordCount = 0;
        }
    }
    if (buf) {
        phrases.push({ text: buf, start: cursor, end: cursor + buf.length });
    }

    return phrases.map((ph, idx) => {
        const isCurrent = activeCharIdx >= ph.start && activeCharIdx < ph.end;
        const isPassed = activeCharIdx >= ph.end;
        return (
            <span
                key={idx}
                style={{
                    background: isCurrent
                        ? 'linear-gradient(90deg, #fde047 0%, #facc15 100%)'
                        : isPassed
                            ? 'rgba(254, 240, 138, 0.38)'
                            : 'transparent',
                    color: isCurrent ? '#0f172a' : isPassed ? '#1e293b' : '#475569',
                    borderRadius: isCurrent ? '6px' : '3px',
                    padding: isCurrent ? '1px 3px' : '0',
                    boxShadow: isCurrent ? '0 2px 8px rgba(250, 204, 21, 0.5)' : 'none',
                    fontWeight: isCurrent ? '950' : undefined,
                    transition: 'background 0.12s ease, color 0.12s ease'
                }}
            >
                {renderMaskedSegments(ph.text, `k_${idx}`)}
            </span>
        );
    });
}

function createInitialTeams(count = 5, defaultCapital = 100, customCapitals = []) {
    const safeCount = Math.max(2, Math.min(10, Number(count) || 5));
    const safeDefault = Math.max(0, Math.floor(Number(defaultCapital) || 100));
    return Array.from({ length: safeCount }, (_, i) => {
        const cap = customCapitals[i] !== undefined ? Math.max(0, Math.floor(Number(customCapitals[i]) || 0)) : safeDefault;
        return {
            id: i + 1,
            name: `${i + 1}조`,
            cash: cap,
            loanPrincipal: 0,
            debt: 0,
            betChoice: null,
            betAmount: 0,
            betSubmitted: false,
            usedDouble: false,
            usedInsurance: false,
            activeCard: null, // null | 'double' | 'insurance'
            boughtRumor: false,
            lastDelta: 0,
            lastResult: null
        };
    });
}

// 주가 흐름 SVG 차트 컴포넌트
function StockResultChart({ points = [100, 105, 110, 115, 120], isUp = true, changePct = '+10%', priceAtNews = '', priceAfter = '' }) {
    const safePoints = Array.isArray(points) && points.length >= 2 ? points : (isUp ? [100, 104, 108, 112, 118] : [100, 96, 92, 88, 84]);
    const width = 420;
    const height = 140;
    const padX = 20;
    const padY = 18;

    const minVal = Math.min(...safePoints) - 2;
    const maxVal = Math.max(...safePoints) + 2;
    const range = Math.max(1, maxVal - minVal);

    const coords = safePoints.map((val, idx) => {
        const x = padX + (idx / (safePoints.length - 1)) * (width - padX * 2);
        const y = height - padY - ((val - minVal) / range) * (height - padY * 2);
        return { x, y, val };
    });

    const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height - padY} L ${coords[0].x.toFixed(1)} ${height - padY} Z`;

    const strokeColor = isUp ? '#ef4444' : '#2563eb';
    const fillId = isUp ? 'bofUpGrad' : 'bofDownGrad';

    return (
        <div style={{
            width: '100%',
            background: '#0f172a',
            borderRadius: '18px',
            padding: '16px 18px',
            border: `2px solid ${isUp ? 'rgba(239, 68, 68, 0.5)' : 'rgba(37, 99, 235, 0.5)'}`,
            boxSizing: 'border-box',
            position: 'relative',
            overflow: 'hidden'
        }}>
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '8px',
                flexWrap: 'wrap',
                gap: '8px'
            }}>
                <div>
                    <div style={{ fontSize: '0.84rem', fontWeight: '850', color: '#94a3b8' }}>
                        📈 뉴스 발표 이후 실제 주가 추이
                    </div>
                    {priceAtNews && (
                        <div style={{ fontSize: '0.96rem', fontWeight: '900', color: '#e2e8f0', marginTop: '2px' }}>
                            {priceAtNews} <span style={{ color: '#94a3b8' }}>→</span>{' '}
                            <span style={{ color: isUp ? '#f87171' : '#60a5fa' }}>{priceAfter || changePct}</span>
                        </div>
                    )}
                </div>
                <span style={{
                    fontSize: '1.35rem',
                    fontWeight: '950',
                    color: isUp ? '#f87171' : '#60a5fa',
                    background: isUp ? 'rgba(239, 68, 68, 0.18)' : 'rgba(37, 99, 235, 0.2)',
                    padding: '4px 12px',
                    borderRadius: '10px'
                }}>
                    {isUp ? '▲ ' : '▼ '}{changePct}
                </span>
            </div>
            <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', maxHeight: '145px', display: 'block' }}>
                <defs>
                    <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={strokeColor} stopOpacity="0.42" />
                        <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
                    </linearGradient>
                </defs>
                <line
                    x1={padX}
                    y1={coords[0].y}
                    x2={width - padX}
                    y2={coords[0].y}
                    stroke="rgba(148, 163, 184, 0.28)"
                    strokeDasharray="4 4"
                    strokeWidth="1.2"
                />
                <path d={areaPath} fill={`url(#${fillId})`} />
                <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                {coords.map((c, idx) => (
                    <circle
                        key={idx}
                        cx={c.x}
                        cy={c.y}
                        r={idx === coords.length - 1 ? 6 : 3.2}
                        fill={idx === coords.length - 1 ? '#ffffff' : strokeColor}
                        stroke={strokeColor}
                        strokeWidth={idx === coords.length - 1 ? 3 : 1.5}
                    />
                ))}
            </svg>
        </div>
    );
}

// 상반신 남/녀 뉴스 아나운서 립싱크 PIP 컴포넌트
function NewsAnnouncerPIP({ gender = 'female', status = 'idle', onToggle, large = false }) {
    const isSpeaking = status === 'speaking';
    const isPaused = status === 'paused';
    const [mouthFrame, setMouthFrame] = useState(0);
    const [isBlinking, setIsBlinking] = useState(false);

    // 낭독 중일 때만 입 모양 애니메이션 실행 (일시정지/멈춤 시 즉시 닫힘)
    useEffect(() => {
        if (!isSpeaking) {
            setMouthFrame(0);
            return;
        }
        const pattern = [1, 3, 2, 1, 2, 3, 1, 0, 2, 3];
        let step = 0;
        const timer = setInterval(() => {
            step = (step + 1) % pattern.length;
            setMouthFrame(pattern[step]);
        }, 125);
        return () => clearInterval(timer);
    }, [isSpeaking]);

    // 자연스러운 눈 깜빡임 (약 3.6초 간격)
    useEffect(() => {
        const blinkInterval = setInterval(() => {
            setIsBlinking(true);
            setTimeout(() => setIsBlinking(false), 130);
        }, 3600);
        return () => clearInterval(blinkInterval);
    }, []);

    const isFemale = gender === 'female';
    const anchorName = isFemale ? '김서연 앵커' : '이도현 앵커';

    // 입 모양 렌더링 (frame 0: 미소, 1: 작게 벌림, 2: 중간 벌림, 3: 크게 벌림)
    const renderMouth = (cy) => {
        const lipColor = isFemale ? '#d95b6a' : '#b86b62';
        if (mouthFrame === 0) {
            return (
                <path
                    d={`M 81 ${cy} Q 90 ${cy + 5.5} 99 ${cy}`}
                    fill="none"
                    stroke={lipColor}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                />
            );
        }
        if (mouthFrame === 1) {
            return (
                <g>
                    <ellipse cx="90" cy={cy + 1.5} rx="5.5" ry="3.2" fill="#7f1d1d" stroke={lipColor} strokeWidth="1.6" />
                    <path d={`M 86 ${cy + 0.5} Q 90 ${cy + 1.5} 94 ${cy + 0.5}`} stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" fill="none" />
                </g>
            );
        }
        if (mouthFrame === 2) {
            return (
                <g>
                    <ellipse cx="90" cy={cy + 2.2} rx="8.2" ry="4.6" fill="#7f1d1d" stroke={lipColor} strokeWidth="1.7" />
                    <path d={`M 83.5 ${cy + 0.6} Q 90 ${cy + 2.2} 96.5 ${cy + 0.6}`} stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" fill="none" />
                    <ellipse cx="90" cy={cy + 5.0} rx="4.5" ry="1.8" fill="#ef4444" opacity="0.65" />
                </g>
            );
        }
        return (
            <g>
                <ellipse cx="90" cy={cy + 2.8} rx="9.5" ry="6.2" fill="#7f1d1d" stroke={lipColor} strokeWidth="1.8" />
                <path d={`M 82.5 ${cy + 0.2} Q 90 ${cy + 2.0} 97.5 ${cy + 0.2}`} stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" fill="none" />
                <ellipse cx="90" cy={cy + 6.4} rx="5.5" ry="2.2" fill="#ef4444" opacity="0.72" />
            </g>
        );
    };

    const eqHeights = isSpeaking
        ? [
            mouthFrame === 3 ? 13 : mouthFrame === 2 ? 9 : 5,
            mouthFrame === 2 ? 14 : mouthFrame === 1 ? 11 : 7,
            mouthFrame === 3 ? 11 : mouthFrame === 1 ? 8 : 4
        ]
        : [3, 3, 3];

    return (
        <div
            onClick={onToggle}
            title={isSpeaking ? '클릭하면 아나운서 일시정지' : '클릭하면 아나운서 다시 읽기'}
            style={{
                width: large ? '230px' : '118px',
                borderRadius: large ? '20px' : '12px',
                overflow: 'hidden',
                background: 'linear-gradient(180deg, #0f172a 0%, #1e293b 100%)',
                border: isSpeaking ? '2.5px solid #ef4444' : '1.5px solid #334155',
                boxShadow: isSpeaking
                    ? '0 10px 26px rgba(239, 68, 68, 0.32), 0 4px 12px rgba(15, 23, 42, 0.35)'
                    : '0 4px 12px rgba(15, 23, 42, 0.16)',
                cursor: onToggle ? 'pointer' : 'default',
                userSelect: 'none',
                transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
                flexShrink: 0
            }}
        >
            {/* 상단 방송 스튜디오 화면 영역 */}
            <div style={{ position: 'relative', width: '100%', height: large ? '176px' : '82px' }}>
                {/* ON AIR / 상태 배지 */}
                <div style={{
                    position: 'absolute',
                    top: '8px',
                    left: '8px',
                    zIndex: 2,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: isSpeaking ? 'rgba(220, 38, 38, 0.92)' : isPaused ? 'rgba(217, 119, 6, 0.9)' : 'rgba(15, 23, 42, 0.78)',
                    color: '#ffffff',
                    fontSize: '0.66rem',
                    fontWeight: '900',
                    letterSpacing: '0.04em'
                }}>
                    <span style={{
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        background: isSpeaking ? '#ffffff' : isPaused ? '#fef08a' : '#94a3b8',
                        opacity: isSpeaking && mouthFrame % 2 === 0 ? 0.5 : 1
                    }} />
                    {isSpeaking ? 'ON AIR' : isPaused ? 'PAUSED' : 'STANDBY'}
                </div>

                {/* 우측 상단 실시간 음성 레벨 바 */}
                <div style={{
                    position: 'absolute',
                    top: '8px',
                    right: '8px',
                    zIndex: 2,
                    display: 'flex',
                    alignItems: 'flex-end',
                    gap: '2.5px',
                    height: '16px',
                    padding: '2px 5px',
                    borderRadius: '6px',
                    background: 'rgba(15, 23, 42, 0.65)'
                }}>
                    {eqHeights.map((h, idx) => (
                        <span
                            key={idx}
                            style={{
                                width: '3px',
                                height: `${h}px`,
                                borderRadius: '2px',
                                background: isSpeaking ? '#38bdf8' : '#64748b',
                                transition: 'height 0.1s ease'
                            }}
                        />
                    ))}
                </div>

                {/* 상반신 아나운서 SVG */}
                <svg viewBox="0 0 180 150" width="100%" height="100%" style={{ display: 'block' }}>
                    <defs>
                        <linearGradient id={`studioBg-${gender}`} x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0%" stopColor="#0b1530" />
                            <stop offset="55%" stopColor="#172a54" />
                            <stop offset="100%" stopColor="#0f1d3d" />
                        </linearGradient>
                        <radialGradient id={`studioGlow-${gender}`} cx="50%" cy="38%" r="55%">
                            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
                        </radialGradient>
                    </defs>

                    {/* 뉴스 스튜디오 배경 */}
                    <rect x="0" y="0" width="180" height="150" fill={`url(#studioBg-${gender})`} />
                    <rect x="0" y="0" width="180" height="150" fill={`url(#studioGlow-${gender})`} />
                    <circle cx="90" cy="64" r="56" fill="none" stroke="#38bdf8" strokeOpacity="0.16" strokeWidth="1" strokeDasharray="4 4" />
                    <line x1="0" y1="112" x2="180" y2="112" stroke="#38bdf8" strokeOpacity="0.22" strokeWidth="1" />
                    <rect x="12" y="34" width="24" height="3" rx="1.5" fill="#38bdf8" opacity="0.28" />
                    <rect x="12" y="41" width="16" height="3" rx="1.5" fill="#60a5fa" opacity="0.2" />
                    <rect x="142" y="34" width="26" height="3" rx="1.5" fill="#38bdf8" opacity="0.28" />
                    <rect x="150" y="41" width="18" height="3" rx="1.5" fill="#60a5fa" opacity="0.2" />

                    {isFemale ? (
                        <g>
                            {/* 여성 아나운서 뒤쪽 단발 머리 */}
                            <path d="M 55 56 C 53 30, 127 30, 125 56 L 128 95 C 122 104, 112 105, 108 98 L 72 98 C 68 105, 58 104, 52 95 Z" fill="#231815" />

                            {/* 목 */}
                            <rect x="81" y="88" width="18" height="22" rx="6" fill="#f6cdb2" />
                            <path d="M 81 94 Q 90 99 99 94" fill="#e5b394" opacity="0.6" />

                            {/* 상반신 정장 (네이비 자켓 + 화이트 블라우스) */}
                            <path d="M 38 150 C 40 116, 58 105, 81 103 L 99 103 C 122 105, 140 116, 142 150 Z" fill="#1e3a5f" />
                            {/* 화이트 이너 블라우스 */}
                            <path d="M 76 103 L 90 132 L 104 103 Z" fill="#f8fafc" />
                            {/* 자켓 카라 라펠 */}
                            <path d="M 76 103 L 67 118 L 77 123 L 90 132 Z" fill="#152c4a" />
                            <path d="M 104 103 L 113 118 L 103 123 L 90 132 Z" fill="#152c4a" />
                            {/* 진주 목걸이/핀 포인트 */}
                            <circle cx="90" cy="116" r="2.2" fill="#e2e8f0" />
                            {/* 핀마이크 */}
                            <rect x="103" y="125" width="4" height="7" rx="2" fill="#0f172a" />
                            <circle cx="105" cy="126" r="1.4" fill="#38bdf8" />

                            {/* 귀 & 진주 귀걸이 */}
                            <ellipse cx="64" cy="65" rx="4.5" ry="6.5" fill="#f6cdb2" />
                            <ellipse cx="116" cy="65" rx="4.5" ry="6.5" fill="#f6cdb2" />
                            <circle cx="64" cy="72" r="2.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.7" />
                            <circle cx="116" cy="72" r="2.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.7" />

                            {/* 얼굴 */}
                            <path d="M 65 55 C 65 36, 115 36, 115 55 C 115 78, 105 94, 90 94 C 75 94, 65 78, 65 55 Z" fill="#fbe0cc" />

                            {/* 앞머리 & 사이드 헤어 */}
                            <path d="M 62 56 C 63 32, 117 32, 118 56 C 111 45, 98 42, 84 44 C 75 46, 68 51, 62 56 Z" fill="#231815" />
                            <path d="M 62 54 C 60 66, 61 78, 66 86 C 63 75, 64 63, 68 53 Z" fill="#231815" />
                            <path d="M 118 54 C 120 66, 119 78, 114 86 C 117 75, 116 63, 112 53 Z" fill="#231815" />

                            {/* 눈썹 */}
                            <path d="M 72 56 Q 78 53.5 84 55.5" fill="none" stroke="#3b2820" strokeWidth="1.9" strokeLinecap="round" />
                            <path d="M 96 55.5 Q 102 53.5 108 56" fill="none" stroke="#3b2820" strokeWidth="1.9" strokeLinecap="round" />

                            {/* 눈 (깜빡임 반영) */}
                            {isBlinking ? (
                                <g stroke="#1f2937" strokeWidth="2.1" strokeLinecap="round" fill="none">
                                    <path d="M 73 63 Q 78 65.5 83 63" />
                                    <path d="M 97 63 Q 102 65.5 107 63" />
                                </g>
                            ) : (
                                <g>
                                    <ellipse cx="78" cy="63" rx="3.4" ry="3.8" fill="#1e293b" />
                                    <circle cx="79.2" cy="61.6" r="1.2" fill="#ffffff" />
                                    <ellipse cx="102" cy="63" rx="3.4" ry="3.8" fill="#1e293b" />
                                    <circle cx="103.2" cy="61.6" r="1.2" fill="#ffffff" />
                                </g>
                            )}

                            {/* 볼터치 & 코 */}
                            <ellipse cx="72" cy="72" rx="4.5" ry="2.2" fill="#f472b6" opacity="0.22" />
                            <ellipse cx="108" cy="72" rx="4.5" ry="2.2" fill="#f472b6" opacity="0.22" />
                            <path d="M 90 65 L 88.8 71.5 Q 90 72.5 91.5 71.5" fill="none" stroke="#d9a585" strokeWidth="1.5" strokeLinecap="round" />

                            {/* 입 (말할 때만 움직임) */}
                            {renderMouth(79)}
                        </g>
                    ) : (
                        <g>
                            {/* 목 */}
                            <rect x="80" y="88" width="20" height="22" rx="6" fill="#efc3a4" />
                            <path d="M 80 94 Q 90 99 100 94" fill="#d9a786" opacity="0.65" />

                            {/* 상반신 남성 정장 (다크 네이비 수트 + 셔츠 + 버건디 넥타이) */}
                            <path d="M 32 150 C 35 113, 55 103, 79 101 L 101 101 C 125 103, 145 113, 148 150 Z" fill="#1e293b" />
                            {/* 화이트 셔츠 */}
                            <path d="M 77 101 L 90 135 L 103 101 Z" fill="#f8fafc" />
                            {/* 셔츠 카라 */}
                            <path d="M 79 101 L 87 112 L 77 111 Z" fill="#e2e8f0" />
                            <path d="M 101 101 L 93 112 L 103 111 Z" fill="#e2e8f0" />
                            {/* 버건디 넥타이 */}
                            <polygon points="87,108 93,108 91.5,114 88.5,114" fill="#991b1b" />
                            <polygon points="88.5,114 91.5,114 94,142 90,148 86,142" fill="#b91c1c" />
                            {/* 수트 라펠 */}
                            <path d="M 77 101 L 65 119 L 76 125 L 90 137 Z" fill="#0f172a" />
                            <path d="M 103 101 L 115 119 L 104 125 L 90 137 Z" fill="#0f172a" />
                            {/* 핀마이크 */}
                            <rect x="104" y="126" width="4" height="7" rx="2" fill="#020617" />
                            <circle cx="106" cy="127" r="1.4" fill="#38bdf8" />

                            {/* 귀 */}
                            <ellipse cx="63" cy="65" rx="4.8" ry="7" fill="#efc3a4" />
                            <ellipse cx="117" cy="65" rx="4.8" ry="7" fill="#efc3a4" />

                            {/* 얼굴 */}
                            <path d="M 64 53 C 64 34, 116 34, 116 53 C 116 77, 106 94, 90 94 C 74 94, 64 77, 64 53 Z" fill="#f5cfb4" />

                            {/* 남성 단정한 가르마 헤어 */}
                            <path d="M 62 57 C 60 32, 76 23, 93 24 C 111 25, 120 35, 118 57 C 115 47, 110 42, 103 40 C 92 38, 82 42, 74 44 C 68 46, 65 51, 62 57 Z" fill="#18181b" />
                            <path d="M 76 34 Q 82 40 74 44" fill="none" stroke="#27272a" strokeWidth="1.5" />

                            {/* 짙은 눈썹 */}
                            <path d="M 71 55.5 Q 78 53 84.5 55" fill="none" stroke="#1f2937" strokeWidth="2.4" strokeLinecap="round" />
                            <path d="M 95.5 55 Q 102 53 109 55.5" fill="none" stroke="#1f2937" strokeWidth="2.4" strokeLinecap="round" />

                            {/* 눈 (깜빡임 반영) */}
                            {isBlinking ? (
                                <g stroke="#111827" strokeWidth="2.2" strokeLinecap="round" fill="none">
                                    <path d="M 73 63 Q 78 65.5 83 63" />
                                    <path d="M 97 63 Q 102 65.5 107 63" />
                                </g>
                            ) : (
                                <g>
                                    <ellipse cx="78" cy="63" rx="3.3" ry="3.5" fill="#111827" />
                                    <circle cx="79.2" cy="61.7" r="1.1" fill="#ffffff" />
                                    <ellipse cx="102" cy="63" rx="3.3" ry="3.5" fill="#111827" />
                                    <circle cx="103.2" cy="61.7" r="1.1" fill="#ffffff" />
                                </g>
                            )}

                            {/* 코 */}
                            <path d="M 90 64 L 88.6 72 Q 90 73.2 91.6 72" fill="none" stroke="#cf9a78" strokeWidth="1.6" strokeLinecap="round" />

                            {/* 입 (말할 때만 움직임) */}
                            {renderMouth(79.5)}
                        </g>
                    )}

                    {/* 하단 뉴스 데스크 라인 */}
                    <path d="M 0 138 L 180 138 L 180 150 L 0 150 Z" fill="#0b1224" opacity="0.92" />
                    <line x1="0" y1="138" x2="180" y2="138" stroke="#38bdf8" strokeWidth="1.6" opacity="0.7" />
                </svg>
            </div>

            {/* 하단 뉴스 자막 바 (앵커 이름 + 상태) */}
            <div style={{
                padding: '4px 6px',
                background: 'linear-gradient(90deg, #0f172a 0%, #1d4ed8 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '3px'
            }}>
                <span style={{ color: '#ffffff', fontSize: '0.64rem', fontWeight: '900', letterSpacing: '-0.03em', whiteSpace: 'nowrap' }}>
                    {isFemale ? '👩 ' : '👨 '}{anchorName.replace(' 앵커', '')}
                </span>
                <span style={{
                    fontSize: '0.6rem',
                    fontWeight: '800',
                    color: isSpeaking ? '#fde047' : '#cbd5e1',
                    whiteSpace: 'nowrap'
                }}>
                    {isSpeaking ? '낭독 중' : isPaused ? '일시정지' : '다시 듣기'}
                </span>
            </div>
        </div>
    );
}

// 투자자 등급 판정 헬퍼
function getInvestorTier(accuracy) {
    if (accuracy >= 90) return { title: '전설의 워렌 버핏 👑', color: '#f59e0b', desc: '뉴스만 보고도 시장을 꿰뚫어 보는 천재 투자자!' };
    if (accuracy >= 75) return { title: '여의도 족집게 애널리스트 🔥', color: '#10b981', desc: '경제 흐름을 정확히 읽어내는 뛰어난 감각!' };
    if (accuracy >= 55) return { title: '스마트 개미 투자자 📈', color: '#3b82f6', desc: '균형 잡힌 시각으로 시장을 바라보는 실력자!' };
    if (accuracy >= 35) return { title: '호기심 많은 주린이 🌱', color: '#8b5cf6', desc: '반전 뉴스에 살짝 흔들렸지만 성장 가능성이 커요!' };
    return { title: '인간 지표 (반대로만 가면 대박!) 😂', color: '#ef4444', desc: '다음 라운드에서는 대반전을 노려보세요!' };
}

// 한국어 남/여 아나운서 보이스 스마트 선택 헬퍼
// - kok-IN(콘칸어) 등 'ko'로 시작하는 비한국어 음성 차단 (/^ko($|[-_])/i)
// - Multilingual 음성(예: HyunsuMultilingual)의 문장 중간 외국어 전환 버그 방지
function selectKoreanVoice(gender = 'female') {
    if (typeof window === 'undefined' || !window.speechSynthesis) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    const koVoices = voices.filter(v => /^ko($|[-_])/i.test((v.lang || '').trim()));
    if (koVoices.length === 0) return null;

    const isMultilingual = (v) => /multilingual/i.test(`${v.name || ''} ${v.voiceURI || ''}`);
    const pureKoVoices = koVoices.filter(v => !isMultilingual(v));
    const pool = pureKoVoices.length > 0 ? pureKoVoices : koVoices;

    const maleHints = ['injoon', 'bongjin', 'minsu', 'hyunsu', 'male', '남성', '남자'];
    const femaleHints = ['sunhi', 'heami', 'yuna', 'sora', 'jiyun', 'female', '여성', '여자', 'google 한국의'];

    const findByHints = (list, hints) => {
        for (const h of hints) {
            const match = list.find(v => (v.name || '').toLowerCase().includes(h));
            if (match) return match;
        }
        return null;
    };

    if (gender === 'male') {
        const male = findByHints(pool, maleHints);
        if (male) return { voice: male, hasNativeGender: true };
        // 전용 남성 한국어 보이스가 없으면 안전한 한국어 기본 보이스에 낮은 피치 적용 (임의의 2번째 보이스 선택 금지)
        const fallbackFemale = findByHints(pool, femaleHints) || pool[0];
        return { voice: fallbackFemale, hasNativeGender: false };
    } else {
        const female = findByHints(pool, femaleHints);
        if (female) return { voice: female, hasNativeGender: true };
        return { voice: pool[0], hasNativeGender: false };
    }
}

export default function BettingOnFactGame({
    socket = null,
    pin = '',
    isHost = false,
    isScreen = false,
    nickname = '호스트',
    groupId = null,
    participants = [],
    baseScore = 0,
    onScoreUpdate = null,
    joinUrl = ''
}) {
    // 전체 뉴스 목록 (기본 100개 + 커스텀)
    const [allNews, setAllNews] = useState(getSavedBettingNews);

    // 설정 필터 (호스트 전용)
    const [selectedYear, setSelectedYear] = useState('ALL');
    const [selectedCategory, setSelectedCategory] = useState('ALL');
    const [roundCount, setRoundCount] = useState('ALL');
    const [allowHint, setAllowHint] = useState(true);

    // 게임 진행 상태: 'setup' | 'news' | 'result' | 'final'
    const [phase, setPhase] = useState(isHost ? 'setup' : 'waiting');
    const [deck, setDeck] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [showHint, setShowHint] = useState(false); // true = 쉬운 뉴스 모드

    // 기본 화면 글자 크기 조절 (한 화면에 꽉 차게 기본 1.1)
    const [fontScale, setFontScale] = useState(1.1);

    // 아나운서 TTS 상태 ('idle' | 'speaking' | 'paused')
    const [autoTts, setAutoTts] = useState(true);
    const [ttsStatus, setTtsStatus] = useState('idle');
    const [announcerGender, setAnnouncerGender] = useState('female'); // 라운드별 남/여 교대
    // 아나운서 TTS 상태 (기본 2.0x 고속 아나운싱 + 노래방 스타일 실시간 글자 인덱스)
    const [ttsRate, setTtsRate] = useState(2.0);
    const ttsRateRef = useRef(ttsRate);
    ttsRateRef.current = ttsRate;
    const ttsSessionRef = useRef(0);
    const [ttsCharIndex, setTtsCharIndex] = useState(-1);
    const ttsCharIndexRef = useRef(-1);
    const ttsFullLengthRef = useRef(0);
    const ttsLastBoundaryAtRef = useRef(0);
    const ttsKaraokeTimerRef = useRef(null);
    const ttsActiveUtteranceRef = useRef(null);
    const [isBriefingFullscreen, setIsBriefingFullscreen] = useState(false);

    // 조별 실전 배팅 & 사채업자 상태 (기본 5조, 조별 개별 초기 자금 설정 가능)
    const [teamCount, setTeamCount] = useState(5);
    const [initialCapital, setInitialCapital] = useState(100);
    const [teamStartingCapitals, setTeamStartingCapitals] = useState([100, 100, 100, 100, 100]);
    const [teams, setTeams] = useState(() => createInitialTeams(5, 100));
    const [teamAssetHistory, setTeamAssetHistory] = useState([]);
    const [minorityBonusEnabled, setMinorityBonusEnabled] = useState(true);
    const [selectedLoanTeamId, setSelectedLoanTeamId] = useState(1);
    const [loanSharkMsg, setLoanSharkMsg] = useState('필요한 만큼 얼마든지 빌려주지. 단, 이자는 100%야!');
    const [loanHistory, setLoanHistory] = useState([]);

    // 게임 가이드(초기 설명창) 모달 - 배팅온팩트 실행 시 호스트에게 가장 먼저 표시
    const [showGuideModal, setShowGuideModal] = useState(() => Boolean(isHost));

    // 조별 모바일 QR 배팅 상태 (스마트폰 참가자 & 호스트 QR 모달 + 중앙 결과 팝업 + 정산 확대 팝업 + 드럼롤 + 타이머 + 찌라시)
    const [showQrModal, setShowQrModal] = useState(false);
    const [showResultPopup, setShowResultPopup] = useState(false);
    const [showSettlementPopup, setShowSettlementPopup] = useState(false);
    const [revealCountdown, setRevealCountdown] = useState(null); // null | 3 | 2 | 1
    const countdownTimerRef = useRef(null);

    // 조별 토론 타이머 (기본값: '타이머 없음' 0초 / 60초 / 2분 / 3분 / 5분 / 10분)
    const [discussionDurationSec, setDiscussionDurationSec] = useState(0);
    const discussionDurationSecRef = useRef(0);
    discussionDurationSecRef.current = discussionDurationSec;
    const [timerLeftSec, setTimerLeftSec] = useState(0);
    const [timerRunning, setTimerRunning] = useState(false);

    // 여의도 비밀 찌라시 모달 (보유 현금 20% 구매)
    const [rumorModalInfo, setRumorModalInfo] = useState(null); // { teamName, cost, text }

    // 호스트 전용 시크릿 등락률 10배 토글 (기본 false = 원래 등락률 1배, 라운드 전환 시 자동 초기화)
    const [secretBoost10x, setSecretBoost10x] = useState(false);
    const [revealedBoost10x, setRevealedBoost10x] = useState(false);

    const [myMobileTeamId, setMyMobileTeamId] = useState(null);
    const [mobileDraftChoice, setMobileDraftChoice] = useState(null);
    const [mobileDraftAmount, setMobileDraftAmount] = useState(20);
    const [mobileDraftCard, setMobileDraftCard] = useState(null);
    const [mobileEditing, setMobileEditing] = useState(false);

    // 본인 베팅 상태
    const [myChoice, setMyChoice] = useState(null); // 'UP' | 'DOWN'
    const [isDoubleBet, setIsDoubleBet] = useState(false);
    const [myScore, setMyScore] = useState(0);
    const [myCombo, setMyCombo] = useState(0);
    const [myCorrectCount, setMyCorrectCount] = useState(0);
    const [myRoundHistory, setMyRoundHistory] = useState([]);

    // 온라인 참가자 실시간 투표 및 랭킹
    const [votes, setVotes] = useState({});
    const [playerStats, setPlayerStats] = useState({});

    // 커스텀 뉴스 추가 모달
    const [showAddModal, setShowAddModal] = useState(false);
    const [customForm, setCustomForm] = useState({
        year: '2025',
        month: '01월',
        category: 'IT_AI',
        headline: '',
        summary: '',
        easyHint: '',
        stockName: '',
        stockSector: '',
        priceAtNews: '',
        answer: 'UP',
        changePct: '+15.0%',
        explanation: ''
    });

    const initialBaseScoreRef = useRef(typeof baseScore === 'number' ? baseScore : 0);
    const scoredRoundRef = useRef(-1);
    const stateRef = useRef({});
    stateRef.current = {
        phase,
        deck,
        currentIndex,
        allowHint,
        showHint,
        votes,
        playerStats,
        selectedYear,
        selectedCategory,
        teams,
        teamAssetHistory,
        loanSharkMsg,
        revealedBoost10x
    };

    useEffect(() => {
        if (phase === 'setup' || phase === 'waiting') {
            initialBaseScoreRef.current = typeof baseScore === 'number' ? baseScore : 0;
        }
    }, [baseScore, phase]);

    // 필터링된 뉴스 풀
    const filteredNewsPool = useMemo(() => {
        return allNews.filter(item => {
            const matchYear = selectedYear === 'ALL' || String(item.year) === String(selectedYear);
            const matchCat = selectedCategory === 'ALL' || item.category === selectedCategory;
            return matchYear && matchCat;
        });
    }, [allNews, selectedYear, selectedCategory]);

    const currentNews = deck[currentIndex] || null;
    const isWideHostView = isHost || isScreen;

    // ==================== 아나운서 TTS 제어 로직 ====================
    const stopAnnouncer = useCallback(() => {
        ttsSessionRef.current += 1;
        ttsActiveUtteranceRef.current = null;
        if (ttsKaraokeTimerRef.current) {
            clearInterval(ttsKaraokeTimerRef.current);
            ttsKaraokeTimerRef.current = null;
        }
        if (typeof window !== 'undefined' && window.speechSynthesis) {
            try {
                window.speechSynthesis.cancel();
            } catch (e) {}
        }
        ttsCharIndexRef.current = -1;
        setTtsCharIndex(-1);
        setTtsStatus('idle');
        setIsBriefingFullscreen(false);
    }, []);

    const getFormattedNewsDate = useCallback((newsObj) => {
        if (!newsObj) return '';
        const yearNum = newsObj.year || 2023;
        const rawMonth = String(newsObj.month || '1월');
        const monthNum = parseInt(rawMonth.replace(/[^0-9]/g, ''), 10) || 1;
        let dayNum = newsObj.day ? parseInt(String(newsObj.day).replace(/[^0-9]/g, ''), 10) : 0;
        if (!dayNum || Number.isNaN(dayNum)) {
            const seedStr = String(newsObj.id || newsObj.headline || `${yearNum}_${monthNum}`);
            let hash = 0;
            for (let i = 0; i < seedStr.length; i++) {
                hash = ((hash << 5) - hash) + seedStr.charCodeAt(i);
                hash |= 0;
            }
            dayNum = (Math.abs(hash) % 26) + 2; // 2일 ~ 27일 사이 일관된 날짜
        }
        return `${yearNum}년 ${monthNum}월 ${dayNum}일`;
    }, []);

    const speakNewsArticle = useCallback((newsObj, easyMode, roundIdx) => {
        if (typeof window === 'undefined' || !window.speechSynthesis || !newsObj) return;
        const synth = window.speechSynthesis;
        try {
            synth.cancel();
        } catch (e) {}
        if (ttsKaraokeTimerRef.current) {
            clearInterval(ttsKaraokeTimerRef.current);
            ttsKaraokeTimerRef.current = null;
        }

        const sessionId = ++ttsSessionRef.current;
        const gender = roundIdx % 2 === 0 ? 'female' : 'male';
        setAnnouncerGender(gender);
        if (isHost) setIsBriefingFullscreen(true);

        const origTitle = easyMode ? (newsObj.easyHeadline || newsObj.headline) : newsObj.headline;
        const origBody = String(easyMode ? (newsObj.easySummary || newsObj.easyHint || newsObj.summary) : (newsObj.summary || '')).replace(/\n+/g, ' ');
        const dateLabel = getFormattedNewsDate(newsObj);
        const intro = `${dateLabel} 뉴스입니다.`;

        // 화면 표시용은 'XX', 아나운서 낭독용은 삐- 효과음 마커로 분리 치환
        const displayTitle = maskStockNameInText(origTitle, newsObj, 'XX');
        const displayBody = maskStockNameInText(origBody, newsObj, 'XX');
        const displayFullText = `${intro} ${displayTitle}. ${displayBody}`;

        const BEEP_TOKEN = '___BOF_BEEP___';
        const beepTitle = maskStockNameInText(origTitle, newsObj, ` ${BEEP_TOKEN} `);
        const beepBody = maskStockNameInText(origBody, newsObj, ` ${BEEP_TOKEN} `);
        const rawSpokenWithBeeps = `${intro} ${beepTitle}. ${beepBody}`;

        // 삐- 효과음 구간과 일반 텍스트 문장 구간을 순서대로 분해
        const spokenItems = [];
        let accLen = 0;
        const beepSplitParts = rawSpokenWithBeeps.split(BEEP_TOKEN);
        beepSplitParts.forEach((seg, sIdx) => {
            const cleanSeg = sanitizeForTTS(seg);
            if (cleanSeg) {
                const subChunks = splitTextForTTS(cleanSeg);
                for (const ch of subChunks) {
                    spokenItems.push({ type: 'text', text: ch, offset: accLen });
                    accLen += ch.length + 1;
                }
            }
            if (sIdx < beepSplitParts.length - 1) {
                spokenItems.push({ type: 'beep', offset: accLen });
                accLen += 3;
            }
        });

        const displayLen = Math.max(1, displayFullText.length);
        const spokenLen = Math.max(1, accLen);
        ttsFullLengthRef.current = displayLen;
        ttsCharIndexRef.current = 0;
        ttsLastBoundaryAtRef.current = 0;
        setTtsCharIndex(0);

        let hasStarted = false;
        let fallbackTimer = null;

        const finishSpeak = (triggerTimer) => {
            if (ttsSessionRef.current !== sessionId) return;
            ttsActiveUtteranceRef.current = null;
            if (ttsKaraokeTimerRef.current) {
                clearInterval(ttsKaraokeTimerRef.current);
                ttsKaraokeTimerRef.current = null;
            }
            ttsCharIndexRef.current = -1;
            setTtsCharIndex(-1);
            setTtsStatus('idle');
            setIsBriefingFullscreen(false);
            if (triggerTimer && discussionDurationSecRef.current > 0) {
                setTimerLeftSec(prev => (prev > 0 ? prev : discussionDurationSecRef.current));
                setTimerRunning(true);
            }
        };

        const startSpeak = () => {
            if (hasStarted || ttsSessionRef.current !== sessionId) return;
            hasStarted = true;
            if (fallbackTimer) {
                clearTimeout(fallbackTimer);
                fallbackTimer = null;
            }
            if (spokenItems.length === 0) {
                finishSpeak(false);
                return;
            }

            const picked = selectKoreanVoice(gender);
            const isRemoteVoice = Boolean(picked?.voice && picked.voice.localService === false);
            const baseRate = ttsRateRef.current || 2.0;
            // 클라우드/온라인 TTS는 2.0x 초과 시 음성이 깨지거나 다른 언어로 폴백되는 브라우저 버그가 있어 최대 2.0으로 제한
            const maxSafeRate = isRemoteVoice ? 2.0 : 2.5;
            const effectiveRate = gender === 'male'
                ? Number(Math.max(0.8, Math.min(maxSafeRate, baseRate - 0.03)).toFixed(2))
                : Number(Math.max(0.8, Math.min(maxSafeRate, baseRate)).toFixed(2));
            const effectivePitch = gender === 'male'
                ? (picked?.hasNativeGender ? 0.96 : 0.82)
                : (picked?.hasNativeGender ? 1.02 : 1.08);

            const speakChunk = (chunkIdx) => {
                if (ttsSessionRef.current !== sessionId) return;
                if (chunkIdx >= spokenItems.length) {
                    finishSpeak(true);
                    return;
                }

                const item = spokenItems[chunkIdx];
                const baseSpokenOffset = item.offset;

                // 종목명 위치에서는 방송국 '삐-' 효과음만 재생 후 다음 문장 이어서 낭독
                if (item.type === 'beep') {
                    const beepDisplayPos = Math.min(displayLen, Math.floor((baseSpokenOffset / spokenLen) * displayLen));
                    if (beepDisplayPos > ttsCharIndexRef.current) {
                        ttsCharIndexRef.current = beepDisplayPos;
                        setTtsCharIndex(beepDisplayPos);
                    }
                    playCensorBeep(280);
                    setTimeout(() => {
                        if (ttsSessionRef.current !== sessionId) return;
                        speakChunk(chunkIdx + 1);
                    }, 310);
                    return;
                }

                const chunkText = item.text;
                const utter = new SpeechSynthesisUtterance(chunkText);
                utter.lang = 'ko-KR';
                if (picked && picked.voice) {
                    utter.voice = picked.voice;
                }
                utter.pitch = effectivePitch;
                utter.rate = effectiveRate;
                ttsActiveUtteranceRef.current = utter;

                utter.onboundary = (ev) => {
                    if (ttsSessionRef.current !== sessionId) return;
                    if (typeof ev.charIndex === 'number' && ev.charIndex >= 0) {
                        ttsLastBoundaryAtRef.current = Date.now();
                        const globalSpokenPos = baseSpokenOffset + ev.charIndex;
                        const mappedPos = Math.min(displayLen, Math.floor((globalSpokenPos / spokenLen) * displayLen));
                        ttsCharIndexRef.current = mappedPos;
                        setTtsCharIndex(mappedPos);
                    }
                };

                utter.onstart = () => {
                    if (ttsSessionRef.current !== sessionId) return;
                    setTtsStatus('speaking');
                    const chunkStartDisplayPos = Math.min(displayLen, Math.floor((baseSpokenOffset / spokenLen) * displayLen));
                    if (chunkStartDisplayPos > ttsCharIndexRef.current) {
                        ttsCharIndexRef.current = chunkStartDisplayPos;
                        setTtsCharIndex(chunkStartDisplayPos);
                    }
                    if (!ttsKaraokeTimerRef.current) {
                        const charsPerTick = (5.9 * effectiveRate) * 0.07 * (displayLen / spokenLen);
                        ttsKaraokeTimerRef.current = setInterval(() => {
                            if (ttsSessionRef.current !== sessionId) {
                                clearInterval(ttsKaraokeTimerRef.current);
                                ttsKaraokeTimerRef.current = null;
                                return;
                            }
                            if (synth.paused) return;
                            if (Date.now() - ttsLastBoundaryAtRef.current < 350) return;
                            const nextPos = Math.min(displayLen, ttsCharIndexRef.current + charsPerTick);
                            ttsCharIndexRef.current = nextPos;
                            setTtsCharIndex(Math.floor(nextPos));
                        }, 70);
                    }
                };

                utter.onend = () => {
                    if (ttsSessionRef.current !== sessionId) return;
                    speakChunk(chunkIdx + 1);
                };

                utter.onerror = (ev) => {
                    if (ttsSessionRef.current !== sessionId) return;
                    // interrupted/canceled 외 오류 시 남은 문장을 중단하고 깔끔히 정리
                    if (ev?.error === 'interrupted' || ev?.error === 'canceled') return;
                    finishSpeak(false);
                };

                try {
                    synth.speak(utter);
                    setTtsStatus('speaking');
                } catch (e) {
                    finishSpeak(false);
                }
            };

            speakChunk(0);
        };

        // 브라우저 보이스 목록 로딩 지연 대응 (중복 실행 방지)
        const voices = synth.getVoices();
        if (voices && voices.length > 0) {
            fallbackTimer = setTimeout(startSpeak, 120);
        } else {
            const onVoicesReady = () => {
                synth.removeEventListener('voiceschanged', onVoicesReady);
                startSpeak();
            };
            synth.addEventListener('voiceschanged', onVoicesReady);
            fallbackTimer = setTimeout(() => {
                synth.removeEventListener('voiceschanged', onVoicesReady);
                startSpeak();
            }, 350);
        }
    }, [getFormattedNewsDate, isHost]);

    const handleTogglePauseTts = () => {
        if (typeof window === 'undefined' || !window.speechSynthesis) return;
        const synth = window.speechSynthesis;
        if (ttsStatus === 'speaking') {
            try {
                synth.pause();
                setTtsStatus('paused');
            } catch (e) {}
        } else if (ttsStatus === 'paused') {
            try {
                synth.resume();
                setTtsStatus('speaking');
            } catch (e) {}
        } else if (currentNews) {
            speakNewsArticle(currentNews, showHint, currentIndex);
        }
    };

    // 조별 토론 타이머 카운트다운 이펙트
    useEffect(() => {
        if (!timerRunning || phase !== 'news' || discussionDurationSec <= 0) return;
        const iv = setInterval(() => {
            setTimerLeftSec(prev => {
                if (prev <= 1) {
                    setTimerRunning(false);
                    try { playSound('wrong'); } catch (e) {}
                    return 0;
                }
                if (prev <= 6) {
                    try { playSound('step'); } catch (e) {}
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(iv);
    }, [timerRunning, phase, discussionDurationSec]);

    useEffect(() => {
        return () => {
            if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
        };
    }, []);

    // 뉴스 화면 진입 / 라운드 변경 / 쉬운 뉴스 전환 시 호스트에서 자동 음성 낭독
    useEffect(() => {
        if (!isHost) return;
        if (phase === 'news' && currentNews && autoTts) {
            speakNewsArticle(currentNews, showHint, currentIndex);
        } else {
            stopAnnouncer();
        }
        return () => {
            stopAnnouncer();
        };
    }, [phase, currentIndex, showHint, autoTts, isHost, currentNews, speakNewsArticle, stopAnnouncer]);

    // 언마운트 시 음성 정리
    useEffect(() => {
        return () => {
            if (typeof window !== 'undefined' && window.speechSynthesis) {
                try { window.speechSynthesis.cancel(); } catch (e) {}
            }
        };
    }, []);

    // ==================== 소켓 & 서브모니터 동기화 ====================
    const broadcastGameState = (overrides = {}) => {
        const cur = stateRef.current;
        const payload = {
            phase: overrides.phase !== undefined ? overrides.phase : cur.phase,
            deck: overrides.deck !== undefined ? overrides.deck : cur.deck,
            currentIndex: overrides.currentIndex !== undefined ? overrides.currentIndex : cur.currentIndex,
            allowHint: overrides.allowHint !== undefined ? overrides.allowHint : cur.allowHint,
            showHint: overrides.showHint !== undefined ? overrides.showHint : cur.showHint,
            votes: overrides.votes !== undefined ? overrides.votes : cur.votes,
            playerStats: overrides.playerStats !== undefined ? overrides.playerStats : cur.playerStats,
            selectedYear: overrides.selectedYear !== undefined ? overrides.selectedYear : cur.selectedYear,
            selectedCategory: overrides.selectedCategory !== undefined ? overrides.selectedCategory : cur.selectedCategory,
            revealedBoost10x: overrides.revealedBoost10x !== undefined ? overrides.revealedBoost10x : cur.revealedBoost10x
        };

        try {
            const bc = new BroadcastChannel('quizrun_betting_on_fact_sync');
            bc.postMessage({ type: 'BOF_STATE_SYNC', payload });
            setTimeout(() => { try { bc.close(); } catch (e) {} }, 150);
        } catch (e) {}

        if (socket && pin) {
            socket.emit('room:message', {
                pin: String(pin).trim(),
                event: 'betting_on_fact:state_sync',
                payload
            });
        }
    };

    useEffect(() => {
        let bc;
        const applySyncedState = (payload) => {
            if (!payload) return;
            if (payload.deck !== undefined) setDeck(payload.deck);
            if (payload.allowHint !== undefined) setAllowHint(payload.allowHint);
            if (payload.showHint !== undefined) setShowHint(payload.showHint);
            if (payload.votes !== undefined) setVotes(payload.votes);
            if (payload.playerStats !== undefined) setPlayerStats(payload.playerStats);
            if (payload.selectedYear !== undefined) setSelectedYear(payload.selectedYear);
            if (payload.selectedCategory !== undefined) setSelectedCategory(payload.selectedCategory);
            if (payload.teams !== undefined) setTeams(payload.teams);
            if (payload.teamAssetHistory !== undefined) setTeamAssetHistory(payload.teamAssetHistory);
            if (payload.loanSharkMsg !== undefined) setLoanSharkMsg(payload.loanSharkMsg);
            if (payload.revealedBoost10x !== undefined) setRevealedBoost10x(Boolean(payload.revealedBoost10x));

            if (payload.currentIndex !== undefined && payload.currentIndex !== stateRef.current.currentIndex) {
                setCurrentIndex(payload.currentIndex);
                setMyChoice(null);
                setIsDoubleBet(false);
                setMobileDraftChoice(null);
                setMobileEditing(false);
            }

            if (payload.phase !== undefined) {
                const prevPhase = stateRef.current.phase;
                setPhase(payload.phase);

                if (payload.phase === 'news' && prevPhase !== 'news') {
                    setMyChoice(null);
                    setIsDoubleBet(false);
                    playSound('submit');
                }
                if (payload.phase === 'setup') {
                    setMyChoice(null);
                    setIsDoubleBet(false);
                    setMyScore(0);
                    setMyCombo(0);
                    setMyCorrectCount(0);
                    setMyRoundHistory([]);
                    scoredRoundRef.current = -1;
                }
                if (payload.phase === 'final' && prevPhase !== 'final') {
                    playSound('fanfare');
                }
            }
        };

        if (isScreen) {
            try {
                bc = new BroadcastChannel('quizrun_betting_on_fact_sync');
                bc.onmessage = (e) => {
                    if (e.data?.type === 'BOF_STATE_SYNC' && e.data.payload) {
                        applySyncedState(e.data.payload);
                    }
                };
            } catch (e) {}
        }

        const handleRoomMessage = (msg) => {
            const { event, payload } = msg || {};
            if (!event) return;

            if (isHost) {
                if (event === 'betting_on_fact:vote' && payload && payload.nickname) {
                    const { nickname: voterName, roundIndex, choice, isDouble } = payload;
                    if (roundIndex !== stateRef.current.currentIndex || stateRef.current.phase !== 'news') return;

                    setVotes(prev => {
                        const next = {
                            ...prev,
                            [voterName]: { choice, isDouble: Boolean(isDouble) }
                        };
                        broadcastGameState({ votes: next });
                        return next;
                    });
                }
                if (event === 'betting_on_fact:team_bet' && payload && payload.teamId) {
                    const { roundIndex, teamId, choice, amount, activeCard } = payload;
                    if (roundIndex !== stateRef.current.currentIndex || stateRef.current.phase !== 'news') return;

                    setTeams(prev => {
                        const next = prev.map(t => {
                            if (t.id !== Number(teamId)) return t;
                            const safeAmt = Math.max(0, Math.min(t.cash, roundToWonManwon(amount)));
                            const validCard = (activeCard === 'double' && !t.usedDouble)
                                ? 'double'
                                : (activeCard === 'insurance' && !t.usedInsurance)
                                    ? 'insurance'
                                    : null;
                            return {
                                ...t,
                                betChoice: choice === 'UP' || choice === 'DOWN' ? choice : null,
                                betAmount: safeAmt,
                                activeCard: validCard,
                                betSubmitted: Boolean((choice === 'UP' || choice === 'DOWN') && safeAmt > 0)
                            };
                        });
                        const allDone = next.length > 0 && next.every(t => t.betSubmitted);
                        try { playSound(allDone ? 'correct' : 'step'); } catch (e) {}
                        broadcastGameState({ teams: next });
                        return next;
                    });
                }
                if (event === 'betting_on_fact:buy_rumor' && payload && payload.teamId) {
                    const { roundIndex, teamId } = payload;
                    if (roundIndex !== stateRef.current.currentIndex || stateRef.current.phase !== 'news') return;
                    setTeams(prev => {
                        const next = prev.map(t => {
                            if (t.id !== Number(teamId) || t.boughtRumor || t.cash <= 0) return t;
                            const cost = roundToWonManwon(t.cash * 0.2);
                            const nextCash = roundToWonManwon(Math.max(0, t.cash - cost));
                            return {
                                ...t,
                                cash: nextCash,
                                betAmount: Math.min(t.betAmount, nextCash),
                                boughtRumor: true
                            };
                        });
                        broadcastGameState({ teams: next });
                        return next;
                    });
                    try { playSound('correct'); } catch (e) {}
                }
                if (event === 'betting_on_fact:request_sync') {
                    broadcastGameState();
                }
            } else {
                if (event === 'betting_on_fact:state_sync' && payload) {
                    applySyncedState(payload);
                }
            }
        };

        if (socket) {
            socket.on('room:message', handleRoomMessage);
            if (!isHost && pin) {
                socket.emit('room:message', {
                    pin: String(pin).trim(),
                    event: 'betting_on_fact:request_sync',
                    payload: { nickname }
                });
            }
        }

        return () => {
            if (bc) try { bc.close(); } catch (e) {}
            if (socket) socket.off('room:message', handleRoomMessage);
        };
    }, [socket, pin, isHost, isScreen, nickname]);

    // 참가자(비호스트) 결과 정산
    useEffect(() => {
        if (isHost || isScreen) return;
        if (phase === 'result' && currentNews && scoredRoundRef.current !== currentIndex) {
            scoredRoundRef.current = currentIndex;
            const isCorrect = myChoice && myChoice === currentNews.answer;

            let delta = 0;
            if (myChoice) {
                if (isCorrect) {
                    const nextCombo = myCombo + 1;
                    const basePts = isDoubleBet ? 200 : 100;
                    const comboBonus = nextCombo >= 3 ? 30 : (nextCombo === 2 ? 15 : 0);
                    delta = basePts + comboBonus;
                    setMyCombo(nextCombo);
                    setMyCorrectCount(prev => prev + 1);
                    playSound('correct');
                } else {
                    delta = isDoubleBet ? -50 : 0;
                    setMyCombo(0);
                    playSound('wrong');
                }
            }

            const nextScore = Math.max(0, myScore + delta);
            setMyScore(nextScore);
            setMyRoundHistory(prev => [
                ...prev,
                {
                    newsId: currentNews.id,
                    headline: currentNews.headline,
                    stockName: currentNews.stockName,
                    choice: myChoice,
                    answer: currentNews.answer,
                    correct: Boolean(isCorrect),
                    points: delta
                }
            ]);

            if (onScoreUpdate) {
                onScoreUpdate(initialBaseScoreRef.current + nextScore);
            }

            if (socket && pin) {
                socket.emit('game:player_stream', {
                    pin: String(pin).trim(),
                    nickname,
                    groupId,
                    gameId: 'betting_on_fact',
                    score: initialBaseScoreRef.current + nextScore,
                    roundScore: nextScore,
                    baseScore: initialBaseScoreRef.current,
                    isAlive: true,
                    isFinished: currentIndex >= deck.length - 1,
                    gameData: {
                        statusText: isCorrect ? `🎯 적중! (+${delta}점)` : (myChoice ? '📉 예측 빗나감' : '⏳ 미참여'),
                        progressPct: Math.round(((currentIndex + 1) / Math.max(1, deck.length)) * 100)
                    }
                });
            }
        }
    }, [phase, currentIndex, currentNews, isHost, isScreen]);

    // 게임 시작 (호스트)
    const handleStartGame = () => {
        const pool = filteredNewsPool.length > 0 ? [...filteredNewsPool] : [...allNews];
        const shuffled = pool.sort(() => Math.random() - 0.5);
        const count = roundCount === 'ALL' ? shuffled.length : Math.min(Number(roundCount) || 5, shuffled.length);
        const selectedDeck = shuffled.slice(0, count);

        setDeck(selectedDeck);
        setCurrentIndex(0);
        setPhase('news');
        setShowHint(false);
        setMyChoice(null);
        setIsDoubleBet(false);
        setMyScore(0);
        setMyCombo(0);
        setMyCorrectCount(0);
        setMyRoundHistory([]);
        setVotes({});
        setPlayerStats({});
        scoredRoundRef.current = -1;

        const freshTeams = createInitialTeams(teamCount, initialCapital, teamStartingCapitals);
        const initHistory = [{
            round: 0,
            label: '시작',
            values: Object.fromEntries(freshTeams.map(t => [t.id, t.cash - t.debt]))
        }];
        setTeams(freshTeams);
        setTeamAssetHistory(initHistory);
        setSelectedLoanTeamId(1);
        setLoanHistory([]);
        setShowResultPopup(false);
        setRevealCountdown(null);
        setTimerLeftSec(discussionDurationSec);
        setTimerRunning(false);
        const startLoanMsg = '필요한 만큼 얼마든지 빌려주지. 단, 이자는 100%야!';
        setLoanSharkMsg(startLoanMsg);

        playSound('submit');
        broadcastGameState({
            phase: 'news',
            deck: selectedDeck,
            currentIndex: 0,
            allowHint,
            showHint: false,
            votes: {},
            playerStats: {},
            teams: freshTeams,
            teamAssetHistory: initHistory,
            loanSharkMsg: startLoanMsg
        });
    };

    // ==================== 조별 실전 배팅 & 사채업자 핸들러 ====================
    const handleApplyBulkCapital = (amt) => {
        const safeAmt = Math.max(0, Math.floor(Number(amt) || 0));
        setInitialCapital(safeAmt);
        setTeamStartingCapitals(Array.from({ length: teamCount }, () => safeAmt));
    };

    const handleSetSingleTeamStartCapital = (idx, rawVal) => {
        const safeAmt = Math.max(0, Math.floor(Number(rawVal) || 0));
        setTeamStartingCapitals(prev => {
            const next = Array.from({ length: teamCount }, (_, i) => (prev[i] !== undefined ? prev[i] : initialCapital));
            next[idx] = safeAmt;
            return next;
        });
    };

    const handleChangeTeamCount = (nextCount) => {
        const clamped = Math.max(2, Math.min(10, Number(nextCount) || 5));
        setTeamCount(clamped);
        setTeamStartingCapitals(prev =>
            Array.from({ length: clamped }, (_, i) => (prev[i] !== undefined ? prev[i] : initialCapital))
        );
        setTeams(prev => {
            const next = [];
            for (let i = 0; i < clamped; i++) {
                if (prev[i]) {
                    next.push(prev[i]);
                } else {
                    next.push({
                        id: i + 1,
                        name: `${i + 1}조`,
                        cash: initialCapital,
                        loanPrincipal: 0,
                        debt: 0,
                        betChoice: null,
                        betAmount: 0,
                        lastDelta: 0,
                        lastResult: null
                    });
                }
            }
            if (isHost) broadcastGameState({ teams: next });
            return next;
        });
        if (selectedLoanTeamId > clamped) setSelectedLoanTeamId(1);
    };

    const handleSelectTeamBet = (teamId, choice) => {
        if (!isHost || phase !== 'news') return;
        setTeams(prev => {
            const next = prev.map(t => {
                if (t.id !== teamId) return t;
                const autoAmt = choice && t.betAmount === 0 && t.cash > 0 ? Math.min(20, t.cash) : (choice ? t.betAmount : 0);
                return { ...t, betChoice: choice, betAmount: autoAmt, betSubmitted: Boolean(choice && autoAmt > 0) };
            });
            broadcastGameState({ teams: next });
            return next;
        });
        playSound('submit');
    };

    const handleAdjustTeamAmount = (teamId, delta) => {
        if (!isHost || phase !== 'news') return;
        setTeams(prev => {
            const next = prev.map(t => {
                if (t.id !== teamId) return t;
                const nextAmt = roundToWonManwon(Math.max(0, Math.min(t.cash, (t.betAmount || 0) + delta)));
                return { ...t, betAmount: nextAmt, betSubmitted: Boolean(t.betChoice && nextAmt > 0) };
            });
            broadcastGameState({ teams: next });
            return next;
        });
    };

    const handleSetTeamAmount = (teamId, rawVal) => {
        if (!isHost || phase !== 'news') return;
        const parsed = Math.max(0, roundToWonManwon(rawVal));
        setTeams(prev => {
            const next = prev.map(t => {
                if (t.id !== teamId) return t;
                const clamped = roundToWonManwon(Math.min(t.cash, parsed));
                return { ...t, betAmount: clamped, betSubmitted: Boolean(t.betChoice && clamped > 0) };
            });
            broadcastGameState({ teams: next });
            return next;
        });
    };

    // 조별 1회용 전략 카드 토글 (⚡2배 찬스 / 🛡️절반 보험)
    const handleToggleTeamCard = (teamId, cardType) => {
        if (!isHost || phase !== 'news') return;
        setTeams(prev => {
            const next = prev.map(t => {
                if (t.id !== teamId) return t;
                if (cardType === 'double' && t.usedDouble) return t;
                if (cardType === 'insurance' && t.usedInsurance) return t;
                return { ...t, activeCard: t.activeCard === cardType ? null : cardType };
            });
            broadcastGameState({ teams: next });
            return next;
        });
        playSound('submit');
    };

    // 조별 속보 찌라시 구매 (보유 현금의 20% 차감 후 비밀 힌트 열람)
    const handleBuyTeamRumor = (teamId) => {
        if (!isHost || phase !== 'news' || !currentNews) return;
        const target = teams.find(t => t.id === teamId);
        if (!target) return;
        const text = getSecretRumorText(currentNews);
        if (target.boughtRumor) {
            setRumorModalInfo({ teamName: target.name, cost: 0, text, alreadyBought: true });
            return;
        }
        if (target.cash <= 0) return;
        const cost = roundToWonManwon(target.cash * 0.2);
        setTeams(prev => {
            const next = prev.map(t => {
                if (t.id !== teamId) return t;
                const nextCash = roundToWonManwon(Math.max(0, t.cash - cost));
                return {
                    ...t,
                    cash: nextCash,
                    betAmount: Math.min(t.betAmount, nextCash),
                    boughtRumor: true
                };
            });
            broadcastGameState({ teams: next });
            return next;
        });
        playSound('correct');
        setRumorModalInfo({ teamName: target.name, cost, text, alreadyBought: false });
    };

    // 스마트폰 참가자: 속보 찌라시 구매 요청 (현금 20%)
    const handleBuyMobileRumor = (teamId) => {
        if (phase !== 'news' || isHost || isScreen || !socket || !pin) return;
        playSound('correct');
        socket.emit('room:message', {
            pin: String(pin).trim(),
            event: 'betting_on_fact:buy_rumor',
            payload: { roundIndex: currentIndex, teamId }
        });
    };

    // 스마트폰 참가자: 우리 조 배팅 확정 전송
    const handleSubmitMobileTeamBet = (teamId, choice, amount, activeCard = null) => {
        if (phase !== 'news' || isHost || isScreen || !socket || !pin) return;
        setMobileEditing(false);
        setMyChoice(choice);
        playSound('submit');
        socket.emit('room:message', {
            pin: String(pin).trim(),
            event: 'betting_on_fact:team_bet',
            payload: {
                roundIndex: currentIndex,
                teamId,
                choice,
                amount,
                activeCard,
                submittedBy: nickname
            }
        });
    };

    const handleBorrowLoan = (teamId, amount) => {
        if (!isHost) return;
        const target = teams.find(t => t.id === teamId);
        if (!target) return;
        const actualBorrow = Math.max(0, Math.floor(Number(amount) || 0));
        if (actualBorrow <= 0) return;

        // 뒤로가기(취소)용 스냅샷 저장
        const snapshot = teams.map(t => ({ ...t }));
        setLoanHistory(prev => [...prev.slice(-19), { teams: snapshot, msg: loanSharkMsg, desc: `${target.name} ${formatManwon(actualBorrow)} 대출` }]);

        // 이자 100%: 원금 actualBorrow + 이자 actualBorrow = 총 상환액 actualBorrow * 2 (금액 무제한 허용)
        const repayAdded = actualBorrow * 2;
        const nextMsg = `${target.name} ${formatManwon(actualBorrow)} 대출 완료! 이자 100% 포함 총 ${formatManwon(repayAdded)} 갚아야 해.`;
        setLoanSharkMsg(nextMsg);
        setTeams(prev => {
            const next = prev.map(t => (
                t.id === teamId
                    ? {
                        ...t,
                        cash: t.cash + actualBorrow,
                        loanPrincipal: (t.loanPrincipal || 0) + actualBorrow,
                        debt: t.debt + repayAdded
                    }
                    : t
            ));
            broadcastGameState({ teams: next, loanSharkMsg: nextMsg });
            return next;
        });
        playSound('correct');
    };

    const handleUndoLoan = () => {
        if (!isHost || loanHistory.length === 0) return;
        const last = loanHistory[loanHistory.length - 1];
        setLoanHistory(prev => prev.slice(0, -1));
        const undoMsg = `↩️ 취소 완료: ${last.desc} 내역을 되돌렸습니다.`;
        setTeams(last.teams);
        setLoanSharkMsg(undoMsg);
        broadcastGameState({ teams: last.teams, loanSharkMsg: undoMsg });
        playSound('submit');
    };

    const handleEndGameEarly = () => {
        if (!isHost) return;
        stopAnnouncer();
        setPhase('final');
        playSound('fanfare');
        broadcastGameState({
            phase: 'final',
            teams
        });
    };

    const handleRepayLoan = (teamId, amount) => {
        if (!isHost || amount <= 0) return;
        const target = teams.find(t => t.id === teamId);
        if (!target) return;
        const repay = Math.min(amount, target.debt, target.cash);
        if (repay <= 0) return;
        const snapshot = teams.map(t => ({ ...t }));
        setLoanHistory(prev => [...prev.slice(-19), { teams: snapshot, msg: loanSharkMsg, desc: `${target.name} ${formatManwon(repay)} 상환` }]);
        const remainDebt = target.debt - repay;
        const nextMsg = remainDebt === 0
            ? `허어… ${target.name} 전액 상환이라니! 다음에도 돈 필요하면 언제든 들르게!`
            : `${target.name} ${formatManwon(repay)} 상환 확인! 남은 빚은 ${formatManwon(remainDebt)}이네.`;
        setLoanSharkMsg(nextMsg);
        setTeams(prev => {
            const next = prev.map(t => {
                if (t.id !== teamId) return t;
                const nextCash = t.cash - repay;
                return {
                    ...t,
                    cash: nextCash,
                    debt: t.debt - repay,
                    betAmount: Math.min(t.betAmount, nextCash)
                };
            });
            broadcastGameState({ teams: next, loanSharkMsg: nextMsg });
            return next;
        });
        playSound('submit');
    };

    const handleSelectChoice = (choice) => {
        if (phase !== 'news' || isScreen) return;
        setMyChoice(choice);
        playSound('submit');

        if (!isHost && socket && pin) {
            socket.emit('room:message', {
                pin: String(pin).trim(),
                event: 'betting_on_fact:vote',
                payload: {
                    nickname,
                    roundIndex: currentIndex,
                    choice,
                    isDouble: isDoubleBet
                }
            });
        }
    };

    const handleToggleDouble = () => {
        if (phase !== 'news' || isScreen) return;
        const nextDouble = !isDoubleBet;
        setIsDoubleBet(nextDouble);
        if (myChoice && !isHost && socket && pin) {
            socket.emit('room:message', {
                pin: String(pin).trim(),
                event: 'betting_on_fact:vote',
                payload: {
                    nickname,
                    roundIndex: currentIndex,
                    choice: myChoice,
                    isDouble: nextDouble
                }
            });
        }
    };

    const handleRevealResult = () => {
        if (!isHost || !currentNews) return;
        stopAnnouncer();

        if (myChoice) {
            const isCorrect = myChoice === currentNews.answer;
            let delta = 0;
            if (isCorrect) {
                const nextCombo = myCombo + 1;
                const basePts = isDoubleBet ? 200 : 100;
                const comboBonus = nextCombo >= 3 ? 30 : (nextCombo === 2 ? 15 : 0);
                delta = basePts + comboBonus;
                setMyCombo(nextCombo);
                setMyCorrectCount(prev => prev + 1);
                playSound('correct');
            } else {
                delta = isDoubleBet ? -50 : 0;
                setMyCombo(0);
                playSound('wrong');
            }
            const nextScore = Math.max(0, myScore + delta);
            setMyScore(nextScore);
            setMyRoundHistory(prev => [
                ...prev,
                {
                    newsId: currentNews.id,
                    headline: currentNews.headline,
                    stockName: currentNews.stockName,
                    choice: myChoice,
                    answer: currentNews.answer,
                    correct: isCorrect,
                    points: delta
                }
            ]);
        } else {
            playSound('correct');
        }

        const nextStats = { ...playerStats };
        Object.entries(votes).forEach(([pName, voteData]) => {
            const prevStat = nextStats[pName] || { score: 0, correct: 0, total: 0, combo: 0 };
            const isCorrect = voteData.choice === currentNews.answer;
            let delta = 0;
            let nextCombo = 0;

            if (isCorrect) {
                nextCombo = prevStat.combo + 1;
                const basePts = voteData.isDouble ? 200 : 100;
                const comboBonus = nextCombo >= 3 ? 30 : (nextCombo === 2 ? 15 : 0);
                delta = basePts + comboBonus;
            } else {
                delta = voteData.isDouble ? -50 : 0;
            }

            const updatedScore = Math.max(0, prevStat.score + delta);
            nextStats[pName] = {
                score: updatedScore,
                correct: prevStat.correct + (isCorrect ? 1 : 0),
                total: prevStat.total + 1,
                combo: nextCombo,
                lastDelta: delta,
                lastCorrect: isCorrect
            };

            if (socket && pin && delta !== 0) {
                socket.emit('host:adjustScore', {
                    pin: String(pin).trim(),
                    nickname: pName,
                    amount: delta
                });
            }
        });

        // 등락률 기반 실전 정산 (기본 원래 등락률 1배, 호스트 시크릿 토글 활성화 시 10배) + ⚡2배 + 🛡️절반보험 + 🎯소수파 보너스(+20%)
        const isBoosted = Boolean(secretBoost10x);
        const { rawPctNum, appliedPctNum, pctRatio } = getEffectiveChangeInfo(currentNews, isBoosted);
        const upTeamCnt = teams.filter(t => t.betChoice === 'UP' && t.betAmount > 0).length;
        const downTeamCnt = teams.filter(t => t.betChoice === 'DOWN' && t.betAmount > 0).length;
        const winSideCnt = currentNews.answer === 'UP' ? upTeamCnt : downTeamCnt;
        const loseSideCnt = currentNews.answer === 'UP' ? downTeamCnt : upTeamCnt;
        const minorityTriggered = Boolean(minorityBonusEnabled && winSideCnt > 0 && loseSideCnt > 0 && winSideCnt < loseSideCnt);

        const settledTeams = teams.map(t => {
            let nextCash = roundToWonManwon(t.cash);
            let lastDelta = 0;
            let lastResult = 'none';
            let lastMinorityBonus = false;
            let usedDouble = Boolean(t.usedDouble);
            let usedInsurance = Boolean(t.usedInsurance);
            if (t.betChoice && t.betAmount > 0) {
                if (t.activeCard === 'double') usedDouble = true;
                if (t.activeCard === 'insurance') usedInsurance = true;
                if (t.betChoice === currentNews.answer) {
                    let gain = roundToWonManwon(t.betAmount * pctRatio);
                    if (t.activeCard === 'double') gain = roundToWonManwon(gain * 2);
                    if (minorityTriggered) {
                        gain = roundToWonManwon(gain * 1.2);
                        lastMinorityBonus = true;
                    }
                    nextCash = roundToWonManwon(nextCash + gain);
                    lastDelta = gain;
                    lastResult = 'win';
                } else {
                    let loss = roundToWonManwon(t.betAmount * pctRatio);
                    if (t.activeCard === 'insurance') loss = roundToWonManwon(loss * 0.5);
                    nextCash = roundToWonManwon(Math.max(0, nextCash - loss));
                    lastDelta = -loss;
                    lastResult = 'lose';
                }
            }
            return {
                ...t,
                cash: nextCash,
                usedDouble,
                usedInsurance,
                lastPrevCash: roundToWonManwon(t.cash),
                lastDelta,
                lastResult,
                lastMinorityBonus,
                lastBetAmount: roundToWonManwon(t.betAmount || 0),
                lastRawPct: rawPctNum,
                lastAppliedPct: appliedPctNum
            };
        });

        const nextHistory = [
            ...teamAssetHistory,
            {
                round: currentIndex + 1,
                label: `${currentIndex + 1}R`,
                values: Object.fromEntries(settledTeams.map(t => [t.id, t.cash - t.debt]))
            }
        ];

        setTeams(settledTeams);
        setTeamAssetHistory(nextHistory);
        setPlayerStats(nextStats);
        setRevealedBoost10x(isBoosted);
        setTimerRunning(false);
        setRevealCountdown(null);
        setPhase('result');
        setShowResultPopup(true);
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
        broadcastGameState({
            phase: 'result',
            playerStats: nextStats,
            teams: settledTeams,
            teamAssetHistory: nextHistory,
            revealedBoost10x: isBoosted
        });
    };

    const handleRevealResultRef = useRef(handleRevealResult);
    handleRevealResultRef.current = handleRevealResult;

    // 🥁 3-2-1 드럼롤 카운트다운 후 드라마틱 결과 공개
    const handleStartRevealCountdown = () => {
        if (!isHost || !currentNews) return;
        stopAnnouncer();
        setTimerRunning(false);
        if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
        let sec = 3;
        setRevealCountdown(3);
        try { playSound('step'); } catch (e) {}
        countdownTimerRef.current = setInterval(() => {
            sec -= 1;
            if (sec >= 1) {
                setRevealCountdown(sec);
                try { playSound('step'); } catch (e) {}
            } else {
                clearInterval(countdownTimerRef.current);
                countdownTimerRef.current = null;
                setRevealCountdown(null);
                handleRevealResultRef.current();
            }
        }, 720);
    };

    const handleSkipRevealCountdown = () => {
        if (countdownTimerRef.current) {
            clearInterval(countdownTimerRef.current);
            countdownTimerRef.current = null;
        }
        setRevealCountdown(null);
        handleRevealResultRef.current();
    };

    const handleNextRound = () => {
        if (!isHost) return;
        stopAnnouncer();
        setShowResultPopup(false);
        setShowSettlementPopup(false);
        setSecretBoost10x(false);
        setRevealedBoost10x(false);
        if (currentIndex + 1 < deck.length) {
            const nextIdx = currentIndex + 1;
            const clearedTeams = teams.map(t => ({
                ...t,
                betChoice: null,
                betAmount: 0,
                betSubmitted: false,
                activeCard: null,
                boughtRumor: false,
                lastDelta: 0,
                lastResult: null
            }));
            setTeams(clearedTeams);
            setTimerLeftSec(discussionDurationSec);
            setTimerRunning(false);
            setRumorModalInfo(null);
            setCurrentIndex(nextIdx);
            setPhase('news');
            setShowHint(false);
            setMyChoice(null);
            setIsDoubleBet(false);
            setVotes({});
            playSound('submit');
            broadcastGameState({
                phase: 'news',
                currentIndex: nextIdx,
                showHint: false,
                votes: {},
                teams: clearedTeams
            });
        } else {
            setPhase('final');
            playSound('fanfare');
            broadcastGameState({
                phase: 'final',
                teams
            });
        }
    };

    const handleBackToSetup = () => {
        stopAnnouncer();
        setPhase('setup');
        setMyChoice(null);
        setIsDoubleBet(false);
        setVotes({});
        broadcastGameState({
            phase: 'setup',
            votes: {}
        });
    };

    const handleSaveCustomNews = (e) => {
        e.preventDefault();
        if (!customForm.headline.trim() || !customForm.stockName.trim()) return;
        const isUp = customForm.answer === 'UP';
        const newItem = {
            id: `bof_custom_${Date.now()}`,
            year: customForm.year || '2025',
            month: customForm.month || '01월',
            category: customForm.category || 'IT_AI',
            headline: customForm.headline.trim(),
            summary: customForm.summary.trim() || customForm.headline.trim(),
            easyHeadline: customForm.headline.trim(),
            easySummary: customForm.easyHint.trim() || customForm.summary.trim() || customForm.headline.trim(),
            stockName: customForm.stockName.trim(),
            stockSector: customForm.stockSector.trim() || '커스텀 종목',
            priceAtNews: customForm.priceAtNews.trim() || '당시 기준가',
            priceAfter: customForm.changePct.trim() || (isUp ? '+15.0%' : '-12.0%'),
            relatedStocks: [],
            answer: customForm.answer,
            changePct: customForm.changePct.trim() || (isUp ? '+15.0%' : '-12.0%'),
            chartPoints: isUp ? [100, 103, 106, 111, 115, 118, 120] : [100, 97, 94, 90, 88, 86, 85],
            explanation: customForm.explanation.trim() || '뉴스 발표 이후 시장의 투자 심리가 주가에 반영되었습니다.',
            isTwist: false
        };
        addCustomBettingNews(newItem);
        setAllNews(getSavedBettingNews());
        setShowAddModal(false);
        setCustomForm({
            year: '2025',
            month: '01월',
            category: 'IT_AI',
            headline: '',
            summary: '',
            easyHint: '',
            stockName: '',
            stockSector: '',
            priceAtNews: '',
            answer: 'UP',
            changePct: '+15.0%',
            explanation: ''
        });
    };

    const voteSummary = useMemo(() => {
        const list = Object.values(votes);
        const total = list.length;
        const upCount = list.filter(v => v.choice === 'UP').length;
        const downCount = list.filter(v => v.choice === 'DOWN').length;
        const upPct = total > 0 ? Math.round((upCount / total) * 100) : 50;
        const downPct = total > 0 ? 100 - upPct : 50;
        return { total, upCount, downCount, upPct, downPct };
    }, [votes]);

    const sortedRankings = useMemo(() => {
        return Object.entries(playerStats)
            .map(([name, stat]) => ({ name, ...stat }))
            .sort((a, b) => b.score - a.score || b.correct - a.correct);
    }, [playerStats]);

    const categoryMeta = (catId) => BETTING_CATEGORIES.find(c => c.id === catId) || BETTING_CATEGORIES[0];

    // =========================================================================
    // RENDER 1: 참가자 / 서브모니터 대기 화면
    // =========================================================================
    if (!isHost && (phase === 'waiting' || phase === 'setup')) {
        return (
            <div style={{
                width: '100%',
                maxWidth: isScreen ? '900px' : '520px',
                margin: '0 auto',
                padding: '2.5rem 1.5rem',
                textAlign: 'center',
                background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                borderRadius: '24px',
                color: '#ffffff',
                boxShadow: '0 14px 34px rgba(15, 23, 42, 0.25)',
                boxSizing: 'border-box'
            }}>
                <div style={{
                    width: '80px',
                    height: '80px',
                    margin: '0 auto 16px',
                    borderRadius: '22px',
                    background: 'linear-gradient(135deg, #ef4444 0%, #f59e0b 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '2.5rem',
                    boxShadow: '0 8px 20px rgba(239, 68, 68, 0.35)'
                }}>
                    📰
                </div>
                <h2 style={{ margin: '0 0 10px', fontSize: isScreen ? '2.2rem' : '1.5rem', fontWeight: '950' }}>
                    배팅온팩트 (Betting on Fact)
                </h2>
                <p style={{ margin: '0 0 20px', fontSize: isScreen ? '1.25rem' : '0.96rem', color: '#cbd5e1', lineHeight: 1.55 }}>
                    실제 역사 속 뉴스를 보고 관련주가<br />
                    <strong style={{ color: '#f87171' }}>📈 오를지</strong> <strong style={{ color: '#60a5fa' }}>📉 떨어질지</strong> 예측하는 게임입니다!
                </p>
                <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '12px 22px',
                    borderRadius: '999px',
                    background: 'rgba(255,255,255,0.1)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    fontSize: isScreen ? '1.1rem' : '0.9rem',
                    fontWeight: '850',
                    color: '#fde68a'
                }}>
                    <Sparkles size={18} /> 호스트가 뉴스 주제를 선택하고 있습니다...
                </div>
            </div>
        );
    }

    // =========================================================================
    // RENDER 2: 호스트 설정 화면 (와이드 풀스크린)
    // =========================================================================
    if (isHost && phase === 'setup') {
        return (
            <div style={{
                width: '100%',
                maxWidth: '1320px',
                margin: '0 auto',
                padding: '10px 14px',
                boxSizing: 'border-box',
                textAlign: 'left'
            }}>
                {/* 상단 타이틀 배너 */}
                <div style={{
                    background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #312e81 100%)',
                    borderRadius: '20px',
                    padding: '20px 26px',
                    color: '#ffffff',
                    marginBottom: '16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px',
                    boxShadow: '0 10px 24px rgba(15, 23, 42, 0.2)'
                }}>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                            <span style={{
                                background: '#ef4444',
                                color: '#fff',
                                fontSize: '0.78rem',
                                fontWeight: '900',
                                padding: '3px 10px',
                                borderRadius: '6px',
                                letterSpacing: '0.5px'
                            }}>ON AIR · 100 NEWS ARCHIVE</span>
                            <span style={{ fontSize: '0.86rem', color: '#93c5fd', fontWeight: '700' }}>
                                {participants.length > 0 ? `🟢 온라인 ${participants.length}명 대기 중` : '🖥️ 오프라인 / 대형 화면 스튜디오 준비됨'}
                            </span>
                        </div>
                        <h2 style={{ margin: 0, fontSize: '1.8rem', fontWeight: '950', letterSpacing: '-0.5px' }}>
                            📰 배팅온팩트 (Betting on Fact)
                        </h2>
                        <p style={{ margin: '5px 0 0', fontSize: '0.96rem', color: '#cbd5e1' }}>
                            연도별·섹터별 실제 뉴스와 아나운서 음성을 듣고 관련주의 <strong>상승(UP) · 하락(DOWN)</strong>을 맞혀보세요!
                        </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            onClick={() => setShowGuideModal(true)}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '10px 15px',
                                borderRadius: '12px',
                                border: '1.5px solid #fde047',
                                background: 'rgba(250, 204, 21, 0.16)',
                                color: '#fde047',
                                fontWeight: '900',
                                fontSize: '0.9rem',
                                cursor: 'pointer'
                            }}
                        >
                            📖 게임 방법
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowAddModal(true)}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '10px 16px',
                                borderRadius: '12px',
                                border: '1px solid rgba(255,255,255,0.28)',
                                background: 'rgba(255,255,255,0.12)',
                                color: '#ffffff',
                                fontWeight: '850',
                                fontSize: '0.9rem',
                                cursor: 'pointer'
                            }}
                        >
                            <Plus size={18} /> 나만의 뉴스 추가
                        </button>
                    </div>
                </div>

                {/* 필터 선택 카드 */}
                <div style={{
                    background: '#ffffff',
                    borderRadius: '20px',
                    border: '1.5px solid #e2e8f0',
                    padding: '20px 24px',
                    boxShadow: '0 4px 14px rgba(0,0,0,0.04)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '18px'
                }}>
                    {/* 1. 주식 섹터 선택 */}
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '1rem', fontWeight: '900', color: '#1e293b', marginBottom: '10px' }}>
                            <Filter size={16} color="#3b82f6" /> 주식 섹터별 뉴스 선택 (10개 섹터)
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                            {BETTING_CATEGORIES.map(cat => {
                                const active = selectedCategory === cat.id;
                                return (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        onClick={() => setSelectedCategory(cat.id)}
                                        style={{
                                            padding: '9px 14px',
                                            borderRadius: '11px',
                                            border: active ? `2px solid ${cat.color}` : '1.5px solid #e2e8f0',
                                            background: active ? `${cat.color}18` : '#f8fafc',
                                            color: active ? cat.color : '#475569',
                                            fontWeight: active ? '900' : '700',
                                            fontSize: '0.92rem',
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '6px'
                                        }}
                                    >
                                        <span>{cat.icon}</span>
                                        <span>{cat.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* 2. 연도별 선택 */}
                    <div>
                        <div style={{ fontSize: '1rem', fontWeight: '900', color: '#1e293b', marginBottom: '10px' }}>
                            📅 연도별 타임머신 필터 (연도별 10개 · 총 100개)
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                            {BETTING_YEARS.map(yr => {
                                const active = selectedYear === yr;
                                return (
                                    <button
                                        key={yr}
                                        type="button"
                                        onClick={() => setSelectedYear(yr)}
                                        style={{
                                            padding: '8px 14px',
                                            borderRadius: '10px',
                                            border: active ? '2px solid #2563eb' : '1.5px solid #e2e8f0',
                                            background: active ? '#2563eb' : '#f8fafc',
                                            color: active ? '#ffffff' : '#475569',
                                            fontWeight: '850',
                                            fontSize: '0.9rem',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        {yr === 'ALL' ? '전체 연도 (100개)' : `${yr}년`}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* 3. 라운드 수 & 옵션 */}
                    <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '14px',
                        paddingTop: '14px',
                        borderTop: '1px solid #f1f5f9'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.94rem', fontWeight: '900', color: '#1e293b' }}>🎯 진행 라운드:</span>
                            {[3, 5, 10, 'ALL'].map(cnt => (
                                <button
                                    key={cnt}
                                    type="button"
                                    onClick={() => setRoundCount(cnt)}
                                    style={{
                                        padding: '7px 14px',
                                        borderRadius: '9px',
                                        border: roundCount === cnt ? '2px solid #0f172a' : '1.5px solid #cbd5e1',
                                        background: roundCount === cnt ? '#0f172a' : '#ffffff',
                                        color: roundCount === cnt ? '#ffffff' : '#334155',
                                        fontWeight: '850',
                                        fontSize: '0.88rem',
                                        cursor: 'pointer'
                                    }}
                                >
                                    {cnt === 'ALL' ? `전체 (${filteredNewsPool.length})` : `${cnt}문제`}
                                </button>
                            ))}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.94rem', fontWeight: '900', color: '#1e293b' }}>⏱️ 토론 타이머:</span>
                            {DISCUSSION_TIMER_OPTIONS.map(opt => (
                                <button
                                    key={opt.sec}
                                    type="button"
                                    onClick={() => {
                                        setDiscussionDurationSec(opt.sec);
                                        setTimerLeftSec(opt.sec);
                                    }}
                                    style={{
                                        padding: '6px 11px',
                                        borderRadius: '9px',
                                        border: discussionDurationSec === opt.sec ? '2px solid #2563eb' : '1.5px solid #cbd5e1',
                                        background: discussionDurationSec === opt.sec ? '#2563eb' : '#ffffff',
                                        color: discussionDurationSec === opt.sec ? '#ffffff' : '#334155',
                                        fontWeight: '850',
                                        fontSize: '0.84rem',
                                        cursor: 'pointer'
                                    }}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                            <label style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                fontSize: '0.88rem',
                                fontWeight: '850',
                                color: '#1e3a8a',
                                cursor: 'pointer',
                                background: '#eff6ff',
                                border: '1px solid #93c5fd',
                                padding: '6px 14px',
                                borderRadius: '10px'
                            }}>
                                <input
                                    type="checkbox"
                                    checked={autoTts}
                                    onChange={(e) => setAutoTts(e.target.checked)}
                                />
                                🎙️ 남녀 아나운서 자동 음성 낭독
                            </label>

                            <label style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                fontSize: '0.88rem',
                                fontWeight: '850',
                                color: '#854d0e',
                                cursor: 'pointer',
                                background: '#fefce8',
                                border: '1px solid #fde047',
                                padding: '6px 14px',
                                borderRadius: '10px'
                            }}>
                                <input
                                    type="checkbox"
                                    checked={allowHint}
                                    onChange={(e) => setAllowHint(e.target.checked)}
                                />
                                🐣 쉬운 뉴스 전환 허용
                            </label>

                            <label style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                fontSize: '0.88rem',
                                fontWeight: '850',
                                color: '#065f46',
                                cursor: 'pointer',
                                background: '#ecfdf5',
                                border: '1px solid #6ee7b7',
                                padding: '6px 14px',
                                borderRadius: '10px'
                            }}>
                                <input
                                    type="checkbox"
                                    checked={minorityBonusEnabled}
                                    onChange={(e) => setMinorityBonusEnabled(e.target.checked)}
                                />
                                🎯 소수파 역전 보너스 (+20%)
                            </label>
                        </div>
                    </div>

                    {/* 4. 조별 자금 & 사채업자 배팅 설정 (조별 개별 초기 자금 설정 지원) */}
                    <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                        padding: '12px 14px',
                        borderRadius: '14px',
                        background: 'linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%)',
                        border: '1.5px solid #bfdbfe'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.92rem', fontWeight: '900', color: '#0f172a' }}>👥 참여 조 수:</span>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#ffffff', padding: '3px 7px', borderRadius: '10px', border: '1.5px solid #cbd5e1' }}>
                                    <button
                                        type="button"
                                        onClick={() => handleChangeTeamCount(Math.max(2, teamCount - 1))}
                                        style={{ width: '26px', height: '26px', borderRadius: '7px', border: 'none', background: '#e2e8f0', color: '#0f172a', fontWeight: '950', cursor: 'pointer', fontSize: '1rem' }}
                                    >−</button>
                                    <span style={{ fontSize: '0.92rem', fontWeight: '950', color: '#1d4ed8', minWidth: '40px', textAlign: 'center' }}>{teamCount}개 조</span>
                                    <button
                                        type="button"
                                        onClick={() => handleChangeTeamCount(Math.min(10, teamCount + 1))}
                                        style={{ width: '26px', height: '26px', borderRadius: '7px', border: 'none', background: '#1d4ed8', color: '#ffffff', fontWeight: '950', cursor: 'pointer', fontSize: '1rem' }}
                                    >+</button>
                                </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.88rem', fontWeight: '900', color: '#0f172a' }}>💵 일괄 초기 자금:</span>
                                {[50, 100, 300, 500].map(amt => (
                                    <button
                                        key={amt}
                                        type="button"
                                        onClick={() => handleApplyBulkCapital(amt)}
                                        style={{
                                            padding: '5px 10px',
                                            borderRadius: '8px',
                                            border: initialCapital === amt ? '2px solid #2563eb' : '1.5px solid #cbd5e1',
                                            background: initialCapital === amt ? '#2563eb' : '#ffffff',
                                            color: initialCapital === amt ? '#ffffff' : '#334155',
                                            fontWeight: '900',
                                            fontSize: '0.82rem',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        {amt}만원
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* 조별 개별 시작 금액 설정 */}
                        <div>
                            <div style={{ fontSize: '0.78rem', fontWeight: '850', color: '#475569', marginBottom: '6px' }}>
                                ✏️ 각 조별 시작 금액 개별 설정 (조마다 다르게 시작 가능 · 만원 단위):
                            </div>
                            <div style={{
                                display: 'grid',
                                gridTemplateColumns: `repeat(${Math.min(5, teamCount)}, minmax(0, 1fr))`,
                                gap: '7px'
                            }}>
                                {Array.from({ length: teamCount }, (_, idx) => (
                                    <div key={idx} style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        background: '#ffffff',
                                        padding: '5px 8px',
                                        borderRadius: '9px',
                                        border: '1px solid #cbd5e1'
                                    }}>
                                        <span style={{ fontSize: '0.82rem', fontWeight: '950', color: '#1e3a8a', flexShrink: 0 }}>{idx + 1}조</span>
                                        <input
                                            type="number"
                                            min={0}
                                            step={10}
                                            value={teamStartingCapitals[idx] !== undefined ? teamStartingCapitals[idx] : initialCapital}
                                            onChange={(e) => handleSetSingleTeamStartCapital(idx, e.target.value)}
                                            style={{
                                                width: '100%',
                                                minWidth: 0,
                                                padding: '3px 5px',
                                                borderRadius: '6px',
                                                border: '1px solid #94a3b8',
                                                fontSize: '0.84rem',
                                                fontWeight: '900',
                                                textAlign: 'right',
                                                color: '#0f172a'
                                            }}
                                        />
                                        <span style={{ fontSize: '0.74rem', fontWeight: '800', color: '#64748b', flexShrink: 0 }}>만</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* 시작 버튼 & 조별 모바일 배팅 QR 코드 */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginTop: '6px', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                            {joinUrl && (
                                <div
                                    onClick={() => setShowQrModal(true)}
                                    title="클릭하면 QR 코드가 화면 가득 크게 확대됩니다"
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '12px',
                                        background: '#ffffff',
                                        border: '2px solid #3b82f6',
                                        borderRadius: '16px',
                                        padding: '10px 14px',
                                        cursor: 'pointer',
                                        boxShadow: '0 4px 14px rgba(37, 99, 235, 0.14)'
                                    }}
                                >
                                    <QRCode value={joinUrl} size={92} />
                                    <div style={{ lineHeight: 1.4 }}>
                                        <div style={{ fontSize: '0.9rem', fontWeight: '950', color: '#1e3a8a' }}>📱 조별 모바일 배팅 QR</div>
                                        <div style={{ fontSize: '0.76rem', color: '#475569', fontWeight: '700' }}>스캔하면 폰에서 조 선택 후 직접 배팅!</div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                                            {pin && <span style={{ fontSize: '0.76rem', color: '#2563eb', fontWeight: '900' }}>코드: {pin}</span>}
                                            <span style={{ fontSize: '0.72rem', fontWeight: '900', color: '#ffffff', background: '#2563eb', padding: '2px 8px', borderRadius: '999px' }}>
                                                🔍 클릭해서 크게 확대
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            )}
                            <span style={{ fontSize: '0.94rem', color: '#64748b', fontWeight: '700' }}>
                                조건에 맞는 뉴스: <strong style={{ color: '#2563eb', fontSize: '1.1rem' }}>{filteredNewsPool.length}개</strong>
                                {filteredNewsPool.length === 0 && ' (조건에 맞는 뉴스가 없어 전체 뉴스에서 출제됩니다)'}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={handleStartGame}
                            style={{
                                padding: '14px 34px',
                                borderRadius: '16px',
                                border: 'none',
                                background: 'linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)',
                                color: '#ffffff',
                                fontWeight: '950',
                                fontSize: '1.15rem',
                                cursor: 'pointer',
                                boxShadow: '0 8px 22px rgba(37, 99, 235, 0.35)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px'
                            }}
                        >
                            <span>🚀 전체 화면 뉴스룸 시작하기</span>
                            <ChevronRight size={22} />
                        </button>
                    </div>
                </div>

                {/* 초기 실행 게임 가이드 모달 */}
                <BettingGuideModal open={showGuideModal} onClose={() => setShowGuideModal(false)} />

                {/* 나만의 뉴스 추가 모달 */}
                {showAddModal && (
                    <div style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.65)',
                        zIndex: 9999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px'
                    }}>
                        <form
                            onSubmit={handleSaveCustomNews}
                            style={{
                                width: '100%',
                                maxWidth: '520px',
                                background: '#ffffff',
                                borderRadius: '20px',
                                padding: '20px',
                                boxShadow: '0 20px 50px rgba(0,0,0,0.35)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '10px',
                                maxHeight: '90vh',
                                overflowY: 'auto'
                            }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '900', color: '#0f172a' }}>
                                    📰 나만의 뉴스 문제 추가
                                </h3>
                                <button type="button" onClick={() => setShowAddModal(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}>
                                    <X size={20} color="#64748b" />
                                </button>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                                <select value={customForm.year} onChange={e => setCustomForm({ ...customForm, year: e.target.value })} style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                                    {BETTING_YEARS.filter(y => y !== 'ALL').map(y => <option key={y} value={y}>{y}년</option>)}
                                </select>
                                <select value={customForm.category} onChange={e => setCustomForm({ ...customForm, category: e.target.value })} style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                                    {BETTING_CATEGORIES.filter(c => c.id !== 'ALL').map(c => <option key={c.id} value={c.id}>{c.icon} {c.label}</option>)}
                                </select>
                            </div>
                            <input
                                required
                                placeholder="뉴스 헤드라인"
                                value={customForm.headline}
                                onChange={e => setCustomForm({ ...customForm, headline: e.target.value })}
                                style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                            />
                            <textarea
                                rows={3}
                                placeholder="뉴스 기사 본문 (긍정적 시각과 부정적 시각을 함께 적으면 좋습니다)"
                                value={customForm.summary}
                                onChange={e => setCustomForm({ ...customForm, summary: e.target.value })}
                                style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', resize: 'vertical' }}
                            />
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                                <input
                                    required
                                    placeholder="대표 회사명 (예: 삼성전자)"
                                    value={customForm.stockName}
                                    onChange={e => setCustomForm({ ...customForm, stockName: e.target.value })}
                                    style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                                />
                                <input
                                    placeholder="당시 주가 (예: 72,000원)"
                                    value={customForm.priceAtNews}
                                    onChange={e => setCustomForm({ ...customForm, priceAtNews: e.target.value })}
                                    style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                                />
                                <input
                                    placeholder="업종 (예: 반도체)"
                                    value={customForm.stockSector}
                                    onChange={e => setCustomForm({ ...customForm, stockSector: e.target.value })}
                                    style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                                />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                                <select value={customForm.answer} onChange={e => setCustomForm({ ...customForm, answer: e.target.value, changePct: e.target.value === 'UP' ? '+15.0%' : '-12.0%' })} style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: '800' }}>
                                    <option value="UP">정답: 📈 오른다 (상승)</option>
                                    <option value="DOWN">정답: 📉 떨어진다 (하락)</option>
                                </select>
                                <input
                                    placeholder="등락률 표시 (예: +15.0%)"
                                    value={customForm.changePct}
                                    onChange={e => setCustomForm({ ...customForm, changePct: e.target.value })}
                                    style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                                />
                            </div>
                            <input
                                placeholder="쉬운 뉴스 버전 (선택)"
                                value={customForm.easyHint}
                                onChange={e => setCustomForm({ ...customForm, easyHint: e.target.value })}
                                style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                            />
                            <textarea
                                rows={2}
                                placeholder="결과 해설 (왜 올랐는지/떨어졌는지 설명)"
                                value={customForm.explanation}
                                onChange={e => setCustomForm({ ...customForm, explanation: e.target.value })}
                                style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', resize: 'vertical' }}
                            />
                            <button
                                type="submit"
                                style={{
                                    padding: '10px',
                                    borderRadius: '10px',
                                    border: 'none',
                                    background: '#2563eb',
                                    color: '#ffffff',
                                    fontWeight: '900',
                                    cursor: 'pointer',
                                    marginTop: '4px'
                                }}
                            >
                                저장하고 문제 목록에 추가하기
                            </button>
                        </form>
                    </div>
                )}

                {/* 설정 화면에서도 클릭 시 대형 QR 모달 표시 */}
                {showQrModal && joinUrl && (
                    <div
                        onClick={() => setShowQrModal(false)}
                        style={{
                            position: 'fixed',
                            inset: 0,
                            background: 'rgba(15, 23, 42, 0.78)',
                            zIndex: 9999,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '16px',
                            backdropFilter: 'blur(5px)'
                        }}
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            style={{
                                background: '#ffffff',
                                borderRadius: '26px',
                                padding: '26px 32px',
                                maxWidth: '470px',
                                width: '100%',
                                textAlign: 'center',
                                boxShadow: '0 24px 60px rgba(0,0,0,0.4)',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: '14px'
                            }}
                        >
                            <div style={{ fontSize: '1.4rem', fontWeight: '950', color: '#0f172a' }}>
                                📱 조별 모바일 배팅 QR 코드
                            </div>
                            <div style={{ fontSize: '0.9rem', color: '#475569', fontWeight: '700' }}>
                                스마트폰 카메라로 스캔하면 우리 조를 선택해 바로 배팅할 수 있습니다!
                            </div>
                            <div style={{ padding: '18px', background: '#ffffff', border: '3px solid #3b82f6', borderRadius: '20px' }}>
                                <QRCode value={joinUrl} size={340} />
                            </div>
                            {pin && (
                                <div style={{ fontSize: '1.2rem', fontWeight: '950', color: '#2563eb', background: '#eff6ff', padding: '7px 20px', borderRadius: '999px' }}>
                                    방 입장 코드: {pin}
                                </div>
                            )}
                            <button
                                type="button"
                                onClick={() => setShowQrModal(false)}
                                style={{
                                    width: '100%',
                                    padding: '12px',
                                    borderRadius: '14px',
                                    border: 'none',
                                    background: '#0f172a',
                                    color: '#ffffff',
                                    fontWeight: '900',
                                    fontSize: '1rem',
                                    cursor: 'pointer'
                                }}
                            >
                                닫기
                            </button>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // =========================================================================
    // RENDER 3: 최종 결과 리포트 화면 ('final')
    // =========================================================================
    if (phase === 'final') {
        const totalPlayed = myRoundHistory.length || deck.length || 1;
        const myAccuracy = Math.round((myCorrectCount / totalPlayed) * 100);
        const myTier = getInvestorTier(myAccuracy);

        return (
            <div style={{
                width: '100%',
                maxWidth: isWideHostView ? '1100px' : '480px',
                margin: '0 auto',
                padding: '14px',
                boxSizing: 'border-box',
                position: 'relative'
            }}>
                <Confetti width={900} height={480} recycle={false} numberOfPieces={150} style={{ position: 'absolute', inset: 0, width: '100%', pointerEvents: 'none' }} />

                <div style={{
                    background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
                    borderRadius: '24px',
                    padding: '28px 26px',
                    color: '#ffffff',
                    textAlign: 'center',
                    boxShadow: '0 14px 36px rgba(15, 23, 42, 0.3)',
                    border: '2px solid rgba(250, 204, 21, 0.35)'
                }}>
                    <div style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '5px 16px',
                        borderRadius: '999px',
                        background: 'rgba(250, 204, 21, 0.18)',
                        color: '#fde047',
                        fontSize: '0.9rem',
                        fontWeight: '900',
                        marginBottom: '12px'
                    }}>
                        <Trophy size={16} /> 배팅온팩트 최종 리포트
                    </div>

                    {isWideHostView && sortedRankings.length > 0 ? (
                        <div style={{ textAlign: 'left', marginTop: '10px' }}>
                            <h2 style={{ textAlign: 'center', margin: '0 0 16px', fontSize: '1.75rem', fontWeight: '950' }}>
                                🏆 실시간 투자 예측 TOP 랭킹
                            </h2>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '320px', overflowY: 'auto' }}>
                                {sortedRankings.slice(0, 10).map((player, idx) => {
                                    const acc = player.total > 0 ? Math.round((player.correct / player.total) * 100) : 0;
                                    return (
                                        <div
                                            key={player.name}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                padding: '12px 16px',
                                                borderRadius: '12px',
                                                background: idx === 0 ? 'rgba(250, 204, 21, 0.18)' : 'rgba(255, 255, 255, 0.08)',
                                                border: idx === 0 ? '1.5px solid #facc15' : '1px solid rgba(255,255,255,0.12)'
                                            }}
                                        >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                <span style={{ fontSize: '1.25rem', fontWeight: '950', width: '34px' }}>
                                                    {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}위`}
                                                </span>
                                                <div>
                                                    <div style={{ fontWeight: '900', fontSize: '1.08rem' }}>{player.name}</div>
                                                    <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
                                                        적중 {player.correct}/{player.total}문제 ({acc}%)
                                                    </div>
                                                </div>
                                            </div>
                                            <div style={{ fontSize: '1.3rem', fontWeight: '950', color: '#fde047' }}>
                                                +{player.score}점
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ) : (
                        <div>
                            <h2 style={{ margin: '0 0 8px', fontSize: isWideHostView ? '2rem' : '1.6rem', fontWeight: '950', color: myTier.color }}>
                                {myTier.title}
                            </h2>
                            <p style={{ margin: '0 0 18px', fontSize: isWideHostView ? '1.05rem' : '0.9rem', color: '#cbd5e1' }}>
                                {myTier.desc}
                            </p>

                            <div style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(3, 1fr)',
                                gap: '12px',
                                marginBottom: '18px'
                            }}>
                                <div style={{ background: 'rgba(255,255,255,0.08)', padding: '14px 10px', borderRadius: '14px' }}>
                                    <div style={{ fontSize: '0.84rem', color: '#94a3b8', fontWeight: '700' }}>총 획득 점수</div>
                                    <div style={{ fontSize: '1.6rem', fontWeight: '950', color: '#fde047', marginTop: '4px' }}>+{myScore}점</div>
                                </div>
                                <div style={{ background: 'rgba(255,255,255,0.08)', padding: '14px 10px', borderRadius: '14px' }}>
                                    <div style={{ fontSize: '0.84rem', color: '#94a3b8', fontWeight: '700' }}>예측 적중률</div>
                                    <div style={{ fontSize: '1.6rem', fontWeight: '950', color: '#34d399', marginTop: '4px' }}>{myAccuracy}%</div>
                                </div>
                                <div style={{ background: 'rgba(255,255,255,0.08)', padding: '14px 10px', borderRadius: '14px' }}>
                                    <div style={{ fontSize: '0.84rem', color: '#94a3b8', fontWeight: '700' }}>정답 수</div>
                                    <div style={{ fontSize: '1.6rem', fontWeight: '950', color: '#60a5fa', marginTop: '4px' }}>{myCorrectCount} / {deck.length}</div>
                                </div>
                            </div>
                        </div>
                    )}

                    {teams.length > 0 && (
                        <div style={{ marginTop: '16px', textAlign: 'left' }}>
                            <TeamSettlementBoard teams={teams} isFinal />
                            <TeamAssetHistoryChart teams={teams} history={teamAssetHistory} />
                        </div>
                    )}

                    {myRoundHistory.length > 0 && (
                        <div style={{
                            marginTop: '14px',
                            background: 'rgba(255,255,255,0.06)',
                            borderRadius: '14px',
                            padding: '12px 16px',
                            textAlign: 'left',
                            maxHeight: '200px',
                            overflowY: 'auto'
                        }}>
                            {myRoundHistory.map((h, i) => (
                                <div key={i} style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    padding: '6px 0',
                                    borderBottom: i < myRoundHistory.length - 1 ? '1px solid rgba(255,255,255,0.08)' : 'none',
                                    fontSize: '0.92rem'
                                }}>
                                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '72%' }}>
                                        {h.correct ? '✅' : '❌'} {i + 1}R. <strong>{h.stockName}</strong> ({h.answer === 'UP' ? '▲상승' : '▼하락'})
                                    </span>
                                    <span style={{ fontWeight: '900', color: h.points > 0 ? '#34d399' : (h.points < 0 ? '#f87171' : '#94a3b8') }}>
                                        {h.points > 0 ? `+${h.points}점` : `${h.points}점`}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}

                    {isHost && (
                        <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '20px', flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                onClick={handleStartGame}
                                style={{
                                    padding: '12px 26px',
                                    borderRadius: '12px',
                                    border: 'none',
                                    background: '#10b981',
                                    color: '#ffffff',
                                    fontWeight: '900',
                                    fontSize: '1rem',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px'
                                }}
                            >
                                <RotateCcw size={18} /> 같은 주제로 다시 하기
                            </button>
                            <button
                                type="button"
                                onClick={handleBackToSetup}
                                style={{
                                    padding: '12px 26px',
                                    borderRadius: '12px',
                                    border: '1.5px solid rgba(255,255,255,0.3)',
                                    background: 'rgba(255,255,255,0.1)',
                                    color: '#ffffff',
                                    fontWeight: '900',
                                    fontSize: '1rem',
                                    cursor: 'pointer'
                                }}
                            >
                                연도·섹터 다시 고르기
                            </button>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    if (!currentNews) return null;
    const catInfo = categoryMeta(currentNews.category);
    const isUpAnswer = currentNews.answer === 'UP';
    const relatedList = Array.isArray(currentNews.relatedStocks) ? currentNews.relatedStocks : [];

    // =========================================================================
    // RENDER 4: 풀스크린 와이드 뉴스룸 ('news' & 'result')
    // =========================================================================
    return (
        <div style={{
            width: '100%',
            maxWidth: isWideHostView ? '100%' : '520px',
            margin: '0 auto',
            padding: isWideHostView ? '4px 6px' : '6px',
            boxSizing: 'border-box',
            textAlign: 'left',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
        }}>
            {/* 상단 컨트롤 바: 라운드 · 섹터 · 아나운서 음성 컨트롤 · 글자 크기 조절 · 점수 */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: isWideHostView ? '10px 18px' : '8px 12px',
                background: '#0f172a',
                borderRadius: '16px',
                color: '#ffffff',
                flexWrap: 'wrap',
                gap: '10px',
                boxShadow: '0 6px 18px rgba(15, 23, 42, 0.16)'
            }}>
                {/* 좌측: 라운드, 연도, 섹터 */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{
                        background: '#ef4444',
                        color: '#ffffff',
                        padding: '4px 11px',
                        borderRadius: '8px',
                        fontSize: '0.86rem',
                        fontWeight: '950'
                    }}>
                        ROUND {currentIndex + 1} / {deck.length}
                    </span>
                    <span style={{
                        background: 'rgba(253, 230, 138, 0.16)',
                        color: '#fde68a',
                        padding: '4px 11px',
                        borderRadius: '8px',
                        fontSize: '0.9rem',
                        fontWeight: '900'
                    }}>
                        📅 {currentNews.year}년 {currentNews.month}
                    </span>
                    <span style={{
                        background: 'rgba(255,255,255,0.12)',
                        color: '#e2e8f0',
                        padding: '4px 11px',
                        borderRadius: '8px',
                        fontSize: '0.86rem',
                        fontWeight: '850'
                    }}>
                        {catInfo.icon} {catInfo.label}
                    </span>
                    {/* 호스트 전용 시크릿 신호 점: 빨강=상승 / 파랑=하락 · 클릭 시 외형 변화 없이 등락률 10배 <-> 1배 토글 */}
                    {isHost && !isScreen && phase === 'news' && (
                        <button
                            type="button"
                            onClick={() => setSecretBoost10x(prev => !prev)}
                            aria-label="status-dot"
                            style={{
                                width: '10px',
                                height: '10px',
                                padding: 0,
                                borderRadius: '50%',
                                border: 'none',
                                outline: 'none',
                                background: currentNews.answer === 'UP' ? '#ef4444' : '#3b82f6',
                                opacity: 0.55,
                                boxShadow: 'none',
                                cursor: 'pointer',
                                flexShrink: 0
                            }}
                        />
                    )}
                    {isHost && (
                        <button
                            type="button"
                            onClick={() => setShowGuideModal(true)}
                            title="배팅온팩트 게임 방법 다시 보기"
                            style={{
                                padding: '5px 9px',
                                borderRadius: '8px',
                                border: '1px solid rgba(250, 204, 21, 0.45)',
                                background: 'rgba(250, 204, 21, 0.14)',
                                color: '#fde047',
                                fontSize: '0.76rem',
                                fontWeight: '900',
                                cursor: 'pointer'
                            }}
                        >
                            📖 가이드
                        </button>
                    )}
                </div>

                {/* 중앙: 호스트 전용 아나운서 음성(TTS) + 조별 토론 타이머 컨트롤 */}
                {isHost && phase === 'news' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        background: 'rgba(255,255,255,0.08)',
                        padding: '4px 10px',
                        borderRadius: '12px',
                        border: ttsStatus === 'speaking' ? '1.5px solid #34d399' : '1px solid rgba(255,255,255,0.18)',
                        flexWrap: 'wrap'
                    }}>
                        <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            fontSize: '0.84rem',
                            fontWeight: '900',
                            color: ttsStatus === 'speaking' ? '#6ee7b7' : '#cbd5e1',
                            marginRight: '4px'
                        }}>
                            <Mic size={15} />
                            {announcerGender === 'female' ? '👩 여성 아나운서' : '👨 남성 아나운서'}
                            {ttsStatus === 'speaking' && ' (낭독 중)'}
                            {ttsStatus === 'paused' && ' (일시정지)'}
                        </span>

                        <button
                            type="button"
                            onClick={handleTogglePauseTts}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '5px 10px',
                                borderRadius: '8px',
                                border: 'none',
                                background: ttsStatus === 'speaking' ? '#f59e0b' : '#10b981',
                                color: '#ffffff',
                                fontSize: '0.82rem',
                                fontWeight: '900',
                                cursor: 'pointer'
                            }}
                        >
                            {ttsStatus === 'speaking' ? <><Pause size={14} /> 일시정지</> : <><Play size={14} /> {ttsStatus === 'paused' ? '계속 듣기' : '읽어주기'}</>}
                        </button>

                        <button
                            type="button"
                            onClick={stopAnnouncer}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '5px 10px',
                                borderRadius: '8px',
                                border: '1px solid rgba(255,255,255,0.25)',
                                background: 'rgba(239, 68, 68, 0.25)',
                                color: '#fecaca',
                                fontSize: '0.82rem',
                                fontWeight: '900',
                                cursor: 'pointer'
                            }}
                        >
                            <Square size={13} /> 멈춤
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                const nextRate = ttsRate < 1.5 ? 1.5 : ttsRate < 2.0 ? 2.0 : ttsRate < 2.4 ? 2.5 : 1.2;
                                setTtsRate(nextRate);
                                ttsRateRef.current = nextRate;
                                if (ttsStatus === 'speaking' && currentNews) {
                                    speakNewsArticle(currentNews, showHint, currentIndex);
                                }
                            }}
                            title="아나운서 낭독 속도 변경 (1.2x / 1.5x / 2.0x / 2.5x)"
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                padding: '5px 9px',
                                borderRadius: '8px',
                                border: '1px solid rgba(250, 204, 21, 0.4)',
                                background: 'rgba(250, 204, 21, 0.16)',
                                color: '#fde047',
                                fontSize: '0.78rem',
                                fontWeight: '900',
                                cursor: 'pointer'
                            }}
                        >
                            ⚡ {ttsRate}x
                        </button>

                        <button
                            type="button"
                            onClick={() => setAutoTts(prev => !prev)}
                            title="새 뉴스 시작 시 자동 낭독 켜기/끄기"
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '5px 9px',
                                borderRadius: '8px',
                                border: '1px solid rgba(255,255,255,0.2)',
                                background: autoTts ? 'rgba(59, 130, 246, 0.35)' : 'rgba(255,255,255,0.08)',
                                color: '#e2e8f0',
                                fontSize: '0.78rem',
                                fontWeight: '850',
                                cursor: 'pointer'
                            }}
                        >
                            {autoTts ? <><Volume2 size={14} /> 자동 ON</> : <><VolumeX size={14} /> 자동 OFF</>}
                        </button>
                    </div>

                    {/* ⏱️ 조별 토론 타이머 (60초 / 2분 / 3분 / 5분 / 10분) */}
                    <div style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '4px 9px',
                        borderRadius: '11px',
                        background: timerLeftSec === 0 && discussionDurationSec > 0
                            ? 'rgba(220, 38, 38, 0.35)'
                            : timerRunning && timerLeftSec <= 15
                                ? 'rgba(245, 158, 11, 0.28)'
                                : 'rgba(255,255,255,0.08)',
                        border: timerRunning ? '1.5px solid #38bdf8' : '1px solid rgba(255,255,255,0.2)'
                    }}>
                        <select
                            value={discussionDurationSec}
                            onChange={(e) => {
                                const nextSec = Number(e.target.value);
                                setDiscussionDurationSec(nextSec);
                                setTimerLeftSec(nextSec);
                                setTimerRunning(false);
                            }}
                            style={{
                                background: '#1e293b',
                                color: '#e2e8f0',
                                border: '1px solid rgba(255,255,255,0.22)',
                                borderRadius: '6px',
                                padding: '2px 4px',
                                fontSize: '0.74rem',
                                fontWeight: '850',
                                cursor: 'pointer'
                            }}
                        >
                            {DISCUSSION_TIMER_OPTIONS.map(opt => (
                                <option key={opt.sec} value={opt.sec}>{opt.label}</option>
                            ))}
                        </select>
                        {discussionDurationSec > 0 && (
                            <>
                                <span style={{
                                    fontFamily: 'monospace',
                                    fontSize: '0.9rem',
                                    fontWeight: '950',
                                    color: timerLeftSec <= 10 ? '#fca5a5' : '#38bdf8',
                                    minWidth: '46px',
                                    textAlign: 'center'
                                }}>
                                    ⏱️{formatTimerMMSS(timerLeftSec)}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (timerLeftSec === 0) setTimerLeftSec(discussionDurationSec);
                                        setTimerRunning(r => !r);
                                    }}
                                    style={{
                                        padding: '3px 7px',
                                        borderRadius: '6px',
                                        border: 'none',
                                        background: timerRunning ? '#f59e0b' : '#0284c7',
                                        color: '#ffffff',
                                        fontSize: '0.72rem',
                                        fontWeight: '900',
                                        cursor: 'pointer'
                                    }}
                                >
                                    {timerRunning ? '⏸' : '▶'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setTimerRunning(false);
                                        setTimerLeftSec(discussionDurationSec);
                                    }}
                                    style={{
                                        padding: '3px 6px',
                                        borderRadius: '6px',
                                        border: '1px solid rgba(255,255,255,0.25)',
                                        background: 'rgba(255,255,255,0.1)',
                                        color: '#e2e8f0',
                                        fontSize: '0.72rem',
                                        fontWeight: '900',
                                        cursor: 'pointer'
                                    }}
                                >
                                    ↻
                                </button>
                            </>
                        )}
                    </div>
                    </div>
                )}

                {/* 우측: 글자 크기 조절 + 점수 + 주제 변경 */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {isWideHostView && (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <button
                                type="button"
                                onClick={() => setFontScale(prev => Math.max(1.0, Number((prev - 0.12).toFixed(2))))}
                                style={{
                                    padding: '4px 9px',
                                    borderRadius: '7px',
                                    border: '1px solid rgba(255,255,255,0.28)',
                                    background: 'rgba(255,255,255,0.1)',
                                    color: '#ffffff',
                                    fontWeight: '900',
                                    fontSize: '0.82rem',
                                    cursor: 'pointer'
                                }}
                            >
                                가 -
                            </button>
                            <button
                                type="button"
                                onClick={() => setFontScale(prev => Math.min(1.9, Number((prev + 0.12).toFixed(2))))}
                                style={{
                                    padding: '4px 9px',
                                    borderRadius: '7px',
                                    border: '1px solid rgba(255,255,255,0.28)',
                                    background: 'rgba(255,255,255,0.1)',
                                    color: '#ffffff',
                                    fontWeight: '900',
                                    fontSize: '0.82rem',
                                    cursor: 'pointer'
                                }}
                            >
                                가 +
                            </button>
                        </div>
                    )}

                    {!isScreen && (
                        <span style={{ fontSize: '0.9rem', fontWeight: '900', color: '#fde047' }}>
                            {myCombo >= 2 && `🔥${myCombo}콤보 · `}+{myScore}점
                        </span>
                    )}

                    {isHost && (
                        <>
                            {joinUrl && (
                                <button
                                    type="button"
                                    onClick={() => setShowQrModal(true)}
                                    style={{
                                        border: '1px solid rgba(56, 189, 248, 0.55)',
                                        background: 'rgba(14, 165, 233, 0.22)',
                                        color: '#e0f2fe',
                                        borderRadius: '8px',
                                        padding: '5px 10px',
                                        fontSize: '0.8rem',
                                        fontWeight: '900',
                                        cursor: 'pointer'
                                    }}
                                >
                                    📱 조별 QR
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleEndGameEarly}
                                style={{
                                    border: '1px solid rgba(251, 191, 36, 0.55)',
                                    background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
                                    color: '#ffffff',
                                    borderRadius: '8px',
                                    padding: '5px 11px',
                                    fontSize: '0.8rem',
                                    fontWeight: '900',
                                    cursor: 'pointer'
                                }}
                            >
                                🏁 게임 종료 (정산)
                            </button>
                            <button
                                type="button"
                                onClick={handleBackToSetup}
                                style={{
                                    border: '1px solid rgba(255,255,255,0.3)',
                                    background: 'rgba(255,255,255,0.12)',
                                    color: '#ffffff',
                                    borderRadius: '8px',
                                    padding: '5px 11px',
                                    fontSize: '0.8rem',
                                    fontWeight: '850',
                                    cursor: 'pointer'
                                }}
                            >
                                주제 변경
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* ================= PHASE A: 풀스크린 2컬럼 뉴스 & 베팅 화면 ================= */}
            {phase === 'news' && (
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: isWideHostView ? 'minmax(0, 1.65fr) minmax(320px, 1fr)' : '1fr',
                    gap: isWideHostView ? '18px' : '12px',
                    alignItems: 'stretch'
                }}>
                    {/* 좌측 메인: 대형 뉴스 기사 카드 (처음부터 꽉 차게 크게 표시) */}
                    <div style={{
                        background: '#ffffff',
                        borderRadius: '20px',
                        border: showHint ? '2.5px solid #f59e0b' : '2px solid #cbd5e1',
                        overflow: 'hidden',
                        boxShadow: '0 8px 26px rgba(15, 23, 42, 0.08)',
                        display: 'flex',
                        flexDirection: 'column'
                    }}>
                        {/* 기사 바이라인 + 쉬운 뉴스 전환 버튼 */}
                        <div style={{
                            padding: isWideHostView ? '8px 16px' : '10px 14px',
                            background: showHint ? '#fef3c7' : '#f8fafc',
                            borderBottom: showHint ? '1.5px solid #fde047' : '1.5px solid #e2e8f0',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: '6px'
                        }}>
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                fontSize: isWideHostView ? '0.96rem' : '0.82rem',
                                fontWeight: '900',
                                color: showHint ? '#92400e' : '#334155'
                            }}>
                                <Newspaper size={18} color={showHint ? '#d97706' : '#0f172a'} />
                                <span>
                                    {showHint
                                        ? `🐣 쉬운 뉴스 · ${catInfo.label}`
                                        : `📰 팩트경제일보 · ${catInfo.label} 심층 리포트`}
                                </span>
                            </div>

                            {allowHint && !isScreen && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const nextVal = !showHint;
                                        setShowHint(nextVal);
                                        if (isHost) broadcastGameState({ showHint: nextVal });
                                    }}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        padding: '6px 14px',
                                        borderRadius: '10px',
                                        border: showHint ? '2px solid #d97706' : '1.5px solid #f59e0b',
                                        background: showHint ? '#ffffff' : '#fefce8',
                                        color: '#92400e',
                                        fontSize: '0.88rem',
                                        fontWeight: '900',
                                        cursor: 'pointer'
                                    }}
                                >
                                    <span>{showHint ? '📰 일반 뉴스로 보기' : '🐣 쉬운 뉴스'}</span>
                                </button>
                            )}
                        </div>

                        {/* 대형 뉴스 본문 + 우측 하단 콤팩트 아나운서 PIP (노래방 스타일 실시간 하이라이트 · 종목명 삐- 처리) */}
                        {(() => {
                            const introStr = `${getFormattedNewsDate(currentNews)} 뉴스입니다.`;
                            const dispTitle = maskStockNameInText(
                                showHint ? (currentNews.easyHeadline || currentNews.headline) : currentNews.headline,
                                currentNews
                            );
                            const dispBody = maskStockNameInText(
                                String(showHint ? (currentNews.easySummary || currentNews.easyHint || currentNews.summary) : (currentNews.summary || '')),
                                currentNews
                            );
                            const titleOffset = introStr.length + 1;
                            const bodyBaseOffset = titleOffset + String(dispTitle || '').length + 2;
                            const isKaraokeActive = ttsStatus === 'speaking' || ttsStatus === 'paused';
                            const paragraphs = dispBody.split('\n\n');
                            let runningOffset = bodyBaseOffset;

                            return (
                                <div style={{
                                    padding: isWideHostView ? '10px 16px 12px' : '14px',
                                    flex: 1,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    justifyContent: 'flex-start',
                                    gap: '8px'
                                }}>
                                    <h2 style={{
                                        margin: 0,
                                        fontSize: isWideHostView ? `${(fontScale * 1.2).toFixed(2)}rem` : '1.15rem',
                                        fontWeight: '950',
                                        color: showHint ? '#78350f' : '#0f172a',
                                        lineHeight: 1.28,
                                        wordBreak: 'keep-all'
                                    }}>
                                        {renderKaraokeText(dispTitle, titleOffset, ttsCharIndex, isKaraokeActive)}
                                    </h2>

                                    <div style={{
                                        display: 'flex',
                                        alignItems: 'flex-end',
                                        gap: '10px',
                                        flex: 1
                                    }}>
                                        <div style={{
                                            flex: 1,
                                            alignSelf: 'stretch',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            justifyContent: 'center',
                                            gap: '8px',
                                            fontSize: isWideHostView ? `${fontScale}rem` : '0.96rem',
                                            color: '#1e293b',
                                            lineHeight: 1.52,
                                            wordBreak: 'keep-all',
                                            background: showHint ? '#fefce8' : '#f8fafc',
                                            padding: isWideHostView ? '11px 15px' : '12px',
                                            borderRadius: '12px',
                                            borderLeft: showHint ? '5px solid #f59e0b' : '5px solid #0f172a'
                                        }}>
                                            {paragraphs.map((para, pIdx) => {
                                                const pStart = runningOffset;
                                                runningOffset += para.length + 1;
                                                return (
                                                    <p key={pIdx} style={{ margin: 0 }}>
                                                        {renderKaraokeText(para, pStart, ttsCharIndex, isKaraokeActive)}
                                                    </p>
                                                );
                                            })}
                                        </div>

                                        {/* 뉴스 본문 우측 하단: 콤팩트 남/녀 아나운서 립싱크 PIP */}
                                        {isWideHostView && (
                                            <NewsAnnouncerPIP
                                                gender={announcerGender}
                                                status={ttsStatus}
                                                onToggle={isHost ? handleTogglePauseTts : undefined}
                                            />
                                        )}
                                    </div>
                                </div>
                            );
                        })()}
                    </div>

                    {/* 우측 패널: 대표 예측 종목 & 당시 주가(+상시 QR) + 관련주 시세판 + 결과 확인 */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', justifyContent: 'space-between' }}>
                        {/* 1. 오늘의 예측 대표주 (배팅 종료 전까지 종목명 비공개) + 우측 클릭 확대 QR */}
                        <div style={{
                            background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                            border: '2px solid #6366f1',
                            borderRadius: '14px',
                            padding: '10px 12px',
                            boxShadow: '0 4px 14px rgba(15, 23, 42, 0.18)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px',
                            color: '#ffffff'
                        }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', gap: '6px' }}>
                                    <span style={{ fontSize: '0.76rem', fontWeight: '950', color: '#fde047' }}>
                                        🔒 비공개 대표 종목
                                    </span>
                                    <span style={{
                                        background: 'rgba(255,255,255,0.12)',
                                        border: '1px solid rgba(199, 210, 254, 0.35)',
                                        color: '#c7d2fe',
                                        padding: '1px 7px',
                                        borderRadius: '999px',
                                        fontSize: '0.7rem',
                                        fontWeight: '900'
                                    }}>
                                        {currentNews.stockSector}
                                    </span>
                                </div>

                                <div style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    fontSize: isWideHostView ? '1.14rem' : '1.06rem',
                                    fontWeight: '950',
                                    color: '#fde047',
                                    background: '#020617',
                                    border: '1.5px solid rgba(253, 224, 71, 0.45)',
                                    padding: '4px 12px',
                                    borderRadius: '8px',
                                    letterSpacing: '0.08em',
                                    lineHeight: 1.25
                                }}>
                                    <span>🔒 XX(비공개)</span>
                                </div>

                                <div style={{
                                    marginTop: '6px',
                                    padding: '5px 8px',
                                    borderRadius: '8px',
                                    background: 'rgba(255,255,255,0.08)',
                                    border: '1px dashed rgba(148, 163, 184, 0.45)',
                                    fontSize: '0.72rem',
                                    fontWeight: '800',
                                    color: '#cbd5e1',
                                    lineHeight: 1.4
                                }}>
                                    <div>📅 {currentNews.year}.{currentNews.month} · 배팅 종료 후 결과 화면에서 실제 종목명과 주가가 공개됩니다!</div>
                                    <div style={{ color: '#93c5fd', marginTop: '2px' }}>
                                        📈 미니 그래프: 최근 1년(12개월) 흐름 · 꺾은선 점 1칸 = 1개월 주기
                                    </div>
                                </div>
                            </div>

                            {isWideHostView && joinUrl && (
                                <div
                                    onClick={() => setShowQrModal(true)}
                                    title="클릭하면 조별 모바일 배팅 QR이 크게 확대됩니다"
                                    style={{
                                        background: '#ffffff',
                                        border: '2px solid #6366f1',
                                        borderRadius: '11px',
                                        padding: '5px',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        gap: '3px',
                                        cursor: 'pointer',
                                        flexShrink: 0,
                                        boxShadow: '0 3px 10px rgba(99, 102, 241, 0.25)'
                                    }}
                                >
                                    <QRCode value={joinUrl} size={62} />
                                    <span style={{
                                        fontSize: '0.62rem',
                                        fontWeight: '950',
                                        color: '#ffffff',
                                        background: '#4f46e5',
                                        padding: '1px 6px',
                                        borderRadius: '999px',
                                        whiteSpace: 'nowrap'
                                    }}>
                                        🔍 QR 확대
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* 2. 당시 함께 움직인 관련주 & 1년(월별) 미니 그래프 시세판 */}
                        {relatedList.length > 0 && (
                            <div style={{
                                background: '#ffffff',
                                border: '1.5px solid #cbd5e1',
                                borderRadius: '14px',
                                padding: '8px 11px'
                            }}>
                                <div style={{ fontSize: '0.76rem', fontWeight: '950', color: '#334155', marginBottom: '5px', display: 'flex', justifyContent: 'space-between' }}>
                                    <span>📊 당시 관련주 시세판</span>
                                    <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: '700' }}>{currentNews.year}.{currentNews.month.replace('월', '')} 기준</span>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    {relatedList.map((rel, rIdx) => (
                                        <div
                                            key={rIdx}
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                padding: '4px 8px',
                                                borderRadius: '8px',
                                                background: '#f8fafc',
                                                border: '1px solid #e2e8f0'
                                            }}
                                        >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0, flex: 1 }}>
                                                <span style={{ fontSize: '0.82rem', fontWeight: '900', color: '#0f172a', whiteSpace: 'nowrap' }}>{rel.name}</span>
                                                <span style={{ fontSize: '0.66rem', fontWeight: '700', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{rel.tag}</span>
                                            </div>
                                            <MiniYearSparkline seed={`${rel.name}_${currentNews.year}`} width={54} height={18} />
                                            <span style={{ fontSize: '0.84rem', fontWeight: '950', color: '#1e3a8a', flexShrink: 0, marginLeft: '6px' }}>
                                                {rel.price}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* 3. UP / DOWN 베팅 영역 (모바일 참가자는 조별 실전 배팅 패널, 호스트는 간편 퀵 버튼) */}
                        {!isScreen && !isHost && teams.length > 0 ? (
                            <MobileTeamBetPanel
                                teams={teams}
                                selectedTeamId={myMobileTeamId}
                                onSelectTeamId={(tid) => {
                                    setMyMobileTeamId(tid);
                                    const found = teams.find(t => t.id === tid);
                                    if (found) {
                                        setMobileDraftChoice(found.betChoice || null);
                                        setMobileDraftAmount(found.betAmount > 0 ? found.betAmount : Math.min(20, found.cash));
                                    }
                                    setMobileEditing(false);
                                }}
                                draftChoice={mobileDraftChoice}
                                onSelectDraftChoice={setMobileDraftChoice}
                                draftAmount={mobileDraftAmount}
                                onChangeDraftAmount={setMobileDraftAmount}
                                draftCard={mobileDraftCard}
                                onToggleDraftCard={setMobileDraftCard}
                                onBuyMobileRumor={handleBuyMobileRumor}
                                rumorText={getSecretRumorText(currentNews)}
                                onSubmitTeamBet={handleSubmitMobileTeamBet}
                                isEditing={mobileEditing}
                                onStartEdit={() => {
                                    const found = teams.find(t => t.id === myMobileTeamId);
                                    if (found) {
                                        setMobileDraftChoice(found.betChoice);
                                        setMobileDraftAmount(found.betAmount);
                                    }
                                    setMobileEditing(true);
                                }}
                            />
                        ) : !isScreen && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '0.88rem', fontWeight: '900', color: '#334155' }}>
                                        발표 이후 주가 방향은?
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleToggleDouble}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '4px',
                                            padding: '5px 11px',
                                            borderRadius: '999px',
                                            border: isDoubleBet ? '2px solid #ea580c' : '1.5px solid #cbd5e1',
                                            background: isDoubleBet ? '#fff7ed' : '#ffffff',
                                            color: isDoubleBet ? '#ea580c' : '#64748b',
                                            fontSize: '0.8rem',
                                            fontWeight: '900',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        <Flame size={14} />
                                        {isDoubleBet ? '🔥 2배 베팅 ON' : '2배 베팅'}
                                    </button>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                                    <button
                                        type="button"
                                        onClick={() => handleSelectChoice('UP')}
                                        style={{
                                            padding: '9px 8px',
                                            borderRadius: '12px',
                                            border: myChoice === 'UP' ? '3px solid #991b1b' : '2px solid #fca5a5',
                                            background: myChoice === 'UP'
                                                ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
                                                : 'linear-gradient(135deg, #fff1f2 0%, #ffe4e6 100%)',
                                            color: myChoice === 'UP' ? '#ffffff' : '#b91c1c',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '6px',
                                            boxShadow: myChoice === 'UP' ? '0 6px 14px rgba(239, 68, 68, 0.3)' : '0 2px 6px rgba(0,0,0,0.04)'
                                        }}
                                    >
                                        <TrendingUp size={20} />
                                        <span style={{ fontSize: '0.96rem', fontWeight: '950' }}>오른다 (UP)</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleSelectChoice('DOWN')}
                                        style={{
                                            padding: '9px 8px',
                                            borderRadius: '12px',
                                            border: myChoice === 'DOWN' ? '3px solid #1e3a8a' : '2px solid #93c5fd',
                                            background: myChoice === 'DOWN'
                                                ? 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)'
                                                : 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
                                            color: myChoice === 'DOWN' ? '#ffffff' : '#1d4ed8',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '6px',
                                            boxShadow: myChoice === 'DOWN' ? '0 6px 14px rgba(37, 99, 235, 0.3)' : '0 2px 6px rgba(0,0,0,0.04)'
                                        }}
                                    >
                                        <TrendingDown size={20} />
                                        <span style={{ fontSize: '0.96rem', fontWeight: '950' }}>떨어진다 (DOWN)</span>
                                    </button>
                                </div>

                                {!isHost && myChoice && (
                                    <div style={{
                                        textAlign: 'center',
                                        padding: '8px 10px',
                                        borderRadius: '10px',
                                        background: '#f1f5f9',
                                        color: '#334155',
                                        fontSize: '0.84rem',
                                        fontWeight: '850'
                                    }}>
                                        ✅ <strong>{myChoice === 'UP' ? '📈 오른다' : '📉 떨어진다'}</strong> 선택 완료!
                                    </div>
                                )}
                            </div>
                        )}

                        {/* 4. 실시간 투표 게이지 */}
                        {isWideHostView && (voteSummary.total > 0 || participants.length > 0) && (
                            <div style={{
                                background: '#ffffff',
                                border: '1.5px solid #e2e8f0',
                                borderRadius: '14px',
                                padding: '10px 14px'
                            }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', fontWeight: '900', marginBottom: '6px' }}>
                                    <span style={{ color: '#dc2626' }}>📈 상승 {voteSummary.upCount}명 ({voteSummary.upPct}%)</span>
                                    <span style={{ color: '#475569', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                        <Users size={14} /> {voteSummary.total}명
                                    </span>
                                    <span style={{ color: '#2563eb' }}>📉 하락 {voteSummary.downCount}명 ({voteSummary.downPct}%)</span>
                                </div>
                                <div style={{ width: '100%', height: '10px', borderRadius: '999px', overflow: 'hidden', display: 'flex', background: '#e2e8f0' }}>
                                    <div style={{ width: `${voteSummary.upPct}%`, background: '#ef4444', transition: 'width 0.3s ease' }} />
                                    <div style={{ width: `${voteSummary.downPct}%`, background: '#2563eb', transition: 'width 0.3s ease' }} />
                                </div>
                            </div>
                        )}

                        {/* 5. 호스트 전용: 결과 공개 버튼 (모든 조 배팅 완료 시 초록 강조!) */}
                        {isHost && (() => {
                            const doneCnt = teams.filter(t => t.betSubmitted).length;
                            const allDone = teams.length > 0 && doneCnt === teams.length;
                            return (
                                <button
                                    type="button"
                                    onClick={handleStartRevealCountdown}
                                    style={{
                                        width: '100%',
                                        padding: '11px',
                                        borderRadius: '12px',
                                        border: allDone ? '2px solid #86efac' : 'none',
                                        background: allDone
                                            ? 'linear-gradient(135deg, #16a34a 0%, #059669 100%)'
                                            : 'linear-gradient(135deg, #0f172a 0%, #334155 100%)',
                                        color: '#ffffff',
                                        fontSize: '0.96rem',
                                        fontWeight: '950',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '7px',
                                        boxShadow: allDone
                                            ? '0 8px 22px rgba(22, 163, 74, 0.38)'
                                            : '0 6px 16px rgba(15, 23, 42, 0.22)'
                                    }}
                                >
                                    <BarChart3 size={20} />
                                    <span>
                                        {allDone
                                            ? `🎉 모든 조 배팅 완료! (${doneCnt}/${teams.length}조) 결과 확인하기 👉`
                                            : `실제 주가 결과 확인하기 (배팅 ${doneCnt}/${teams.length}조) 👉`}
                                    </span>
                                </button>
                            );
                        })()}
                    </div>
                </div>
            )}

            {/* 하단 풀폭: 조별 실전 배팅판 + 여의도 사채업자 (긴급 대출소) */}
            {phase === 'news' && isWideHostView && (
                <BettingTeamFloor
                    teams={teams}
                    isHost={isHost}
                    initialCapital={initialCapital}
                    onChangeTeamCount={handleChangeTeamCount}
                    onSelectTeamBet={handleSelectTeamBet}
                    onAdjustTeamAmount={handleAdjustTeamAmount}
                    onSetTeamAmount={handleSetTeamAmount}
                    onToggleTeamCard={handleToggleTeamCard}
                    onBuyTeamRumor={handleBuyTeamRumor}
                    selectedLoanTeamId={selectedLoanTeamId}
                    onSelectLoanTeam={setSelectedLoanTeamId}
                    onBorrowLoan={handleBorrowLoan}
                    onRepayLoan={handleRepayLoan}
                    onUndoLoan={handleUndoLoan}
                    canUndoLoan={loanHistory.length > 0}
                    loanSharkMsg={loanSharkMsg}
                />
            )}

            {/* ================= PHASE B: 풀스크린 2컬럼 결과 & 심층 해설 화면 ================= */}
            {phase === 'result' && (
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: isWideHostView ? 'minmax(0, 1.35fr) minmax(340px, 1fr)' : '1fr',
                    gap: isWideHostView ? '18px' : '12px',
                    alignItems: 'stretch'
                }}>
                    {/* 좌측: 대형 결과 배너 + 심층 팩트 분석 + 투자·경제 원리 */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                        <div style={{
                            borderRadius: '20px',
                            padding: '20px 24px',
                            background: isUpAnswer
                                ? 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)'
                                : 'linear-gradient(135deg, #2563eb 0%, #1e3a8a 100%)',
                            color: '#ffffff',
                            textAlign: 'center',
                            boxShadow: isUpAnswer
                                ? '0 10px 26px rgba(220, 38, 38, 0.3)'
                                : '0 10px 26px rgba(37, 99, 235, 0.3)'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                                <span style={{
                                    background: 'rgba(255,255,255,0.2)',
                                    padding: '4px 14px',
                                    borderRadius: '999px',
                                    fontSize: '0.88rem',
                                    fontWeight: '900'
                                }}>
                                    {currentNews.year}년 {currentNews.month} · {currentNews.stockName}
                                </span>
                                {currentNews.isTwist && (
                                    <span style={{
                                        background: '#facc15',
                                        color: '#0f172a',
                                        padding: '4px 12px',
                                        borderRadius: '999px',
                                        fontSize: '0.84rem',
                                        fontWeight: '950'
                                    }}>
                                        ⚡ 반전 결과!
                                    </span>
                                )}
                            </div>

                            <div style={{ fontSize: isWideHostView ? '2.2rem' : '1.65rem', fontWeight: '950', letterSpacing: '-0.5px' }}>
                                {isUpAnswer ? '📈 주가 상승! (UP)' : '📉 주가 하락! (DOWN)'} · {getEffectiveChangeInfo(currentNews, revealedBoost10x).appliedPctText}
                            </div>

                            {!isScreen && myChoice && (
                                <div style={{
                                    marginTop: '10px',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '6px 16px',
                                    borderRadius: '10px',
                                    background: myChoice === currentNews.answer ? 'rgba(16, 185, 129, 0.3)' : 'rgba(15, 23, 42, 0.35)',
                                    border: myChoice === currentNews.answer ? '1.5px solid #6ee7b7' : '1px solid rgba(255,255,255,0.2)',
                                    fontSize: '0.96rem',
                                    fontWeight: '900'
                                }}>
                                    {myChoice === currentNews.answer ? (
                                        <><CheckCircle2 size={18} color="#6ee7b7" /> 예측 적중! (+{myRoundHistory[myRoundHistory.length - 1]?.points || 100}점)</>
                                    ) : (
                                        <><XCircle size={18} color="#fca5a5" /> 예측 빗나감 ({isDoubleBet ? '-50점' : '0점'})</>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* 심층 팩트 분석 & 경제 원리 */}
                        <div style={{
                            background: '#ffffff',
                            border: '2px solid #cbd5e1',
                            borderRadius: '20px',
                            padding: isWideHostView ? '22px 26px' : '16px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '16px',
                            flex: 1
                        }}>
                            <div>
                                <div style={{
                                    fontSize: isWideHostView ? '1.1rem' : '0.95rem',
                                    fontWeight: '950',
                                    color: isUpAnswer ? '#dc2626' : '#2563eb',
                                    marginBottom: '8px'
                                }}>
                                    📊 {isUpAnswer ? '왜 주가가 올랐을까?' : '왜 주가가 떨어졌을까?'} — 심층 팩트 분석
                                </div>
                                <p style={{
                                    margin: 0,
                                    fontSize: isWideHostView ? `${fontScale}rem` : '0.96rem',
                                    fontWeight: '650',
                                    color: '#1e293b',
                                    lineHeight: 1.75,
                                    wordBreak: 'keep-all'
                                }}>
                                    {currentNews.explanation}
                                </p>
                            </div>

                            {currentNews.economicLesson && (
                                <div style={{
                                    background: 'linear-gradient(135deg, #f0f9ff 0%, #eff6ff 100%)',
                                    border: '1.5px solid #93c5fd',
                                    borderRadius: '14px',
                                    padding: '16px 20px'
                                }}>
                                    <div style={{ fontSize: '0.96rem', fontWeight: '950', color: '#1d4ed8', marginBottom: '6px' }}>
                                        🧠 오늘의 투자·경제 원리
                                    </div>
                                    <p style={{
                                        margin: 0,
                                        fontSize: isWideHostView ? `${(fontScale * 0.92).toFixed(2)}rem` : '0.9rem',
                                        fontWeight: '700',
                                        color: '#1e3a8a',
                                        lineHeight: 1.65,
                                        wordBreak: 'keep-all'
                                    }}>
                                        {currentNews.economicLesson}
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* 우측: 주가 차트 + 당시 관련주 + 온라인 적중 통계 + 다음 라운드 버튼 */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', justifyContent: 'space-between' }}>
                        <StockResultChart
                            points={currentNews.chartPoints}
                            isUp={isUpAnswer}
                            changePct={getEffectiveChangeInfo(currentNews, revealedBoost10x).appliedPctText}
                            priceAtNews={currentNews.priceAtNews}
                            priceAfter={currentNews.priceAfter}
                        />

                        {relatedList.length > 0 && (
                            <div style={{
                                background: '#ffffff',
                                border: '1.5px solid #cbd5e1',
                                borderRadius: '16px',
                                padding: '14px 16px'
                            }}>
                                <div style={{ fontSize: '0.88rem', fontWeight: '950', color: '#334155', marginBottom: '8px' }}>
                                    📊 당시 함께 움직인 관련주 ({currentNews.year}.{currentNews.month.replace('월', '')})
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    {relatedList.map((rel, rIdx) => (
                                        <div
                                            key={rIdx}
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                padding: '8px 12px',
                                                borderRadius: '10px',
                                                background: '#f8fafc',
                                                border: '1px solid #e2e8f0'
                                            }}
                                        >
                                            <div>
                                                <div style={{ fontSize: '0.94rem', fontWeight: '900', color: '#0f172a' }}>{rel.name}</div>
                                                <div style={{ fontSize: '0.76rem', color: '#64748b', fontWeight: '700' }}>{rel.tag}</div>
                                            </div>
                                            <span style={{ fontSize: '0.98rem', fontWeight: '950', color: '#1e3a8a' }}>
                                                {rel.price}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {isWideHostView && voteSummary.total > 0 && (
                            <div style={{
                                background: '#f8fafc',
                                border: '1.5px solid #e2e8f0',
                                borderRadius: '14px',
                                padding: '12px 16px',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                fontSize: '0.9rem',
                                fontWeight: '850',
                                color: '#334155',
                                flexWrap: 'wrap',
                                gap: '8px'
                            }}>
                                <span>
                                    🎯 적중률:{' '}
                                    <strong style={{ color: '#16a34a', fontSize: '1.05rem' }}>
                                        {Math.round(((isUpAnswer ? voteSummary.upCount : voteSummary.downCount) / voteSummary.total) * 100)}%
                                    </strong>
                                    {' '}({isUpAnswer ? voteSummary.upCount : voteSummary.downCount}/{voteSummary.total}명)
                                </span>
                                {sortedRankings[0] && (
                                    <span>
                                        👑 1위: <strong style={{ color: '#ea580c' }}>{sortedRankings[0].name} (+{sortedRankings[0].score}점)</strong>
                                    </span>
                                )}
                            </div>
                        )}

                        {isHost && (
                            <button
                                type="button"
                                onClick={handleNextRound}
                                style={{
                                    width: '100%',
                                    padding: '16px',
                                    borderRadius: '16px',
                                    border: 'none',
                                    background: currentIndex + 1 < deck.length
                                        ? 'linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)'
                                        : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                    color: '#ffffff',
                                    fontSize: '1.15rem',
                                    fontWeight: '950',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '8px',
                                    boxShadow: '0 8px 20px rgba(37, 99, 235, 0.3)'
                                }}
                            >
                                <span>
                                    {currentIndex + 1 < deck.length
                                        ? `다음 뉴스로 이동 (${currentIndex + 2} / ${deck.length})`
                                        : '🏆 모든 라운드 완료! 최종 결과 보기'}
                                </span>
                                <ChevronRight size={22} />
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* 결과 화면 하단: 조별 정산 & 실시간 순자산 순위표 (호스트·스크린·모바일 모두 표시) */}
            {phase === 'result' && teams.length > 0 && (
                <div style={{ marginTop: '14px' }}>
                    <TeamSettlementBoard teams={teams} />
                </div>
            )}

            {/* 📺 풀스크린 속보 브리핑 모드 (뉴스 시작 시 지문 + 아나운서 전체 화면 표시 -> 끝나면 자동 복귀) */}
            {isHost && phase === 'news' && isBriefingFullscreen && currentNews && (() => {
                const newsDateLabel = getFormattedNewsDate(currentNews);
                const introStr = `${newsDateLabel} 뉴스입니다.`;
                const dispTitle = maskStockNameInText(
                    showHint ? (currentNews.easyHeadline || currentNews.headline) : currentNews.headline,
                    currentNews
                );
                const dispBody = maskStockNameInText(
                    String(showHint ? (currentNews.easySummary || currentNews.easyHint || currentNews.summary) : (currentNews.summary || '')),
                    currentNews
                );
                const titleOffset = introStr.length + 1;
                const bodyBaseOffset = titleOffset + String(dispTitle || '').length + 2;
                const isKaraokeActive = ttsStatus === 'speaking' || ttsStatus === 'paused';
                const paragraphs = dispBody.split('\n\n');
                let runningOffset = bodyBaseOffset;

                return (
                    <div style={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: 9990,
                        background: 'linear-gradient(155deg, #0b1120 0%, #0f172a 55%, #1e293b 100%)',
                        display: 'flex',
                        flexDirection: 'column',
                        padding: '24px 36px',
                        boxSizing: 'border-box',
                        gap: '20px'
                    }}>
                        {/* 상단 뉴스룸 속보 헤더 */}
                        <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: '10px',
                            borderBottom: '2px solid rgba(56, 189, 248, 0.35)',
                            paddingBottom: '14px'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                <span style={{ background: '#dc2626', color: '#ffffff', padding: '6px 14px', borderRadius: '999px', fontSize: '0.96rem', fontWeight: '950', letterSpacing: '0.04em' }}>
                                    🔴 BREAKING NEWS · ROUND {currentIndex + 1}/{deck.length}
                                </span>
                                <span style={{ background: 'rgba(253, 224, 71, 0.22)', border: '1.5px solid #fde047', color: '#fde047', padding: '6px 15px', borderRadius: '10px', fontSize: '1.08rem', fontWeight: '950' }}>
                                    📅 {newsDateLabel}
                                </span>
                                <span style={{ background: 'rgba(255,255,255,0.12)', color: '#e2e8f0', padding: '6px 14px', borderRadius: '10px', fontSize: '0.96rem', fontWeight: '850' }}>
                                    {catInfo.icon} {catInfo.label} · 🔒 비공개 종목
                                </span>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <button
                                    type="button"
                                    onClick={handleTogglePauseTts}
                                    style={{ padding: '8px 14px', borderRadius: '10px', border: 'none', background: ttsStatus === 'speaking' ? '#f59e0b' : '#10b981', color: '#ffffff', fontWeight: '900', fontSize: '0.9rem', cursor: 'pointer' }}
                                >
                                    {ttsStatus === 'speaking' ? '⏸ 일시정지' : '▶ 계속 듣기'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsBriefingFullscreen(false)}
                                    style={{ padding: '8px 16px', borderRadius: '10px', border: '1.5px solid #38bdf8', background: '#0284c7', color: '#ffffff', fontWeight: '950', fontSize: '0.92rem', cursor: 'pointer' }}
                                >
                                    ⏭️ 브리핑 닫고 배팅 화면으로
                                </button>
                            </div>
                        </div>

                        {/* 중앙: 초대형 뉴스 지문 + 우측 대형 아나운서 */}
                        <div style={{
                            flex: 1,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '28px',
                            minHeight: 0
                        }}>
                            <div style={{
                                flex: 1,
                                background: '#ffffff',
                                borderRadius: '24px',
                                padding: '30px 36px',
                                boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '20px',
                                maxHeight: '100%',
                                overflowY: 'auto'
                            }}>
                                <div style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    alignSelf: 'flex-start',
                                    padding: '6px 14px',
                                    borderRadius: '999px',
                                    background: '#eff6ff',
                                    border: '1.5px solid #93c5fd',
                                    color: '#1d4ed8',
                                    fontSize: '1.02rem',
                                    fontWeight: '950'
                                }}>
                                    <span>📅 {newsDateLabel} 뉴스</span>
                                    <span style={{ color: '#64748b', fontSize: '0.9rem' }}>· {catInfo.label}</span>
                                </div>

                                <h1 style={{
                                    margin: 0,
                                    fontSize: '2.15rem',
                                    fontWeight: '950',
                                    color: '#0f172a',
                                    lineHeight: 1.32,
                                    wordBreak: 'keep-all'
                                }}>
                                    {renderKaraokeText(dispTitle, titleOffset, ttsCharIndex, isKaraokeActive)}
                                </h1>

                                <div style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '16px',
                                    fontSize: '1.55rem',
                                    color: '#1e293b',
                                    lineHeight: 1.72,
                                    wordBreak: 'keep-all',
                                    background: '#f8fafc',
                                    padding: '22px 26px',
                                    borderRadius: '18px',
                                    borderLeft: '7px solid #0f172a'
                                }}>
                                    {paragraphs.map((para, pIdx) => {
                                        const pStart = runningOffset;
                                        runningOffset += para.length + 1;
                                        return (
                                            <p key={pIdx} style={{ margin: 0 }}>
                                                {renderKaraokeText(para, pStart, ttsCharIndex, isKaraokeActive)}
                                            </p>
                                        );
                                    })}
                                </div>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
                                <NewsAnnouncerPIP
                                    gender={announcerGender}
                                    status={ttsStatus}
                                    onToggle={handleTogglePauseTts}
                                    large
                                />
                                <div style={{ fontSize: '0.84rem', color: '#94a3b8', fontWeight: '800', textAlign: 'center' }}>
                                    낭독이 끝나면 자동으로<br />배팅 화면으로 돌아갑니다
                                </div>
                            </div>
                        </div>

                        {/* 📺 TV 뉴스 하단 실시간 자막 티커 (조별 순자산 순위 속보 띠) */}
                        {teams.length > 0 && (() => {
                            const rankedNow = [...teams].sort((a, b) => (b.cash - b.debt) - (a.cash - a.debt));
                            const tickerText = rankedNow
                                .map((t, i) => `${i === 0 ? '👑' : `${i + 1}위`} ${t.name} 순자산 ${formatManwon(t.cash - t.debt)}${t.debt > 0 ? ` (빚 ${formatManwon(t.debt)})` : ''}`)
                                .join('   |   ');
                            return (
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    background: '#020617',
                                    border: '1.5px solid #dc2626',
                                    borderRadius: '12px',
                                    overflow: 'hidden',
                                    height: '42px',
                                    flexShrink: 0
                                }}>
                                    <div style={{
                                        background: '#dc2626',
                                        color: '#ffffff',
                                        padding: '0 16px',
                                        height: '100%',
                                        display: 'flex',
                                        alignItems: 'center',
                                        fontWeight: '950',
                                        fontSize: '0.88rem',
                                        whiteSpace: 'nowrap',
                                        flexShrink: 0
                                    }}>
                                        🔴 실시간 자산 속보
                                    </div>
                                    <div style={{ flex: 1, overflow: 'hidden', whiteSpace: 'nowrap', position: 'relative' }}>
                                        <div style={{
                                            display: 'inline-block',
                                            paddingLeft: '100%',
                                            animation: 'bofTickerScroll 22s linear infinite',
                                            color: '#fef08a',
                                            fontWeight: '900',
                                            fontSize: '0.96rem'
                                        }}>
                                            {tickerText} &nbsp;&nbsp;&nbsp;•&nbsp;&nbsp;&nbsp; {tickerText}
                                        </div>
                                    </div>
                                    <style>{`
                                        @keyframes bofTickerScroll {
                                            0% { transform: translateX(0%); }
                                            100% { transform: translateX(-50%); }
                                        }
                                    `}</style>
                                </div>
                            );
                        })()}
                    </div>
                );
            })()}

            {/* 🥁 3-2-1 드럼롤 결과 공개 카운트다운 오버레이 */}
            {revealCountdown !== null && (
                <div
                    onClick={handleSkipRevealCountdown}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'radial-gradient(circle at center, rgba(30, 41, 59, 0.94) 0%, rgba(2, 6, 23, 0.96) 100%)',
                        zIndex: 9999,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '16px',
                        color: '#ffffff',
                        cursor: 'pointer',
                        backdropFilter: 'blur(6px)'
                    }}
                >
                    <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#fde047', letterSpacing: '0.06em' }}>
                        🥁 두구두구두구… 비공개 종목의 정체와 실제 주가는?!
                    </div>
                    <div style={{
                        fontSize: '7.5rem',
                        fontWeight: '950',
                        lineHeight: 1,
                        color: revealCountdown === 1 ? '#f87171' : revealCountdown === 2 ? '#fbbf24' : '#38bdf8',
                        textShadow: '0 0 40px rgba(56, 189, 248, 0.6)'
                    }}>
                        {revealCountdown}
                    </div>
                    <div style={{ fontSize: '0.88rem', color: '#94a3b8', fontWeight: '800' }}>
                        (화면을 클릭하면 즉시 공개합니다)
                    </div>
                </div>
            )}

            {/* 🕵️ 여의도 비공개 속보 찌라시 열람 모달 */}
            {rumorModalInfo && (
                <div
                    onClick={() => setRumorModalInfo(null)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.78)',
                        zIndex: 9999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px',
                        backdropFilter: 'blur(5px)'
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            maxWidth: '480px',
                            width: '100%',
                            background: 'linear-gradient(155deg, #1e1b4b 0%, #312e81 100%)',
                            border: '2.5px solid #a78bfa',
                            borderRadius: '24px',
                            padding: '24px 26px',
                            color: '#ffffff',
                            boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px'
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '1.15rem', fontWeight: '950', color: '#fde047' }}>
                                🕵️ 여의도 비공개 찌라시 ({rumorModalInfo.teamName} 전용)
                            </span>
                            <span style={{ fontSize: '0.78rem', fontWeight: '900', background: 'rgba(255,255,255,0.16)', padding: '3px 10px', borderRadius: '999px' }}>
                                {rumorModalInfo.alreadyBought ? '재열람 (무료)' : `정보료 -${formatManwon(rumorModalInfo.cost)} (20%)`}
                            </span>
                        </div>
                        <div style={{
                            background: 'rgba(255,255,255,0.1)',
                            border: '1px solid rgba(196, 181, 253, 0.45)',
                            borderRadius: '14px',
                            padding: '14px 16px',
                            fontSize: '1rem',
                            lineHeight: 1.6,
                            fontWeight: '800',
                            color: '#f5f3ff',
                            wordBreak: 'keep-all'
                        }}>
                            “{rumorModalInfo.text}”
                        </div>
                        <button
                            type="button"
                            onClick={() => setRumorModalInfo(null)}
                            style={{
                                width: '100%',
                                padding: '11px',
                                borderRadius: '12px',
                                border: 'none',
                                background: '#a78bfa',
                                color: '#1e1b4b',
                                fontWeight: '950',
                                fontSize: '0.96rem',
                                cursor: 'pointer'
                            }}
                        >
                            확인 완료 (닫기)
                        </button>
                    </div>
                </div>
            )}

            {/* 화면 중앙 드라마틱 결과 팝업 (아무 곳이나 클릭하면 조별 정산 & 실시간 순위 확대창으로 이동) */}
            {showResultPopup && phase === 'result' && currentNews && (
                <div
                    onClick={() => {
                        setShowResultPopup(false);
                        if (teams.length > 0) setShowSettlementPopup(true);
                    }}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.82)',
                        zIndex: 9999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '20px',
                        backdropFilter: 'blur(6px)',
                        cursor: 'pointer'
                    }}
                >
                    <div
                        style={{
                            width: '100%',
                            maxWidth: '640px',
                            borderRadius: '28px',
                            padding: '32px 28px',
                            background: isUpAnswer
                                ? 'linear-gradient(145deg, #dc2626 0%, #991b1b 60%, #450a0a 100%)'
                                : 'linear-gradient(145deg, #2563eb 0%, #1d4ed8 60%, #172554 100%)',
                            border: isUpAnswer ? '3px solid #fca5a5' : '3px solid #93c5fd',
                            color: '#ffffff',
                            textAlign: 'center',
                            boxShadow: '0 28px 70px rgba(0,0,0,0.55)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '14px'
                        }}
                    >
                        <div style={{
                            fontSize: '0.92rem',
                            fontWeight: '900',
                            background: 'rgba(255,255,255,0.18)',
                            padding: '5px 16px',
                            borderRadius: '999px',
                            letterSpacing: '0.04em'
                        }}>
                            ROUND {currentIndex + 1} 실제 주가 결과 발표!
                        </div>

                        <div style={{
                            fontSize: '1.55rem',
                            fontWeight: '950',
                            color: '#fef08a',
                            background: 'rgba(0,0,0,0.28)',
                            padding: '8px 22px',
                            borderRadius: '16px',
                            border: '1.5px solid rgba(254, 240, 138, 0.55)'
                        }}>
                            🔓 종목 공개: {currentNews.stockName}
                        </div>

                        <div style={{
                            fontSize: '3.2rem',
                            fontWeight: '950',
                            lineHeight: 1.1,
                            textShadow: '0 6px 20px rgba(0,0,0,0.35)'
                        }}>
                            {isUpAnswer ? '📈 상승!' : '📉 하락!'} {getEffectiveChangeInfo(currentNews, revealedBoost10x).appliedPctText}
                        </div>

                        {(currentNews.priceAtNews || currentNews.priceAfter) && (
                            <div style={{
                                fontSize: '1.15rem',
                                fontWeight: '900',
                                background: 'rgba(0,0,0,0.28)',
                                padding: '8px 20px',
                                borderRadius: '14px'
                            }}>
                                {currentNews.priceAtNews || ''} {currentNews.priceAfter ? `→ ${currentNews.priceAfter}` : ''}
                            </div>
                        )}

                        {teams.length > 0 && (
                            <div style={{
                                width: '100%',
                                display: 'flex',
                                flexWrap: 'wrap',
                                justifyContent: 'center',
                                gap: '8px',
                                marginTop: '6px'
                            }}>
                                {teams.map(t => (
                                    <div
                                        key={t.id}
                                        style={{
                                            padding: '6px 12px',
                                            borderRadius: '12px',
                                            background: t.lastResult === 'win'
                                                ? 'rgba(34, 197, 94, 0.28)'
                                                : t.lastResult === 'lose'
                                                    ? 'rgba(15, 23, 42, 0.45)'
                                                    : 'rgba(255,255,255,0.14)',
                                            border: t.lastResult === 'win'
                                                ? '1.5px solid #86efac'
                                                : '1px solid rgba(255,255,255,0.25)',
                                            fontSize: '0.88rem',
                                            fontWeight: '900'
                                        }}
                                    >
                                        {t.name}:{' '}
                                        {t.lastResult === 'win'
                                            ? `🎯 +${formatManwon(t.lastDelta)}${t.lastBetAmount > 0 && t.lastAppliedPct ? ` (${formatManwon(t.lastBetAmount)}×${t.lastAppliedPct}%)` : ''}`
                                            : t.lastResult === 'lose'
                                                ? `💥 ${formatManwon(t.lastDelta)}${t.lastBetAmount > 0 && t.lastAppliedPct ? ` (${formatManwon(t.lastBetAmount)}×${t.lastAppliedPct}%)` : ''}`
                                                : '미배팅'}
                                    </div>
                                ))}
                            </div>
                        )}

                        <div style={{
                            marginTop: '10px',
                            fontSize: '0.9rem',
                            fontWeight: '850',
                            color: 'rgba(255,255,255,0.88)',
                            background: 'rgba(0,0,0,0.25)',
                            padding: '7px 18px',
                            borderRadius: '999px'
                        }}>
                            {teams.length > 0
                                ? '👆 화면 아무 곳이나 클릭하면 조별 배팅 정산 & 실시간 순위를 크게 확인합니다'
                                : '👆 화면 아무 곳이나 클릭하면 상세 해설 & 순위표를 확인합니다'}
                        </div>
                    </div>
                </div>
            )}

            {/* 💼 조별 배팅 정산 & 실시간 순위 풀스크린 확대창 (아무 곳이나 클릭하면 원래 화면으로 복귀) */}
            {showSettlementPopup && phase === 'result' && teams.length > 0 && (() => {
                const ranked = [...teams].sort((a, b) => (b.cash - b.debt) - (a.cash - a.debt));
                return (
                    <div
                        onClick={() => setShowSettlementPopup(false)}
                        style={{
                            position: 'fixed',
                            inset: 0,
                            background: 'rgba(2, 6, 23, 0.88)',
                            zIndex: 9999,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '24px',
                            backdropFilter: 'blur(8px)',
                            cursor: 'pointer'
                        }}
                    >
                        <div style={{
                            width: '100%',
                            maxWidth: '960px',
                            maxHeight: '92vh',
                            overflowY: 'auto',
                            background: 'linear-gradient(155deg, #0f172a 0%, #1e293b 100%)',
                            borderRadius: '28px',
                            border: '3px solid #facc15',
                            padding: '26px 30px',
                            color: '#ffffff',
                            boxShadow: '0 30px 80px rgba(0,0,0,0.65)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '16px'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderBottom: '2px solid rgba(250, 204, 21, 0.35)', paddingBottom: '12px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                    <span style={{ background: '#facc15', color: '#0f172a', padding: '5px 14px', borderRadius: '999px', fontSize: '0.92rem', fontWeight: '950' }}>
                                        ROUND {currentIndex + 1} 정산
                                    </span>
                                    <span style={{ fontSize: '1.55rem', fontWeight: '950', color: '#ffffff' }}>
                                        💼 조별 배팅 정산 & 실시간 순위
                                    </span>
                                </div>
                                <span style={{ fontSize: '0.9rem', fontWeight: '850', color: '#cbd5e1' }}>
                                    최종 금액 = 보유 현금 − 사채 원리금(원금+이자100%)
                                </span>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                {ranked.map((t, idx) => {
                                    const netWorth = t.cash - t.debt;
                                    const medal = idx === 0 ? '👑' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}위`;
                                    return (
                                        <div
                                            key={t.id}
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                flexWrap: 'wrap',
                                                gap: '12px',
                                                padding: '14px 18px',
                                                borderRadius: '16px',
                                                background: idx === 0
                                                    ? 'linear-gradient(90deg, rgba(250, 204, 21, 0.24) 0%, rgba(234, 179, 8, 0.12) 100%)'
                                                    : 'rgba(255, 255, 255, 0.07)',
                                                border: idx === 0 ? '2px solid #facc15' : '1.5px solid rgba(148, 163, 184, 0.25)'
                                            }}
                                        >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                                                <span style={{ fontSize: '1.55rem', fontWeight: '950', minWidth: '42px', textAlign: 'center' }}>{medal}</span>
                                                <span style={{ fontSize: '1.32rem', fontWeight: '950', color: '#ffffff' }}>{t.name}</span>
                                                {t.lastResult === 'win' && (
                                                    <span style={{ fontSize: '0.96rem', fontWeight: '950', color: '#052e16', background: '#86efac', padding: '4px 12px', borderRadius: '999px' }}>
                                                        🎯 적중 +{formatManwon(t.lastDelta)}
                                                        {t.lastBetAmount > 0 && t.lastAppliedPct ? ` (${formatManwon(t.lastBetAmount)}×${t.lastAppliedPct}%)` : ''}
                                                        {t.lastMinorityBonus ? ' 🔥소수파+20%' : ''}
                                                    </span>
                                                )}
                                                {t.lastResult === 'lose' && (
                                                    <span style={{ fontSize: '0.96rem', fontWeight: '950', color: '#fef2f2', background: '#dc2626', padding: '4px 12px', borderRadius: '999px' }}>
                                                        💥 실패 {formatManwon(t.lastDelta)}
                                                        {t.lastBetAmount > 0 && t.lastAppliedPct ? ` (${formatManwon(t.lastBetAmount)}×${t.lastAppliedPct}%)` : ''}
                                                    </span>
                                                )}
                                                {t.lastResult === 'none' && (
                                                    <span style={{ fontSize: '0.9rem', fontWeight: '850', color: '#cbd5e1', background: 'rgba(255,255,255,0.12)', padding: '4px 11px', borderRadius: '999px' }}>
                                                        미배팅
                                                    </span>
                                                )}
                                            </div>

                                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', fontSize: '1rem', fontWeight: '850' }}>
                                                <span style={{ color: '#e2e8f0' }}>
                                                    💵 배팅 전 {formatManwon(t.lastPrevCash !== undefined ? t.lastPrevCash : t.cash)} →
                                                </span>
                                                {t.debt > 0 && (
                                                    <span style={{ color: '#fca5a5' }}>
                                                        (💸 원리금 {formatManwon(t.debt)} 차감)
                                                    </span>
                                                )}
                                                <span style={{
                                                    fontSize: '1.28rem',
                                                    fontWeight: '950',
                                                    color: netWorth >= 0 ? '#fde047' : '#fca5a5',
                                                    background: netWorth >= 0 ? 'rgba(37, 99, 235, 0.35)' : 'rgba(220, 38, 38, 0.35)',
                                                    border: netWorth >= 0 ? '1.5px solid #60a5fa' : '1.5px solid #f87171',
                                                    padding: '5px 14px',
                                                    borderRadius: '11px'
                                                }}>
                                                    최종 {formatManwon(netWorth)}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <div style={{
                                textAlign: 'center',
                                marginTop: '4px',
                                fontSize: '0.95rem',
                                fontWeight: '850',
                                color: '#fde047',
                                background: 'rgba(0,0,0,0.32)',
                                padding: '9px 18px',
                                borderRadius: '999px',
                                alignSelf: 'center'
                            }}>
                                👆 화면 아무 곳이나 클릭하면 원래 화면(상세 해설)으로 돌아갑니다
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* 게임 가이드 모달 (진행 중 언제든 다시 열기 가능) */}
            <BettingGuideModal open={showGuideModal} onClose={() => setShowGuideModal(false)} />

            {/* 호스트 전용: 조별 모바일 배팅 QR 코드 팝업 모달 */}
            {showQrModal && joinUrl && (
                <div
                    onClick={() => setShowQrModal(false)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.72)',
                        zIndex: 9999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px',
                        backdropFilter: 'blur(4px)'
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            background: '#ffffff',
                            borderRadius: '26px',
                            padding: '26px 32px',
                            maxWidth: '470px',
                            width: '100%',
                            textAlign: 'center',
                            boxShadow: '0 24px 60px rgba(0,0,0,0.4)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '14px'
                        }}
                    >
                        <div style={{ fontSize: '1.4rem', fontWeight: '950', color: '#0f172a' }}>
                            📱 조별 모바일 배팅 QR 코드
                        </div>
                        <div style={{ fontSize: '0.9rem', color: '#475569', fontWeight: '700' }}>
                            각 조 대표가 스마트폰으로 QR을 스캔한 뒤<br />
                            우리 조를 선택해 직접 배팅할 수 있습니다!
                        </div>
                        <div style={{ padding: '18px', background: '#ffffff', border: '3px solid #3b82f6', borderRadius: '20px' }}>
                            <QRCode value={joinUrl} size={340} />
                        </div>
                        {pin && (
                            <div style={{ fontSize: '1.05rem', fontWeight: '950', color: '#2563eb', background: '#eff6ff', padding: '6px 16px', borderRadius: '999px' }}>
                                방 입장 코드: {pin}
                            </div>
                        )}
                        <button
                            type="button"
                            onClick={() => setShowQrModal(false)}
                            style={{
                                width: '100%',
                                padding: '11px',
                                borderRadius: '12px',
                                border: 'none',
                                background: '#0f172a',
                                color: '#ffffff',
                                fontWeight: '900',
                                fontSize: '0.96rem',
                                cursor: 'pointer',
                                marginTop: '4px'
                            }}
                        >
                            닫기
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
