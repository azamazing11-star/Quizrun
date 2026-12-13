import React, { useState, useEffect, useRef } from 'react';
import { playSound } from '../utils/audio';
import { parseGameKeyEvent, CONTROL_GUIDE } from '../utils/gameControls';
import GameFinishBanner from './GameFinishBanner';
import { TwoPlayerBoardLayout } from './DualKeypadVisual';

function emitMineStream({
    socket, pin, nickname, groupId = null,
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
            gameId: 'minesweeper',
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

const DIFFICULTIES = {
    easy: { label: '초급', rows: 9, cols: 9, mines: 10, gems: 3, desc: '9×9 · 지뢰 10' },
    normal: { label: '중급', rows: 11, cols: 11, mines: 20, gems: 5, desc: '11×11 · 지뢰 20' },
    hard: { label: '고급', rows: 12, cols: 14, mines: 32, gems: 7, desc: '12×14 · 지뢰 32' }
};

const NUM_COLORS = {
    1: '#2563eb', // 파랑
    2: '#16a34a', // 초록
    3: '#dc2626', // 빨강
    4: '#1e3a8a', // 남색
    5: '#991b1b', // 갈색
    6: '#0891b2', // 청록
    7: '#111827', // 검정
    8: '#475569'  // 회색
};

const DIRS_8 = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1]
];

function createEmptyBoard(rows, cols) {
    return Array.from({ length: rows * cols }, (_, idx) => ({
        idx,
        r: Math.floor(idx / cols),
        c: idx % cols,
        isMine: false,
        isGem: false,
        adj: 0,
        revealed: false,
        flagged: false,
        exploded: false,
        radarMarked: false,
        owner: null // 'p1' | 'p2' (2인용 모드)
    }));
}

function populateMines(baseCells, rows, cols, mineCount, gemCount, safeIdx, allowGems) {
    const cells = baseCells.map(cell => ({ ...cell }));
    const sr = Math.floor(safeIdx / cols);
    const sc = safeIdx % cols;

    // 첫 클릭 칸과 주변 8칸은 안전 구역으로 보장
    const forbidden = new Set([safeIdx]);
    for (const [dr, dc] of DIRS_8) {
        const nr = sr + dr, nc = sc + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            forbidden.add(nr * cols + nc);
        }
    }

    const candidates = [];
    for (let i = 0; i < rows * cols; i++) {
        if (!forbidden.has(i)) candidates.push(i);
    }
    // Fisher-Yates shuffle
    for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    const placedMines = Math.min(mineCount, candidates.length);
    for (let i = 0; i < placedMines; i++) {
        cells[candidates[i]].isMine = true;
    }

    // 인접 지뢰 개수 계산
    for (let i = 0; i < cells.length; i++) {
        if (cells[i].isMine) continue;
        let cnt = 0;
        for (const [dr, dc] of DIRS_8) {
            const nr = cells[i].r + dr, nc = cells[i].c + dc;
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && cells[nr * cols + nc].isMine) {
                cnt++;
            }
        }
        cells[i].adj = cnt;
    }

    // 모던 모드: 안전한 숫자 칸에 숨겨진 보너스 보석 배치
    if (allowGems && gemCount > 0) {
        const gemPool = cells.filter(c => !c.isMine && c.idx !== safeIdx && c.adj > 0).map(c => c.idx);
        for (let i = gemPool.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [gemPool[i], gemPool[j]] = [gemPool[j], gemPool[i]];
        }
        for (let i = 0; i < Math.min(gemCount, gemPool.length); i++) {
            cells[gemPool[i]].isGem = true;
        }
    }

    return cells;
}

export function MinesweeperGame({ socket, pin, nickname, groupId, baseScore = 0, onScoreUpdate }) {
    const [difficulty, setDifficulty] = useState('easy');
    const [gameStyle, setGameStyle] = useState('modern'); // 'modern'(콤보+아이템) | 'classic'(원조 정통) | '2p'(PC 2인용 점수 대결)
    const [cells, setCells] = useState(() => createEmptyBoard(DIFFICULTIES.easy.rows, DIFFICULTIES.easy.cols));
    const [generated, setGenerated] = useState(false);
    const [status, setStatus] = useState('playing'); // 'playing' | 'won' | 'lost'
    const [flagMode, setFlagMode] = useState(false);
    const [elapsedSec, setElapsedSec] = useState(0);

    // 모던 챌린지 요소 (콤보, 방어막, 레이더)
    const [shields, setShields] = useState(1);
    const [radars, setRadars] = useState(2);
    const [combo, setCombo] = useState(0);
    const [maxCombo, setMaxCombo] = useState(0);
    const [roundScore, setRoundScore] = useState(0);
    const [notice, setNotice] = useState(null);

    // PC 2인용 모드 상태
    const [isP1Turn, setIsP1Turn] = useState(true);
    const [p2Scores, setP2Scores] = useState({ p1: 0, p2: 0 });
    const [cursor1, setCursor1] = useState({ r: 4, c: 3 });
    const [cursor2, setCursor2] = useState({ r: 4, c: 5 });

    const initialBaseRef = useRef(baseScore);
    const lastOpenTimeRef = useRef(0);
    const cfg = DIFFICULTIES[difficulty];

    const stateRef = useRef({
        cells, generated, status, flagMode, difficulty, gameStyle,
        shields, radars, combo, roundScore, isP1Turn, p2Scores, cursor1, cursor2
    });
    stateRef.current = {
        cells, generated, status, flagMode, difficulty, gameStyle,
        shields, radars, combo, roundScore, isP1Turn, p2Scores, cursor1, cursor2
    };

    const showNotice = (msg, ms = 2200) => {
        setNotice(msg);
        setTimeout(() => setNotice(prev => (prev === msg ? null : prev)), ms);
    };

    const resetBoard = (nextDiff = difficulty, nextStyle = gameStyle) => {
        const nextCfg = DIFFICULTIES[nextDiff];
        setDifficulty(nextDiff);
        setGameStyle(nextStyle);
        setCells(createEmptyBoard(nextCfg.rows, nextCfg.cols));
        setGenerated(false);
        setStatus('playing');
        setFlagMode(false);
        setElapsedSec(0);
        setShields(nextStyle === 'modern' ? 1 : 0);
        setRadars(nextStyle === 'modern' ? 2 : 0);
        setCombo(0);
        setMaxCombo(0);
        setRoundScore(0);
        setIsP1Turn(true);
        setP2Scores({ p1: 0, p2: 0 });
        setCursor1({ r: Math.floor(nextCfg.rows / 2), c: Math.max(0, Math.floor(nextCfg.cols / 2) - 1) });
        setCursor2({ r: Math.floor(nextCfg.rows / 2), c: Math.min(nextCfg.cols - 1, Math.floor(nextCfg.cols / 2) + 1) });
        setNotice(null);
        lastOpenTimeRef.current = 0;

        emitMineStream({
            socket, pin, nickname, groupId,
            baseScore: initialBaseRef.current, roundScore: 0,
            isAlive: true, isFinished: false, updateRoomScore: false,
            gameData: { statusText: `💣 지뢰찾기 시작 (${nextCfg.label} ${nextCfg.desc})`, progressPct: 5, safeCount: 0 }
        });
    };

    useEffect(() => {
        resetBoard('easy', 'modern');
    }, []);

    // 타이머 (첫 클릭 이후 진행)
    useEffect(() => {
        if (!generated || status !== 'playing') return;
        const timer = setInterval(() => {
            setElapsedSec(s => s + 1);
        }, 1000);
        return () => clearInterval(timer);
    }, [generated, status]);

    // 0칸 연쇄 열기 (BFS Flood Fill)
    const revealFlood = (boardArr, startIdx, rows, cols, ownerTag = null) => {
        const queue = [startIdx];
        let newlyOpened = 0;
        let gemsFound = 0;

        while (queue.length > 0) {
            const curIdx = queue.shift();
            const cell = boardArr[curIdx];
            if (cell.revealed || cell.flagged || cell.isMine) continue;
            cell.revealed = true;
            if (ownerTag) cell.owner = ownerTag;
            newlyOpened++;
            if (cell.isGem) gemsFound++;

            if (cell.adj === 0) {
                for (const [dr, dc] of DIRS_8) {
                    const nr = cell.r + dr, nc = cell.c + dc;
                    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
                        const nIdx = nr * cols + nc;
                        if (!boardArr[nIdx].revealed && !boardArr[nIdx].flagged && !boardArr[nIdx].isMine) {
                            queue.push(nIdx);
                        }
                    }
                }
            }
        }
        return { newlyOpened, gemsFound };
    };

    // 깃발 토글
    const toggleFlag = (idx) => {
        const st = stateRef.current;
        if (st.status !== 'playing') return;
        const target = st.cells[idx];
        if (!target || target.revealed) return;
        const nextCells = st.cells.map((c, i) => (i === idx ? { ...c, flagged: !c.flagged } : c));
        setCells(nextCells);
        try { playSound('step'); } catch (e) {}
    };

    // 레이더 스캔 아이템 (안전한 칸 또는 지뢰 1곳 자동 탐지)
    const useRadar = () => {
        const st = stateRef.current;
        if (st.status !== 'playing' || st.radars <= 0) return;
        if (!st.generated) {
            showNotice('먼저 아무 칸이나 한 번 열어 탐색을 시작해 주세요!');
            return;
        }
        // 아직 깃발이 안 꽂힌 지뢰 1곳을 찾아 자동 깃발 표시 (이미 다 찾았으면 안전 칸 1곳 오픈)
        const hiddenMines = st.cells.filter(c => c.isMine && !c.flagged && !c.revealed);
        if (hiddenMines.length > 0) {
            const picked = hiddenMines[Math.floor(Math.random() * hiddenMines.length)];
            const nextCells = st.cells.map((c, i) =>
                i === picked.idx ? { ...c, flagged: true, radarMarked: true } : c
            );
            setCells(nextCells);
            setRadars(r => r - 1);
            try { playSound('correct'); } catch (e) {}
            showNotice(`📡 레이더 탐지 성공! (${picked.r + 1}행 ${picked.c + 1}열 지뢰에 🚩 자동 표시)`);
        } else {
            const hiddenSafe = st.cells.filter(c => !c.isMine && !c.revealed);
            if (hiddenSafe.length > 0) {
                const picked = hiddenSafe[Math.floor(Math.random() * hiddenSafe.length)];
                setRadars(r => r - 1);
                openCell(picked.idx, null, true);
                showNotice('📡 레이더가 안전한 구역을 자동으로 열었습니다!');
            }
        }
    };

    // 칸 열기 (좌클릭 / 터치 / 키보드) + Chording(숫자 빠른 열기)
    const openCell = (idx, sourcePlayer = null, forceOpen = false) => {
        const st = stateRef.current;
        if (st.status !== 'playing') return;
        const curCfg = DIFFICULTIES[st.difficulty];

        // 2인용 차례 검사
        if (st.gameStyle === '2p') {
            if (sourcePlayer === 1 && !st.isP1Turn) {
                showNotice('⏳ 지금은 2P(빨강) 차례입니다!', 1400);
                return;
            }
            if (sourcePlayer === 2 && st.isP1Turn) {
                showNotice('⏳ 지금은 1P(파랑) 차례입니다!', 1400);
                return;
            }
        }

        const r = Math.floor(idx / curCfg.cols);
        const c = idx % curCfg.cols;
        if (st.gameStyle === '2p') {
            if (st.isP1Turn) setCursor1({ r, c });
            else setCursor2({ r, c });
        } else {
            setCursor1({ r, c });
        }

        // 깃발 모드일 때는 깃발 토글
        if (st.flagMode && !forceOpen) {
            toggleFlag(idx);
            return;
        }

        let nextCells = st.cells.map(cell => ({ ...cell }));
        let isNowGenerated = st.generated;

        // 첫 클릭 시 지뢰 생성 (첫 클릭 주변 9칸 안전 보장)
        if (!isNowGenerated) {
            nextCells = populateMines(
                nextCells,
                curCfg.rows,
                curCfg.cols,
                curCfg.mines,
                curCfg.gems,
                idx,
                st.gameStyle !== 'classic'
            );
            isNowGenerated = true;
            setGenerated(true);
        }

        const clicked = nextCells[idx];
        if (clicked.flagged) return;

        // 이미 열린 숫자 칸 클릭 시 -> Chording (주변 깃발 수가 숫자와 같으면 나머지 주변 칸 일괄 오픈!)
        if (clicked.revealed) {
            if (clicked.adj <= 0) return;
            const neighbors = [];
            let flagCount = 0;
            for (const [dr, dc] of DIRS_8) {
                const nr = clicked.r + dr, nc = clicked.c + dc;
                if (nr >= 0 && nr < curCfg.rows && nc >= 0 && nc < curCfg.cols) {
                    const nb = nextCells[nr * curCfg.cols + nc];
                    if (nb.flagged) flagCount++;
                    else if (!nb.revealed) neighbors.push(nb.idx);
                }
            }
            if (flagCount === clicked.adj && neighbors.length > 0) {
                neighbors.forEach(nIdx => openCell(nIdx, sourcePlayer, true));
            }
            return;
        }

        const ownerTag = st.gameStyle === '2p' ? (st.isP1Turn ? 'p1' : 'p2') : null;

        // 지뢰를 밟았을 때!
        if (clicked.isMine) {
            // 1. 모던 모드 방어막 발동!
            if (st.gameStyle === 'modern' && st.shields > 0) {
                clicked.flagged = true;
                clicked.radarMarked = true;
                setCells(nextCells);
                setShields(s => s - 1);
                setCombo(0);
                try { playSound('wrong'); } catch (e) {}
                showNotice('🛡️ 방어막 발동! 지뢰 폭발을 막고 🚩 깃발로 봉인했습니다!', 2800);
                return;
            }

            // 2. 2인용 대결 모드에서는 지뢰 폭발 시 해당 플레이어 -25점 감점 + 지뢰 공개 + 턴 교대
            if (st.gameStyle === '2p') {
                clicked.revealed = true;
                clicked.exploded = true;
                clicked.owner = ownerTag;
                setCells(nextCells);
                setP2Scores(prev => ({
                    p1: ownerTag === 'p1' ? Math.max(0, prev.p1 - 25) : prev.p1,
                    p2: ownerTag === 'p2' ? Math.max(0, prev.p2 - 25) : prev.p2
                }));
                setIsP1Turn(!st.isP1Turn);
                try { playSound('wrong'); } catch (e) {}
                showNotice(`💥 ${ownerTag === 'p1' ? '1P(파랑)' : '2P(빨강)'} 지뢰 폭발! (-25점 · 차례 교대)`, 2200);
                return;
            }

            // 3. 클래식 / 방어막 소진 시 게임 오버 (모든 지뢰 공개)
            clicked.exploded = true;
            nextCells.forEach(cell => {
                if (cell.isMine) cell.revealed = true;
            });
            setCells(nextCells);
            setStatus('lost');
            setCombo(0);
            try { playSound('wrong'); } catch (e) {}
            const safeOpened = nextCells.filter(cell => !cell.isMine && cell.revealed).length;
            const totalSafe = curCfg.rows * curCfg.cols - curCfg.mines;
            emitMineStream({
                socket, pin, nickname, groupId,
                baseScore: initialBaseRef.current, roundScore: st.roundScore,
                isAlive: false, isFinished: true, onScoreUpdate,
                gameData: {
                    statusText: `💥 지뢰 폭발! (안전 구역 ${safeOpened}/${totalSafe}칸 확보)`,
                    progressPct: Math.round((safeOpened / totalSafe) * 100),
                    safeCount: safeOpened
                }
            });
            return;
        }

        // 안전 구역 오픈 (0칸이면 연쇄 Flood Fill)
        const { newlyOpened, gemsFound } = revealFlood(nextCells, idx, curCfg.rows, curCfg.cols, ownerTag);

        // 콤보 계산 (4.5초 이내 연속 오픈 시 콤보 누적)
        const now = Date.now();
        const nextCombo = (now - lastOpenTimeRef.current <= 4500 && lastOpenTimeRef.current > 0) ? st.combo + 1 : 1;
        lastOpenTimeRef.current = now;
        const multiplier = st.gameStyle === 'modern' ? Math.min(4, 1 + Math.floor(nextCombo / 3)) : 1;

        const basePts = newlyOpened * 5 + gemsFound * 30;
        const gainedPts = basePts * multiplier;

        const totalSafe = curCfg.rows * curCfg.cols - curCfg.mines;
        const safeOpened = nextCells.filter(cell => !cell.isMine && cell.revealed).length;
        const isWin = safeOpened >= totalSafe;

        if (isWin) {
            nextCells.forEach(cell => {
                if (cell.isMine) cell.flagged = true;
            });
        }

        setCells(nextCells);
        setCombo(nextCombo);
        setMaxCombo(prev => Math.max(prev, nextCombo));

        if (gemsFound > 0) {
            showNotice(`💎 숨겨진 보석 ${gemsFound}개 발견! (+${gemsFound * 30 * multiplier}점)`, 2000);
        } else if (st.gameStyle === 'modern' && nextCombo >= 3 && nextCombo % 3 === 0) {
            showNotice(`🔥 ${nextCombo} COMBO! 점수 ${multiplier}배 피버 적용!`, 1800);
        }

        if (st.gameStyle === '2p') {
            setP2Scores(prev => ({
                p1: ownerTag === 'p1' ? prev.p1 + gainedPts : prev.p1,
                p2: ownerTag === 'p2' ? prev.p2 + gainedPts : prev.p2
            }));
            if (isWin) {
                setStatus('won');
                try { playSound('fanfare'); } catch (e) {}
            } else {
                setIsP1Turn(!st.isP1Turn);
                try { playSound(gemsFound > 0 ? 'correct' : 'step'); } catch (e) {}
            }
            return;
        }

        const clearBonus = isWin ? (st.difficulty === 'hard' ? 150 : st.difficulty === 'normal' ? 100 : 60) : 0;
        const nextRoundScore = st.roundScore + gainedPts + clearBonus;
        setRoundScore(nextRoundScore);

        if (isWin) {
            setStatus('won');
            try { playSound('fanfare'); } catch (e) {}
        } else {
            try { playSound(gemsFound > 0 ? 'correct' : 'step'); } catch (e) {}
        }

        emitMineStream({
            socket, pin, nickname, groupId,
            baseScore: initialBaseRef.current, roundScore: nextRoundScore,
            isAlive: true, isFinished: isWin, onScoreUpdate,
            gameData: {
                statusText: isWin
                    ? `🎉 지뢰찾기 완벽 클리어! (${safeOpened}/${totalSafe}칸 · ${elapsedSec}초)`
                    : `💣 탐색 중 ${safeOpened}/${totalSafe}칸 (${nextCombo >= 3 ? `${nextCombo}콤보!` : `+${nextRoundScore}점`})`,
                progressPct: Math.min(100, Math.round((safeOpened / totalSafe) * 100)),
                safeCount: safeOpened
            }
        });
    };

    const openCellRef = useRef(openCell);
    openCellRef.current = openCell;
    const toggleFlagRef = useRef(toggleFlag);
    toggleFlagRef.current = toggleFlag;

    // 1인용 / PC 2인용 표준 키보드 조작 리스너 (+ 1인용 F키 깃발)
    useEffect(() => {
        const onKeyDown = (e) => {
            const st = stateRef.current;
            const curCfg = DIFFICULTIES[st.difficulty];
            const mode = st.gameStyle === '2p' ? '2p' : '1p';

            // 1인용 모드에서 F키로 현재 커서 칸에 깃발 꽂기
            if (mode === '1p' && e.code === 'KeyF') {
                e.preventDefault();
                toggleFlagRef.current(st.cursor1.r * curCfg.cols + st.cursor1.c);
                return;
            }

            const act = parseGameKeyEvent(e, mode);
            if (!act) return;
            e.preventDefault();

            if (act.type === 'move') {
                if (act.player === 1) {
                    setCursor1(p => ({
                        r: Math.max(0, Math.min(curCfg.rows - 1, p.r + act.dr)),
                        c: Math.max(0, Math.min(curCfg.cols - 1, p.c + act.dc))
                    }));
                } else {
                    setCursor2(p => ({
                        r: Math.max(0, Math.min(curCfg.rows - 1, p.r + act.dr)),
                        c: Math.max(0, Math.min(curCfg.cols - 1, p.c + act.dc))
                    }));
                }
            } else if (act.type === 'action') {
                const cur = act.player === 1 ? st.cursor1 : st.cursor2;
                openCellRef.current(cur.r * curCfg.cols + cur.c, act.player);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const flaggedCount = cells.filter(c => c.flagged).length;
    const remainingMines = Math.max(0, cfg.mines - flaggedCount);
    const totalSafe = cfg.rows * cfg.cols - cfg.mines;
    const safeOpened = cells.filter(c => !c.isMine && c.revealed).length;

    const p2WinnerText = p2Scores.p1 > p2Scores.p2
        ? `🏆 1P(파랑) 승리! (${p2Scores.p1}점 vs ${p2Scores.p2}점)`
        : p2Scores.p2 > p2Scores.p1
            ? `🏆 2P(빨강) 승리! (${p2Scores.p2}점 vs ${p2Scores.p1}점)`
            : `🤝 무승부! (${p2Scores.p1}점 동점)`;

    const cellPx = difficulty === 'hard' ? 32 : difficulty === 'normal' ? 36 : 42;

    return (
        <div style={{ padding: '0.25rem', userSelect: 'none' }}>
            {/* 상단 컨트롤 & 네온 계기판 */}
            <div style={{
                background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                borderRadius: '16px',
                padding: '10px 14px',
                marginBottom: '8px',
                color: 'white',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                boxShadow: '0 6px 18px rgba(15,23,42,0.28)'
            }}>
                {/* 모드 & 난이도 선택 */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                        {[
                            { id: 'modern', label: '⚡ 모던 챌린지', color: '#0284c7', border: '#38bdf8' },
                            { id: 'classic', label: '🏛️ 클래식 정통', color: '#475569', border: '#94a3b8' },
                            { id: '2p', label: '👥 PC 2인용', color: '#db2777', border: '#f472b6' }
                        ].map(m => (
                            <button
                                key={m.id}
                                type="button"
                                onClick={() => resetBoard(difficulty, m.id)}
                                style={{
                                    padding: '4px 10px',
                                    borderRadius: '8px',
                                    border: gameStyle === m.id ? `2px solid ${m.border}` : '1px solid #475569',
                                    background: gameStyle === m.id ? m.color : '#1e293b',
                                    color: 'white',
                                    fontSize: '0.78rem',
                                    fontWeight: '900',
                                    cursor: 'pointer'
                                }}
                            >
                                {m.label}
                            </button>
                        ))}
                    </div>

                    <div style={{ display: 'flex', gap: '4px' }}>
                        {Object.entries(DIFFICULTIES).map(([k, v]) => (
                            <button
                                key={k}
                                type="button"
                                onClick={() => resetBoard(k, gameStyle)}
                                style={{
                                    padding: '3px 8px',
                                    borderRadius: '7px',
                                    border: difficulty === k ? '1.5px solid #fbbf24' : '1px solid #475569',
                                    background: difficulty === k ? '#d97706' : '#334155',
                                    color: 'white',
                                    fontSize: '0.74rem',
                                    fontWeight: '900',
                                    cursor: 'pointer'
                                }}
                            >
                                {v.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* 상태 계기판 (남은 지뢰 / 타이머 / 점수 / 아이템) */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '6px',
                    paddingTop: '6px',
                    borderTop: '1px solid rgba(255,255,255,0.12)'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '0.84rem', fontWeight: '900' }}>
                        <span style={{ background: '#020617', color: '#f87171', padding: '3px 9px', borderRadius: '8px', fontFamily: 'monospace', fontSize: '0.92rem' }}>
                            💣 {String(remainingMines).padStart(2, '0')}
                        </span>
                        <span style={{ background: '#020617', color: '#38bdf8', padding: '3px 9px', borderRadius: '8px', fontFamily: 'monospace', fontSize: '0.92rem' }}>
                            ⏱️ {String(elapsedSec).padStart(3, '0')}s
                        </span>
                        {gameStyle === '2p' ? (
                            <>
                                <span style={{ background: isP1Turn ? '#2563eb' : '#1e3a8a', padding: '3px 9px', borderRadius: '8px', border: isP1Turn ? '1.5px solid #93c5fd' : 'none' }}>
                                    1P {p2Scores.p1}점
                                </span>
                                <span style={{ background: !isP1Turn ? '#e11d48' : '#881337', padding: '3px 9px', borderRadius: '8px', border: !isP1Turn ? '1.5px solid #fda4af' : 'none' }}>
                                    2P {p2Scores.p2}점
                                </span>
                            </>
                        ) : (
                            <span style={{ color: '#fbbf24' }}>
                                🏆 {roundScore}점 {combo >= 3 && gameStyle === 'modern' ? `🔥${combo}콤보` : ''}
                            </span>
                        )}
                    </div>

                    {/* 전술 도구 버튼 (깃발 토글 / 방어막 / 레이더 / 스마일 리셋) */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            onClick={() => setFlagMode(f => !f)}
                            style={{
                                padding: '4px 10px',
                                borderRadius: '8px',
                                border: flagMode ? '2px solid #f87171' : '1px solid #475569',
                                background: flagMode ? '#dc2626' : '#334155',
                                color: 'white',
                                fontSize: '0.78rem',
                                fontWeight: '900',
                                cursor: 'pointer'
                            }}
                        >
                            {flagMode ? '🚩 깃발 모드 ON' : '⛏️ 열기 모드'}
                        </button>

                        {gameStyle === 'modern' && (
                            <>
                                <span
                                    title="지뢰를 밟아도 1회 폭발을 막고 자동으로 깃발을 꽂아줍니다"
                                    style={{
                                        padding: '4px 9px',
                                        borderRadius: '8px',
                                        background: shields > 0 ? 'rgba(16, 185, 129, 0.22)' : 'rgba(100,116,139,0.2)',
                                        border: shields > 0 ? '1px solid #34d399' : '1px solid #475569',
                                        color: shields > 0 ? '#6ee7b7' : '#94a3b8',
                                        fontSize: '0.76rem',
                                        fontWeight: '900'
                                    }}
                                >
                                    🛡️ 방어막 {shields}
                                </span>
                                <button
                                    type="button"
                                    onClick={useRadar}
                                    disabled={radars <= 0 || status !== 'playing'}
                                    style={{
                                        padding: '4px 9px',
                                        borderRadius: '8px',
                                        border: radars > 0 ? '1px solid #38bdf8' : '1px solid #475569',
                                        background: radars > 0 ? '#0369a1' : '#1e293b',
                                        color: radars > 0 ? 'white' : '#64748b',
                                        fontSize: '0.76rem',
                                        fontWeight: '900',
                                        cursor: radars > 0 ? 'pointer' : 'not-allowed'
                                    }}
                                >
                                    📡 레이더 {radars}
                                </button>
                            </>
                        )}

                        <button
                            type="button"
                            onClick={() => resetBoard(difficulty, gameStyle)}
                            title="새 게임"
                            style={{
                                padding: '4px 9px',
                                borderRadius: '8px',
                                border: '1px solid #64748b',
                                background: '#334155',
                                color: 'white',
                                fontSize: '0.88rem',
                                cursor: 'pointer'
                            }}
                        >
                            {status === 'won' ? '😎' : status === 'lost' ? '😵' : '🙂'}
                        </button>
                    </div>
                </div>
            </div>

            {/* 알림 배너 */}
            {notice && (
                <div style={{
                    marginBottom: '6px',
                    padding: '6px 12px',
                    borderRadius: '10px',
                    background: '#eff6ff',
                    border: '1px solid #93c5fd',
                    color: '#1e40af',
                    fontSize: '0.8rem',
                    fontWeight: '900',
                    textAlign: 'center'
                }}>
                    {notice}
                </div>
            )}

            {/* 지뢰찾기 보드 (2인용 시 좌우 1P/2P 방향키 시각화) */}
            <TwoPlayerBoardLayout
                showKeypads={gameStyle === '2p'}
                p1Active={status === 'playing' && isP1Turn}
                p2Active={status === 'playing' && !isP1Turn}
                p1Label="1P (파랑)"
                p2Label="2P (빨강)"
                actionText="열기"
                onP1Move={(dr, dc) => setCursor1(p => ({ r: Math.max(0, Math.min(cfg.rows - 1, p.r + dr)), c: Math.max(0, Math.min(cfg.cols - 1, p.c + dc)) }))}
                onP1Action={() => openCell(cursor1.r * cfg.cols + cursor1.c, 1)}
                onP2Move={(dr, dc) => setCursor2(p => ({ r: Math.max(0, Math.min(cfg.rows - 1, p.r + dr)), c: Math.max(0, Math.min(cfg.cols - 1, p.c + dc)) }))}
                onP2Action={() => openCell(cursor2.r * cfg.cols + cursor2.c, 2)}
            >
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                overflowX: 'auto',
                padding: '10px',
                background: '#e2e8f0',
                borderRadius: '16px',
                border: '3px solid #94a3b8',
                boxShadow: 'inset 0 2px 10px rgba(15,23,42,0.12)'
            }}>
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${cfg.cols}, ${cellPx}px)`,
                    gap: '3px'
                }}>
                    {cells.map((cell) => {
                        const isCur1 = status === 'playing' && cursor1.r === cell.r && cursor1.c === cell.c;
                        const isCur2 = status === 'playing' && gameStyle === '2p' && cursor2.r === cell.r && cursor2.c === cell.c;

                        let bg = '#cbd5e1';
                        if (cell.revealed) {
                            if (cell.exploded) bg = '#ef4444';
                            else if (cell.isMine) bg = '#fee2e2';
                            else if (cell.owner === 'p1') bg = '#dbeafe';
                            else if (cell.owner === 'p2') bg = '#ffe4e6';
                            else bg = '#f8fafc';
                        } else if (cell.radarMarked) {
                            bg = '#fef08a';
                        }

                        return (
                            <div
                                key={cell.idx}
                                onClick={() => openCell(cell.idx)}
                                onContextMenu={(e) => {
                                    e.preventDefault();
                                    toggleFlag(cell.idx);
                                }}
                                style={{
                                    position: 'relative',
                                    width: `${cellPx}px`,
                                    height: `${cellPx}px`,
                                    background: bg,
                                    borderRadius: '6px',
                                    border: isCur1
                                        ? '2.5px solid #2563eb'
                                        : isCur2
                                            ? '2.5px solid #e11d48'
                                            : cell.revealed
                                                ? '1px solid #cbd5e1'
                                                : '2px solid #94a3b8',
                                    boxShadow: cell.revealed
                                        ? 'none'
                                        : 'inset 2px 2px 0 rgba(255,255,255,0.75), inset -2px -2px 0 rgba(71,85,105,0.35)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: cellPx <= 32 ? '0.95rem' : '1.15rem',
                                    fontWeight: '900',
                                    color: NUM_COLORS[cell.adj] || '#0f172a',
                                    cursor: status === 'playing' ? 'pointer' : 'default',
                                    transition: 'background 0.12s ease'
                                }}
                            >
                                {isCur1 && gameStyle === '2p' && (
                                    <span style={{ position: 'absolute', top: '-7px', left: '-2px', fontSize: '0.52rem', fontWeight: '900', background: '#2563eb', color: 'white', padding: '0 3px', borderRadius: '3px', zIndex: 3 }}>1P</span>
                                )}
                                {isCur2 && (
                                    <span style={{ position: 'absolute', bottom: '-7px', right: '-2px', fontSize: '0.52rem', fontWeight: '900', background: '#e11d48', color: 'white', padding: '0 3px', borderRadius: '3px', zIndex: 3 }}>2P</span>
                                )}
                                {cell.revealed ? (
                                    cell.isMine ? (
                                        '💣'
                                    ) : (
                                        <>
                                            {cell.adj > 0 ? cell.adj : ''}
                                            {cell.isGem && (
                                                <span style={{ position: 'absolute', top: '1px', right: '1px', fontSize: '0.55rem' }}>💎</span>
                                            )}
                                        </>
                                    )
                                ) : cell.flagged ? (
                                    '🚩'
                                ) : (
                                    ''
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
            </TwoPlayerBoardLayout>

            {/* 조작 안내 바 */}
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
                {gameStyle === '2p'
                    ? CONTROL_GUIDE['2p']
                    : '🖱️ 좌클릭: 열기(숫자 클릭 시 주변 빠른 열기) · 우클릭/F키: 🚩깃발 · ⌨️ 방향키+Space'}
            </div>

            <GameFinishBanner
                show={status === 'won' || status === 'lost'}
                type={status === 'won' ? 'win' : 'lose'}
                title={gameStyle === '2p'
                    ? p2WinnerText
                    : (status === 'won' ? '🎉 지뢰찾기 완벽 클리어!' : '💥 지뢰 폭발!')}
                subtitle={gameStyle === '2p'
                    ? `모든 안전 구역(${totalSafe}칸) 탐색 완료! 소요 시간 ${elapsedSec}초`
                    : (status === 'won'
                        ? `${cfg.label}(${cfg.desc}) 클리어! 소요 시간 ${elapsedSec}초 · 최고 ${maxCombo}콤보`
                        : `안전 구역 ${safeOpened}/${totalSafe}칸 확보 후 지뢰를 밟았습니다.`)}
                scoreText={gameStyle === '2p' ? `${p2Scores.p1} : ${p2Scores.p2}` : `+${roundScore}점`}
                onRestart={() => resetBoard(difficulty, gameStyle)}
                restartText={status === 'won' ? '새 게임 시작' : '다시 도전하기'}
            />
        </div>
    );
}

export default MinesweeperGame;
