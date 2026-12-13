import React, { useEffect, useRef, useState } from 'react';

function KeyCap({ label, sub, color, active, wide = false, onClick }) {
    return (
        <button
            type="button"
            onClick={onClick}
            style={{
                width: wide ? '100%' : '42px',
                height: wide ? '36px' : '40px',
                borderRadius: '10px',
                border: active ? `2px solid ${color}` : '1.5px solid #cbd5e1',
                background: active
                    ? `linear-gradient(180deg, #ffffff 0%, ${color}18 100%)`
                    : 'linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%)',
                boxShadow: active
                    ? `0 3px 0 ${color}99, 0 4px 10px ${color}25`
                    : '0 3px 0 #94a3b8',
                color: '#0f172a',
                fontWeight: '950',
                fontSize: wide ? '0.74rem' : '0.94rem',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                lineHeight: 1.05,
                cursor: onClick ? 'pointer' : 'default',
                userSelect: 'none',
                padding: '2px 4px'
            }}
        >
            <span>{label}</span>
            {sub && <span style={{ fontSize: '0.56rem', fontWeight: '800', color: '#64748b', marginTop: '1px' }}>{sub}</span>}
        </button>
    );
}

// 2인용 게임 시 바둑판 왼쪽(1P)과 오른쪽(2P)에 직관적인 방향키 모양 그대로 표시하는 래퍼
export function TwoPlayerBoardLayout({
    showKeypads = false,
    p1Active = true,
    p2Active = false,
    p1Label = '1P (왼쪽)',
    p2Label = '2P (오른쪽)',
    actionText = '착수',
    onP1Move,
    onP1Action,
    onP2Move,
    onP2Action,
    children
}) {
    if (!showKeypads) {
        return <>{children}</>;
    }

    return (
        <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            width: '100%',
            flexWrap: 'nowrap'
        }}>
            {/* 왼쪽: 1P 키패드 (W / A D / X + 왼쪽 Shift) */}
            <div style={{
                width: '144px',
                flexShrink: 0,
                background: p1Active ? 'linear-gradient(180deg, #eff6ff 0%, #dbeafe 100%)' : '#f8fafc',
                border: p1Active ? '2.5px solid #2563eb' : '1.5px solid #cbd5e1',
                borderRadius: '16px',
                padding: '10px 8px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '8px',
                boxShadow: p1Active ? '0 8px 20px rgba(37, 99, 235, 0.2)' : '0 2px 8px rgba(15,23,42,0.06)',
                transition: 'all 0.2s ease'
            }}>
                <div style={{
                    fontSize: '0.78rem',
                    fontWeight: '950',
                    color: p1Active ? '#ffffff' : '#1d4ed8',
                    background: p1Active ? '#2563eb' : '#dbeafe',
                    padding: '3px 9px',
                    borderRadius: '999px',
                    width: '100%',
                    textAlign: 'center',
                    boxSizing: 'border-box'
                }}>
                    {p1Label}
                </div>

                {/* 십자 방향키 모양 (W / A · D / X) */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 40px)', gap: '4px', justifyItems: 'center', alignItems: 'center' }}>
                    <div />
                    <KeyCap label="W" sub="▲" color="#2563eb" active={p1Active} onClick={() => onP1Move?.(-1, 0)} />
                    <div />
                    <KeyCap label="A" sub="◀" color="#2563eb" active={p1Active} onClick={() => onP1Move?.(0, -1)} />
                    <div style={{ width: '16px', height: '16px', borderRadius: '50%', background: p1Active ? '#2563eb30' : '#e2e8f0' }} />
                    <KeyCap label="D" sub="▶" color="#2563eb" active={p1Active} onClick={() => onP1Move?.(0, 1)} />
                    <div />
                    <KeyCap label="X" sub="▼" color="#2563eb" active={p1Active} onClick={() => onP1Move?.(1, 0)} />
                    <div />
                </div>

                {/* 주력 액션키: 왼쪽 Shift */}
                <KeyCap
                    label="⇧ 왼쪽 Shift"
                    sub={actionText}
                    color="#2563eb"
                    active={p1Active}
                    wide
                    onClick={() => onP1Action?.()}
                />
            </div>

            {/* 중앙: 게임 보드 */}
            <div style={{ flex: 1, minWidth: 0 }}>
                {children}
            </div>

            {/* 오른쪽: 2P 숫자패드 (8 / 4 6 / 2 + 오른쪽 Shift / Enter) */}
            <div style={{
                width: '144px',
                flexShrink: 0,
                background: p2Active ? 'linear-gradient(180deg, #fff1f2 0%, #ffe4e6 100%)' : '#f8fafc',
                border: p2Active ? '2.5px solid #e11d48' : '1.5px solid #cbd5e1',
                borderRadius: '16px',
                padding: '10px 8px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '8px',
                boxShadow: p2Active ? '0 8px 20px rgba(225, 29, 72, 0.2)' : '0 2px 8px rgba(15,23,42,0.06)',
                transition: 'all 0.2s ease'
            }}>
                <div style={{
                    fontSize: '0.78rem',
                    fontWeight: '950',
                    color: p2Active ? '#ffffff' : '#be123c',
                    background: p2Active ? '#e11d48' : '#ffe4e6',
                    padding: '3px 9px',
                    borderRadius: '999px',
                    width: '100%',
                    textAlign: 'center',
                    boxSizing: 'border-box'
                }}>
                    {p2Label}
                </div>

                {/* 십자 숫자패드 모양 (8 / 4 · 6 / 2) */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 40px)', gap: '4px', justifyItems: 'center', alignItems: 'center' }}>
                    <div />
                    <KeyCap label="8" sub="▲" color="#e11d48" active={p2Active} onClick={() => onP2Move?.(-1, 0)} />
                    <div />
                    <KeyCap label="4" sub="◀" color="#e11d48" active={p2Active} onClick={() => onP2Move?.(0, -1)} />
                    <div style={{ width: '16px', height: '16px', borderRadius: '50%', background: p2Active ? '#e11d4830' : '#e2e8f0' }} />
                    <KeyCap label="6" sub="▶" color="#e11d48" active={p2Active} onClick={() => onP2Move?.(0, 1)} />
                    <div />
                    <KeyCap label="2" sub="▼" color="#e11d48" active={p2Active} onClick={() => onP2Move?.(1, 0)} />
                    <div />
                </div>

                {/* 주력 액션키: 오른쪽 Shift / Enter */}
                <KeyCap
                    label="오른쪽 Shift ⇧"
                    sub={`또는 Enter (${actionText})`}
                    color="#e11d48"
                    active={p2Active}
                    wide
                    onClick={() => onP2Action?.()}
                />
            </div>
        </div>
    );
}

/**
 * QR 코드로 입장한 두 모바일 참가자 간 실시간 1:1 대결 매칭 & 동기화 훅
 * (room:message 중계를 사용해 별도 백엔드 수정 없이 오셀로·장기·체스·지뢰찾기 모두 지원)
 */
export function useMobile2PMatch({ socket, pin, gameId, nickname, onMatched, onRemoteMove }) {
    const [onlineMatch, setOnlineMatch] = useState(null); // { matchId, role: 1 | 2, opponent }
    const myIdRef = useRef(`${nickname || 'player'}_${Math.random().toString(36).slice(2, 7)}`);
    const onlineMatchRef = useRef(onlineMatch);
    onlineMatchRef.current = onlineMatch;
    const onMatchedRef = useRef(onMatched);
    onMatchedRef.current = onMatched;
    const onRemoteMoveRef = useRef(onRemoteMove);
    onRemoteMoveRef.current = onRemoteMove;

    useEffect(() => {
        if (!socket || !pin || !nickname) return;
        const cleanPin = String(pin).trim();
        const myId = myIdRef.current;

        const announceJoin = () => {
            socket.emit('room:message', {
                pin: cleanPin,
                event: 'board2p:join',
                payload: { gameId, peerId: myId, nickname }
            });
        };

        const handleRoomMessage = (msg) => {
            const { event, payload } = msg || {};
            if (!payload || payload.gameId !== gameId) return;

            if (event === 'board2p:join' && payload.peerId !== myId) {
                // 아직 매칭되지 않았고, 내가 이미 대기 중이라면 매치 생성 (peerId 비교로 중복 생성 방지)
                if (!onlineMatchRef.current && myId < payload.peerId) {
                    const matchId = `b2p_${gameId}_${Date.now()}`;
                    const mInfo = { matchId, role: 1, opponent: payload.nickname || '상대방', peerId: payload.peerId };
                    setOnlineMatch(mInfo);
                    onMatchedRef.current?.(mInfo);
                    socket.emit('room:message', {
                        pin: cleanPin,
                        event: 'board2p:matched',
                        payload: {
                            gameId,
                            matchId,
                            p1Id: myId,
                            p1Name: nickname,
                            p2Id: payload.peerId,
                            p2Name: payload.nickname || '상대방'
                        }
                    });
                } else if (!onlineMatchRef.current && myId > payload.peerId) {
                    // 상대가 매치를 생성할 수 있도록 재응답
                    announceJoin();
                }
            } else if (event === 'board2p:matched') {
                if (payload.p2Id === myId && !onlineMatchRef.current) {
                    const mInfo = { matchId: payload.matchId, role: 2, opponent: payload.p1Name || '상대방', peerId: payload.p1Id };
                    setOnlineMatch(mInfo);
                    onMatchedRef.current?.(mInfo);
                }
            } else if (event === 'board2p:move') {
                if (onlineMatchRef.current && payload.matchId === onlineMatchRef.current.matchId && payload.senderId !== myId) {
                    onRemoteMoveRef.current?.(payload.move);
                }
            }
        };

        socket.on('room:message', handleRoomMessage);
        announceJoin();
        const retryTimer = setTimeout(() => {
            if (!onlineMatchRef.current) announceJoin();
        }, 1200);

        return () => {
            clearTimeout(retryTimer);
            socket.off('room:message', handleRoomMessage);
        };
    }, [socket, pin, gameId, nickname]);

    const sendRemoteMove = (move) => {
        if (!socket || !pin || !onlineMatchRef.current) return;
        socket.emit('room:message', {
            pin: String(pin).trim(),
            event: 'board2p:move',
            payload: {
                gameId,
                matchId: onlineMatchRef.current.matchId,
                senderId: myIdRef.current,
                move
            }
        });
    };

    return { onlineMatch, sendRemoteMove };
}
