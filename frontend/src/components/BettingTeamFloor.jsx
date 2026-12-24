import React, { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';

export function roundToWonManwon(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return 0;
    return Math.round(num * 10000) / 10000;
}

export function formatManwon(val) {
    const totalWon = Math.round((Number(val) || 0) * 10000);
    if (totalWon === 0) return '0원';
    const sign = totalWon < 0 ? '-' : '';
    const absWon = Math.abs(totalWon);
    const eok = Math.floor(absWon / 100000000);
    const man = Math.floor((absWon % 100000000) / 10000);
    const rem = absWon % 10000;

    if (eok > 0) {
        const parts = [`${eok}억`];
        if (man > 0) parts.push(`${man.toLocaleString()}만`);
        if (rem > 0) parts.push(`${rem.toLocaleString()}원`);
        else parts[parts.length - 1] += '원';
        return `${sign}${parts.join(' ')}`;
    }
    if (man > 0) {
        return rem > 0
            ? `${sign}${man.toLocaleString()}만 ${rem.toLocaleString()}원`
            : `${sign}${man.toLocaleString()}만원`;
    }
    return `${sign}${rem.toLocaleString()}원`;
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
    onToggleTeamCard,
    onBuyTeamRumor,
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

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', fontWeight: '900', flexWrap: 'wrap' }}>
                        <span style={{
                            color: teams.length > 0 && teams.every(t => t.betSubmitted) ? '#15803d' : '#b45309',
                            background: teams.length > 0 && teams.every(t => t.betSubmitted) ? '#dcfce7' : '#fef3c7',
                            padding: '2px 8px',
                            borderRadius: '999px',
                            border: teams.length > 0 && teams.every(t => t.betSubmitted) ? '1px solid #86efac' : '1px solid #fde047'
                        }}>
                            ✅ 배팅 완료 {teams.filter(t => t.betSubmitted).length}/{teams.length}조
                        </span>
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
                                {/* 조 이름 + 배팅완료 배지 + 보유금/빚 */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '3px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', minWidth: 0 }}>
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
                                        {team.betSubmitted ? (
                                            <span style={{ fontSize: '0.62rem', fontWeight: '900', color: '#15803d', background: '#dcfce7', padding: '1px 5px', borderRadius: '999px', whiteSpace: 'nowrap' }}>
                                                ✅완료
                                            </span>
                                        ) : (
                                            <span style={{ fontSize: '0.62rem', fontWeight: '800', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                                                대기
                                            </span>
                                        )}
                                    </div>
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
                                        step="any"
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

                                {/* 빠른 비율 칩 (25%, 50%, 올인) + 직접 비율(%) 입력 칸 */}
                                {isHost && (
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1.35fr', gap: '2px', alignItems: 'center' }}>
                                        {[
                                            { label: '25%', action: () => onSetTeamAmount(team.id, team.cash > 0 ? roundToWonManwon(team.cash * 0.25) : 0) },
                                            { label: '50%', action: () => onSetTeamAmount(team.id, team.cash > 0 ? roundToWonManwon(team.cash * 0.5) : 0) },
                                            { label: '올인', action: () => onSetTeamAmount(team.id, roundToWonManwon(team.cash)), hot: true }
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
                                        <div style={{ display: 'flex', alignItems: 'center', background: '#ffffff', border: '1px solid #94a3b8', borderRadius: '5px', padding: '0 3px' }}>
                                            <input
                                                type="number"
                                                min={0}
                                                max={100}
                                                placeholder="직접"
                                                title="원하는 배팅 비율(%)을 직접 입력"
                                                onChange={(e) => {
                                                    const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                                                    onSetTeamAmount(team.id, team.cash > 0 ? roundToWonManwon((team.cash * pct) / 100) : 0);
                                                }}
                                                style={{
                                                    width: '100%',
                                                    minWidth: 0,
                                                    border: 'none',
                                                    outline: 'none',
                                                    fontSize: '0.65rem',
                                                    fontWeight: '900',
                                                    textAlign: 'right',
                                                    color: '#0f172a',
                                                    padding: '1px 0'
                                                }}
                                            />
                                            <span style={{ fontSize: '0.62rem', fontWeight: '900', color: '#64748b', flexShrink: 0 }}>%</span>
                                        </div>
                                    </div>
                                )}

                                {/* 1회용 전략 카드 (2배 / 절반보험) + 속보 찌라시 (현금 20%) */}
                                {isHost && (
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.25fr', gap: '3px', marginTop: '1px' }}>
                                        <button
                                            type="button"
                                            disabled={team.usedDouble}
                                            onClick={() => onToggleTeamCard?.(team.id, 'double')}
                                            title={team.usedDouble ? '이미 사용한 2배 찬스 카드' : '1회용: 적중 시 수익 2배!'}
                                            style={{
                                                padding: '2px 2px',
                                                borderRadius: '5px',
                                                border: team.activeCard === 'double' ? '1.5px solid #ea580c' : '1px solid #cbd5e1',
                                                background: team.usedDouble ? '#e2e8f0' : team.activeCard === 'double' ? '#ffedd5' : '#ffffff',
                                                color: team.usedDouble ? '#94a3b8' : team.activeCard === 'double' ? '#c2410c' : '#475569',
                                                fontSize: '0.63rem',
                                                fontWeight: '900',
                                                textDecoration: team.usedDouble ? 'line-through' : 'none',
                                                cursor: team.usedDouble ? 'not-allowed' : 'pointer',
                                                whiteSpace: 'nowrap'
                                            }}
                                        >
                                            ⚡2배
                                        </button>
                                        <button
                                            type="button"
                                            disabled={team.usedInsurance}
                                            onClick={() => onToggleTeamCard?.(team.id, 'insurance')}
                                            title={team.usedInsurance ? '이미 사용한 절반 보험 카드' : '1회용: 실패 시 손실액 50% 감면!'}
                                            style={{
                                                padding: '2px 2px',
                                                borderRadius: '5px',
                                                border: team.activeCard === 'insurance' ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                                                background: team.usedInsurance ? '#e2e8f0' : team.activeCard === 'insurance' ? '#e0f2fe' : '#ffffff',
                                                color: team.usedInsurance ? '#94a3b8' : team.activeCard === 'insurance' ? '#0369a1' : '#475569',
                                                fontSize: '0.63rem',
                                                fontWeight: '900',
                                                textDecoration: team.usedInsurance ? 'line-through' : 'none',
                                                cursor: team.usedInsurance ? 'not-allowed' : 'pointer',
                                                whiteSpace: 'nowrap'
                                            }}
                                        >
                                            🛡️보험
                                        </button>
                                        <button
                                            type="button"
                                            disabled={!team.boughtRumor && team.cash <= 0}
                                            onClick={() => onBuyTeamRumor?.(team.id)}
                                            title={team.boughtRumor ? '구매한 찌라시 다시 보기' : `보유 현금의 20%(${formatManwon(Math.max(1, Math.round(team.cash * 0.2)))})로 비밀 찌라시 열람`}
                                            style={{
                                                padding: '2px 2px',
                                                borderRadius: '5px',
                                                border: team.boughtRumor ? '1.5px solid #7c3aed' : '1px solid #c4b5fd',
                                                background: team.boughtRumor ? '#ede9fe' : '#faf5ff',
                                                color: team.boughtRumor ? '#5b21b6' : '#7c3aed',
                                                fontSize: '0.62rem',
                                                fontWeight: '900',
                                                cursor: (!team.boughtRumor && team.cash <= 0) ? 'not-allowed' : 'pointer',
                                                whiteSpace: 'nowrap'
                                            }}
                                        >
                                            {team.boughtRumor ? '🕵️열람' : '📰20%'}
                                        </button>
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
                    주가 등락률(%) 적용 정산 · 최종 금액 = 보유 현금 − 사채 원리금(원금+이자100%)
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
                                        {t.lastBetAmount > 0 && t.lastAppliedPct ? ` (${formatManwon(t.lastBetAmount)}×${t.lastAppliedPct}%)` : ''}
                                        {t.lastMinorityBonus ? ' 🔥소수파+20%' : ''}
                                    </span>
                                )}
                                {!isFinal && t.lastResult === 'lose' && (
                                    <span style={{ fontSize: '0.74rem', fontWeight: '900', color: '#b91c1c', background: '#fee2e2', padding: '2px 7px', borderRadius: '999px' }}>
                                        💥 실패 {formatManwon(t.lastDelta)}
                                        {t.lastBetAmount > 0 && t.lastAppliedPct ? ` (${formatManwon(t.lastBetAmount)}×${t.lastAppliedPct}%)` : ''}
                                    </span>
                                )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', fontWeight: '850', flexWrap: 'wrap' }}>
                                <span style={{ color: '#334155' }}>
                                    {!isFinal
                                        ? `💵 배팅 전 ${formatManwon(t.lastPrevCash !== undefined ? t.lastPrevCash : t.cash)} →`
                                        : `💵 보유 ${formatManwon(t.cash)}`}
                                </span>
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

// 3. 스마트폰 참가자 전용: 우리 조 선택 + 실전 금액 배팅 제출 패널
export function MobileTeamBetPanel({
    teams = [],
    selectedTeamId,
    onSelectTeamId,
    draftChoice,
    onSelectDraftChoice,
    draftAmount,
    onChangeDraftAmount,
    draftCard,
    onToggleDraftCard,
    onBuyMobileRumor,
    rumorText = '',
    onSubmitTeamBet,
    isEditing,
    onStartEdit
}) {
    const myTeam = teams.find(t => t.id === selectedTeamId) || null;
    const submittedCount = teams.filter(t => t.betSubmitted).length;

    if (!myTeam) {
        return (
            <div style={{
                background: '#ffffff',
                borderRadius: '18px',
                border: '2px solid #60a5fa',
                padding: '16px',
                boxShadow: '0 6px 18px rgba(37, 99, 235, 0.12)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
            }}>
                <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '1.1rem', fontWeight: '950', color: '#0f172a' }}>
                        👥 우리 조를 선택하세요!
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: '700', marginTop: '3px' }}>
                        선택한 조의 보유 자금으로 상승·하락에 직접 배팅합니다
                    </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                    {teams.map(t => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => onSelectTeamId(t.id)}
                            style={{
                                padding: '12px 10px',
                                borderRadius: '14px',
                                border: '2px solid #cbd5e1',
                                background: '#f8fafc',
                                cursor: 'pointer',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: '3px'
                            }}
                        >
                            <span style={{ fontSize: '1.05rem', fontWeight: '950', color: '#1e3a8a' }}>{t.name}</span>
                            <span style={{ fontSize: '0.82rem', fontWeight: '850', color: '#334155' }}>💵 {formatManwon(t.cash)}</span>
                            {t.betSubmitted && (
                                <span style={{ fontSize: '0.7rem', fontWeight: '900', color: '#15803d', background: '#dcfce7', padding: '1px 7px', borderRadius: '999px' }}>
                                    ✅ 배팅 완료
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            </div>
        );
    }

    const isLocked = Boolean(myTeam.betSubmitted && !isEditing);
    const maxCash = Math.max(0, roundToWonManwon(myTeam.cash));
    const safeAmt = Math.max(0, Math.min(maxCash, roundToWonManwon(draftAmount)));

    return (
        <div style={{
            background: '#ffffff',
            borderRadius: '18px',
            border: isLocked ? '2.5px solid #16a34a' : '2px solid #3b82f6',
            padding: '14px',
            boxShadow: '0 6px 18px rgba(15, 23, 42, 0.1)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
        }}>
            {/* 상단: 우리 조 + 보유금 + 조 변경 */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <span style={{
                        fontSize: '0.96rem',
                        fontWeight: '950',
                        background: '#1d4ed8',
                        color: '#ffffff',
                        padding: '3px 10px',
                        borderRadius: '8px'
                    }}>
                        {myTeam.name}
                    </span>
                    <div>
                        <div style={{ fontSize: '0.95rem', fontWeight: '950', color: '#0f172a' }}>
                            💵 {formatManwon(myTeam.cash)}
                        </div>
                        {myTeam.debt > 0 && (
                            <div style={{ fontSize: '0.72rem', fontWeight: '900', color: '#dc2626' }}>
                                💸 사채 빚 {formatManwon(myTeam.debt)}
                            </div>
                        )}
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => onSelectTeamId(null)}
                    style={{
                        padding: '4px 9px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        background: '#f8fafc',
                        color: '#475569',
                        fontSize: '0.74rem',
                        fontWeight: '850',
                        cursor: 'pointer'
                    }}
                >
                    조 변경
                </button>
            </div>

            {isLocked ? (
                <div style={{
                    background: '#f0fdf4',
                    border: '1.5px solid #86efac',
                    borderRadius: '14px',
                    padding: '14px',
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px'
                }}>
                    <div style={{ fontSize: '1.05rem', fontWeight: '950', color: '#15803d' }}>
                        ✅ {myTeam.name} 배팅 제출 완료!
                    </div>
                    <div style={{ fontSize: '0.95rem', fontWeight: '900', color: '#0f172a' }}>
                        {myTeam.betChoice === 'UP' ? '📈 오른다 (상승)' : '📉 떨어진다 (하락)'} ·{' '}
                        <span style={{ color: '#2563eb' }}>{formatManwon(myTeam.betAmount)}</span>
                    </div>
                    <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#475569' }}>
                        전체 배팅 현황: <strong>{submittedCount} / {teams.length}조</strong> 완료 · 결과 공개 대기 중...
                    </div>
                    <button
                        type="button"
                        onClick={onStartEdit}
                        style={{
                            alignSelf: 'center',
                            padding: '6px 14px',
                            borderRadius: '9px',
                            border: '1px solid #cbd5e1',
                            background: '#ffffff',
                            color: '#334155',
                            fontSize: '0.78rem',
                            fontWeight: '900',
                            cursor: 'pointer'
                        }}
                    >
                        ✏️ 배팅 수정하기
                    </button>
                </div>
            ) : (
                <>
                    {/* 상승 / 하락 선택 */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <button
                            type="button"
                            onClick={() => onSelectDraftChoice('UP')}
                            style={{
                                padding: '12px 8px',
                                borderRadius: '13px',
                                border: draftChoice === 'UP' ? '3px solid #991b1b' : '2px solid #fca5a5',
                                background: draftChoice === 'UP' ? '#dc2626' : '#fff1f2',
                                color: draftChoice === 'UP' ? '#ffffff' : '#b91c1c',
                                fontSize: '0.98rem',
                                fontWeight: '950',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '5px'
                            }}
                        >
                            <TrendingUp size={19} /> 오른다 (UP)
                        </button>
                        <button
                            type="button"
                            onClick={() => onSelectDraftChoice('DOWN')}
                            style={{
                                padding: '12px 8px',
                                borderRadius: '13px',
                                border: draftChoice === 'DOWN' ? '3px solid #1e3a8a' : '2px solid #93c5fd',
                                background: draftChoice === 'DOWN' ? '#2563eb' : '#eff6ff',
                                color: draftChoice === 'DOWN' ? '#ffffff' : '#1d4ed8',
                                fontSize: '0.98rem',
                                fontWeight: '950',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '5px'
                            }}
                        >
                            <TrendingDown size={19} /> 떨어진다 (DOWN)
                        </button>
                    </div>

                    {/* 배팅 금액 입력 & 빠른 칩 */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <input
                            type="number"
                            min={0}
                            max={maxCash}
                            step="any"
                            value={draftAmount}
                            onChange={(e) => onChangeDraftAmount(e.target.value)}
                            style={{
                                flex: 1,
                                padding: '9px 12px',
                                borderRadius: '10px',
                                border: '1.5px solid #94a3b8',
                                fontSize: '1.05rem',
                                fontWeight: '950',
                                textAlign: 'right',
                                color: '#0f172a'
                            }}
                        />
                        <span style={{ fontSize: '0.9rem', fontWeight: '900', color: '#475569' }}>만원</span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1.25fr', gap: '5px', alignItems: 'center' }}>
                        {[
                            { label: '25%', action: () => onChangeDraftAmount(maxCash > 0 ? roundToWonManwon(maxCash * 0.25) : 0) },
                            { label: '50%', action: () => onChangeDraftAmount(maxCash > 0 ? roundToWonManwon(maxCash * 0.5) : 0) },
                            { label: '올인', action: () => onChangeDraftAmount(maxCash), hot: true }
                        ].map((chip, idx) => (
                            <button
                                key={idx}
                                type="button"
                                onClick={chip.action}
                                style={{
                                    padding: '7px 4px',
                                    borderRadius: '8px',
                                    border: chip.hot ? '1.5px solid #f59e0b' : '1px solid #cbd5e1',
                                    background: chip.hot ? '#fef3c7' : '#f8fafc',
                                    color: chip.hot ? '#b45309' : '#334155',
                                    fontSize: '0.8rem',
                                    fontWeight: '900',
                                    cursor: 'pointer'
                                }}
                            >
                                {chip.label}
                            </button>
                        ))}
                        <div style={{ display: 'flex', alignItems: 'center', background: '#ffffff', border: '1.5px solid #94a3b8', borderRadius: '8px', padding: '4px 6px' }}>
                            <input
                                type="number"
                                min={0}
                                max={100}
                                placeholder="비율"
                                onChange={(e) => {
                                    const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                                    onChangeDraftAmount(maxCash > 0 ? roundToWonManwon((maxCash * pct) / 100) : 0);
                                }}
                                style={{ width: '100%', minWidth: 0, border: 'none', outline: 'none', fontSize: '0.82rem', fontWeight: '900', textAlign: 'right', color: '#0f172a' }}
                            />
                            <span style={{ fontSize: '0.78rem', fontWeight: '900', color: '#64748b' }}>%</span>
                        </div>
                    </div>

                    {/* 1회용 전략 카드 + 속보 찌라시 (보유 현금 20%) */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: '6px' }}>
                        <button
                            type="button"
                            disabled={myTeam.usedDouble}
                            onClick={() => onToggleDraftCard?.(draftCard === 'double' ? null : 'double')}
                            style={{
                                padding: '7px 4px',
                                borderRadius: '9px',
                                border: draftCard === 'double' ? '2px solid #ea580c' : '1px solid #cbd5e1',
                                background: myTeam.usedDouble ? '#e2e8f0' : draftCard === 'double' ? '#ffedd5' : '#ffffff',
                                color: myTeam.usedDouble ? '#94a3b8' : draftCard === 'double' ? '#c2410c' : '#334155',
                                fontSize: '0.76rem',
                                fontWeight: '900',
                                textDecoration: myTeam.usedDouble ? 'line-through' : 'none',
                                cursor: myTeam.usedDouble ? 'not-allowed' : 'pointer'
                            }}
                        >
                            ⚡ 2배 찬스
                        </button>
                        <button
                            type="button"
                            disabled={myTeam.usedInsurance}
                            onClick={() => onToggleDraftCard?.(draftCard === 'insurance' ? null : 'insurance')}
                            style={{
                                padding: '7px 4px',
                                borderRadius: '9px',
                                border: draftCard === 'insurance' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                                background: myTeam.usedInsurance ? '#e2e8f0' : draftCard === 'insurance' ? '#e0f2fe' : '#ffffff',
                                color: myTeam.usedInsurance ? '#94a3b8' : draftCard === 'insurance' ? '#0369a1' : '#334155',
                                fontSize: '0.76rem',
                                fontWeight: '900',
                                textDecoration: myTeam.usedInsurance ? 'line-through' : 'none',
                                cursor: myTeam.usedInsurance ? 'not-allowed' : 'pointer'
                            }}
                        >
                            🛡️ 절반 보험
                        </button>
                        <button
                            type="button"
                            disabled={!myTeam.boughtRumor && maxCash <= 0}
                            onClick={() => onBuyMobileRumor?.(myTeam.id)}
                            style={{
                                padding: '7px 4px',
                                borderRadius: '9px',
                                border: myTeam.boughtRumor ? '2px solid #7c3aed' : '1px solid #c4b5fd',
                                background: myTeam.boughtRumor ? '#ede9fe' : '#faf5ff',
                                color: '#6d28d9',
                                fontSize: '0.75rem',
                                fontWeight: '900',
                                cursor: (!myTeam.boughtRumor && maxCash <= 0) ? 'not-allowed' : 'pointer'
                            }}
                        >
                            {myTeam.boughtRumor ? '🕵️ 찌라시 완료' : `📰 찌라시(20%)`}
                        </button>
                    </div>

                    {myTeam.boughtRumor && rumorText && (
                        <div style={{
                            background: '#faf5ff',
                            border: '1.5px solid #c4b5fd',
                            borderRadius: '10px',
                            padding: '9px 11px',
                            fontSize: '0.82rem',
                            color: '#4c1d95',
                            fontWeight: '800',
                            lineHeight: 1.45
                        }}>
                            🕵️ <strong>여의도 비밀 찌라시:</strong> {rumorText}
                        </div>
                    )}

                    {/* 배팅 확정 버튼 */}
                    <button
                        type="button"
                        disabled={!draftChoice || safeAmt <= 0}
                        onClick={() => onSubmitTeamBet(myTeam.id, draftChoice, safeAmt, draftCard)}
                        style={{
                            width: '100%',
                            padding: '13px',
                            borderRadius: '13px',
                            border: 'none',
                            background: (draftChoice && safeAmt > 0)
                                ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)'
                                : '#cbd5e1',
                            color: '#ffffff',
                            fontSize: '1.02rem',
                            fontWeight: '950',
                            cursor: (draftChoice && safeAmt > 0) ? 'pointer' : 'not-allowed',
                            boxShadow: (draftChoice && safeAmt > 0) ? '0 6px 16px rgba(22, 163, 74, 0.3)' : 'none'
                        }}
                    >
                        {draftChoice && safeAmt > 0
                            ? `✅ ${myTeam.name} 배팅 확정 (${draftChoice === 'UP' ? '상승' : '하락'} · ${formatManwon(safeAmt)})`
                            : '방향과 배팅 금액을 선택하세요'}
                    </button>
                </>
            )}
        </div>
    );
}

// 4. 최종 결과 화면용: 라운드별 조별 순자산 변동 꺾은선 그래프
const TEAM_LINE_COLORS = [
    '#ef4444', '#2563eb', '#10b981', '#f59e0b', '#8b5cf6',
    '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#6366f1'
];

export function TeamAssetHistoryChart({ teams = [], history = [] }) {
    if (!Array.isArray(history) || history.length < 2 || !Array.isArray(teams) || teams.length === 0) {
        return null;
    }

    const width = 760;
    const height = 220;
    const padL = 56;
    const padR = 24;
    const padT = 18;
    const padB = 30;

    let minVal = Infinity;
    let maxVal = -Infinity;
    history.forEach(snap => {
        teams.forEach(t => {
            const v = snap.values?.[t.id] ?? 0;
            if (v < minVal) minVal = v;
            if (v > maxVal) maxVal = v;
        });
    });
    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) return null;
    if (minVal === maxVal) { minVal -= 50; maxVal += 50; }
    const padRange = Math.max(10, Math.round((maxVal - minVal) * 0.12));
    const yMin = minVal - padRange;
    const yMax = maxVal + padRange;
    const ySpan = Math.max(1, yMax - yMin);

    const getX = (idx) => padL + (idx / Math.max(1, history.length - 1)) * (width - padL - padR);
    const getY = (val) => height - padB - ((val - yMin) / ySpan) * (height - padT - padB);

    const yTicks = [yMin, Math.round((yMin + yMax) / 2), yMax];

    return (
        <div style={{
            background: '#0f172a',
            borderRadius: '18px',
            border: '2px solid #334155',
            padding: '14px 16px',
            color: '#ffffff',
            marginTop: '14px'
        }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                <span style={{ fontSize: '0.96rem', fontWeight: '950', color: '#fde047' }}>
                    📈 라운드별 조별 순자산 변동 그래프
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {teams.map((t, idx) => (
                        <span key={t.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.76rem', fontWeight: '850', color: '#e2e8f0' }}>
                            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: TEAM_LINE_COLORS[idx % TEAM_LINE_COLORS.length], display: 'inline-block' }} />
                            {t.name}
                        </span>
                    ))}
                </div>
            </div>

            <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
                {/* 가로 눈금선 */}
                {yTicks.map((tick, i) => {
                    const y = getY(tick);
                    return (
                        <g key={i}>
                            <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#334155" strokeWidth="1" strokeDasharray="3 3" />
                            <text x={padL - 8} y={y + 4} textAnchor="end" fill="#94a3b8" fontSize="11" fontWeight="700">
                                {Math.round(tick)}만
                            </text>
                        </g>
                    );
                })}

                {/* X축 라운드 라벨 */}
                {history.map((snap, idx) => (
                    <text key={idx} x={getX(idx)} y={height - 8} textAnchor="middle" fill="#cbd5e1" fontSize="11" fontWeight="800">
                        {snap.label}
                    </text>
                ))}

                {/* 조별 꺾은선 */}
                {teams.map((t, tIdx) => {
                    const color = TEAM_LINE_COLORS[tIdx % TEAM_LINE_COLORS.length];
                    const pts = history.map((snap, idx) => ({
                        x: getX(idx),
                        y: getY(snap.values?.[t.id] ?? 0)
                    }));
                    const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
                    return (
                        <g key={t.id}>
                            <path d={d} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                            {pts.map((p, i) => (
                                <circle key={i} cx={p.x} cy={p.y} r={i === pts.length - 1 ? 5 : 3} fill={color} stroke="#0f172a" strokeWidth="1.5" />
                            ))}
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}
