import React, { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';

export function formatManwon(val) {
    const n = Math.round(Number(val) || 0);
    const sign = n < 0 ? '-' : '';
    const abs = Math.abs(n);
    if (abs >= 10000) {
        const eok = Math.floor(abs / 10000);
        const rem = abs % 10000;
        return rem > 0 ? `${sign}${eok}억 ${rem.toLocaleString()}만원` : `${sign}${eok}억원`;
    }
    return `${sign}${abs.toLocaleString()}만원`;
}

// 0원이 아닌 조들 중에서 거꾸로 두 번째(하위 2위) 조의 보유 금액 계산
export function getSecondLowestNonZeroCash(teams) {
    if (!Array.isArray(teams) || teams.length === 0) return 0;
    const nonZero = teams
        .map(t => Math.floor(Number(t.cash) || 0))
        .filter(c => c > 0)
        .sort((a, b) => a - b);
    if (nonZero.length === 0) return 0;
    return nonZero.length >= 2 ? nonZero[1] : nonZero[0];
}

// 1. 뉴스 진행 중 하단: 한 화면 콤팩트 조별 배팅판 + 옆에 사채업자(긴급 대출소)
export function BettingTeamFloor({
    teams,
    isHost,
    onChangeTeamCount,
    onSelectTeamBet,
    onAdjustTeamAmount,
    onSetTeamAmount,
    selectedLoanTeamId,
    onSelectLoanTeam,
    onBorrowLoan,
    onRepayLoan,
    onUndoLoan,
    canUndoLoan = false,
    loanSharkMsg
}) {
    const secondLowestNonZero = getSecondLowestNonZeroCash(teams);
    const [customLoanInput, setCustomLoanInput] = useState(() => secondLowestNonZero || 100);
    const [userEditedLoan, setUserEditedLoan] = useState(false);

    // 호스트가 직접 수정하지 않은 경우, 0원 제외 하위 2위 기준 금액을 자동으로 제안값에 반영
    useEffect(() => {
        if (!userEditedLoan && secondLowestNonZero > 0) {
            setCustomLoanInput(secondLowestNonZero);
        }
    }, [secondLowestNonZero, userEditedLoan]);

    const totalUp = teams.reduce((acc, t) => acc + (t.betChoice === 'UP' ? (t.betAmount || 0) : 0), 0);
    const totalDown = teams.reduce((acc, t) => acc + (t.betChoice === 'DOWN' ? (t.betAmount || 0) : 0), 0);
    const loanTarget = teams.find(t => t.id === selectedLoanTeamId) || teams[0];

    const parsedLoanAmt = Math.max(0, Math.floor(Number(customLoanInput) || 0));

    return (
        <div style={{
            marginTop: '8px',
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 2.2fr) minmax(290px, 1fr)',
            gap: '10px',
            alignItems: 'stretch'
        }}>
            {/* 좌측: 조별 실제 금액 배팅 보드 (한 줄 콤팩트 배치) */}
            <div style={{
                background: '#ffffff',
                borderRadius: '16px',
                border: '2px solid #cbd5e1',
                padding: '9px 12px',
                boxShadow: '0 6px 18px rgba(15, 23, 42, 0.07)',
                display: 'flex',
                flexDirection: 'column',
                gap: '7px'
            }}>
                {/* 헤더 */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '6px',
                    paddingBottom: '5px',
                    borderBottom: '1px solid #e2e8f0'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.9rem', fontWeight: '950', color: '#0f172a' }}>
                            💰 조별 실전 배팅 ({teams.length}개 조)
                        </span>
                        {isHost && (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', background: '#f1f5f9', padding: '2px 5px', borderRadius: '7px', border: '1px solid #cbd5e1' }}>
                                <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#475569' }}>조:</span>
                                <button
                                    type="button"
                                    onClick={() => onChangeTeamCount(Math.max(2, teams.length - 1))}
                                    style={{ width: '19px', height: '19px', borderRadius: '5px', border: 'none', background: '#cbd5e1', color: '#0f172a', fontWeight: '900', cursor: 'pointer', lineHeight: 1 }}
                                >−</button>
                                <span style={{ fontSize: '0.74rem', fontWeight: '900', minWidth: '24px', textAlign: 'center' }}>{teams.length}조</span>
                                <button
                                    type="button"
                                    onClick={() => onChangeTeamCount(Math.min(10, teams.length + 1))}
                                    style={{ width: '19px', height: '19px', borderRadius: '5px', border: 'none', background: '#0f172a', color: '#ffffff', fontWeight: '900', cursor: 'pointer', lineHeight: 1 }}
                                >+</button>
                            </div>
                        )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', fontWeight: '900' }}>
                        <span style={{ color: '#dc2626', background: '#fef2f2', padding: '2px 8px', borderRadius: '999px', border: '1px solid #fecaca' }}>
                            📈 상승 {formatManwon(totalUp)}
                        </span>
                        <span style={{ color: '#2563eb', background: '#eff6ff', padding: '2px 8px', borderRadius: '999px', border: '1px solid #bfdbfe' }}>
                            📉 하락 {formatManwon(totalDown)}
                        </span>
                    </div>
                </div>

                {/* 조별 카드 그리드 (5조까지 한 줄에 표시) */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: teams.length <= 5
                        ? `repeat(${teams.length}, minmax(0, 1fr))`
                        : 'repeat(5, minmax(0, 1fr))',
                    gap: '7px'
                }}>
                    {teams.map((team) => {
                        const isUp = team.betChoice === 'UP';
                        const isDown = team.betChoice === 'DOWN';
                        return (
                            <div
                                key={team.id}
                                style={{
                                    borderRadius: '11px',
                                    padding: '7px 8px',
                                    background: isUp ? '#fff5f5' : isDown ? '#eff6ff' : '#f8fafc',
                                    border: isUp ? '2px solid #ef4444' : isDown ? '2px solid #2563eb' : '1.5px solid #cbd5e1',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '5px'
                                }}
                            >
                                {/* 조 이름 + 보유금/빚 */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '3px' }}>
                                    <span style={{
                                        fontSize: '0.8rem',
                                        fontWeight: '950',
                                        color: '#0f172a',
                                        background: '#e2e8f0',
                                        padding: '1px 6px',
                                        borderRadius: '6px',
                                        flexShrink: 0
                                    }}>
                                        {team.name}
                                    </span>
                                    <div style={{ textAlign: 'right', lineHeight: 1.15, minWidth: 0 }}>
                                        <div style={{ fontSize: '0.78rem', fontWeight: '950', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {formatManwon(team.cash)}
                                        </div>
                                        {team.debt > 0 && (
                                            <div style={{ fontSize: '0.66rem', fontWeight: '900', color: '#dc2626', whiteSpace: 'nowrap' }}>
                                                빚 {formatManwon(team.debt)}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* 상승 / 하락 선택 버튼 */}
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
                                    <button
                                        type="button"
                                        disabled={!isHost}
                                        onClick={() => onSelectTeamBet(team.id, isUp ? null : 'UP')}
                                        style={{
                                            padding: '4px 2px',
                                            borderRadius: '7px',
                                            border: isUp ? '2px solid #991b1b' : '1px solid #fca5a5',
                                            background: isUp ? '#dc2626' : '#ffffff',
                                            color: isUp ? '#ffffff' : '#b91c1c',
                                            fontSize: '0.72rem',
                                            fontWeight: '900',
                                            cursor: isHost ? 'pointer' : 'default',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '2px'
                                        }}
                                    >
                                        <TrendingUp size={12} /> 상승
                                    </button>
                                    <button
                                        type="button"
                                        disabled={!isHost}
                                        onClick={() => onSelectTeamBet(team.id, isDown ? null : 'DOWN')}
                                        style={{
                                            padding: '4px 2px',
                                            borderRadius: '7px',
                                            border: isDown ? '2px solid #1e3a8a' : '1px solid #93c5fd',
                                            background: isDown ? '#2563eb' : '#ffffff',
                                            color: isDown ? '#ffffff' : '#1d4ed8',
                                            fontSize: '0.72rem',
                                            fontWeight: '900',
                                            cursor: isHost ? 'pointer' : 'default',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '2px'
                                        }}
                                    >
                                        <TrendingDown size={12} /> 하락
                                    </button>
                                </div>

                                {/* 배팅 금액 입력 */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                                    <input
                                        type="number"
                                        min={0}
                                        max={team.cash}
                                        step={10}
                                        disabled={!isHost}
                                        value={team.betAmount}
                                        onChange={(e) => onSetTeamAmount(team.id, e.target.value)}
                                        style={{
                                            width: '100%',
                                            minWidth: 0,
                                            padding: '3px 5px',
                                            borderRadius: '6px',
                                            border: '1px solid #94a3b8',
                                            fontSize: '0.78rem',
                                            fontWeight: '900',
                                            textAlign: 'right',
                                            background: '#ffffff',
                                            color: '#0f172a'
                                        }}
                                    />
                                    <span style={{ fontSize: '0.68rem', fontWeight: '900', color: '#475569', flexShrink: 0 }}>만</span>
                                </div>

                                {/* 빠른 금액 칩 */}
                                {isHost && (
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '2px' }}>
                                        {[
                                            { label: '+10', action: () => onAdjustTeamAmount(team.id, 10) },
                                            { label: '+50', action: () => onAdjustTeamAmount(team.id, 50) },
                                            { label: '올인', action: () => onSetTeamAmount(team.id, team.cash), hot: true },
                                            { label: '0', action: () => onSetTeamAmount(team.id, 0) }
                                        ].map((chip, cIdx) => (
                                            <button
                                                key={cIdx}
                                                type="button"
                                                onClick={chip.action}
                                                style={{
                                                    padding: '2px 1px',
                                                    borderRadius: '5px',
                                                    border: chip.hot ? '1px solid #f59e0b' : '1px solid #cbd5e1',
                                                    background: chip.hot ? '#fef3c7' : '#ffffff',
                                                    color: chip.hot ? '#b45309' : '#334155',
                                                    fontSize: '0.65rem',
                                                    fontWeight: '900',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                {chip.label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* 우측: 🕶️ 여의도 사채업자 (0원 제외 하위 2위 기준 · 무제한 직접 입력 · 뒤로가기 취소 지원) */}
            <div style={{
                background: 'linear-gradient(160deg, #18181b 0%, #27272a 55%, #3f1d2e 100%)',
                borderRadius: '16px',
                border: '2px solid #f59e0b',
                padding: '9px 12px',
                color: '#ffffff',
                boxShadow: '0 8px 20px rgba(15, 23, 42, 0.24)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '6px'
            }}>
                <div>
                    {/* 헤더 + 뒤로가기(취소) 버튼 */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '5px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                            <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                background: 'linear-gradient(135deg, #f59e0b 0%, #b45309 100%)',
                                border: '1.5px solid #fde68a',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '1.15rem',
                                flexShrink: 0
                            }}>
                                🕶️
                            </div>
                            <div>
                                <div style={{ fontSize: '0.88rem', fontWeight: '950', color: '#ffffff', lineHeight: 1.15 }}>
                                    여의도 사채업자
                                </div>
                                <div style={{ fontSize: '0.67rem', color: '#fca5a5', fontWeight: '850' }}>
                                    이자 100% · 무제한 직접 입력
                                </div>
                            </div>
                        </div>

                        {isHost && (
                            <button
                                type="button"
                                disabled={!canUndoLoan}
                                onClick={onUndoLoan}
                                title="직전 대출/상환 내역 취소 (뒤로가기)"
                                style={{
                                    padding: '4px 8px',
                                    borderRadius: '8px',
                                    border: canUndoLoan ? '1.5px solid #f87171' : '1px solid #52525b',
                                    background: canUndoLoan ? 'rgba(239, 68, 68, 0.25)' : '#27272a',
                                    color: canUndoLoan ? '#fecaca' : '#71717a',
                                    fontSize: '0.72rem',
                                    fontWeight: '900',
                                    cursor: canUndoLoan ? 'pointer' : 'not-allowed',
                                    whiteSpace: 'nowrap'
                                }}
                            >
                                ↩️ 뒤로가기
                            </button>
                        )}
                    </div>

                    {/* 대사 */}
                    <div style={{
                        background: 'rgba(255,255,255,0.08)',
                        borderRadius: '8px',
                        padding: '4px 8px',
                        fontSize: '0.72rem',
                        color: '#fef3c7',
                        fontWeight: '700',
                        lineHeight: 1.3,
                        marginBottom: '6px',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                    }} title={loanSharkMsg}>
                        “{loanSharkMsg}”
                    </div>

                    {/* 대상 조 선택 */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '5px' }}>
                        {teams.map((t) => {
                            const active = loanTarget && loanTarget.id === t.id;
                            return (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => onSelectLoanTeam(t.id)}
                                    style={{
                                        padding: '2px 7px',
                                        borderRadius: '6px',
                                        border: active ? '1.5px solid #fbbf24' : '1px solid #52525b',
                                        background: active ? '#d97706' : '#27272a',
                                        color: '#ffffff',
                                        fontSize: '0.72rem',
                                        fontWeight: '900',
                                        cursor: 'pointer'
                                    }}
                                >
                                    {t.name}{t.debt > 0 ? '💸' : ''}
                                </button>
                            );
                        })}
                    </div>

                    {/* 기준 금액(0원 제외 하위 2위) & 현재 빚 */}
                    {loanTarget && (
                        <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            background: 'rgba(0,0,0,0.32)',
                            padding: '5px 8px',
                            borderRadius: '8px',
                            fontSize: '0.72rem',
                            fontWeight: '850'
                        }}>
                            <span>기준(0원제외 하위2위): <strong style={{ color: '#fbbf24' }}>{formatManwon(secondLowestNonZero)}</strong></span>
                            <span>빚: <strong style={{ color: loanTarget.debt > 0 ? '#f87171' : '#e2e8f0' }}>{formatManwon(loanTarget.debt)}</strong></span>
                        </div>
                    )}
                </div>

                {/* 무제한 직접 입력 대출 / 상환 버튼 */}
                {isHost && loanTarget && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                            <input
                                type="number"
                                min={0}
                                step={10}
                                value={customLoanInput}
                                onChange={(e) => {
                                    setUserEditedLoan(true);
                                    setCustomLoanInput(e.target.value);
                                }}
                                placeholder="만원"
                                style={{
                                    width: '78px',
                                    padding: '4px 6px',
                                    borderRadius: '7px',
                                    border: '1.5px solid #fbbf24',
                                    background: '#18181b',
                                    color: '#ffffff',
                                    fontSize: '0.78rem',
                                    fontWeight: '900',
                                    textAlign: 'right'
                                }}
                            />
                            <button
                                type="button"
                                disabled={parsedLoanAmt <= 0}
                                onClick={() => onBorrowLoan(loanTarget.id, parsedLoanAmt)}
                                style={{
                                    flex: 1,
                                    padding: '5px 6px',
                                    borderRadius: '7px',
                                    border: '1px solid #fbbf24',
                                    background: parsedLoanAmt > 0 ? 'linear-gradient(135deg, #d97706 0%, #b45309 100%)' : '#27272a',
                                    color: parsedLoanAmt > 0 ? '#ffffff' : '#71717a',
                                    fontSize: '0.74rem',
                                    fontWeight: '950',
                                    cursor: parsedLoanAmt > 0 ? 'pointer' : 'not-allowed',
                                    whiteSpace: 'nowrap'
                                }}
                            >
                                💵 {loanTarget.name} {formatManwon(parsedLoanAmt)} 대출
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setUserEditedLoan(false);
                                    setCustomLoanInput(secondLowestNonZero);
                                }}
                                title="0원 제외 하위 2위 보유금으로 금액 자동 채우기"
                                style={{
                                    padding: '5px 7px',
                                    borderRadius: '7px',
                                    border: '1px solid #f59e0b',
                                    background: '#78350f',
                                    color: '#fef3c7',
                                    fontSize: '0.7rem',
                                    fontWeight: '900',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap'
                                }}
                            >
                                기준채우기
                            </button>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
                            <button
                                type="button"
                                disabled={loanTarget.debt <= 0 || loanTarget.cash <= 0}
                                onClick={() => onRepayLoan(loanTarget.id, Math.min(50, loanTarget.debt, loanTarget.cash))}
                                style={{
                                    padding: '4px 6px',
                                    borderRadius: '7px',
                                    border: '1px solid #34d399',
                                    background: (loanTarget.debt > 0 && loanTarget.cash > 0) ? '#065f46' : '#27272a',
                                    color: (loanTarget.debt > 0 && loanTarget.cash > 0) ? '#d1fae5' : '#71717a',
                                    fontSize: '0.72rem',
                                    fontWeight: '900',
                                    cursor: (loanTarget.debt > 0 && loanTarget.cash > 0) ? 'pointer' : 'not-allowed'
                                }}
                            >
                                💳 50만 상환
                            </button>
                            <button
                                type="button"
                                disabled={loanTarget.debt <= 0 || loanTarget.cash <= 0}
                                onClick={() => onRepayLoan(loanTarget.id, Math.min(loanTarget.debt, loanTarget.cash))}
                                style={{
                                    padding: '4px 6px',
                                    borderRadius: '7px',
                                    border: '1px solid #38bdf8',
                                    background: (loanTarget.debt > 0 && loanTarget.cash > 0) ? '#075985' : '#27272a',
                                    color: (loanTarget.debt > 0 && loanTarget.cash > 0) ? '#e0f2fe' : '#71717a',
                                    fontSize: '0.72rem',
                                    fontWeight: '900',
                                    cursor: (loanTarget.debt > 0 && loanTarget.cash > 0) ? 'pointer' : 'not-allowed'
                                }}
                            >
                                ✨ 전액 상환
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

// 2. 결과 / 최종 화면용: 원금+이자(100%) 정산 순위표
export function TeamSettlementBoard({ teams, isFinal = false }) {
    const ranked = [...teams].sort((a, b) => (b.cash - b.debt) - (a.cash - a.debt));

    return (
        <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            border: isFinal ? '2.5px solid #f59e0b' : '1.5px solid #cbd5e1',
            padding: '12px 14px',
            boxShadow: '0 6px 18px rgba(15, 23, 42, 0.08)'
        }}>
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '8px',
                flexWrap: 'wrap',
                gap: '6px'
            }}>
                <span style={{ fontSize: '0.94rem', fontWeight: '950', color: '#0f172a' }}>
                    {isFinal ? '🏆 최종 정산 순위표 (사채 원금 + 이자 100% 차감)' : '💼 이번 라운드 조별 배팅 정산 & 실시간 순위'}
                </span>
                <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748b' }}>
                    최종 금액 = 보유 현금 − 사채 원리금(원금+이자100%)
                </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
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
                                gap: '6px',
                                padding: '7px 10px',
                                borderRadius: '10px',
                                background: idx === 0 ? '#fefce8' : '#f8fafc',
                                border: idx === 0 ? '1.5px solid #facc15' : '1px solid #e2e8f0'
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                                <span style={{ fontSize: '1rem', fontWeight: '950', minWidth: '26px' }}>{medal}</span>
                                <span style={{ fontSize: '0.92rem', fontWeight: '950', color: '#0f172a' }}>{t.name}</span>
                                {!isFinal && t.lastResult === 'win' && (
                                    <span style={{ fontSize: '0.74rem', fontWeight: '900', color: '#15803d', background: '#dcfce7', padding: '2px 7px', borderRadius: '999px' }}>
                                        🎯 적중 +{formatManwon(t.lastDelta)}
                                    </span>
                                )}
                                {!isFinal && t.lastResult === 'lose' && (
                                    <span style={{ fontSize: '0.74rem', fontWeight: '900', color: '#b91c1c', background: '#fee2e2', padding: '2px 7px', borderRadius: '999px' }}>
                                        💥 실패 {formatManwon(t.lastDelta)}
                                    </span>
                                )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', fontWeight: '850', flexWrap: 'wrap' }}>
                                <span style={{ color: '#334155' }}>💵 보유 {formatManwon(t.cash)}</span>
                                {t.debt > 0 && (
                                    <span style={{ color: '#dc2626' }}>
                                        − 💸 원리금 {formatManwon(t.debt)} (원금 {formatManwon(t.loanPrincipal || 0)} + 이자 100%)
                                    </span>
                                )}
                                <span style={{
                                    fontSize: '0.9rem',
                                    fontWeight: '950',
                                    color: netWorth >= 0 ? '#1d4ed8' : '#dc2626',
                                    background: netWorth >= 0 ? '#eff6ff' : '#fef2f2',
                                    padding: '2px 8px',
                                    borderRadius: '7px'
                                }}>
                                    최종 {formatManwon(netWorth)}
                                </span>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
