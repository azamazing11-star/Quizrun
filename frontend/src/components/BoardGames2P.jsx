import React, { useState, useEffect, useRef } from 'react';
import { playSound } from '../utils/audio';
import { parseGameKeyEvent, CONTROL_GUIDE } from '../utils/gameControls';
import { TwoPlayerBoardLayout, useMobile2PMatch } from './DualKeypadVisual';

function emitBoardStream({
    socket, pin, gameId, nickname, groupId = null,
    baseScore = 0, roundScore = 0, isAlive = true, isFinished = false,
    gameData = {}, updateRoomScore = true, onScoreUpdate
}) {
    const totalScore = (baseScore || 0) + (roundScore || 0);
    if (onScoreUpdate) onScoreUpdate(totalScore);
    if (!socket || !pin || !nickname) return;
    socket.emit('room:message', {
        pin,
        event: 'game:player_stream',
        payload: {
            gameId,
            nickname,
            groupId,
            score: totalScore,
            roundScore: roundScore || 0,
            isAlive: isAlive !== false,
            isFinished: !!isFinished,
            gameData
        }
    });
    if (updateRoomScore) {
        socket.emit('participant:updateScore', { pin, score: totalScore });
    }
}

// 공통 모드 선택 헤더 바 (1인용 vs AI / PC 2인용)
function ModeToggleBar({ playMode, onSwitchMode, statusBadge, onReset, resetLabel = '초기화' }) {
    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
            padding: '10px 12px',
            borderRadius: '14px',
            marginBottom: '8px',
            color: 'white'
        }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                        type="button"
                        onClick={() => onSwitchMode('1p')}
                        style={{
                            padding: '4px 10px',
                            borderRadius: '8px',
                            border: playMode === '1p' ? '2px solid #38bdf8' : '1px solid #475569',
                            background: playMode === '1p' ? '#0284c7' : '#1e293b',
                            color: 'white',
                            fontSize: '0.78rem',
                            fontWeight: '900',
                            cursor: 'pointer'
                        }}
                    >
                        🤖 1인용 (vs AI)
                    </button>
                    <button
                        type="button"
                        onClick={() => onSwitchMode('2p')}
                        style={{
                            padding: '4px 10px',
                            borderRadius: '8px',
                            border: playMode === '2p' ? '2px solid #f472b6' : '1px solid #475569',
                            background: playMode === '2p' ? '#db2777' : '#1e293b',
                            color: 'white',
                            fontSize: '0.78rem',
                            fontWeight: '900',
                            cursor: 'pointer'
                        }}
                    >
                        👥 PC 2인용 (1P vs 2P)
                    </button>
                </div>
                <button
                    type="button"
                    onClick={onReset}
                    style={{
                        padding: '4px 10px',
                        borderRadius: '8px',
                        border: '1px solid #475569',
                        background: '#334155',
                        color: 'white',
                        fontSize: '0.76rem',
                        fontWeight: '800',
                        cursor: 'pointer'
                    }}
                >
                    🔄 {resetLabel}
                </button>
            </div>
            <div style={{ fontSize: '0.84rem', fontWeight: '900', color: '#e2e8f0' }}>
                {statusBadge}
            </div>
        </div>
    );
}

function KeyGuideFooter({ playMode }) {
    return (
        <div style={{
            marginTop: '8px',
            padding: '6px 10px',
            borderRadius: '10px',
            background: '#f1f5f9',
            border: '1px solid #cbd5e1',
            fontSize: '0.75rem',
            fontWeight: '800',
            color: '#334155',
            textAlign: 'center'
        }}>
            {CONTROL_GUIDE[playMode]}
        </div>
    );
}

// ==================== 1. 오셀로 (6x6, 실제 뒤집기 + 중상 AI + PC 2인용) ====================
const OTHELLO_DIRS = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1]
];
const OTHELLO_WEIGHTS = [
    100, -20, 12, 12, -20, 100,
    -20, -40, -2, -2, -40, -20,
     12,  -2,  6,  6,  -2,  12,
     12,  -2,  6,  6,  -2,  12,
    -20, -40, -2, -2, -40, -20,
    100, -20, 12, 12, -20, 100
];

function getOthelloFlips(board, idx, color) {
    if (board[idx]) return [];
    const opp = color === '⚫' ? '⚪' : '⚫';
    const r = Math.floor(idx / 6);
    const c = idx % 6;
    const flips = [];

    for (const [dr, dc] of OTHELLO_DIRS) {
        const line = [];
        let nr = r + dr;
        let nc = c + dc;
        while (nr >= 0 && nr < 6 && nc >= 0 && nc < 6 && board[nr * 6 + nc] === opp) {
            line.push(nr * 6 + nc);
            nr += dr;
            nc += dc;
        }
        if (line.length > 0 && nr >= 0 && nr < 6 && nc >= 0 && nc < 6 && board[nr * 6 + nc] === color) {
            flips.push(...line);
        }
    }
    return flips;
}

function getValidOthelloMoves(board, color) {
    const moves = [];
    for (let i = 0; i < 36; i++) {
        const flips = getOthelloFlips(board, i, color);
        if (flips.length > 0) moves.push({ idx: i, flips });
    }
    return moves;
}

function createInitialOthelloBoard() {
    const b = Array(36).fill(null);
    b[14] = '⚪';
    b[15] = '⚫';
    b[20] = '⚫';
    b[21] = '⚪';
    return b;
}

export function OthelloGame({ socket, pin, nickname, groupId, baseScore = 0, onScoreUpdate, spectateData = null }) {
    const [board, setBoard] = useState(createInitialOthelloBoard);
    const [isBlack, setIsBlack] = useState(true);
    const [playMode, setPlayMode] = useState('1p'); // '1p' | '2p'
    const [cursor1, setCursor1] = useState({ r: 2, c: 2 });
    const [cursor2, setCursor2] = useState({ r: 3, c: 3 });
    const [roundScore, setRoundScore] = useState(0);
    const [winnerText, setWinnerText] = useState(null);
    const [notice, setNotice] = useState(null);
    const initialBaseRef = useRef(baseScore);

    const stateRef = useRef({ board, isBlack, playMode, cursor1, cursor2, winnerText, roundScore });
    stateRef.current = { board, isBlack, playMode, cursor1, cursor2, winnerText, roundScore };
    const aiTimerRef = useRef(null);

    // QR 코드로 입장한 두 모바일 참가자 간 실시간 1:1 대결 동기화
    const { onlineMatch, sendRemoteMove } = useMobile2PMatch({
        socket,
        pin,
        gameId: 'othello',
        nickname,
        onMatched: (info) => {
            if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
            setBoard(createInitialOthelloBoard());
            setIsBlack(true);
            setWinnerText(null);
            setNotice(`⚔️ 모바일 1:1 매칭! vs ${info.opponent} (${info.role === 1 ? '흑돌⚫ 선공' : '백돌⚪ 후공'})`);
            setTimeout(() => setNotice(null), 3500);
        },
        onRemoteMove: (move) => {
            if (!move || typeof move.idx !== 'number') return;
            clickCellRef.current(move.idx, null, true);
        }
    });
    const onlineMatchRef = useRef(onlineMatch);
    onlineMatchRef.current = onlineMatch;

    useEffect(() => {
        emitBoardStream({
            socket, pin, gameId: 'othello', nickname, groupId,
            baseScore: initialBaseRef.current, roundScore: 0,
            isAlive: true, isFinished: false, updateRoomScore: false,
            gameData: { statusText: '⚫⚪ 오셀로 대국 시작 (6x6)', progressPct: 10, pieces: 4 }
        });
        return () => { if (aiTimerRef.current) clearTimeout(aiTimerRef.current); };
    }, []);

    const finalizeIfEnded = (nextBoard, nextTurnIsBlack) => {
        const nextColor = nextTurnIsBlack ? '⚫' : '⚪';
        const otherColor = nextTurnIsBlack ? '⚪' : '⚫';
        const nextMoves = getValidOthelloMoves(nextBoard, nextColor);
        const otherMoves = getValidOthelloMoves(nextBoard, otherColor);

        const blackCnt = nextBoard.filter(c => c === '⚫').length;
        const whiteCnt = nextBoard.filter(c => c === '⚪').length;

        if (nextMoves.length === 0 && otherMoves.length === 0) {
            if (blackCnt > whiteCnt) setWinnerText(stateRef.current.playMode === '2p' ? `🎉 1P(흑돌⚫) 승리! (${blackCnt}:${whiteCnt})` : `🎉 플레이어(흑돌⚫) 승리! (${blackCnt}:${whiteCnt})`);
            else if (whiteCnt > blackCnt) setWinnerText(stateRef.current.playMode === '2p' ? `🎉 2P(백돌⚪) 승리! (${whiteCnt}:${blackCnt})` : `🤖 AI(백돌⚪) 승리! (${whiteCnt}:${blackCnt})`);
            else setWinnerText(`🤝 무승부! (${blackCnt}:${whiteCnt})`);
            try { playSound(blackCnt >= whiteCnt ? 'fanfare' : 'wrong'); } catch (e) {}
            return { ended: true, passed: false };
        }
        if (nextMoves.length === 0) {
            setNotice(`⚠️ ${nextColor === '⚫' ? '흑돌⚫' : '백돌⚪'} 둘 곳이 없어 차례가 넘어갑니다!`);
            setTimeout(() => setNotice(null), 2000);
            return { ended: false, passed: true };
        }
        return { ended: false, passed: false };
    };

    const runOthelloAI = (currentBoard) => {
        if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
        aiTimerRef.current = setTimeout(() => {
            if (stateRef.current.playMode !== '1p' || stateRef.current.winnerText) return;
            const moves = getValidOthelloMoves(currentBoard, '⚪');
            if (moves.length === 0) {
                const res = finalizeIfEnded(currentBoard, true);
                if (!res.ended) setIsBlack(true);
                return;
            }
            // 코너/가중치 + 뒤집기 수 기반 중상급 오셀로 AI
            let best = moves[0];
            let bestScore = -Infinity;
            for (const m of moves) {
                const score = OTHELLO_WEIGHTS[m.idx] + m.flips.length * 4;
                if (score > bestScore) {
                    bestScore = score;
                    best = m;
                }
            }
            const nextBoard = [...currentBoard];
            nextBoard[best.idx] = '⚪';
            best.flips.forEach(fi => { nextBoard[fi] = '⚪'; });
            setBoard(nextBoard);
            try { playSound('step'); } catch (e) {}

            const check = finalizeIfEnded(nextBoard, true);
            if (!check.ended) {
                if (check.passed) {
                    setIsBlack(false);
                    runOthelloAI(nextBoard);
                } else {
                    setIsBlack(true);
                }
            }
        }, 420);
    };

    const clickCell = (idx, sourcePlayer = null, isRemote = false) => {
        const st = stateRef.current;
        const om = onlineMatchRef.current;
        if (st.winnerText) return;
        if (!isRemote) {
            if (om) {
                const isMyOnlineTurn = (om.role === 1 && st.isBlack) || (om.role === 2 && !st.isBlack);
                if (!isMyOnlineTurn) {
                    setNotice(`⏳ 상대(${om.opponent})의 차례입니다!`);
                    setTimeout(() => setNotice(null), 1300);
                    return;
                }
            } else if (st.playMode === '1p' && !st.isBlack) {
                return;
            }
        }
        if (st.playMode === '2p') {
            if (sourcePlayer === 1 && !st.isBlack) {
                setNotice('⏳ 2P(백돌⚪) 차례입니다!');
                setTimeout(() => setNotice(null), 1300);
                return;
            }
            if (sourcePlayer === 2 && st.isBlack) {
                setNotice('⏳ 1P(흑돌⚫) 차례입니다!');
                setTimeout(() => setNotice(null), 1300);
                return;
            }
        }

        const myColor = st.isBlack ? '⚫' : '⚪';
        const flips = getOthelloFlips(st.board, idx, myColor);
        if (flips.length === 0) {
            setNotice('상대 돌을 사이에 두고 뒤집을 수 있는 칸에만 놓을 수 있습니다!');
            setTimeout(() => setNotice(null), 1600);
            return;
        }

        const r = Math.floor(idx / 6);
        const c = idx % 6;
        if (st.isBlack) setCursor1({ r, c });
        else setCursor2({ r, c });

        const nextBoard = [...st.board];
        nextBoard[idx] = myColor;
        flips.forEach(fi => { nextBoard[fi] = myColor; });
        setBoard(nextBoard);

        const pieces = nextBoard.filter(Boolean).length;
        const blackCnt = nextBoard.filter(ch => ch === '⚫').length;
        const whiteCnt = nextBoard.filter(ch => ch === '⚪').length;
        const nextRoundScore = st.roundScore + 10 + flips.length * 2;
        setRoundScore(nextRoundScore);
        try { playSound('submit'); } catch (e) {}

        emitBoardStream({
            socket, pin, gameId: 'othello', nickname, groupId,
            baseScore: initialBaseRef.current, roundScore: nextRoundScore,
            isAlive: true, isFinished: pieces >= 36, onScoreUpdate,
            gameData: {
                statusText: `⚫${blackCnt} : ⚪${whiteCnt} (${pieces}/36칸 착수)`,
                progressPct: Math.min(100, Math.round((pieces / 36) * 100)),
                blackCnt,
                whiteCnt,
                boardSnapshot: { board: nextBoard, isBlack: !st.isBlack, winnerText: null }
            }
        });

        if (!isRemote && om) {
            sendRemoteMove({ idx });
        }

        const nextTurnIsBlack = !st.isBlack;
        const check = finalizeIfEnded(nextBoard, nextTurnIsBlack);
        if (!check.ended) {
            if (check.passed) {
                setIsBlack(st.isBlack);
            } else {
                setIsBlack(nextTurnIsBlack);
                if (!om && st.playMode === '1p' && !nextTurnIsBlack) {
                    runOthelloAI(nextBoard);
                }
            }
        }
    };

    const clickCellRef = useRef(clickCell);
    clickCellRef.current = clickCell;

    useEffect(() => {
        const onKeyDown = (e) => {
            const act = parseGameKeyEvent(e, stateRef.current.playMode);
            if (!act) return;
            e.preventDefault();
            if (act.type === 'move') {
                if (act.player === 1) {
                    setCursor1(p => ({ r: Math.max(0, Math.min(5, p.r + act.dr)), c: Math.max(0, Math.min(5, p.c + act.dc)) }));
                } else {
                    setCursor2(p => ({ r: Math.max(0, Math.min(5, p.r + act.dr)), c: Math.max(0, Math.min(5, p.c + act.dc)) }));
                }
            } else if (act.type === 'action') {
                const cur = act.player === 1 ? stateRef.current.cursor1 : stateRef.current.cursor2;
                clickCellRef.current(cur.r * 6 + cur.c, act.player);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const resetGame = (nextMode = playMode) => {
        if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
        setPlayMode(nextMode);
        setBoard(createInitialOthelloBoard());
        setIsBlack(true);
        setWinnerText(null);
        setNotice(null);
        setCursor1({ r: 2, c: 2 });
        setCursor2({ r: 3, c: 3 });
    };

    const viewBoard = spectateData?.board || board;
    const viewIsBlack = spectateData ? Boolean(spectateData.isBlack) : isBlack;
    const blackCnt = viewBoard.filter(c => c === '⚫').length;
    const whiteCnt = viewBoard.filter(c => c === '⚪').length;
    const validSet = new Set(spectateData ? [] : getValidOthelloMoves(viewBoard, viewIsBlack ? '⚫' : '⚪').map(m => m.idx));

    return (
        <div style={{ padding: '0.5rem', userSelect: 'none' }}>
            <ModeToggleBar
                playMode={playMode}
                onSwitchMode={(m) => resetGame(m)}
                onReset={() => resetGame(playMode)}
                resetLabel="리셋"
                statusBadge={winnerText || `⚫ ${blackCnt} : ⚪ ${whiteCnt}  |  차례: ${isBlack ? (playMode === '2p' ? '1P 흑돌⚫' : '내 차례 ⚫') : (playMode === '2p' ? '2P 백돌⚪' : 'AI 생각 중 ⚪')}`}
            />
            {notice && (
                <div style={{ marginBottom: '6px', padding: '5px 10px', borderRadius: '8px', background: '#fef3c7', color: '#92400e', fontSize: '0.78rem', fontWeight: '800', textAlign: 'center' }}>
                    {notice}
                </div>
            )}
            <TwoPlayerBoardLayout
                showKeypads={!onlineMatch && playMode === '2p'}
                p1Active={!winnerText && isBlack}
                p2Active={!winnerText && !isBlack}
                p1Label="1P 흑돌⚫"
                p2Label="2P 백돌⚪"
                actionText="착수"
                onP1Move={(dr, dc) => setCursor1(p => ({ r: Math.max(0, Math.min(5, p.r + dr)), c: Math.max(0, Math.min(5, p.c + dc)) }))}
                onP1Action={() => clickCell(cursor1.r * 6 + cursor1.c, 1)}
                onP2Move={(dr, dc) => setCursor2(p => ({ r: Math.max(0, Math.min(5, p.r + dr)), c: Math.max(0, Math.min(5, p.c + dc)) }))}
                onP2Action={() => clickCell(cursor2.r * 6 + cursor2.c, 2)}
            >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '4px', background: '#16a34a', padding: '8px', borderRadius: '12px', border: '3px solid #14532d' }}>
                {viewBoard.map((cell, idx) => {
                    const r = Math.floor(idx / 6);
                    const c = idx % 6;
                    const isCur1 = !winnerText && cursor1.r === r && cursor1.c === c;
                    const isCur2 = !winnerText && playMode === '2p' && cursor2.r === r && cursor2.c === c;
                    const isValid = !winnerText && validSet.has(idx);
                    return (
                        <div
                            key={idx}
                            onClick={() => clickCell(idx)}
                            style={{
                                position: 'relative',
                                height: '50px',
                                background: '#15803d',
                                border: isCur1 ? '3px solid #38bdf8' : isCur2 ? '3px solid #fb7185' : '1px solid #14532d',
                                borderRadius: '6px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '1.9rem',
                                cursor: isValid ? 'pointer' : 'default',
                                boxShadow: isCur1 ? '0 0 10px rgba(56,189,248,0.6) inset' : isCur2 ? '0 0 10px rgba(251,113,133,0.6) inset' : 'none'
                            }}
                        >
                            {isCur1 && playMode === '2p' && (
                                <span style={{ position: 'absolute', top: '1px', left: '2px', fontSize: '0.55rem', fontWeight: '900', background: '#2563eb', color: 'white', padding: '0 3px', borderRadius: '3px' }}>1P</span>
                            )}
                            {isCur2 && (
                                <span style={{ position: 'absolute', bottom: '1px', right: '2px', fontSize: '0.55rem', fontWeight: '900', background: '#e11d48', color: 'white', padding: '0 3px', borderRadius: '3px' }}>2P</span>
                            )}
                            {cell || (isValid && <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'rgba(255,255,255,0.35)' }} />)}
                        </div>
                    );
                })}
            </div>
            </TwoPlayerBoardLayout>
            <KeyGuideFooter playMode={playMode} />
        </div>
    );
}

// ==================== 2. 장기 (5x5 미니 장기, 1P vs AI + PC 2인용) ====================
const INITIAL_JANGGI = { 0: '漢 (車)', 2: '漢 (王)', 4: '漢 (車)', 20: '楚 (車)', 22: '楚 (將)', 24: '楚 (車)' };

function createInitialJanggiBoard() {
    const b = Array(25).fill(null);
    Object.entries(INITIAL_JANGGI).forEach(([k, v]) => { b[parseInt(k, 10)] = v; });
    return b;
}

export function JanggiGame({ socket, pin, nickname, groupId, baseScore = 0, onScoreUpdate, spectateData = null }) {
    const [board, setBoard] = useState(createInitialJanggiBoard);
    const [selectedPiece, setSelectedPiece] = useState(null);
    const [isP1Turn, setIsP1Turn] = useState(true); // true: 楚(1P/파랑), false: 漢(2P/AI/빨강)
    const [playMode, setPlayMode] = useState('1p');
    const [cursor1, setCursor1] = useState({ r: 4, c: 2 });
    const [cursor2, setCursor2] = useState({ r: 0, c: 2 });
    const [moves, setMoves] = useState(0);
    const [roundScore, setRoundScore] = useState(0);
    const [winnerText, setWinnerText] = useState(null);
    const initialBaseRef = useRef(baseScore);
    const aiTimerRef = useRef(null);

    const stateRef = useRef({ board, selectedPiece, isP1Turn, playMode, cursor1, cursor2, moves, roundScore, winnerText });
    stateRef.current = { board, selectedPiece, isP1Turn, playMode, cursor1, cursor2, moves, roundScore, winnerText };

    useEffect(() => {
        emitBoardStream({
            socket, pin, gameId: 'janggi', nickname, groupId,
            baseScore: initialBaseRef.current, roundScore: 0,
            isAlive: true, isFinished: false, updateRoomScore: false,
            gameData: { statusText: '♟️ 장기 대국 시작', progressPct: 10, moves: 0 }
        });
        return () => { if (aiTimerRef.current) clearTimeout(aiTimerRef.current); };
    }, []);

    const runJanggiAI = (currentBoard) => {
        if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
        aiTimerRef.current = setTimeout(() => {
            if (stateRef.current.playMode !== '1p' || stateRef.current.winnerText) return;
            const hanIndices = [];
            const choIndices = [];
            currentBoard.forEach((p, idx) => {
                if (p?.startsWith('漢')) hanIndices.push(idx);
                if (p?.startsWith('楚')) choIndices.push(idx);
            });
            if (hanIndices.length === 0 || choIndices.length === 0) return;

            // 포획 가능한 수 우선 (특히 楚將), 없으면 중앙/전진
            let bestMove = null;
            let bestScore = -Infinity;
            for (const from of hanIndices) {
                const fr = Math.floor(from / 5), fc = from % 5;
                for (let to = 0; to < 25; to++) {
                    if (to === from || currentBoard[to]?.startsWith('漢')) continue;
                    const tr = Math.floor(to / 5), tc = to % 5;
                    const dr = Math.abs(tr - fr), dc = Math.abs(tc - fc);
                    const isKing = currentBoard[from].includes('王');
                    const valid = isKing ? (dr <= 1 && dc <= 1) : (dr === 0 || dc === 0);
                    if (!valid) continue;
                    let score = tr * 8 - Math.abs(tc - 2) * 3 + Math.random() * 4;
                    if (currentBoard[to]?.includes('將')) score += 1000;
                    else if (currentBoard[to]?.startsWith('楚')) score += 200;
                    if (score > bestScore) { bestScore = score; bestMove = { from, to }; }
                }
            }
            if (!bestMove) { setIsP1Turn(true); return; }

            const nextBoard = [...currentBoard];
            const captured = nextBoard[bestMove.to];
            nextBoard[bestMove.to] = nextBoard[bestMove.from];
            nextBoard[bestMove.from] = null;
            setBoard(nextBoard);
            if (captured?.includes('將')) {
                setWinnerText('🤖 AI (漢) 승리!');
                try { playSound('wrong'); } catch (e) {}
            } else {
                setIsP1Turn(true);
                try { playSound('step'); } catch (e) {}
            }
        }, 420);
    };

    const { onlineMatch, sendRemoteMove } = useMobile2PMatch({
        socket, pin, gameId: 'janggi', nickname,
        onMatched: () => {
            if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
            setBoard(createInitialJanggiBoard());
            setSelectedPiece(null);
            setIsP1Turn(true);
            setWinnerText(null);
        },
        onRemoteMove: (mv) => {
            if (!mv || typeof mv.from !== 'number' || typeof mv.to !== 'number') return;
            setBoard(prev => {
                const next = [...prev];
                const cap = next[mv.to];
                next[mv.to] = next[mv.from];
                next[mv.from] = null;
                if (cap?.includes('王') || cap?.includes('將')) {
                    setWinnerText(mv.byP1 ? '🎉 1P (楚) 승리!' : '🎉 2P (漢) 승리!');
                    try { playSound('wrong'); } catch (e) {}
                } else {
                    setIsP1Turn(!mv.byP1);
                    try { playSound('step'); } catch (e) {}
                }
                return next;
            });
        }
    });
    const onlineMatchRef = useRef(onlineMatch);
    onlineMatchRef.current = onlineMatch;

    const handleCellClick = (idx, sourcePlayer = null) => {
        const st = stateRef.current;
        const om = onlineMatchRef.current;
        if (st.winnerText) return;
        if (om) {
            const myTurn = (om.role === 1 && st.isP1Turn) || (om.role === 2 && !st.isP1Turn);
            if (!myTurn) return;
        } else if (st.playMode === '1p' && !st.isP1Turn) return;
        if (st.playMode === '2p') {
            if (sourcePlayer === 1 && !st.isP1Turn) return;
            if (sourcePlayer === 2 && st.isP1Turn) return;
        }

        const r = Math.floor(idx / 5), c = idx % 5;
        if (st.isP1Turn) setCursor1({ r, c });
        else setCursor2({ r, c });

        const myPrefix = st.isP1Turn ? '楚' : '漢';

        if (st.selectedPiece !== null && st.selectedPiece !== idx && !st.board[idx]?.startsWith(myPrefix)) {
            const movedPiece = st.board[st.selectedPiece];
            const captured = st.board[idx];
            const nextBoard = [...st.board];
            nextBoard[idx] = movedPiece;
            nextBoard[st.selectedPiece] = null;
            const nextMoves = st.moves + 1;
            const pts = captured ? 25 : 10;
            const nextRoundScore = st.roundScore + pts;
            setBoard(nextBoard);
            setSelectedPiece(null);
            setMoves(nextMoves);
            setRoundScore(nextRoundScore);
            try { playSound(captured ? 'correct' : 'submit'); } catch (e) {}

            emitBoardStream({
                socket, pin, gameId: 'janggi', nickname, groupId,
                baseScore: initialBaseRef.current, roundScore: nextRoundScore,
                isAlive: true, isFinished: false, onScoreUpdate,
                gameData: {
                    statusText: captured ? `⚔️ ${movedPiece} → ${captured} 포획! (${nextMoves}수)` : `♟️ ${movedPiece} 이동 (${nextMoves}수)`,
                    progressPct: Math.min(100, nextMoves * 10),
                    moves: nextMoves,
                    boardSnapshot: { board: nextBoard, isP1Turn: !st.isP1Turn }
                }
            });

            if (om) {
                sendRemoteMove({ from: st.selectedPiece, to: idx, byP1: st.isP1Turn });
            }

            if (captured?.includes('王') || captured?.includes('將')) {
                setWinnerText(st.isP1Turn ? '🎉 1P (楚) 승리!' : '🎉 2P (漢) 승리!');
                try { playSound('fanfare'); } catch (e) {}
            } else {
                const nextP1 = !st.isP1Turn;
                setIsP1Turn(nextP1);
                if (!om && st.playMode === '1p' && !nextP1) {
                    runJanggiAI(nextBoard);
                }
            }
        } else if (st.board[idx]?.startsWith(myPrefix)) {
            setSelectedPiece(st.selectedPiece === idx ? null : idx);
        }
    };

    const clickRef = useRef(handleCellClick);
    clickRef.current = handleCellClick;

    useEffect(() => {
        const onKeyDown = (e) => {
            const act = parseGameKeyEvent(e, stateRef.current.playMode);
            if (!act) return;
            e.preventDefault();
            if (act.type === 'move') {
                if (act.player === 1) {
                    setCursor1(p => ({ r: Math.max(0, Math.min(4, p.r + act.dr)), c: Math.max(0, Math.min(4, p.c + act.dc)) }));
                } else {
                    setCursor2(p => ({ r: Math.max(0, Math.min(4, p.r + act.dr)), c: Math.max(0, Math.min(4, p.c + act.dc)) }));
                }
            } else if (act.type === 'action') {
                const cur = act.player === 1 ? stateRef.current.cursor1 : stateRef.current.cursor2;
                clickRef.current(cur.r * 5 + cur.c, act.player);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const resetGame = (nextMode = playMode) => {
        if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
        setPlayMode(nextMode);
        setBoard(createInitialJanggiBoard());
        setSelectedPiece(null);
        setIsP1Turn(true);
        setWinnerText(null);
        setCursor1({ r: 4, c: 2 });
        setCursor2({ r: 0, c: 2 });
    };

    const viewBoard = spectateData?.board || board;
    return (
        <div style={{ padding: '0.5rem', userSelect: 'none' }}>
            <ModeToggleBar
                playMode={playMode}
                onSwitchMode={(m) => resetGame(m)}
                onReset={() => resetGame(playMode)}
                resetLabel="초기화"
                statusBadge={winnerText || `${isP1Turn ? '👉 1P 楚(파랑) 차례' : (playMode === '2p' ? '👉 2P 漢(빨강) 차례' : '🤖 AI 漢(빨강) 생각 중...')}  |  ${selectedPiece !== null ? '이동할 칸 선택' : `${moves}수 (+${roundScore}점)`}`}
            />
            <TwoPlayerBoardLayout
                showKeypads={playMode === '2p'}
                p1Active={!winnerText && isP1Turn}
                p2Active={!winnerText && !isP1Turn}
                p1Label="1P 楚(파랑)"
                p2Label="2P 漢(빨강)"
                actionText="선택/이동"
                onP1Move={(dr, dc) => setCursor1(p => ({ r: Math.max(0, Math.min(4, p.r + dr)), c: Math.max(0, Math.min(4, p.c + dc)) }))}
                onP1Action={() => handleCellClick(cursor1.r * 5 + cursor1.c, 1)}
                onP2Move={(dr, dc) => setCursor2(p => ({ r: Math.max(0, Math.min(4, p.r + dr)), c: Math.max(0, Math.min(4, p.c + dc)) }))}
                onP2Action={() => handleCellClick(cursor2.r * 5 + cursor2.c, 2)}
            >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '4px', background: '#ffe4b5', padding: '6px', borderRadius: '12px', border: '3px solid #8b4513' }}>
                {viewBoard.map((cell, idx) => {
                    const r = Math.floor(idx / 5), c = idx % 5;
                    const isSel = selectedPiece === idx;
                    const isCur1 = !winnerText && cursor1.r === r && cursor1.c === c;
                    const isCur2 = !winnerText && playMode === '2p' && cursor2.r === r && cursor2.c === c;
                    return (
                        <div
                            key={idx}
                            onClick={() => handleCellClick(idx)}
                            style={{
                                position: 'relative',
                                height: '54px',
                                background: isSel ? '#fecaca' : '#ffe4b5',
                                border: isCur1 ? '3px solid #2563eb' : isCur2 ? '3px solid #e11d48' : '1px solid #8b4513',
                                borderRadius: '6px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '0.9rem',
                                fontWeight: 'bold',
                                color: cell?.startsWith('漢') ? '#dc2626' : '#2563eb',
                                cursor: 'pointer',
                                boxShadow: isSel ? '0 0 10px rgba(239, 68, 68, 0.5) inset' : 'none'
                            }}
                        >
                            {isCur1 && playMode === '2p' && (
                                <span style={{ position: 'absolute', top: '1px', left: '2px', fontSize: '0.55rem', fontWeight: '900', background: '#2563eb', color: 'white', padding: '0 3px', borderRadius: '3px' }}>1P</span>
                            )}
                            {isCur2 && (
                                <span style={{ position: 'absolute', bottom: '1px', right: '2px', fontSize: '0.55rem', fontWeight: '900', background: '#e11d48', color: 'white', padding: '0 3px', borderRadius: '3px' }}>2P</span>
                            )}
                            {cell || ''}
                        </div>
                    );
                })}
            </div>
            </TwoPlayerBoardLayout>
            <KeyGuideFooter playMode={playMode} />
        </div>
    );
}

// ==================== 3. 체스 (5x5 미니 체스, 1P vs AI + PC 2인용) ====================
const INITIAL_CHESS = { 0: '♜', 2: '♚', 4: '♞', 20: '♖', 22: '♔', 24: '♘' };
const WHITE_CHESS = new Set(['♔', '♖', '♘']);
const BLACK_CHESS = new Set(['♚', '♜', '♞']);

function createInitialChessBoard() {
    const b = Array(25).fill(null);
    Object.entries(INITIAL_CHESS).forEach(([k, v]) => { b[parseInt(k, 10)] = v; });
    return b;
}

export function ChessGame({ socket, pin, nickname, groupId, baseScore = 0, onScoreUpdate, spectateData = null }) {
    const [board, setBoard] = useState(createInitialChessBoard);
    const [selectedPiece, setSelectedPiece] = useState(null);
    const [isP1Turn, setIsP1Turn] = useState(true); // true: 1P 백(♔♖♘), false: 2P/AI 흑(♚♜♞)
    const [playMode, setPlayMode] = useState('1p');
    const [cursor1, setCursor1] = useState({ r: 4, c: 2 });
    const [cursor2, setCursor2] = useState({ r: 0, c: 2 });
    const [moves, setMoves] = useState(0);
    const [roundScore, setRoundScore] = useState(0);
    const [winnerText, setWinnerText] = useState(null);
    const initialBaseRef = useRef(baseScore);
    const aiTimerRef = useRef(null);

    const stateRef = useRef({ board, selectedPiece, isP1Turn, playMode, cursor1, cursor2, moves, roundScore, winnerText });
    stateRef.current = { board, selectedPiece, isP1Turn, playMode, cursor1, cursor2, moves, roundScore, winnerText };

    useEffect(() => {
        emitBoardStream({
            socket, pin, gameId: 'chess', nickname, groupId,
            baseScore: initialBaseRef.current, roundScore: 0,
            isAlive: true, isFinished: false, updateRoomScore: false,
            gameData: { statusText: '♔♚ 체스 대국 시작', progressPct: 10, moves: 0 }
        });
        return () => { if (aiTimerRef.current) clearTimeout(aiTimerRef.current); };
    }, []);

    const runChessAI = (currentBoard) => {
        if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
        aiTimerRef.current = setTimeout(() => {
            if (stateRef.current.playMode !== '1p' || stateRef.current.winnerText) return;
            const blackIndices = [];
            currentBoard.forEach((p, idx) => { if (BLACK_CHESS.has(p)) blackIndices.push(idx); });
            if (blackIndices.length === 0) return;

            let bestMove = null;
            let bestScore = -Infinity;
            for (const from of blackIndices) {
                const piece = currentBoard[from];
                const fr = Math.floor(from / 5), fc = from % 5;
                for (let to = 0; to < 25; to++) {
                    if (to === from || BLACK_CHESS.has(currentBoard[to])) continue;
                    const tr = Math.floor(to / 5), tc = to % 5;
                    const dr = Math.abs(tr - fr), dc = Math.abs(tc - fc);
                    let valid = false;
                    if (piece === '♚') valid = dr <= 1 && dc <= 1;
                    else if (piece === '♜') valid = dr === 0 || dc === 0;
                    else if (piece === '♞') valid = (dr === 2 && dc === 1) || (dr === 1 && dc === 2);
                    if (!valid) continue;

                    let score = tr * 8 - Math.abs(tc - 2) * 3 + Math.random() * 4;
                    if (currentBoard[to] === '♔') score += 1000;
                    else if (WHITE_CHESS.has(currentBoard[to])) score += 200;
                    if (score > bestScore) { bestScore = score; bestMove = { from, to }; }
                }
            }
            if (!bestMove) { setIsP1Turn(true); return; }

            const nextBoard = [...currentBoard];
            const captured = nextBoard[bestMove.to];
            nextBoard[bestMove.to] = nextBoard[bestMove.from];
            nextBoard[bestMove.from] = null;
            setBoard(nextBoard);
            if (captured === '♔') {
                setWinnerText('🤖 AI (흑 ♚) 승리!');
                try { playSound('wrong'); } catch (e) {}
            } else {
                setIsP1Turn(true);
                try { playSound('step'); } catch (e) {}
            }
        }, 420);
    };

    const { onlineMatch, sendRemoteMove } = useMobile2PMatch({
        socket, pin, gameId: 'chess', nickname,
        onMatched: () => {
            if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
            setBoard(createInitialChessBoard());
            setSelectedPiece(null);
            setIsP1Turn(true);
            setWinnerText(null);
        },
        onRemoteMove: (mv) => {
            if (!mv || typeof mv.from !== 'number' || typeof mv.to !== 'number') return;
            setBoard(prev => {
                const next = [...prev];
                const cap = next[mv.to];
                next[mv.to] = next[mv.from];
                next[mv.from] = null;
                if (cap === '♚' || cap === '♔') {
                    setWinnerText(mv.byP1 ? '🎉 1P (백 ♔) 체크메이트 승리!' : '🎉 2P (흑 ♚) 체크메이트 승리!');
                    try { playSound('wrong'); } catch (e) {}
                } else {
                    setIsP1Turn(!mv.byP1);
                    try { playSound('step'); } catch (e) {}
                }
                return next;
            });
        }
    });
    const onlineMatchRef = useRef(onlineMatch);
    onlineMatchRef.current = onlineMatch;

    const handleCellClick = (idx, sourcePlayer = null) => {
        const st = stateRef.current;
        const om = onlineMatchRef.current;
        if (st.winnerText) return;
        if (om) {
            const myTurn = (om.role === 1 && st.isP1Turn) || (om.role === 2 && !st.isP1Turn);
            if (!myTurn) return;
        } else if (st.playMode === '1p' && !st.isP1Turn) return;
        if (st.playMode === '2p') {
            if (sourcePlayer === 1 && !st.isP1Turn) return;
            if (sourcePlayer === 2 && st.isP1Turn) return;
        }

        const r = Math.floor(idx / 5), c = idx % 5;
        if (st.isP1Turn) setCursor1({ r, c });
        else setCursor2({ r, c });

        const mySet = st.isP1Turn ? WHITE_CHESS : BLACK_CHESS;

        if (st.selectedPiece !== null && st.selectedPiece !== idx && !mySet.has(st.board[idx])) {
            const movedPiece = st.board[st.selectedPiece];
            const captured = st.board[idx];
            const nextBoard = [...st.board];
            nextBoard[idx] = movedPiece;
            nextBoard[st.selectedPiece] = null;
            const nextMoves = st.moves + 1;
            const pts = captured ? 25 : 10;
            const nextRoundScore = st.roundScore + pts;
            setBoard(nextBoard);
            setSelectedPiece(null);
            setMoves(nextMoves);
            setRoundScore(nextRoundScore);
            try { playSound(captured ? 'correct' : 'submit'); } catch (e) {}

            emitBoardStream({
                socket, pin, gameId: 'chess', nickname, groupId,
                baseScore: initialBaseRef.current, roundScore: nextRoundScore,
                isAlive: true, isFinished: false, onScoreUpdate,
                gameData: {
                    statusText: captured ? `⚔️ ${movedPiece} → ${captured} 포획! (${nextMoves}수)` : `♟️ ${movedPiece} 이동 (${nextMoves}수)`,
                    progressPct: Math.min(100, nextMoves * 10),
                    moves: nextMoves,
                    boardSnapshot: { board: nextBoard, isP1Turn: !st.isP1Turn }
                }
            });

            if (om) {
                sendRemoteMove({ from: st.selectedPiece, to: idx, byP1: st.isP1Turn });
            }

            if (captured === '♚' || captured === '♔') {
                setWinnerText(st.isP1Turn ? '🎉 1P (백 ♔) 체크메이트 승리!' : '🎉 2P (흑 ♚) 체크메이트 승리!');
                try { playSound('fanfare'); } catch (e) {}
            } else {
                const nextP1 = !st.isP1Turn;
                setIsP1Turn(nextP1);
                if (!om && st.playMode === '1p' && !nextP1) {
                    runChessAI(nextBoard);
                }
            }
        } else if (mySet.has(st.board[idx])) {
            setSelectedPiece(st.selectedPiece === idx ? null : idx);
        }
    };

    const clickRef = useRef(handleCellClick);
    clickRef.current = handleCellClick;

    useEffect(() => {
        const onKeyDown = (e) => {
            const act = parseGameKeyEvent(e, stateRef.current.playMode);
            if (!act) return;
            e.preventDefault();
            if (act.type === 'move') {
                if (act.player === 1) {
                    setCursor1(p => ({ r: Math.max(0, Math.min(4, p.r + act.dr)), c: Math.max(0, Math.min(4, p.c + act.dc)) }));
                } else {
                    setCursor2(p => ({ r: Math.max(0, Math.min(4, p.r + act.dr)), c: Math.max(0, Math.min(4, p.c + act.dc)) }));
                }
            } else if (act.type === 'action') {
                const cur = act.player === 1 ? stateRef.current.cursor1 : stateRef.current.cursor2;
                clickRef.current(cur.r * 5 + cur.c, act.player);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const resetGame = (nextMode = playMode) => {
        if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
        setPlayMode(nextMode);
        setBoard(createInitialChessBoard());
        setSelectedPiece(null);
        setIsP1Turn(true);
        setWinnerText(null);
        setCursor1({ r: 4, c: 2 });
        setCursor2({ r: 0, c: 2 });
    };

    const viewBoard = spectateData?.board || board;
    return (
        <div style={{ padding: '0.5rem', userSelect: 'none' }}>
            <ModeToggleBar
                playMode={playMode}
                onSwitchMode={(m) => resetGame(m)}
                onReset={() => resetGame(playMode)}
                resetLabel="리셋"
                statusBadge={winnerText || `${isP1Turn ? '👉 1P 백(♔♖♘) 차례' : (playMode === '2p' ? '👉 2P 흑(♚♜♞) 차례' : '🤖 AI 흑(♚) 생각 중...')}  |  ${selectedPiece !== null ? '이동할 칸 선택' : `${moves}수 (+${roundScore}점)`}`}
            />
            <TwoPlayerBoardLayout
                showKeypads={playMode === '2p'}
                p1Active={!winnerText && isP1Turn}
                p2Active={!winnerText && !isP1Turn}
                p1Label="1P 백(♔)"
                p2Label="2P 흑(♚)"
                actionText="선택/이동"
                onP1Move={(dr, dc) => setCursor1(p => ({ r: Math.max(0, Math.min(4, p.r + dr)), c: Math.max(0, Math.min(4, p.c + dc)) }))}
                onP1Action={() => handleCellClick(cursor1.r * 5 + cursor1.c, 1)}
                onP2Move={(dr, dc) => setCursor2(p => ({ r: Math.max(0, Math.min(4, p.r + dr)), c: Math.max(0, Math.min(4, p.c + dc)) }))}
                onP2Action={() => handleCellClick(cursor2.r * 5 + cursor2.c, 2)}
            >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '2px', background: '#e2e8f0', padding: '4px', borderRadius: '12px', border: '3px solid #475569' }}>
                {viewBoard.map((cell, idx) => {
                    const r = Math.floor(idx / 5), c = idx % 5;
                    const isDark = (r + c) % 2 === 1;
                    const isSel = selectedPiece === idx;
                    const isCur1 = !winnerText && cursor1.r === r && cursor1.c === c;
                    const isCur2 = !winnerText && playMode === '2p' && cursor2.r === r && cursor2.c === c;
                    return (
                        <div
                            key={idx}
                            onClick={() => handleCellClick(idx)}
                            style={{
                                position: 'relative',
                                height: '54px',
                                background: isSel ? '#fecaca' : (isDark ? '#b58863' : '#f0d9b5'),
                                border: isCur1 ? '3px solid #2563eb' : isCur2 ? '3px solid #e11d48' : '1px solid transparent',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '2.3rem',
                                color: 'black',
                                cursor: 'pointer'
                            }}
                        >
                            {isCur1 && playMode === '2p' && (
                                <span style={{ position: 'absolute', top: '1px', left: '2px', fontSize: '0.55rem', fontWeight: '900', background: '#2563eb', color: 'white', padding: '0 3px', borderRadius: '3px' }}>1P</span>
                            )}
                            {isCur2 && (
                                <span style={{ position: 'absolute', bottom: '1px', right: '2px', fontSize: '0.55rem', fontWeight: '900', background: '#e11d48', color: 'white', padding: '0 3px', borderRadius: '3px' }}>2P</span>
                            )}
                            {cell || ''}
                        </div>
                    );
                })}
            </div>
            </TwoPlayerBoardLayout>
            <KeyGuideFooter playMode={playMode} />
        </div>
    );
}
