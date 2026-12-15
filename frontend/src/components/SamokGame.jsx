import React, { useState, useEffect, useRef } from 'react';
import { playSound } from '../utils/audio';
import { parseGameKeyEvent, CONTROL_GUIDE } from '../utils/gameControls';
import { calculateStrongSamokAIMove } from '../utils/samokAI';
import GameFinishBanner from './GameFinishBanner';
import { TwoPlayerBoardLayout } from './DualKeypadVisual';

function emitSamokStream({
    socket, pin, gameId = 'omok', nickname, groupId = null,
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

export function SamokGame({ socket, pin, nickname, groupId, baseScore = 0, onScoreUpdate, spectateData = null }) {
    // Initial 9x9 board: rows 0..8, cols 0..8
    const [bounds, setBounds] = useState({ minR: 0, maxR: 8, minC: 0, maxC: 8 });
    // stones: { "r,c": "black" | "white" }
    const [stones, setStones] = useState({});
    const [isBlackTurn, setIsBlackTurn] = useState(true);
    const [winner, setWinner] = useState(null);
    const [winningLine, setWinningLine] = useState([]);
    const [lastMove, setLastMove] = useState(null);
    const [roundScore, setRoundScore] = useState(0);
    const [showWinBanner, setShowWinBanner] = useState(false);
    const [expandNotice, setExpandNotice] = useState(null);
    const [winCount, setWinCount] = useState(0);
    const [aiThinking, setAiThinking] = useState(false);
    const [tournamentResult, setTournamentResult] = useState(null);
    const [turnNotice, setTurnNotice] = useState(null);

    // 1인용(vs AI) / PC 2인용(1P vs 2P) 모드 및 AI 난이도
    const [playMode, setPlayMode] = useState('1p'); // '1p' | '2p'
    const [aiDifficulty, setAiDifficulty] = useState('hard'); // 'hard'(중상) | 'master'(최상)
    const [localScore, setLocalScore] = useState({ p1: 0, p2: 0 });
    const [cursor1, setCursor1] = useState({ r: 4, c: 4 });
    const [cursor2, setCursor2] = useState({ r: 4, c: 5 });

    // Match Info: 1:1 opponent or Computer AI
    const [matchInfo, setMatchInfo] = useState({
        matchId: 'm_ai_' + (nickname || 'player'),
        opponent: '컴퓨터 (AI · 중상)',
        opponentId: 'ai',
        myColor: 'black',
        isAI: true,
        isStandby: false,
        rule: 'tournament'
    });

    const initialBaseRef = useRef(baseScore);
    const matchInfoRef = useRef(matchInfo);
    matchInfoRef.current = matchInfo;
    const stonesRef = useRef(stones);
    stonesRef.current = stones;
    const boundsRef = useRef(bounds);
    boundsRef.current = bounds;
    const isBlackTurnRef = useRef(isBlackTurn);
    isBlackTurnRef.current = isBlackTurn;
    const winnerRef = useRef(winner);
    winnerRef.current = winner;
    const playModeRef = useRef(playMode);
    playModeRef.current = playMode;
    const aiDifficultyRef = useRef(aiDifficulty);
    aiDifficultyRef.current = aiDifficulty;
    const aiThinkingRef = useRef(aiThinking);
    aiThinkingRef.current = aiThinking;
    const cursor1Ref = useRef(cursor1);
    cursor1Ref.current = cursor1;
    const cursor2Ref = useRef(cursor2);
    cursor2Ref.current = cursor2;
    const aiTimerRef = useRef(null);

    // Zoom & Pan viewport state
    const [scale, setScale] = useState(1.0);
    const [pan, setPan] = useState({ x: 0, y: 0 });

    const containerRef = useRef(null);
    const isDraggingRef = useRef(false);
    const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
    const moveDistRef = useRef(0);

    const touchStateRef = useRef({
        touches: 0,
        dist: 0,
        startScale: 1.0,
        startX: 0,
        startY: 0,
        panX: 0,
        panY: 0,
        moveDist: 0,
        startTime: 0
    });

    // 4-in-a-row Win check helper
    const checkWinOnBoard = (board, row, col, color) => {
        const directions = [
            [0, 1],   // 가로
            [1, 0],   // 세로
            [1, 1],   // 대각선 ↘
            [1, -1]   // 대각선 ↙
        ];
        for (const [dr, dc] of directions) {
            const line = [`${row},${col}`];
            let i = 1;
            while (board[`${row + dr * i},${col + dc * i}`] === color) {
                line.push(`${row + dr * i},${col + dc * i}`);
                i++;
            }
            i = 1;
            while (board[`${row - dr * i},${col - dc * i}`] === color) {
                line.push(`${row - dr * i},${col - dc * i}`);
                i++;
            }
            if (line.length >= 4) {
                return line;
            }
        }
        return null;
    };

    // Computer AI Trigger (중상~최상급 알파-베타 미니맥스 AI)
    const triggerAIMove = (latestStones, latestBounds, aiColor, humanColor) => {
        setAiThinking(true);
        if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
        aiTimerRef.current = setTimeout(() => {
            if (playModeRef.current === '2p' || winnerRef.current) {
                setAiThinking(false);
                return;
            }
            const { r, c } = calculateStrongSamokAIMove(latestStones, aiColor, humanColor, aiDifficultyRef.current);
            setAiThinking(false);
            const key = `${r},${c}`;
            const nextStones = { ...latestStones, [key]: aiColor };
            setStones(nextStones);
            setLastMove({ r, c });

            // Auto-expand board
            let { minR, maxR, minC, maxC } = latestBounds;
            let expanded = false;
            let expandedDirs = [];
            if (r - minR <= 1) { minR -= 2; expanded = true; expandedDirs.push('위쪽'); }
            if (maxR - r <= 1) { maxR += 2; expanded = true; expandedDirs.push('아래쪽'); }
            if (c - minC <= 1) { minC -= 2; expanded = true; expandedDirs.push('왼쪽'); }
            if (maxC - c <= 1) { maxC += 2; expanded = true; expandedDirs.push('오른쪽'); }
            if (expanded) {
                setBounds({ minR, maxR, minC, maxC });
                setExpandNotice(`✨ 바둑판 ${expandedDirs.join(', ')} 확장!`);
                setTimeout(() => setExpandNotice(null), 2500);
            }

            // Win check
            const winLine = checkWinOnBoard(nextStones, r, c, aiColor);
            if (winLine) {
                setWinner(`컴퓨터 (AI · ${aiDifficultyRef.current === 'master' ? '최상' : '중상'})`);
                setWinningLine(winLine);
                setShowWinBanner(true);
                try { playSound('wrong'); } catch (e) {}
                if (socket && pin) {
                    socket.emit('samok:match_finish', {
                        pin,
                        matchId: matchInfoRef.current.matchId,
                        isWin: false,
                        winnerNickname: 'AI'
                    });
                }
            } else {
                setIsBlackTurn(true);
                try { playSound('step'); } catch (e) {}
            }
        }, 360);
    };

    useEffect(() => {
        return () => {
            if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
        };
    }, []);

    // Initialize Tournament & Request Pairing
    useEffect(() => {
        emitSamokStream({
            socket, pin, gameId: 'omok', nickname, groupId,
            baseScore: initialBaseRef.current, roundScore: 0,
            isAlive: true, isFinished: false, updateRoomScore: false,
            gameData: { statusText: '⚫⚪ 사목 실시간 1:1 대국 참여', progressPct: 10, moves: 0 }
        });

        if (socket && pin) {
            socket.emit('samok:request_pair', { pin, nickname });
        }
    }, []);

    // Socket Event Listeners for Real-Time 1:1 Tournament
    useEffect(() => {
        if (!socket) return;

        const handleMatchStart = (data) => {
            if (playModeRef.current === '2p' && data.isAI) return;
            setBounds({ minR: 0, maxR: 8, minC: 0, maxC: 8 });
            setStones({});
            setIsBlackTurn(true);
            setWinner(null);
            setWinningLine([]);
            setLastMove(null);
            setShowWinBanner(false);
            setAiThinking(false);
            if (!data.isAI) setPlayMode('1p');

            const isAI = Boolean(data.isAI);
            const diffLabel = aiDifficultyRef.current === 'master' ? '최상' : '중상';
            setMatchInfo({
                matchId: data.matchId || `m_${Date.now()}`,
                opponent: isAI ? `컴퓨터 (AI · ${diffLabel})` : (data.opponent || '상대방'),
                opponentId: data.opponentId || 'ai',
                myColor: data.myColor || 'black',
                isAI,
                isStandby: Boolean(data.isStandby),
                rule: data.rule || 'tournament'
            });

            try { playSound('step'); } catch (e) {}
            const opponentDesc = isAI ? `컴퓨터(AI · ${diffLabel})` : `${data.opponent}`;
            setTurnNotice(`⚔️ 대결 시작! vs ${opponentDesc} (내 돌: ${data.myColor === 'black' ? '흑돌⚫ 선공' : '백돌⚪ 후공'})`);
            setTimeout(() => setTurnNotice(null), 3500);
        };

        const handleOpponentMove = (data) => {
            if (playModeRef.current === '2p') return;
            if (data.matchId && matchInfoRef.current.matchId && data.matchId !== matchInfoRef.current.matchId) {
                return;
            }
            const { r, c, color } = data;
            const key = `${r},${c}`;
            const nextStones = { ...stonesRef.current, [key]: color };
            setStones(nextStones);
            setLastMove({ r, c });

            let { minR, maxR, minC, maxC } = boundsRef.current;
            let expanded = false;
            let expandedDirs = [];
            if (r - minR <= 1) { minR -= 2; expanded = true; expandedDirs.push('위쪽'); }
            if (maxR - r <= 1) { maxR += 2; expanded = true; expandedDirs.push('아래쪽'); }
            if (c - minC <= 1) { minC -= 2; expanded = true; expandedDirs.push('왼쪽'); }
            if (maxC - c <= 1) { maxC += 2; expanded = true; expandedDirs.push('오른쪽'); }
            if (expanded) {
                setBounds({ minR, maxR, minC, maxC });
                setExpandNotice(`✨ 바둑판 ${expandedDirs.join(', ')} 확장!`);
                setTimeout(() => setExpandNotice(null), 2500);
            }

            const winLine = checkWinOnBoard(nextStones, r, c, color);
            if (winLine) {
                setWinner(matchInfoRef.current.opponent);
                setWinningLine(winLine);
                setShowWinBanner(true);
                try { playSound('wrong'); } catch (e) {}
            } else {
                setIsBlackTurn(color === 'white');
                try { playSound('step'); } catch (e) {}
            }
        };

        const handleTournamentComplete = (data) => {
            setTournamentResult(data);
            try { playSound('fanfare'); } catch (e) {}
        };

        socket.on('samok:match_start', handleMatchStart);
        socket.on('samok:opponent_move', handleOpponentMove);
        socket.on('samok:tournament_complete', handleTournamentComplete);

        return () => {
            socket.off('samok:match_start', handleMatchStart);
            socket.off('samok:opponent_move', handleOpponentMove);
            socket.off('samok:tournament_complete', handleTournamentComplete);
        };
    }, [socket]);

    // Desktop Mouse Wheel Zoom
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const handleWheel = (e) => {
            e.preventDefault();
            const delta = e.deltaY;
            const factor = delta < 0 ? 1.12 : 0.89;
            setScale(prev => Math.min(2.5, Math.max(0.35, +(prev * factor).toFixed(2))));
        };
        el.addEventListener('wheel', handleWheel, { passive: false });
        return () => el.removeEventListener('wheel', handleWheel);
    }, []);

    // Desktop Mouse Drag to Pan
    const handleMouseDown = (e) => {
        if (e.button !== 0) return;
        isDraggingRef.current = true;
        dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
        moveDistRef.current = 0;
    };

    const handleMouseMove = (e) => {
        if (!isDraggingRef.current) return;
        const dx = e.clientX - dragStartRef.current.x;
        const dy = e.clientY - dragStartRef.current.y;
        moveDistRef.current = Math.hypot(dx, dy);
        setPan({ x: dragStartRef.current.panX + dx, y: dragStartRef.current.panY + dy });
    };

    const handleMouseUp = () => {
        isDraggingRef.current = false;
    };

    // Mobile Touch
    const handleTouchStart = (e) => {
        if (e.touches.length === 1) {
            touchStateRef.current = {
                touches: 1, dist: 0, startScale: scale,
                startX: e.touches[0].clientX, startY: e.touches[0].clientY,
                panX: pan.x, panY: pan.y, moveDist: 0, startTime: Date.now()
            };
        } else if (e.touches.length === 2) {
            const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
            touchStateRef.current = {
                touches: 2, dist: d, startScale: scale,
                startX: (e.touches[0].clientX + e.touches[1].clientX) / 2,
                startY: (e.touches[0].clientY + e.touches[1].clientY) / 2,
                panX: pan.x, panY: pan.y, moveDist: 0, startTime: Date.now()
            };
        }
    };

    const handleTouchMove = (e) => {
        if (e.touches.length === 2) {
            const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
            if (touchStateRef.current.dist > 0) {
                const ratio = d / touchStateRef.current.dist;
                setScale(Math.min(2.5, Math.max(0.35, +(touchStateRef.current.startScale * ratio).toFixed(2))));
            }
        } else if (e.touches.length === 1 && touchStateRef.current.touches === 1) {
            const dx = e.touches[0].clientX - touchStateRef.current.startX;
            const dy = e.touches[0].clientY - touchStateRef.current.startY;
            touchStateRef.current.moveDist = Math.hypot(dx, dy);
            setPan({ x: touchStateRef.current.panX + dx, y: touchStateRef.current.panY + dy });
        }
    };

    const handleTouchEnd = (e) => {
        if (e.touches.length === 0) touchStateRef.current.touches = 0;
    };

    // Human Turn Check
    const isMyTurn = playMode === '2p' ? true : (matchInfo.myColor === 'black' ? isBlackTurn : !isBlackTurn);

    // Human Cell Click / Keyboard Action Handler
    const handleCellClick = (r, c, sourcePlayer = null, fromKeyboard = false) => {
        if (!fromKeyboard && (moveDistRef.current > 6 || touchStateRef.current.moveDist > 8)) return;
        const curStones = stonesRef.current;
        const curBounds = boundsRef.current;
        const curBlackTurn = isBlackTurnRef.current;
        const curMode = playModeRef.current;
        const curMatch = matchInfoRef.current;
        const key = `${r},${c}`;
        if (curStones[key] || winnerRef.current || aiThinkingRef.current) return;

        // PC 2인용 로컬 대전 모드
        if (curMode === '2p') {
            if (sourcePlayer === 1 && !curBlackTurn) {
                setTurnNotice('⏳ 지금은 2P(백돌⚪) 차례입니다!');
                setTimeout(() => setTurnNotice(null), 1500);
                return;
            }
            if (sourcePlayer === 2 && curBlackTurn) {
                setTurnNotice('⏳ 지금은 1P(흑돌⚫) 차례입니다!');
                setTimeout(() => setTurnNotice(null), 1500);
                return;
            }

            const placedColor = curBlackTurn ? 'black' : 'white';
            if (curBlackTurn) setCursor1({ r, c });
            else setCursor2({ r, c });

            const nextStones = { ...curStones, [key]: placedColor };
            setStones(nextStones);
            setLastMove({ r, c });

            let { minR, maxR, minC, maxC } = curBounds;
            let expanded = false;
            let expandedDirs = [];
            if (r - minR <= 1) { minR -= 2; expanded = true; expandedDirs.push('위쪽'); }
            if (maxR - r <= 1) { maxR += 2; expanded = true; expandedDirs.push('아래쪽'); }
            if (c - minC <= 1) { minC -= 2; expanded = true; expandedDirs.push('왼쪽'); }
            if (maxC - c <= 1) { maxC += 2; expanded = true; expandedDirs.push('오른쪽'); }
            if (expanded) {
                setBounds({ minR, maxR, minC, maxC });
                setExpandNotice(`✨ 바둑판 ${expandedDirs.join(', ')} 확장!`);
                setTimeout(() => setExpandNotice(null), 2500);
            }

            const winLine = checkWinOnBoard(nextStones, r, c, placedColor);
            if (winLine) {
                const winnerLabel = placedColor === 'black' ? '1P (흑돌⚫)' : '2P (백돌⚪)';
                setWinner(winnerLabel);
                setWinningLine(winLine);
                setShowWinBanner(true);
                setLocalScore(prev => ({
                    p1: prev.p1 + (placedColor === 'black' ? 1 : 0),
                    p2: prev.p2 + (placedColor === 'white' ? 1 : 0)
                }));
                try { playSound('fanfare'); } catch (e) {}
            } else {
                setIsBlackTurn(!curBlackTurn);
                try { playSound('step'); } catch (e) {}
            }
            return;
        }

        // 1인용 모드 (vs AI 또는 온라인 1:1)
        const curIsMyTurn = curMatch.myColor === 'black' ? curBlackTurn : !curBlackTurn;
        if (!curIsMyTurn) {
            setTurnNotice(`⏳ 상대방(${curMatch.opponent})의 차례입니다! 잠시 기다려주세요.`);
            setTimeout(() => setTurnNotice(null), 2000);
            return;
        }

        setCursor1({ r, c });
        const myColor = curMatch.myColor;
        const nextStones = { ...curStones, [key]: myColor };
        setStones(nextStones);
        setLastMove({ r, c });

        let { minR, maxR, minC, maxC } = curBounds;
        let expanded = false;
        let expandedDirs = [];
        if (r - minR <= 1) { minR -= 2; expanded = true; expandedDirs.push('위쪽'); }
        if (maxR - r <= 1) { maxR += 2; expanded = true; expandedDirs.push('아래쪽'); }
        if (c - minC <= 1) { minC -= 2; expanded = true; expandedDirs.push('왼쪽'); }
        if (maxC - c <= 1) { maxC += 2; expanded = true; expandedDirs.push('오른쪽'); }
        if (expanded) {
            setBounds({ minR, maxR, minC, maxC });
            setExpandNotice(`✨ 바둑판 ${expandedDirs.join(', ')} 확장!`);
            setTimeout(() => setExpandNotice(null), 2500);
        }

        const winLine = checkWinOnBoard(nextStones, r, c, myColor);
        const movesCount = Object.keys(nextStones).length;

        if (winLine) {
            const newScore = roundScore + 10;
            const newWins = winCount + 1;
            setRoundScore(newScore);
            setWinCount(newWins);
            setWinner(nickname || '플레이어');
            setWinningLine(winLine);
            setShowWinBanner(true);
            try { playSound('fanfare'); } catch (e) {}

            if (onScoreUpdate) {
                onScoreUpdate(initialBaseRef.current + newScore);
            }

            emitSamokStream({
                socket, pin, gameId: 'omok', nickname, groupId,
                baseScore: initialBaseRef.current, roundScore: newScore,
                isAlive: true, isFinished: true, onScoreUpdate,
                gameData: {
                    statusText: `🎉 ${nickname} 4목 승리! (${newWins}승 달성, ${movesCount}수)`,
                    progressPct: 100,
                    moves: movesCount,
                    winner: nickname,
                    boardSnapshot: {
                        stones: nextStones,
                        bounds: { minR, maxR, minC, maxC },
                        lastMove: { r, c },
                        winningLine: winLine,
                        winner: nickname,
                        isBlackTurn: curBlackTurn,
                        blackPlayer: myColor === 'black' ? nickname : curMatch.opponent,
                        whitePlayer: myColor === 'white' ? nickname : curMatch.opponent
                    }
                }
            });

            if (socket && pin) {
                socket.emit('samok:match_finish', {
                    pin,
                    matchId: curMatch.matchId,
                    isWin: true,
                    winnerNickname: nickname,
                    moves: movesCount
                });
            }
        } else {
            const nextBlackTurn = !curBlackTurn;
            setIsBlackTurn(nextBlackTurn);
            try { playSound('step'); } catch (e) {}

            emitSamokStream({
                socket, pin, gameId: 'omok', nickname, groupId,
                baseScore: initialBaseRef.current, roundScore,
                isAlive: true, isFinished: false, onScoreUpdate,
                gameData: {
                    statusText: `⚫⚪ ${movesCount}수 진행 중 (${nextBlackTurn ? '흑돌' : '백돌'} 차례)`,
                    progressPct: Math.min(95, Math.round((movesCount / 20) * 100)),
                    moves: movesCount,
                    boardSnapshot: {
                        stones: nextStones,
                        bounds: { minR, maxR, minC, maxC },
                        lastMove: { r, c },
                        winningLine: [],
                        winner: null,
                        isBlackTurn: nextBlackTurn,
                        blackPlayer: myColor === 'black' ? nickname : curMatch.opponent,
                        whitePlayer: myColor === 'white' ? nickname : curMatch.opponent
                    }
                }
            });

            if (curMatch.isAI) {
                const aiColor = myColor === 'black' ? 'white' : 'black';
                triggerAIMove(nextStones, { minR, maxR, minC, maxC }, aiColor, myColor);
            } else if (socket && pin) {
                socket.emit('samok:move', {
                    pin,
                    matchId: curMatch.matchId,
                    r, c,
                    color: myColor,
                    targetSocketId: curMatch.opponentId
                });
            }
        }
    };

    const handleCellClickRef = useRef(handleCellClick);
    handleCellClickRef.current = handleCellClick;

    // 1인용 / PC 2인용 표준 키보드 조작 리스너
    useEffect(() => {
        const onKeyDown = (e) => {
            const act = parseGameKeyEvent(e, playModeRef.current);
            if (!act) return;
            e.preventDefault();

            const b = boundsRef.current;
            if (act.type === 'move') {
                if (act.player === 1) {
                    setCursor1(prev => ({
                        r: Math.max(b.minR, Math.min(b.maxR, prev.r + act.dr)),
                        c: Math.max(b.minC, Math.min(b.maxC, prev.c + act.dc))
                    }));
                } else {
                    setCursor2(prev => ({
                        r: Math.max(b.minR, Math.min(b.maxR, prev.r + act.dr)),
                        c: Math.max(b.minC, Math.min(b.maxC, prev.c + act.dc))
                    }));
                }
            } else if (act.type === 'action') {
                const target = act.player === 1 ? cursor1Ref.current : cursor2Ref.current;
                handleCellClickRef.current(target.r, target.c, act.player, true);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const switchPlayMode = (nextMode) => {
        if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
        setPlayMode(nextMode);
        setBounds({ minR: 0, maxR: 8, minC: 0, maxC: 8 });
        setStones({});
        setIsBlackTurn(true);
        setWinner(null);
        setWinningLine([]);
        setLastMove(null);
        setShowWinBanner(false);
        setAiThinking(false);
        setScale(1.0);
        setPan({ x: 0, y: 0 });
        setCursor1({ r: 4, c: nextMode === '2p' ? 3 : 4 });
        setCursor2({ r: 4, c: 5 });
        if (nextMode === '1p') {
            setMatchInfo(prev => ({
                ...prev,
                isAI: true,
                opponent: `컴퓨터 (AI · ${aiDifficultyRef.current === 'master' ? '최상' : '중상'})`,
                myColor: 'black'
            }));
        }
        setTurnNotice(nextMode === '2p'
            ? '👥 PC 2인용 대결 시작! 1P(흑돌⚫): W/X/A/D+좌Shift · 2P(백돌⚪): 숫자패드 8/2/4/6+우Shift(Enter)'
            : `🤖 1인용 AI 대결 시작! (난이도: ${aiDifficultyRef.current === 'master' ? '최상' : '중상'})`);
        setTimeout(() => setTurnNotice(null), 3500);
    };

    const switchAiDifficulty = (nextDiff) => {
        setAiDifficulty(nextDiff);
        setMatchInfo(prev => prev.isAI ? { ...prev, opponent: `컴퓨터 (AI · ${nextDiff === 'master' ? '최상' : '중상'})` } : prev);
        setTurnNotice(`🧠 AI 난이도: ${nextDiff === 'master' ? '최상 (고수)' : '중상 (기본)'}`);
        setTimeout(() => setTurnNotice(null), 2000);
    };

    const reset = () => {
        if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
        setBounds({ minR: 0, maxR: 8, minC: 0, maxC: 8 });
        setStones({});
        setIsBlackTurn(true);
        setWinner(null);
        setWinningLine([]);
        setLastMove(null);
        setShowWinBanner(false);
        setAiThinking(false);
        setScale(1.0);
        setPan({ x: 0, y: 0 });
        setCursor1({ r: 4, c: playModeRef.current === '2p' ? 3 : 4 });
        setCursor2({ r: 4, c: 5 });
        if (playModeRef.current === '1p' && socket && pin) {
            socket.emit('samok:request_pair', { pin, nickname });
        }
    };

    const viewStones = spectateData?.stones || stones;
    const viewBounds = spectateData?.bounds || bounds;
    const viewLastMove = spectateData ? spectateData.lastMove : lastMove;
    const viewWinningLine = spectateData?.winningLine || winningLine;
    const viewWinner = spectateData ? spectateData.winner : winner;
    const viewIsBlackTurn = spectateData ? Boolean(spectateData.isBlackTurn) : isBlackTurn;

    const totalRows = viewBounds.maxR - viewBounds.minR + 1;
    const totalCols = viewBounds.maxC - viewBounds.minC + 1;
    const cellSize = 42;

    const rows = [];
    for (let r = viewBounds.minR; r <= viewBounds.maxR; r++) rows.push(r);
    const cols = [];
    for (let c = viewBounds.minC; c <= viewBounds.maxC; c++) cols.push(c);

    const isPlayerWin = playMode === '2p' ? Boolean(winner) : winner === (nickname || '플레이어');

    return (
        <div style={{ padding: '0.25rem', userSelect: 'none' }}>
            {/* Top Match Status Header */}
            <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
                padding: '10px 14px',
                borderRadius: '16px',
                marginBottom: '8px',
                boxShadow: '0 4px 14px rgba(0,0,0,0.25)',
                color: 'white'
            }}>
                {/* 모드 선택 & AI 난이도 바 */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            onClick={() => switchPlayMode('1p')}
                            style={{
                                padding: '5px 11px',
                                borderRadius: '9px',
                                border: playMode === '1p' ? '2px solid #38bdf8' : '1px solid #475569',
                                background: playMode === '1p' ? '#0284c7' : '#1e293b',
                                color: 'white',
                                fontSize: '0.8rem',
                                fontWeight: '900',
                                cursor: 'pointer'
                            }}
                        >
                            🤖 1인용 (vs AI)
                        </button>
                        <button
                            type="button"
                            onClick={() => switchPlayMode('2p')}
                            style={{
                                padding: '5px 11px',
                                borderRadius: '9px',
                                border: playMode === '2p' ? '2px solid #f472b6' : '1px solid #475569',
                                background: playMode === '2p' ? '#db2777' : '#1e293b',
                                color: 'white',
                                fontSize: '0.8rem',
                                fontWeight: '900',
                                cursor: 'pointer'
                            }}
                        >
                            👥 PC 2인용 (1P vs 2P)
                        </button>
                    </div>

                    {playMode === '1p' && matchInfo.isAI ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ fontSize: '0.74rem', color: '#94a3b8', fontWeight: '800' }}>AI 난이도:</span>
                            <button
                                type="button"
                                onClick={() => switchAiDifficulty('hard')}
                                style={{
                                    padding: '3px 9px',
                                    borderRadius: '7px',
                                    border: aiDifficulty === 'hard' ? '1.5px solid #fbbf24' : '1px solid #475569',
                                    background: aiDifficulty === 'hard' ? '#d97706' : '#334155',
                                    color: 'white',
                                    fontSize: '0.75rem',
                                    fontWeight: '900',
                                    cursor: 'pointer'
                                }}
                            >
                                🔥 중상
                            </button>
                            <button
                                type="button"
                                onClick={() => switchAiDifficulty('master')}
                                style={{
                                    padding: '3px 9px',
                                    borderRadius: '7px',
                                    border: aiDifficulty === 'master' ? '1.5px solid #f87171' : '1px solid #475569',
                                    background: aiDifficulty === 'master' ? '#dc2626' : '#334155',
                                    color: 'white',
                                    fontSize: '0.75rem',
                                    fontWeight: '900',
                                    cursor: 'pointer'
                                }}
                            >
                                👑 최상
                            </button>
                        </div>
                    ) : playMode === '2p' ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: '900' }}>
                            <span style={{ background: '#1d4ed8', padding: '3px 9px', borderRadius: '8px' }}>1P ⚫ {localScore.p1}승</span>
                            <span style={{ color: '#94a3b8' }}>vs</span>
                            <span style={{ background: '#be123c', padding: '3px 9px', borderRadius: '8px' }}>2P ⚪ {localScore.p2}승</span>
                        </div>
                    ) : null}
                </div>

                {/* 상대 정보 & 전적 */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    {spectateData ? (
                        <span style={{ fontWeight: '900', fontSize: '0.96rem', color: '#fde047' }}>
                            📺 모바일 실시간 관전: ⚫ {spectateData.blackPlayer || '1P'} vs ⚪ {spectateData.whitePlayer || '2P'} ({viewWinner ? `🎉 ${viewWinner} 승리!` : (viewIsBlackTurn ? '흑돌 차례' : '백돌 차례')})
                        </span>
                    ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <span style={{
                            padding: '3px 8px',
                            borderRadius: '8px',
                            fontSize: '0.76rem',
                            fontWeight: '900',
                            background: playMode === '2p' ? '#ec4899' : (matchInfo.isAI ? '#3b82f6' : '#10b981'),
                            color: 'white'
                        }}>
                            {playMode === '2p' ? '👥 로컬 2인 대전' : (matchInfo.isAI ? '🤖 AI 대결' : '⚔️ 1:1 실시간 대전')}
                        </span>
                        <span style={{ fontWeight: '900', fontSize: '0.94rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {playMode === '2p' ? '1P (흑돌⚫) vs 2P (백돌⚪)' : `vs ${matchInfo.opponent}`}
                        </span>
                    </div>
                    )}

                    {playMode === '1p' && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{
                                padding: '2px 8px',
                                borderRadius: '6px',
                                fontSize: '0.78rem',
                                fontWeight: '800',
                                background: matchInfo.myColor === 'black' ? '#0f172a' : '#f8fafc',
                                color: matchInfo.myColor === 'black' ? '#ffffff' : '#0f172a',
                                border: '1px solid #64748b'
                            }}>
                                내 돌: {matchInfo.myColor === 'black' ? '흑돌⚫' : '백돌⚪'}
                            </span>
                            <span style={{ fontSize: '0.85rem', fontWeight: '900', color: '#f59e0b', background: 'rgba(245,158,11,0.15)', padding: '2px 8px', borderRadius: '6px' }}>
                                🏆 {winCount}승 (+{winCount * 10}점)
                            </span>
                        </div>
                    )}
                </div>

                {/* Turn Banner & Zoom */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '4px', borderTop: '1px solid rgba(255,255,255,0.1)', gap: '6px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{
                            padding: '3px 10px',
                            borderRadius: '8px',
                            fontWeight: '900',
                            fontSize: '0.86rem',
                            background: winner
                                ? '#fef3c7'
                                : playMode === '2p'
                                    ? (isBlackTurn ? '#2563eb' : '#e11d48')
                                    : (isMyTurn ? '#10b981' : '#475569'),
                            color: winner ? '#d97706' : 'white',
                            animation: (!winner && isMyTurn) ? 'pulse 1.5s infinite' : 'none'
                        }}>
                            {winner
                                ? `🎉 ${winner} 승리!`
                                : playMode === '2p'
                                    ? (isBlackTurn ? '👉 1P(흑돌⚫) 차례 · W/X/A/D + 좌Shift' : '👉 2P(백돌⚪) 차례 · 숫자8/2/4/6 + 우Shift(Enter)')
                                    : (isMyTurn ? '👉 내 차례! (클릭 · 터치 · 방향키+Space)' : `⏳ 상대(${matchInfo.opponent}) 차례...`)}
                        </span>
                        {aiThinking && (
                            <span style={{ fontSize: '0.78rem', color: '#38bdf8', animation: 'blink 1s infinite' }}>
                                🧠 AI 수 읽는 중...
                            </span>
                        )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <button type="button" onClick={() => setScale(s => Math.min(2.5, +(s + 0.15).toFixed(2)))} style={{ padding: '3px 7px', borderRadius: '6px', border: '1px solid #475569', background: '#334155', color: 'white', cursor: 'pointer' }}>➕</button>
                        <button type="button" onClick={() => setScale(s => Math.max(0.35, +(s - 0.15).toFixed(2)))} style={{ padding: '3px 7px', borderRadius: '6px', border: '1px solid #475569', background: '#334155', color: 'white', cursor: 'pointer' }}>➖</button>
                        <button type="button" onClick={() => { setScale(1.0); setPan({ x: 0, y: 0 }); }} style={{ padding: '3px 7px', borderRadius: '6px', border: '1px solid #475569', background: '#334155', color: 'white', fontSize: '0.75rem', cursor: 'pointer' }}>맞춤</button>
                    </div>
                </div>
            </div>

            {/* Turn & Notice Popup */}
            {(turnNotice || expandNotice) && (
                <div style={{
                    padding: '6px 12px',
                    borderRadius: '10px',
                    marginBottom: '6px',
                    background: expandNotice ? '#ecfdf5' : '#eff6ff',
                    color: expandNotice ? '#065f46' : '#1d4f91',
                    fontSize: '0.82rem',
                    fontWeight: '800',
                    border: '1px solid',
                    borderColor: expandNotice ? '#6ee7b7' : '#93c5fd',
                    textAlign: 'center'
                }}>
                    {turnNotice || expandNotice}
                </div>
            )}

            {/* Viewport Container (2인용 시 좌우 1P/2P 방향키 시각화) */}
            <TwoPlayerBoardLayout
                showKeypads={playMode === '2p'}
                p1Active={!winner && isBlackTurn}
                p2Active={!winner && !isBlackTurn}
                p1Label="1P 흑돌⚫"
                p2Label="2P 백돌⚪"
                actionText="착수"
                onP1Move={(dr, dc) => setCursor1(p => ({ r: Math.max(bounds.minR, Math.min(bounds.maxR, p.r + dr)), c: Math.max(bounds.minC, Math.min(bounds.maxC, p.c + dc)) }))}
                onP1Action={() => handleCellClick(cursor1.r, cursor1.c, 1, true)}
                onP2Move={(dr, dc) => setCursor2(p => ({ r: Math.max(bounds.minR, Math.min(bounds.maxR, p.r + dr)), c: Math.max(bounds.minC, Math.min(bounds.maxC, p.c + dc)) }))}
                onP2Action={() => handleCellClick(cursor2.r, cursor2.c, 2, true)}
            >
            <div
                ref={containerRef}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                style={{
                    position: 'relative',
                    width: '100%',
                    height: '460px',
                    backgroundColor: '#78350f',
                    borderRadius: '16px',
                    overflow: 'hidden',
                    cursor: isDraggingRef.current ? 'grabbing' : 'grab',
                    touchAction: 'none',
                    boxShadow: 'inset 0 0 20px rgba(0,0,0,0.5), 0 8px 24px rgba(0,0,0,0.15)',
                    border: '4px solid #451a03'
                }}
            >
                <div
                    style={{
                        position: 'absolute',
                        left: '50%',
                        top: '50%',
                        transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
                        transformOrigin: 'center center',
                        transition: isDraggingRef.current ? 'none' : 'transform 0.05s ease-out'
                    }}
                >
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: `repeat(${totalCols}, ${cellSize}px)`,
                            gridTemplateRows: `repeat(${totalRows}, ${cellSize}px)`,
                            background: '#d97706',
                            padding: '16px',
                            borderRadius: '10px',
                            boxShadow: '0 10px 30px rgba(0,0,0,0.4)',
                            position: 'relative'
                        }}
                    >
                        {rows.map((r) =>
                            cols.map((c) => {
                                const key = `${r},${c}`;
                                const stone = viewStones[key];
                                const isLast = viewLastMove && viewLastMove.r === r && viewLastMove.c === c;
                                const isWinStone = viewWinningLine && viewWinningLine.includes(key);
                                const isCur1 = !spectateData && !viewWinner && cursor1.r === r && cursor1.c === c;
                                const isCur2 = !spectateData && !viewWinner && playMode === '2p' && cursor2.r === r && cursor2.c === c;

                                const isTopEdge = r === viewBounds.minR;
                                const isBottomEdge = r === viewBounds.maxR;
                                const isLeftEdge = c === viewBounds.minC;
                                const isRightEdge = c === viewBounds.maxC;

                                return (
                                    <div
                                        key={key}
                                        onClick={() => !spectateData && handleCellClick(r, c)}
                                        style={{
                                            width: `${cellSize}px`,
                                            height: `${cellSize}px`,
                                            position: 'relative',
                                            cursor: stone || !isMyTurn ? 'default' : 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}
                                    >
                                        {/* Board Grid Lines */}
                                        <div style={{ position: 'absolute', left: isLeftEdge ? '50%' : 0, right: isRightEdge ? '50%' : 0, top: '50%', height: '1.5px', background: '#78350f', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                                        <div style={{ position: 'absolute', top: isTopEdge ? '50%' : 0, bottom: isBottomEdge ? '50%' : 0, left: '50%', width: '1.5px', background: '#78350f', transform: 'translateX(-50%)', pointerEvents: 'none' }} />

                                        {/* 1P / 2P 키보드 커서 표시 */}
                                        {isCur1 && (
                                            <div style={{
                                                position: 'absolute',
                                                inset: '3px',
                                                borderRadius: '10px',
                                                border: playMode === '2p' ? '3px solid #2563eb' : '2.5px dashed #38bdf8',
                                                boxShadow: '0 0 10px rgba(37, 99, 235, 0.55)',
                                                pointerEvents: 'none',
                                                zIndex: 3
                                            }}>
                                                {playMode === '2p' && (
                                                    <span style={{ position: 'absolute', top: '-11px', left: '-2px', fontSize: '0.58rem', fontWeight: '900', background: '#2563eb', color: 'white', padding: '0 4px', borderRadius: '4px' }}>1P</span>
                                                )}
                                            </div>
                                        )}
                                        {isCur2 && (
                                            <div style={{
                                                position: 'absolute',
                                                inset: isCur1 ? '6px' : '3px',
                                                borderRadius: '10px',
                                                border: '3px solid #e11d48',
                                                boxShadow: '0 0 10px rgba(225, 29, 72, 0.55)',
                                                pointerEvents: 'none',
                                                zIndex: 4
                                            }}>
                                                <span style={{ position: 'absolute', bottom: '-11px', right: '-2px', fontSize: '0.58rem', fontWeight: '900', background: '#e11d48', color: 'white', padding: '0 4px', borderRadius: '4px' }}>2P</span>
                                            </div>
                                        )}

                                        {/* Stone Rendering */}
                                        {stone && (
                                            <div
                                                style={{
                                                    position: 'relative',
                                                    width: '34px',
                                                    height: '34px',
                                                    borderRadius: '50%',
                                                    zIndex: 2,
                                                    background: stone === 'black'
                                                        ? 'radial-gradient(circle at 35% 35%, #475569 0%, #0f172a 60%, #020617 100%)'
                                                        : 'radial-gradient(circle at 35% 35%, #ffffff 0%, #e2e8f0 70%, #94a3b8 100%)',
                                                    boxShadow: isWinStone
                                                        ? '0 0 16px 4px #fbbf24, 0 4px 8px rgba(0,0,0,0.5)'
                                                        : (stone === 'black' ? '0 3px 6px rgba(0,0,0,0.6)' : '0 3px 6px rgba(0,0,0,0.3)'),
                                                    border: isWinStone
                                                        ? '2.5px solid #f59e0b'
                                                        : (stone === 'white' ? '1px solid #cbd5e1' : 'none'),
                                                    animation: isWinStone ? 'winningStoneGlow 1.2s infinite' : 'none',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center'
                                                }}
                                            >
                                                {isLast && !isWinStone && (
                                                    <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: stone === 'black' ? '#ef4444' : '#dc2626' }} />
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>
            </TwoPlayerBoardLayout>

            {/* 조작 안내 바 */}
            <div style={{
                marginTop: '8px',
                padding: '7px 12px',
                borderRadius: '10px',
                background: '#f1f5f9',
                border: '1px solid #cbd5e1',
                fontSize: '0.78rem',
                fontWeight: '800',
                color: '#334155',
                textAlign: 'center'
            }}>
                {CONTROL_GUIDE[playMode]}
            </div>

            {/* Bottom Actions */}
            <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                <button
                    type="button"
                    onClick={reset}
                    className="glass-button"
                    style={{ flex: 1, padding: '10px', fontSize: '0.95rem', fontWeight: '800' }}
                >
                    {playMode === '2p' ? '🔄 새 판 시작하기 (1P vs 2P)' : '🔄 바둑판 초기화 / 다음 상대 매칭'}
                </button>
            </div>

            {/* Victory Celebration Banner */}
            <GameFinishBanner
                show={showWinBanner && Boolean(winner)}
                type={isPlayerWin ? 'win' : 'lose'}
                title={playMode === '2p'
                    ? `🎉 ${winner} 4목 승리!`
                    : (isPlayerWin ? '🎉 4목 승리! (+10점 획득)' : `아쉽습니다! ${winner} 승리!`)}
                subtitle={playMode === '2p'
                    ? `현재 스코어 — 1P(흑돌): ${localScore.p1}승 vs 2P(백돌): ${localScore.p2}승`
                    : (isPlayerWin
                        ? `총 ${Object.keys(stones).length}수 만에 승리하여 10점을 획득했습니다! (현재 ${winCount}승)`
                        : 'AI의 수읽기에 당했습니다! 다시 도전해보세요!')}
                scoreText={playMode === '2p' ? `${localScore.p1} : ${localScore.p2}` : (isPlayerWin ? '+10점' : '0점')}
                onRestart={reset}
                onClose={() => setShowWinBanner(false)}
                restartText="다음 대국 진행하기"
                closeText="바둑판 확인"
            />

            {/* Final 3 Tournament Standings Modal */}
            {tournamentResult && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
                    background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    zIndex: 9999, backdropFilter: 'blur(8px)', padding: '1rem'
                }}>
                    <div style={{
                        background: 'white', borderRadius: '24px', padding: '2rem', maxWidth: '420px', width: '100%',
                        textAlign: 'center', boxShadow: '0 20px 50px rgba(0,0,0,0.3)'
                    }}>
                        <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>👑</div>
                        <h2 style={{ fontSize: '1.8rem', fontWeight: '900', color: '#d97706', margin: '0 0 0.5rem' }}>
                            사목 토너먼트 최종 결과!
                        </h2>
                        <p style={{ color: '#64748b', fontSize: '0.92rem', marginBottom: '1.5rem' }}>
                            최종 생존 3인 및 순위가 집계되었습니다!
                        </p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '1.5rem' }}>
                            {(tournamentResult.final3 || tournamentResult.leaderboard || []).slice(0, 3).map((p, idx) => (
                                <div key={p.nickname || idx} style={{
                                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                    padding: '10px 16px', borderRadius: '12px',
                                    background: idx === 0 ? '#fef3c7' : idx === 1 ? '#f1f5f9' : '#ffedd5',
                                    border: idx === 0 ? '1.5px solid #fcd34d' : '1px solid #e2e8f0'
                                }}>
                                    <span style={{ fontWeight: '900', fontSize: '1rem' }}>
                                        {idx === 0 ? '👑 1위' : idx === 1 ? '🥈 2위' : '🥉 3위'} {p.nickname}
                                    </span>
                                    <span style={{ fontWeight: '900', color: '#d97706' }}>
                                        {p.score || 0}점
                                    </span>
                                </div>
                            ))}
                        </div>

                        <button
                            type="button"
                            onClick={() => setTournamentResult(null)}
                            style={{
                                width: '100%', padding: '12px', borderRadius: '14px', border: 'none',
                                background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                                color: 'white', fontWeight: '900', fontSize: '1rem', cursor: 'pointer'
                            }}
                        >
                            확인 완료
                        </button>
                    </div>
                </div>
            )}

            <style>{`
                @keyframes winningStoneGlow {
                    0% { transform: scale(1); box-shadow: 0 0 12px 3px #fbbf24; }
                    50% { transform: scale(1.1); box-shadow: 0 0 20px 6px #f59e0b; }
                    100% { transform: scale(1); box-shadow: 0 0 12px 3px #fbbf24; }
                }
                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.75; }
                }
                @keyframes blink {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.3; }
                }
            `}</style>
        </div>
    );
}

export const OmokGame = SamokGame;
export default SamokGame;
