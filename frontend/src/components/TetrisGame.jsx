import React, { useState, useEffect, useRef, useCallback } from 'react';
import { RotateCcw, Volume2, VolumeX, Skull } from 'lucide-react';
import { playSound } from '../utils/audio';

const COLS = 10;
const ROWS = 20;

// 1988 Sega Tetris (System 16) Palette & Pieces
const TETROMINOES = {
    I: {
        shape: [
            [0, 0, 0, 0],
            [1, 1, 1, 1],
            [0, 0, 0, 0],
            [0, 0, 0, 0]
        ],
        color: '#ef4444', // Sega Vibrant Red
        name: 'I'
    },
    O: {
        shape: [
            [1, 1],
            [1, 1]
        ],
        color: '#2563eb', // Sega Deep Blue
        name: 'O'
    },
    T: {
        shape: [
            [0, 1, 0],
            [1, 1, 1],
            [0, 0, 0]
        ],
        color: '#10b981', // Sega Emerald Green
        name: 'T'
    },
    S: {
        shape: [
            [0, 1, 1],
            [1, 1, 0],
            [0, 0, 0]
        ],
        color: '#d946ef', // Sega Magenta Pink
        name: 'S'
    },
    Z: {
        shape: [
            [1, 1, 0],
            [0, 1, 1],
            [0, 0, 0]
        ],
        color: '#84cc16', // Sega Lime Green
        name: 'Z'
    },
    J: {
        shape: [
            [1, 0, 0],
            [1, 1, 1],
            [0, 0, 0]
        ],
        color: '#06b6d4', // Sega Sky Blue / Cyan
        name: 'J'
    },
    L: {
        shape: [
            [0, 0, 1],
            [1, 1, 1],
            [0, 0, 0]
        ],
        color: '#f97316', // Sega Vivid Orange
        name: 'L'
    }
};

const SHAPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

// Upgraded snappier escalating gravity speed per Round (ms per drop)
const FALL_SPEEDS = [
    520, // Round 1
    430, // Round 2
    350, // Round 3
    280, // Round 4
    220, // Round 5
    175, // Round 6
    135, // Round 7
    105, // Round 8
    82,  // Round 9
    65,  // Round 10
    52,  // Round 11
    42   // Round 12+ (Arcade Extreme Speed)
];

const MISSION_TEMPLATES = [
    { id: 'clear_1', label: '1줄 지우기!', kind: 'lines', target: 1, duration: 14, bonus: 400, penalty: 1 },
    { id: 'clear_2', label: '2줄 지우기!', kind: 'lines', target: 2, duration: 18, bonus: 750, penalty: 1 },
    { id: 'double_clear', label: '2줄 동시(더블) 클리어!', kind: 'simultaneous', target: 2, duration: 20, bonus: 1100, penalty: 2 },
    { id: 'hard_drop_4', label: '즉시 하강(DROP) 4회!', kind: 'harddrop', target: 4, duration: 12, bonus: 500, penalty: 1 }
];

const HAZARD_EVENTS = [
    { id: 'speed', label: '⚡ HYPER SPEED (2배속!)', color: '#ef4444', duration: 7 },
    { id: 'blind', label: '🌫️ BLIND NEXT (다음 블록 숨김!)', color: '#8b5cf6', duration: 7 },
    { id: 'reverse', label: '🔄 REVERSE (좌우 조작 반전!)', color: '#f59e0b', duration: 7 }
];

function getCellColor(cell) {
    if (!cell) return null;
    return typeof cell === 'string' ? cell : (cell.color || '#64748b');
}

function getCellType(cell) {
    if (!cell || typeof cell === 'string') return 'normal';
    return cell.type || 'normal';
}

function createEmptyGrid() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function createGarbageRow(roundNum = 1) {
    const gapCol = Math.floor(Math.random() * COLS);
    // From Round 3+, 45% chance a garbage row includes 1 Ice block (takes 2 clears)
    const iceCol = (roundNum >= 3 && Math.random() < 0.45)
        ? ((gapCol + 1 + Math.floor(Math.random() * (COLS - 1))) % COLS)
        : -1;
    return Array.from({ length: COLS }, (_, c) => {
        if (c === gapCol) return null;
        if (c === iceCol) return { color: '#38bdf8', type: 'ice' };
        return { color: '#64748b', type: 'garbage' };
    });
}

function getRandomPiece(curRound = 1) {
    const key = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    const proto = TETROMINOES[key];
    const shape = proto.shape.map(r => [...r]);

    // Determine optional special cell on this piece (Bomb or Ice)
    let specialCell = null; // { r, c, type: 'bomb' | 'ice' }
    const filledCoords = [];
    for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
            if (shape[r][c]) filledCoords.push({ r, c });
        }
    }
    if (filledCoords.length > 0) {
        const roll = Math.random();
        if (roll < 0.13) {
            const pick = filledCoords[Math.floor(Math.random() * filledCoords.length)];
            specialCell = { r: pick.r, c: pick.c, type: 'bomb' };
        } else if (curRound >= 2 && roll < 0.27) {
            const pick = filledCoords[Math.floor(Math.random() * filledCoords.length)];
            specialCell = { r: pick.r, c: pick.c, type: 'ice' };
        }
    }

    return {
        key,
        shape,
        color: proto.color,
        specialCell,
        x: Math.floor((COLS - proto.shape[0].length) / 2),
        y: 0
    };
}

function rotateSpecialCellCW(specialCell, rowsLen) {
    if (!specialCell) return null;
    // Matrix 90 deg CW: (r, c) -> (c, rowsLen - 1 - r)
    return {
        r: specialCell.c,
        c: rowsLen - 1 - specialCell.r,
        type: specialCell.type
    };
}

function pickRandomMission(curRound = 1) {
    const pool = curRound <= 1
        ? MISSION_TEMPLATES.filter(m => m.id !== 'double_clear')
        : MISSION_TEMPLATES;
    const tpl = pool[Math.floor(Math.random() * pool.length)];
    return {
        ...tpl,
        progress: 0,
        timeLeft: tpl.duration
    };
}

export default function TetrisGame({
    socket,
    pin,
    isHost = false,
    nickname = '호스트',
    groupId = null,
    baseScore = 0
}) {
    const [grid, setGrid] = useState(createEmptyGrid);
    const [currentPiece, setCurrentPiece] = useState(null);
    const [nextPiece, setNextPiece] = useState(() => getRandomPiece(1));
    const [score, setScore] = useState(0);
    const [highScore, setHighScore] = useState(() => {
        try {
            return parseInt(localStorage.getItem('sega_tetris_hiscore') || '10000', 10);
        } catch (e) {
            return 10000;
        }
    });
    const [round, setRound] = useState(1);
    const [lines, setLines] = useState(0);
    const [linesInRound, setLinesInRound] = useState(0);
    const [isGameOver, setIsGameOver] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    const [isPracticeMode, setIsPracticeMode] = useState(false);
    const [clearingRows, setClearingRows] = useState([]);
    const [roundUpNotice, setRoundUpNotice] = useState(null);
    const [tetrisFlash, setTetrisFlash] = useState(false);
    const [actionBanner, setActionBanner] = useState(null); // { text, bg }
    const [isMuted, setIsMuted] = useState(false);

    // Upgraded difficulty states
    const [activeMission, setActiveMission] = useState(null); // { id, label, kind, target, progress, timeLeft, duration, bonus, penalty }
    const [activeHazard, setActiveHazard] = useState(null);   // { id, label, color, timeLeft }
    const [garbageCountdown, setGarbageCountdown] = useState(14);

    // Audio elements
    const bgmRef = useRef(null);
    const gameOverAudioRef = useRef(null);

    // Official round score locking
    const officialBaseScoreRef = useRef(typeof baseScore === 'number' ? baseScore : 0);
    const hasOfficiallyFinishedRef = useRef(false);
    const officialLockedTotalScoreRef = useRef(null);

    useEffect(() => {
        if (!hasOfficiallyFinishedRef.current) {
            officialBaseScoreRef.current = typeof baseScore === 'number' ? baseScore : 0;
        }
    }, [baseScore]);

    const gridRef = useRef(grid);
    gridRef.current = grid;
    const currentPieceRef = useRef(currentPiece);
    currentPieceRef.current = currentPiece;
    const nextPieceRef = useRef(nextPiece);
    nextPieceRef.current = nextPiece;
    const isGameOverRef = useRef(isGameOver);
    isGameOverRef.current = isGameOver;
    const isPausedRef = useRef(isPaused);
    isPausedRef.current = isPaused;
    const isPracticeRef = useRef(isPracticeMode);
    isPracticeRef.current = isPracticeMode;
    const roundRef = useRef(round);
    roundRef.current = round;
    const linesRef = useRef(lines);
    linesRef.current = lines;
    const scoreRef = useRef(score);
    scoreRef.current = score;
    const activeMissionRef = useRef(activeMission);
    activeMissionRef.current = activeMission;
    const activeHazardRef = useRef(activeHazard);
    activeHazardRef.current = activeHazard;

    // Lock delay tracking
    const lockTimerRef = useRef(null);
    const lockResetsRef = useRef(0);
    const missionCooldownRef = useRef(6);
    const hazardCooldownRef = useRef(20);
    const bannerTimerRef = useRef(null);

    const flashActionBanner = useCallback((text, bg = 'linear-gradient(90deg, #0ea5e9, #6366f1)', duration = 1600) => {
        setActionBanner({ text, bg });
        if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = setTimeout(() => {
            setActionBanner(null);
        }, duration);
    }, []);

    // Initialize Sega BGM and Game Over audio
    useEffect(() => {
        const bgm = new Audio('/audio/sega_tetris.mp3');
        bgm.loop = true;
        bgm.volume = isMuted ? 0 : 0.28;
        bgmRef.current = bgm;

        const goAudio = new Audio('/audio/sega_gameover.mp3');
        goAudio.volume = isMuted ? 0 : 0.5;
        gameOverAudioRef.current = goAudio;

        const playPromise = bgm.play();
        if (playPromise !== undefined) {
            playPromise.catch(() => {
                const resumeBgm = () => {
                    if (bgmRef.current && !isGameOverRef.current) {
                        bgmRef.current.play().catch(() => {});
                    }
                    window.removeEventListener('pointerdown', resumeBgm);
                    window.removeEventListener('keydown', resumeBgm);
                };
                window.addEventListener('pointerdown', resumeBgm, { once: true });
                window.addEventListener('keydown', resumeBgm, { once: true });
            });
        }

        return () => {
            if (bgmRef.current) {
                bgmRef.current.pause();
                bgmRef.current = null;
            }
            if (gameOverAudioRef.current) {
                gameOverAudioRef.current.pause();
                gameOverAudioRef.current = null;
            }
            if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
        };
    }, []);

    // Handle mute toggle
    useEffect(() => {
        if (bgmRef.current) {
            bgmRef.current.volume = isMuted ? 0 : 0.28;
        }
        if (gameOverAudioRef.current) {
            gameOverAudioRef.current.volume = isMuted ? 0 : 0.5;
        }
    }, [isMuted]);

    // Stream participant game progress to Host & Spectator
    const notifyPlayerStream = useCallback((curGrid, curPiece, curScore, curLines, curRound, gameOver, forcePractice = false) => {
        if (!socket || !pin) return;
        const inPractice = forcePractice || isPracticeRef.current || hasOfficiallyFinishedRef.current;

        // Render combined 10x20 grid (200 CSS color strings for Spectator compatibility)
        const flatCombined = Array(ROWS * COLS).fill(null);
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (curGrid[r][c]) {
                    flatCombined[r * COLS + c] = getCellColor(curGrid[r][c]);
                }
            }
        }
        if (curPiece) {
            const { shape, color, x, y, specialCell } = curPiece;
            for (let r = 0; r < shape.length; r++) {
                for (let c = 0; c < shape[r].length; c++) {
                    if (shape[r][c]) {
                        const boardR = y + r;
                        const boardC = x + c;
                        if (boardR >= 0 && boardR < ROWS && boardC >= 0 && boardC < COLS) {
                            const isSpec = specialCell && specialCell.r === r && specialCell.c === c;
                            flatCombined[boardR * COLS + boardC] = isSpec
                                ? (specialCell.type === 'bomb' ? '#facc15' : '#38bdf8')
                                : color;
                        }
                    }
                }
            }
        }

        const gamePayload = {
            grid: flatCombined,
            score: curScore,
            lines: curLines,
            round: curRound,
            isGameOver: gameOver,
            isPractice: inPractice
        };

        if (inPractice) {
            const lockedScore = officialLockedTotalScoreRef.current !== null
                ? officialLockedTotalScoreRef.current
                : (officialBaseScoreRef.current + curScore);

            socket.emit('room:message', {
                pin,
                event: 'game:player_stream',
                payload: {
                    nickname,
                    groupId,
                    gameId: 'tetris',
                    score: lockedScore,
                    roundScore: curScore,
                    baseScore: officialBaseScoreRef.current,
                    isPractice: true,
                    isAlive: !gameOver,
                    isFinished: gameOver,
                    gameData: gamePayload
                }
            });
        } else {
            const totalScore = officialBaseScoreRef.current + curScore;
            if (gameOver) {
                hasOfficiallyFinishedRef.current = true;
                officialLockedTotalScoreRef.current = totalScore;
            }

            socket.emit('room:message', {
                pin,
                event: 'game:player_stream',
                payload: {
                    nickname,
                    groupId,
                    gameId: 'tetris',
                    score: totalScore,
                    roundScore: curScore,
                    baseScore: officialBaseScoreRef.current,
                    isPractice: false,
                    isAlive: !gameOver,
                    isFinished: gameOver,
                    gameData: gamePayload
                }
            });
        }
    }, [socket, pin, nickname, groupId]);

    const triggerGameOver = useCallback((finalGrid) => {
        setIsGameOver(true);
        isGameOverRef.current = true;
        if (lockTimerRef.current) {
            clearTimeout(lockTimerRef.current);
            lockTimerRef.current = null;
        }
        if (bgmRef.current) bgmRef.current.pause();
        if (gameOverAudioRef.current && !isMuted) {
            gameOverAudioRef.current.currentTime = 0;
            gameOverAudioRef.current.play().catch(() => {});
        }
        if (!isPracticeRef.current && !hasOfficiallyFinishedRef.current) {
            hasOfficiallyFinishedRef.current = true;
            officialLockedTotalScoreRef.current = officialBaseScoreRef.current + scoreRef.current;
        }
        notifyPlayerStream(finalGrid || gridRef.current, null, scoreRef.current, linesRef.current, roundRef.current, true);
    }, [notifyPlayerStream, isMuted]);

    // Check collision
    const checkCollision = (piece, testGrid, offsetX = 0, offsetY = 0) => {
        if (!piece) return true;
        const { shape, x, y } = piece;
        for (let r = 0; r < shape.length; r++) {
            for (let c = 0; c < shape[r].length; c++) {
                if (shape[r][c]) {
                    const newX = x + c + offsetX;
                    const newY = y + r + offsetY;
                    if (newX < 0 || newX >= COLS || newY >= ROWS) {
                        return true;
                    }
                    if (newY >= 0 && testGrid[newY][newX]) {
                        return true;
                    }
                }
            }
        }
        return false;
    };

    // Push garbage lines from bottom (used by Rising Timer, Mission Fail, and Multiplayer Attack)
    const addGarbageLines = useCallback((count = 1, bannerText = null) => {
        if (isGameOverRef.current || count <= 0) return;
        const curGrid = gridRef.current;
        // Check if top rows have blocks that will be pushed off the ceiling
        let toppedOut = false;
        for (let r = 0; r < Math.min(count, ROWS); r++) {
            if (curGrid[r].some(cell => cell !== null)) {
                toppedOut = true;
                break;
            }
        }
        const garbageRows = Array.from({ length: count }, () => createGarbageRow(roundRef.current));
        const shifted = [...curGrid.slice(count), ...garbageRows];
        setGrid(shifted);
        gridRef.current = shifted;

        // Nudge active piece upward if it now collides with the raised board
        if (currentPieceRef.current && checkCollision(currentPieceRef.current, shifted, 0, 0)) {
            let lifted = { ...currentPieceRef.current };
            while (lifted.y > 0 && checkCollision(lifted, shifted, 0, 0)) {
                lifted = { ...lifted, y: lifted.y - 1 };
            }
            if (checkCollision(lifted, shifted, 0, 0)) {
                toppedOut = true;
            } else {
                setCurrentPiece(lifted);
                currentPieceRef.current = lifted;
            }
        }

        playSound('wrong');
        if (bannerText) {
            flashActionBanner(bannerText, 'linear-gradient(90deg, #dc2626, #991b1b)', 1700);
        }

        if (toppedOut) {
            triggerGameOver(shifted);
        } else {
            notifyPlayerStream(shifted, currentPieceRef.current, scoreRef.current, linesRef.current, roundRef.current, false);
        }
    }, [flashActionBanner, triggerGameOver, notifyPlayerStream]);

    // Remove 1 bottom garbage row as a mission success reward
    const removeBottomGarbageRow = useCallback(() => {
        const curGrid = gridRef.current;
        for (let r = ROWS - 1; r >= 0; r--) {
            if (curGrid[r].some(cell => getCellType(cell) === 'garbage')) {
                const nextGrid = [Array(COLS).fill(null), ...curGrid.slice(0, r), ...curGrid.slice(r + 1)];
                setGrid(nextGrid);
                gridRef.current = nextGrid;
                return true;
            }
        }
        return false;
    }, []);

    // Award mission completion
    const completeActiveMission = useCallback((mission) => {
        if (!mission) return;
        const bonus = mission.bonus || 500;
        const nextScore = scoreRef.current + bonus;
        scoreRef.current = nextScore;
        setScore(nextScore);
        const removedGarbage = removeBottomGarbageRow();
        playSound('fanfare');
        flashActionBanner(
            `🎯 미션 성공! +${bonus}점${removedGarbage ? ' & 방해줄 -1' : ''}`,
            'linear-gradient(90deg, #16a34a, #059669)',
            1900
        );
        setActiveMission(null);
        activeMissionRef.current = null;
        missionCooldownRef.current = 6;
    }, [removeBottomGarbageRow, flashActionBanner]);

    // Spawn new tetromino from nextPiece queue
    const spawnPiece = useCallback(() => {
        const next = nextPieceRef.current || getRandomPiece(roundRef.current);
        const incoming = getRandomPiece(roundRef.current);
        setNextPiece(incoming);
        nextPieceRef.current = incoming;

        const newPiece = {
            key: next.key,
            shape: next.shape,
            color: next.color,
            specialCell: next.specialCell || null,
            x: Math.floor((COLS - next.shape[0].length) / 2),
            y: 0
        };

        if (checkCollision(newPiece, gridRef.current)) {
            triggerGameOver(gridRef.current);
            return null;
        }

        setCurrentPiece(newPiece);
        currentPieceRef.current = newPiece;
        lockResetsRef.current = 0;
        return newPiece;
    }, [triggerGameOver]);

    // Restart Game
    const restartGame = useCallback((isManualRestart = false) => {
        if (isManualRestart || hasOfficiallyFinishedRef.current) {
            setIsPracticeMode(true);
            isPracticeRef.current = true;
        }

        if (lockTimerRef.current) {
            clearTimeout(lockTimerRef.current);
            lockTimerRef.current = null;
        }

        const empty = createEmptyGrid();
        setGrid(empty);
        gridRef.current = empty;
        setScore(0);
        scoreRef.current = 0;
        setLines(0);
        linesRef.current = 0;
        setLinesInRound(0);
        setRound(1);
        roundRef.current = 1;
        setIsGameOver(false);
        isGameOverRef.current = false;
        setIsPaused(false);
        setClearingRows([]);
        setRoundUpNotice(null);
        setTetrisFlash(false);
        setActionBanner(null);
        setActiveMission(null);
        activeMissionRef.current = null;
        setActiveHazard(null);
        activeHazardRef.current = null;
        setGarbageCountdown(14);
        missionCooldownRef.current = 5;
        hazardCooldownRef.current = 18;

        const firstPiece = getRandomPiece(1);
        const upcoming = getRandomPiece(1);
        setCurrentPiece(firstPiece);
        currentPieceRef.current = firstPiece;
        setNextPiece(upcoming);
        nextPieceRef.current = upcoming;

        if (gameOverAudioRef.current) {
            gameOverAudioRef.current.pause();
        }
        if (bgmRef.current && !isMuted) {
            bgmRef.current.currentTime = 0;
            bgmRef.current.play().catch(() => {});
        }

        notifyPlayerStream(empty, firstPiece, 0, 0, 1, false, (isManualRestart || hasOfficiallyFinishedRef.current));
    }, [notifyPlayerStream, isMuted]);

    useEffect(() => {
        restartGame();
    }, []);

    // Multiplayer Attack Listener (via generic room:message relay)
    useEffect(() => {
        if (!socket || !pin) return;
        const handleRoomMessage = (data) => {
            if (!data || data.event !== 'tetris:attack') return;
            if (data.sender && data.sender === socket.id) return;
            if (isGameOverRef.current || isPausedRef.current || isPracticeRef.current) return;
            const payload = data.payload || {};
            const atkLines = Math.max(1, Math.min(3, parseInt(payload.lines || 1, 10)));
            const attacker = payload.from || '상대방';
            addGarbageLines(atkLines, `⚔️ ${attacker}의 공격! 방해 줄 +${atkLines}`);
        };
        socket.on('room:message', handleRoomMessage);
        return () => socket.off('room:message', handleRoomMessage);
    }, [socket, pin, addGarbageLines]);

    // 1-second Master Game Clock: Rising Garbage + Live Missions + Hazard Events
    useEffect(() => {
        if (isGameOver || isPaused) return;
        const tick = setInterval(() => {
            if (isGameOverRef.current || isPausedRef.current) return;
            const curRound = roundRef.current;

            // 1. Rising Garbage Timer (active from Round 2+)
            if (curRound >= 2) {
                setGarbageCountdown(prev => {
                    if (prev <= 1) {
                        addGarbageLines(1, '🧱 방해 줄 상승! (+1줄)');
                        return Math.max(7, 16 - curRound);
                    }
                    return prev - 1;
                });
            }

            // 2. Live Timed Mission Ticker
            if (activeMissionRef.current) {
                const nextTime = activeMissionRef.current.timeLeft - 1;
                if (nextTime <= 0) {
                    const failed = activeMissionRef.current;
                    setActiveMission(null);
                    activeMissionRef.current = null;
                    missionCooldownRef.current = 7;
                    addGarbageLines(failed.penalty || 1, `💥 미션 실패! 방해 줄 +${failed.penalty || 1}`);
                } else {
                    const updated = { ...activeMissionRef.current, timeLeft: nextTime };
                    setActiveMission(updated);
                    activeMissionRef.current = updated;
                }
            } else {
                missionCooldownRef.current -= 1;
                if (missionCooldownRef.current <= 0) {
                    const m = pickRandomMission(curRound);
                    setActiveMission(m);
                    activeMissionRef.current = m;
                    playSound('reveal');
                }
            }

            // 3. 7-second Hazard Events (active from Round 2+)
            if (activeHazardRef.current) {
                const nextHTime = activeHazardRef.current.timeLeft - 1;
                if (nextHTime <= 0) {
                    setActiveHazard(null);
                    activeHazardRef.current = null;
                    hazardCooldownRef.current = Math.max(14, 24 - curRound);
                } else {
                    const updatedH = { ...activeHazardRef.current, timeLeft: nextHTime };
                    setActiveHazard(updatedH);
                    activeHazardRef.current = updatedH;
                }
            } else if (curRound >= 2) {
                hazardCooldownRef.current -= 1;
                if (hazardCooldownRef.current <= 0) {
                    const ev = HAZARD_EVENTS[Math.floor(Math.random() * HAZARD_EVENTS.length)];
                    const started = { ...ev, timeLeft: ev.duration };
                    setActiveHazard(started);
                    activeHazardRef.current = started;
                    flashActionBanner(ev.label, `linear-gradient(90deg, ${ev.color}, #1e293b)`, 1800);
                    playSound('reveal');
                }
            }
        }, 1000);
        return () => clearInterval(tick);
    }, [isGameOver, isPaused, addGarbageLines, flashActionBanner]);

    // Merge piece and clear rows with Ice, Bomb, Mission, and PvP Attack logic
    const lockPieceAndClearRows = useCallback((pieceToLock) => {
        if (!pieceToLock) return;
        const currentGrid = gridRef.current;
        const newGrid = currentGrid.map(row => [...row]);
        const { shape, color, x, y, specialCell } = pieceToLock;

        for (let r = 0; r < shape.length; r++) {
            for (let c = 0; c < shape[r].length; c++) {
                if (shape[r][c]) {
                    const boardR = y + r;
                    const boardC = x + c;
                    if (boardR >= 0 && boardR < ROWS && boardC >= 0 && boardC < COLS) {
                        const isSpec = specialCell && specialCell.r === r && specialCell.c === c;
                        if (isSpec) {
                            newGrid[boardR][boardC] = specialCell.type === 'bomb'
                                ? { color: '#facc15', type: 'bomb' }
                                : { color: '#38bdf8', type: 'ice' };
                        } else {
                            newGrid[boardR][boardC] = color;
                        }
                    }
                }
            }
        }

        // Detect full rows
        const fullRowIndices = [];
        for (let r = 0; r < ROWS; r++) {
            if (newGrid[r].every(cell => cell !== null)) {
                fullRowIndices.push(r);
            }
        }

        if (fullRowIndices.length > 0) {
            // Separate rows with intact Ice blocks (cracks instead of vanishing) vs actually cleared rows
            const crackedIceRows = [];
            const clearedRowIndices = [];
            const bombCoords = [];

            fullRowIndices.forEach(rIdx => {
                const hasIntactIce = newGrid[rIdx].some(cell => getCellType(cell) === 'ice');
                if (hasIntactIce) {
                    crackedIceRows.push(rIdx);
                } else {
                    clearedRowIndices.push(rIdx);
                    newGrid[rIdx].forEach((cell, cIdx) => {
                        if (getCellType(cell) === 'bomb') {
                            bombCoords.push({ r: rIdx, c: cIdx });
                        }
                    });
                }
            });

            // Flash all full rows briefly
            setClearingRows(fullRowIndices);
            if (clearedRowIndices.length >= 4) {
                setTetrisFlash(true);
                setTimeout(() => setTetrisFlash(false), 900);
            }

            playSound(clearedRowIndices.length >= 4 || bombCoords.length > 0 ? 'fanfare' : 'correct');

            setTimeout(() => {
                // Crack intact ice cells in crackedIceRows (they stay until cleared a 2nd time)
                crackedIceRows.forEach(rIdx => {
                    for (let c = 0; c < COLS; c++) {
                        if (getCellType(newGrid[rIdx][c]) === 'ice') {
                            newGrid[rIdx][c] = { color: '#7dd3fc', type: 'ice_cracked' };
                        }
                    }
                });

                // Detonate 3x3 around any Bomb blocks in cleared rows
                let bombBonus = 0;
                if (bombCoords.length > 0) {
                    bombBonus = bombCoords.length * 300;
                    bombCoords.forEach(({ r, c }) => {
                        for (let dr = -1; dr <= 1; dr++) {
                            for (let dc = -1; dc <= 1; dc++) {
                                const nr = r + dr;
                                const nc = c + dc;
                                if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
                                    newGrid[nr][nc] = null;
                                }
                            }
                        }
                    });
                    flashActionBanner(`💣 BOOM! 3×3 폭발 +${bombBonus}점`, 'linear-gradient(90deg, #f59e0b, #dc2626)', 1500);
                } else if (crackedIceRows.length > 0 && clearedRowIndices.length === 0) {
                    flashActionBanner('❄️ 얼음 블록에 금이 갔습니다! (1번 더 제거)', 'linear-gradient(90deg, #0284c7, #0369a1)', 1400);
                }

                const remainingRows = newGrid.filter((_, idx) => !clearedRowIndices.includes(idx));
                const emptyRows = Array.from({ length: clearedRowIndices.length }, () => Array(COLS).fill(null));
                const updatedGrid = [...emptyRows, ...remainingRows];

                const curRound = roundRef.current;
                const clearedCount = clearedRowIndices.length;
                let addedScore = bombBonus + (crackedIceRows.length * 150);

                // Authentic Sega Arcade Scoring: 100 / 400 / 900 / 2000 * Round
                if (clearedCount === 1) addedScore += 100 * curRound;
                else if (clearedCount === 2) addedScore += 400 * curRound;
                else if (clearedCount === 3) addedScore += 900 * curRound;
                else if (clearedCount >= 4) addedScore += 2000 * curRound;

                const nextScore = scoreRef.current + addedScore;
                const nextLines = linesRef.current + clearedCount;
                scoreRef.current = nextScore;
                linesRef.current = nextLines;

                if (nextScore > highScore) {
                    setHighScore(nextScore);
                    try {
                        localStorage.setItem('sega_tetris_hiscore', String(nextScore));
                    } catch (e) {}
                }

                // Reward active play: delay rising garbage countdown by +3s per clear
                if (clearedCount > 0) {
                    const maxCap = Math.max(7, 16 - curRound);
                    setGarbageCountdown(prev => Math.min(maxCap, prev + 3));
                }

                // Multiplayer PvP attack on 2+ lines cleared!
                if (clearedCount >= 2 && socket && pin && !isPracticeRef.current) {
                    const atkLines = clearedCount >= 4 ? 3 : (clearedCount === 3 ? 2 : 1);
                    socket.emit('room:message', {
                        pin,
                        event: 'tetris:attack',
                        payload: { from: nickname, lines: atkLines }
                    });
                    flashActionBanner(`⚔️ 전체 공격! 방해 줄 +${atkLines} 전송!`, 'linear-gradient(90deg, #7c3aed, #db2777)', 1500);
                }

                // Check active mission progress
                const m = activeMissionRef.current;
                if (m && clearedCount > 0) {
                    if (m.kind === 'lines') {
                        const newProg = m.progress + clearedCount;
                        if (newProg >= m.target) {
                            completeActiveMission(m);
                        } else {
                            const updatedM = { ...m, progress: newProg };
                            setActiveMission(updatedM);
                            activeMissionRef.current = updatedM;
                        }
                    } else if (m.kind === 'simultaneous' && clearedCount >= m.target) {
                        completeActiveMission(m);
                    }
                }

                // Escalating difficulty: Round advances every 4 lines
                if (clearedCount > 0) {
                    setLinesInRound(prevLinesInRound => {
                        const totalInRound = prevLinesInRound + clearedCount;
                        if (totalInRound >= 4) {
                            const newRound = curRound + 1;
                            setRound(newRound);
                            roundRef.current = newRound;
                            setRoundUpNotice(`ROUND ${newRound < 10 ? '0' + newRound : newRound} - SPEED UP!`);
                            playSound('reveal');
                            setTimeout(() => setRoundUpNotice(null), 1800);
                            return totalInRound % 4;
                        }
                        return totalInRound;
                    });
                }

                setGrid(updatedGrid);
                gridRef.current = updatedGrid;
                setScore(scoreRef.current);
                setLines(nextLines);
                setClearingRows([]);

                const spawned = spawnPiece();
                notifyPlayerStream(updatedGrid, spawned, scoreRef.current, nextLines, roundRef.current, isGameOverRef.current);
            }, 200);
        } else {
            // No lines cleared, place and spawn immediately
            setGrid(newGrid);
            gridRef.current = newGrid;
            playSound('step');
            const spawned = spawnPiece();
            notifyPlayerStream(newGrid, spawned, scoreRef.current, linesRef.current, roundRef.current, isGameOverRef.current);
        }
    }, [spawnPiece, notifyPlayerStream, highScore, socket, pin, nickname, flashActionBanner, completeActiveMission]);

    // Move Piece Down (Tick with Lock Delay)
    const moveDown = useCallback((isManual = false) => {
        if (!currentPieceRef.current || isGameOverRef.current) return;

        const piece = currentPieceRef.current;
        if (!checkCollision(piece, gridRef.current, 0, 1)) {
            if (lockTimerRef.current) {
                clearTimeout(lockTimerRef.current);
                lockTimerRef.current = null;
            }
            const moved = { ...piece, y: piece.y + 1 };
            setCurrentPiece(moved);
            currentPieceRef.current = moved;

            if (isManual) {
                const updatedScore = scoreRef.current + 1;
                setScore(updatedScore);
                scoreRef.current = updatedScore;
            }

            notifyPlayerStream(gridRef.current, moved, scoreRef.current, linesRef.current, roundRef.current, false);
        } else {
            if (!lockTimerRef.current) {
                lockTimerRef.current = setTimeout(() => {
                    lockTimerRef.current = null;
                    if (currentPieceRef.current && checkCollision(currentPieceRef.current, gridRef.current, 0, 1)) {
                        lockPieceAndClearRows(currentPieceRef.current);
                    }
                }, 420);
            }
        }
    }, [lockPieceAndClearRows, notifyPlayerStream]);

    // Move Left / Right (supports Reverse Controls hazard!)
    const moveHorizontal = useCallback((dir) => {
        if (!currentPieceRef.current || isGameOverRef.current) return;
        const isReversed = activeHazardRef.current && activeHazardRef.current.id === 'reverse';
        const effectiveDir = isReversed ? (dir === 'left' ? 'right' : 'left') : dir;
        const offset = effectiveDir === 'left' ? -1 : 1;

        if (!checkCollision(currentPieceRef.current, gridRef.current, offset, 0)) {
            const moved = {
                ...currentPieceRef.current,
                x: currentPieceRef.current.x + offset
            };
            setCurrentPiece(moved);
            currentPieceRef.current = moved;
            playSound('submit');

            if (lockTimerRef.current && lockResetsRef.current < 8) {
                lockResetsRef.current++;
                clearTimeout(lockTimerRef.current);
                lockTimerRef.current = setTimeout(() => {
                    lockTimerRef.current = null;
                    if (currentPieceRef.current && checkCollision(currentPieceRef.current, gridRef.current, 0, 1)) {
                        lockPieceAndClearRows(currentPieceRef.current);
                    }
                }, 420);
            }

            notifyPlayerStream(gridRef.current, moved, scoreRef.current, linesRef.current, roundRef.current, false);
        }
    }, [lockPieceAndClearRows, notifyPlayerStream]);

    // Rotate Piece (Sega Rotation System with Wall Kicks + Special Cell rotation)
    const rotatePiece = useCallback(() => {
        if (!currentPieceRef.current || isGameOverRef.current) return;
        const piece = currentPieceRef.current;
        const { shape } = piece;

        const rotated = shape[0].map((_, index) => shape.map(row => row[index]).reverse());
        const rotatedSpecial = rotateSpecialCellCW(piece.specialCell, shape.length);
        const candidate = {
            ...piece,
            shape: rotated,
            specialCell: rotatedSpecial
        };

        let finalPiece = null;
        if (!checkCollision(candidate, gridRef.current, 0, 0)) {
            finalPiece = candidate;
        } else if (!checkCollision(candidate, gridRef.current, -1, 0)) {
            finalPiece = { ...candidate, x: candidate.x - 1 };
        } else if (!checkCollision(candidate, gridRef.current, 1, 0)) {
            finalPiece = { ...candidate, x: candidate.x + 1 };
        } else if (!checkCollision(candidate, gridRef.current, -2, 0) && piece.key === 'I') {
            finalPiece = { ...candidate, x: candidate.x - 2 };
        } else if (!checkCollision(candidate, gridRef.current, 2, 0) && piece.key === 'I') {
            finalPiece = { ...candidate, x: candidate.x + 2 };
        }

        if (finalPiece) {
            setCurrentPiece(finalPiece);
            currentPieceRef.current = finalPiece;
            playSound('submit');

            if (lockTimerRef.current && lockResetsRef.current < 8) {
                lockResetsRef.current++;
                clearTimeout(lockTimerRef.current);
                lockTimerRef.current = setTimeout(() => {
                    lockTimerRef.current = null;
                    if (currentPieceRef.current && checkCollision(currentPieceRef.current, gridRef.current, 0, 1)) {
                        lockPieceAndClearRows(currentPieceRef.current);
                    }
                }, 420);
            }

            notifyPlayerStream(gridRef.current, finalPiece, scoreRef.current, linesRef.current, roundRef.current, false);
        }
    }, [lockPieceAndClearRows, notifyPlayerStream]);

    // Hard Drop (also counts toward Hard Drop mission!)
    const hardDrop = useCallback(() => {
        if (!currentPieceRef.current || isGameOverRef.current) return;
        if (lockTimerRef.current) {
            clearTimeout(lockTimerRef.current);
            lockTimerRef.current = null;
        }

        let dropY = 0;
        while (!checkCollision(currentPieceRef.current, gridRef.current, 0, dropY + 1)) {
            dropY++;
        }

        const droppedPiece = {
            ...currentPieceRef.current,
            y: currentPieceRef.current.y + dropY
        };

        const bonusScore = dropY * 2;
        const updatedScore = scoreRef.current + bonusScore;
        setScore(updatedScore);
        scoreRef.current = updatedScore;

        // Track Hard Drop mission
        const m = activeMissionRef.current;
        if (m && m.kind === 'harddrop') {
            const newProg = m.progress + 1;
            if (newProg >= m.target) {
                completeActiveMission(m);
            } else {
                const updatedM = { ...m, progress: newProg };
                setActiveMission(updatedM);
                activeMissionRef.current = updatedM;
            }
        }

        playSound('reveal');
        lockPieceAndClearRows(droppedPiece);
    }, [lockPieceAndClearRows, completeActiveMission]);

    // Fall Gravity Interval (doubles speed during HYPER SPEED hazard!)
    const isHyperSpeed = activeHazard && activeHazard.id === 'speed';
    useEffect(() => {
        if (isGameOver || isPaused) return;
        const baseSpeed = FALL_SPEEDS[Math.min(round - 1, FALL_SPEEDS.length - 1)];
        const currentSpeed = isHyperSpeed ? Math.max(38, Math.floor(baseSpeed * 0.5)) : baseSpeed;
        const interval = setInterval(() => {
            moveDown(false);
        }, currentSpeed);
        return () => clearInterval(interval);
    }, [isGameOver, isPaused, round, isHyperSpeed, moveDown]);

    // Keyboard Controls
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (isGameOver) return;
            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                moveHorizontal('left');
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                moveHorizontal('right');
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                moveDown(true);
            } else if (e.key === 'ArrowUp' || e.key === 'x' || e.key === 'X') {
                e.preventDefault();
                rotatePiece();
            } else if (e.key === ' ' || e.key === 'z' || e.key === 'Z') {
                e.preventDefault();
                hardDrop();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isGameOver, moveHorizontal, moveDown, rotatePiece, hardDrop]);

    // Construct Display Grid
    const displayGrid = grid.map(row => [...row]);
    if (currentPiece) {
        const { shape, color, x, y, specialCell } = currentPiece;
        for (let r = 0; r < shape.length; r++) {
            for (let c = 0; c < shape[r].length; c++) {
                if (shape[r][c]) {
                    const boardR = y + r;
                    const boardC = x + c;
                    if (boardR >= 0 && boardR < ROWS && boardC >= 0 && boardC < COLS) {
                        const isSpec = specialCell && specialCell.r === r && specialCell.c === c;
                        displayGrid[boardR][boardC] = isSpec
                            ? { color: specialCell.type === 'bomb' ? '#facc15' : '#38bdf8', type: specialCell.type }
                            : color;
                    }
                }
            }
        }
    }

    const formatScore = (n) => String(n).padStart(6, '0');
    const formatNumber = (n, len = 3) => String(n).padStart(len, '0');
    const isBlindNext = activeHazard && activeHazard.id === 'blind';
    const isReverseControls = activeHazard && activeHazard.id === 'reverse';

    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '8px',
            width: '100%',
            maxWidth: isHost ? '540px' : '440px',
            margin: '0 auto',
            padding: '4px',
            fontFamily: "'Courier New', Courier, monospace",
            userSelect: 'none'
        }}>
            {/* PRACTICE MODE NOTICE FOR EARLY FINISHERS */}
            {isPracticeMode && (
                <div style={{
                    background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)',
                    border: '2px solid #818cf8',
                    borderRadius: '10px',
                    padding: '6px 12px',
                    textAlign: 'center',
                    boxShadow: '0 4px 12px rgba(129, 140, 248, 0.25)',
                    width: '100%',
                    boxSizing: 'border-box'
                }}>
                    <div style={{ color: '#a5b4fc', fontWeight: '900', fontSize: '0.85rem', letterSpacing: '0.5px' }}>
                        🎮 연습 모드 (내 공식 점수 {officialLockedTotalScoreRef.current !== null ? officialLockedTotalScoreRef.current.toLocaleString() : (officialBaseScoreRef.current + score).toLocaleString()}점 안전 보존됨)
                    </div>
                </div>
            )}

            {/* SEGA 1988 ARCADE CABINET CONTAINER */}
            <div style={{
                background: '#0a0d14',
                border: `4px solid ${activeHazard ? activeHazard.color : '#334155'}`,
                borderRadius: '16px',
                padding: '12px 14px',
                boxShadow: activeHazard
                    ? `0 12px 36px rgba(0,0,0,0.7), 0 0 18px ${activeHazard.color}66`
                    : '0 12px 36px rgba(0,0,0,0.7), inset 0 0 20px rgba(0,0,0,0.8)',
                width: '100%',
                boxSizing: 'border-box',
                position: 'relative',
                transition: 'border-color 0.25s ease'
            }}>
                {/* ARCADE MARQUEE / HEADER */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderBottom: '2px solid #1e293b',
                    paddingBottom: '8px',
                    marginBottom: '8px'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{
                            fontSize: '1.25rem',
                            fontWeight: '900',
                            letterSpacing: '2px',
                            background: 'linear-gradient(180deg, #fef08a 0%, #f59e0b 50%, #d97706 100%)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            textShadow: '0 0 10px rgba(245, 158, 11, 0.5)'
                        }}>
                            TETRIS
                        </span>
                        <span style={{
                            fontSize: '0.62rem',
                            color: '#facc15',
                            border: '1px solid #ca8a04',
                            background: 'rgba(202, 138, 4, 0.15)',
                            padding: '1px 6px',
                            borderRadius: '4px',
                            fontWeight: '900',
                            letterSpacing: '0.5px'
                        }}>
                            MISSION DX
                        </span>
                    </div>

                    <button
                        onClick={() => setIsMuted(prev => !prev)}
                        style={{
                            background: isMuted ? '#334155' : '#0284c7',
                            border: '1px solid rgba(255,255,255,0.2)',
                            borderRadius: '8px',
                            padding: '4px 8px',
                            color: 'white',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '0.72rem',
                            fontWeight: 'bold'
                        }}
                        title="BGM 소리 켜기/끄기"
                    >
                        {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                        <span>{isMuted ? '음소거' : 'BGM ON'}</span>
                    </button>
                </div>

                {/* ARCADE HUD (1UP SCORE / HI-SCORE / ROUND / LINES / NEXT) */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr) auto',
                    gap: '6px',
                    background: '#05070d',
                    padding: '8px 10px',
                    borderRadius: '10px',
                    border: '1.5px solid #1e293b',
                    marginBottom: '8px',
                    alignItems: 'center'
                }}>
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ color: '#38bdf8', fontSize: '0.62rem', fontWeight: '900', letterSpacing: '1px' }}>1UP SCORE</div>
                        <div style={{ color: '#ffffff', fontSize: '0.95rem', fontWeight: '900', letterSpacing: '1px' }}>{formatScore(score)}</div>
                    </div>

                    <div style={{ textAlign: 'center' }}>
                        <div style={{ color: '#f87171', fontSize: '0.62rem', fontWeight: '900', letterSpacing: '1px' }}>HI-SCORE</div>
                        <div style={{ color: '#fca5a5', fontSize: '0.95rem', fontWeight: '900', letterSpacing: '1px' }}>{formatScore(highScore)}</div>
                    </div>

                    <div style={{ textAlign: 'center' }}>
                        <div style={{ color: '#fbbf24', fontSize: '0.62rem', fontWeight: '900', letterSpacing: '1px' }}>ROUND</div>
                        <div style={{ color: '#fef08a', fontSize: '1rem', fontWeight: '900', letterSpacing: '1px' }}>{round < 10 ? '0' + round : round}</div>
                    </div>

                    <div style={{ textAlign: 'center' }}>
                        <div style={{ color: '#4ade80', fontSize: '0.62rem', fontWeight: '900', letterSpacing: '1px' }}>LINES</div>
                        <div style={{ color: '#bbf7d0', fontSize: '0.95rem', fontWeight: '900', letterSpacing: '1px' }}>{formatNumber(lines)}</div>
                    </div>

                    {/* NEXT PIECE BOX */}
                    <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: '#0d1322',
                        border: `2px solid ${isBlindNext ? '#8b5cf6' : '#334155'}`,
                        borderRadius: '6px',
                        padding: '4px 6px',
                        minWidth: '48px',
                        minHeight: '44px'
                    }}>
                        <div style={{ color: '#facc15', fontSize: '0.58rem', fontWeight: '900', marginBottom: '2px' }}>NEXT</div>
                        {isBlindNext ? (
                            <div style={{ color: '#c4b5fd', fontSize: '1.1rem', fontWeight: '900' }}>❓</div>
                        ) : (
                            <div style={{
                                display: 'grid',
                                gridTemplateColumns: `repeat(${nextPiece ? nextPiece.shape[0].length : 4}, 7px)`,
                                gap: '1px'
                            }}>
                                {nextPiece && nextPiece.shape.map((row, rI) =>
                                    row.map((cell, cI) => {
                                        const isSpec = nextPiece.specialCell && nextPiece.specialCell.r === rI && nextPiece.specialCell.c === cI;
                                        const bgColor = !cell
                                            ? 'transparent'
                                            : (isSpec ? (nextPiece.specialCell.type === 'bomb' ? '#facc15' : '#38bdf8') : nextPiece.color);
                                        return (
                                            <div
                                                key={`next-${rI}-${cI}`}
                                                style={{
                                                    width: '7px',
                                                    height: '7px',
                                                    background: bgColor,
                                                    border: cell ? '1px solid rgba(255,255,255,0.4)' : 'none',
                                                    borderRadius: '1px'
                                                }}
                                            />
                                        );
                                    })
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* LIVE MISSION & HAZARD / GARBAGE STATUS BAR */}
                <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    marginBottom: '8px',
                    fontFamily: "'Noto Sans KR', sans-serif"
                }}>
                    {activeMission ? (
                        <div style={{
                            background: 'linear-gradient(90deg, rgba(15, 23, 42, 0.95), rgba(30, 41, 59, 0.95))',
                            border: `1.5px solid ${activeMission.timeLeft <= 4 ? '#ef4444' : '#f59e0b'}`,
                            borderRadius: '8px',
                            padding: '5px 9px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '6px'
                        }}>
                            <span style={{ color: '#fef08a', fontSize: '0.76rem', fontWeight: '800' }}>
                                🎯 미션: {activeMission.label}
                                {activeMission.kind !== 'simultaneous' && ` (${activeMission.progress}/${activeMission.target})`}
                            </span>
                            <span style={{
                                color: activeMission.timeLeft <= 4 ? '#fca5a5' : '#38bdf8',
                                fontSize: '0.76rem',
                                fontWeight: '900',
                                whiteSpace: 'nowrap'
                            }}>
                                ⏱ {activeMission.timeLeft}초
                            </span>
                        </div>
                    ) : (
                        <div style={{
                            background: '#0d1322',
                            border: '1px solid #1e293b',
                            borderRadius: '8px',
                            padding: '4px 9px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '0.72rem',
                            color: '#94a3b8'
                        }}>
                            <span>💣폭탄: 3×3폭발 · ❄️얼음: 2회제거 · 2줄+: 공격</span>
                            {round >= 2 && (
                                <span style={{ color: garbageCountdown <= 3 ? '#f87171' : '#fbbf24', fontWeight: '800', whiteSpace: 'nowrap' }}>
                                    🧱방해 {garbageCountdown}s
                                </span>
                            )}
                        </div>
                    )}

                    {(activeHazard || (activeMission && round >= 2)) && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', fontSize: '0.72rem' }}>
                            {activeHazard ? (
                                <div style={{
                                    flex: 1,
                                    background: `${activeHazard.color}22`,
                                    border: `1px solid ${activeHazard.color}`,
                                    borderRadius: '6px',
                                    padding: '3px 8px',
                                    color: '#ffffff',
                                    fontWeight: '800',
                                    display: 'flex',
                                    justifyContent: 'space-between'
                                }}>
                                    <span>{activeHazard.label}</span>
                                    <span>{activeHazard.timeLeft}s</span>
                                </div>
                            ) : <div />}
                            {activeMission && round >= 2 && (
                                <span style={{
                                    background: '#1e293b',
                                    border: `1px solid ${garbageCountdown <= 3 ? '#ef4444' : '#475569'}`,
                                    borderRadius: '6px',
                                    padding: '3px 7px',
                                    color: garbageCountdown <= 3 ? '#fca5a5' : '#fbbf24',
                                    fontWeight: '800',
                                    whiteSpace: 'nowrap'
                                }}>
                                    🧱 방해줄 {garbageCountdown}s
                                </span>
                            )}
                        </div>
                    )}
                </div>

                {/* PLAYFIELD WITH AUTHENTIC SEGA STONE CABINET BORDER */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    position: 'relative'
                }}>
                    {/* LEFT STONE BORDER */}
                    <div style={{
                        width: '16px',
                        height: isHost ? '360px' : '320px',
                        background: 'repeating-linear-gradient(180deg, #475569 0px, #475569 16px, #1e293b 16px, #1e293b 19px, #64748b 19px, #64748b 20px)',
                        borderTopLeftRadius: '6px',
                        borderBottomLeftRadius: '6px',
                        border: '2px solid #334155',
                        borderRight: 'none',
                        boxShadow: 'inset 2px 2px 4px rgba(255,255,255,0.2), inset -2px -2px 4px rgba(0,0,0,0.5)'
                    }} />

                    {/* MAIN 10x20 MATRIX */}
                    <div style={{
                        position: 'relative',
                        display: 'grid',
                        gridTemplateColumns: `repeat(${COLS}, 1fr)`,
                        gap: '1px',
                        background: '#040711',
                        padding: '4px',
                        border: '2px solid #475569',
                        width: isHost ? '200px' : '180px',
                        height: isHost ? '360px' : '320px',
                        boxShadow: 'inset 0 0 15px rgba(0,0,0,0.95), 0 0 10px rgba(0,0,0,0.5)'
                    }}>
                        {displayGrid.flatMap((row, rIdx) => {
                            const isRowClearing = clearingRows.includes(rIdx);
                            return row.map((cell, cIdx) => {
                                const cellColor = getCellColor(cell);
                                const cellType = getCellType(cell);
                                const isFilled = !!cellColor;
                                const cellIcon = cellType === 'bomb'
                                    ? '💣'
                                    : (cellType === 'ice' ? '❄️' : (cellType === 'ice_cracked' ? '⚡' : ''));

                                return (
                                    <div
                                        key={`${rIdx}-${cIdx}`}
                                        style={{
                                            borderRadius: '2px',
                                            background: isRowClearing
                                                ? '#ffffff'
                                                : (isFilled ? cellColor : 'rgba(255, 255, 255, 0.02)'),
                                            borderTop: isFilled ? '2px solid rgba(255, 255, 255, 0.75)' : 'none',
                                            borderLeft: isFilled ? '2px solid rgba(255, 255, 255, 0.45)' : 'none',
                                            borderRight: isFilled ? '2px solid rgba(0, 0, 0, 0.65)' : 'none',
                                            borderBottom: isFilled ? '2px solid rgba(0, 0, 0, 0.85)' : 'none',
                                            boxShadow: cellType === 'bomb'
                                                ? '0 0 6px #facc15'
                                                : (cellType === 'ice' ? 'inset 0 0 4px #e0f2fe' : (isFilled ? 'inset 1px 1px 1px rgba(255,255,255,0.4), inset -1px -1px 2px rgba(0,0,0,0.6)' : 'none')),
                                            transition: isRowClearing ? 'background 0.08s ease' : 'none',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            fontSize: isHost ? '9px' : '8px',
                                            lineHeight: 1,
                                            overflow: 'hidden'
                                        }}
                                    >
                                        {!isRowClearing && cellIcon}
                                    </div>
                                );
                            });
                        })}

                        {/* ACTION / MISSION / ATTACK / HAZARD FLASH BANNER */}
                        {actionBanner && !isGameOver && (
                            <div style={{
                                position: 'absolute',
                                top: '16%',
                                left: 0,
                                right: 0,
                                background: actionBanner.bg,
                                color: '#ffffff',
                                textAlign: 'center',
                                padding: '6px 4px',
                                fontWeight: '900',
                                fontSize: '0.74rem',
                                fontFamily: "'Noto Sans KR', sans-serif",
                                borderTop: '1.5px solid rgba(255,255,255,0.85)',
                                borderBottom: '1.5px solid rgba(255,255,255,0.85)',
                                boxShadow: '0 4px 16px rgba(0,0,0,0.65)',
                                zIndex: 13
                            }}>
                                {actionBanner.text}
                            </div>
                        )}

                        {/* ROUND UP / STAGE SPEED UP FLASH BANNER */}
                        {roundUpNotice && (
                            <div style={{
                                position: 'absolute',
                                top: '35%',
                                left: 0,
                                right: 0,
                                background: 'linear-gradient(90deg, rgba(234, 88, 12, 0.95), rgba(245, 158, 11, 0.95))',
                                color: '#ffffff',
                                textAlign: 'center',
                                padding: '10px 4px',
                                fontWeight: '950',
                                fontSize: '0.88rem',
                                letterSpacing: '1px',
                                borderTop: '2px solid #fef08a',
                                borderBottom: '2px solid #fef08a',
                                boxShadow: '0 0 20px rgba(245, 158, 11, 0.8)',
                                zIndex: 10
                            }}>
                                ⚡ {roundUpNotice} ⚡
                            </div>
                        )}

                        {/* TETRIS 4-LINE FLASH BANNER */}
                        {tetrisFlash && (
                            <div style={{
                                position: 'absolute',
                                top: '48%',
                                left: 0,
                                right: 0,
                                background: 'linear-gradient(90deg, #dc2626, #f59e0b)',
                                color: '#ffffff',
                                textAlign: 'center',
                                padding: '8px 2px',
                                fontWeight: '950',
                                fontSize: '1.1rem',
                                letterSpacing: '2px',
                                borderTop: '2px solid #ffffff',
                                borderBottom: '2px solid #ffffff',
                                boxShadow: '0 0 25px rgba(239, 68, 68, 0.9)',
                                zIndex: 12
                            }}>
                                🌟 TETRIS! +{2000 * round} 🌟
                            </div>
                        )}

                        {/* GAME OVER RETRO OVERLAY */}
                        {isGameOver && (
                            <div style={{
                                position: 'absolute',
                                top: 0, left: 0, right: 0, bottom: 0,
                                background: 'rgba(5, 7, 15, 0.94)',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '10px',
                                color: 'white',
                                padding: '14px',
                                textAlign: 'center',
                                zIndex: 20
                            }}>
                                <Skull size={32} color="#ef4444" />
                                <div style={{
                                    margin: 0,
                                    color: '#ef4444',
                                    fontSize: '1.45rem',
                                    fontWeight: '950',
                                    letterSpacing: '2px',
                                    textShadow: '0 0 10px rgba(239, 68, 68, 0.8)'
                                }}>
                                    GAME OVER
                                </div>
                                <div style={{ fontSize: '0.78rem', color: '#94a3b8', lineHeight: '1.4' }}>
                                    <div>최종 점수: <strong style={{ color: '#38bdf8' }}>{score.toLocaleString()}점</strong></div>
                                    <div>도달 라운드: <strong style={{ color: '#fbbf24' }}>ROUND {round}</strong></div>
                                    <div>제거 라인: <strong style={{ color: '#4ade80' }}>{lines}줄</strong></div>
                                </div>
                                <button
                                    onClick={() => restartGame(true)}
                                    style={{
                                        marginTop: '6px',
                                        background: 'linear-gradient(180deg, #3b82f6 0%, #1d4ed8 100%)',
                                        color: 'white',
                                        border: '2px solid #93c5fd',
                                        padding: '8px 18px',
                                        borderRadius: '8px',
                                        fontWeight: '900',
                                        fontSize: '0.85rem',
                                        cursor: 'pointer',
                                        letterSpacing: '1px',
                                        boxShadow: '0 4px 12px rgba(59, 130, 246, 0.5)'
                                    }}
                                >
                                    <RotateCcw size={13} style={{ display: 'inline', marginRight: '5px' }} />
                                    다시 도전 (INSERT COIN)
                                </button>
                            </div>
                        )}
                    </div>

                    {/* RIGHT STONE BORDER */}
                    <div style={{
                        width: '16px',
                        height: isHost ? '360px' : '320px',
                        background: 'repeating-linear-gradient(180deg, #475569 0px, #475569 16px, #1e293b 16px, #1e293b 19px, #64748b 19px, #64748b 20px)',
                        borderTopRightRadius: '6px',
                        borderBottomRightRadius: '6px',
                        border: '2px solid #334155',
                        borderLeft: 'none',
                        boxShadow: 'inset 2px 2px 4px rgba(255,255,255,0.2), inset -2px -2px 4px rgba(0,0,0,0.5)'
                    }} />
                </div>

                {/* BOTTOM PLAQUE */}
                <div style={{
                    marginTop: '8px',
                    textAlign: 'center',
                    fontSize: '0.62rem',
                    color: '#64748b',
                    letterSpacing: '1.5px',
                    fontWeight: 'bold',
                    borderTop: '1px solid #1e293b',
                    paddingTop: '6px'
                }}>
                    © 1988 SEGA ENTERPRISES, LTD. · MISSION DX
                </div>
            </div>

            {/* RETRO ARCADE MOBILE TOUCH CONTROLS */}
            <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                width: '100%',
                maxWidth: '340px',
                marginTop: '4px'
            }}>
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                    <button
                        onClick={() => moveHorizontal('left')}
                        disabled={isGameOver}
                        style={{
                            flex: 1,
                            padding: '14px 0',
                            borderRadius: '12px',
                            background: isReverseControls
                                ? 'linear-gradient(180deg, #d97706 0%, #92400e 100%)'
                                : 'linear-gradient(180deg, #334155 0%, #1e293b 100%)',
                            border: `2px solid ${isReverseControls ? '#fbbf24' : '#475569'}`,
                            color: '#e2e8f0',
                            fontSize: '1.25rem',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            boxShadow: '0 4px 8px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.2)'
                        }}
                    >
                        {isReverseControls ? '◀🔄' : '◀'}
                    </button>
                    <button
                        onClick={rotatePiece}
                        disabled={isGameOver}
                        style={{
                            flex: 1.4,
                            padding: '14px 0',
                            borderRadius: '12px',
                            background: 'linear-gradient(180deg, #8b5cf6 0%, #6d28d9 100%)',
                            border: '2px solid #a78bfa',
                            color: '#ffffff',
                            fontSize: '1rem',
                            fontWeight: '900',
                            cursor: 'pointer',
                            letterSpacing: '1px',
                            boxShadow: '0 4px 10px rgba(139, 92, 246, 0.4), inset 0 1px 0 rgba(255,255,255,0.3)'
                        }}
                    >
                        🔄 회전 (ROTATE)
                    </button>
                    <button
                        onClick={() => moveHorizontal('right')}
                        disabled={isGameOver}
                        style={{
                            flex: 1,
                            padding: '14px 0',
                            borderRadius: '12px',
                            background: isReverseControls
                                ? 'linear-gradient(180deg, #d97706 0%, #92400e 100%)'
                                : 'linear-gradient(180deg, #334155 0%, #1e293b 100%)',
                            border: `2px solid ${isReverseControls ? '#fbbf24' : '#475569'}`,
                            color: '#e2e8f0',
                            fontSize: '1.25rem',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            boxShadow: '0 4px 8px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.2)'
                        }}
                    >
                        {isReverseControls ? '🔄▶' : '▶'}
                    </button>
                </div>

                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                    <button
                        onClick={() => moveDown(true)}
                        disabled={isGameOver}
                        style={{
                            flex: 1,
                            padding: '12px 0',
                            borderRadius: '12px',
                            background: 'linear-gradient(180deg, #475569 0%, #334155 100%)',
                            border: '2px solid #64748b',
                            color: '#f8fafc',
                            fontSize: '0.92rem',
                            fontWeight: '900',
                            cursor: 'pointer',
                            letterSpacing: '0.5px',
                            boxShadow: '0 4px 8px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.2)'
                        }}
                    >
                        ▼ 내리기 (DOWN)
                    </button>
                    <button
                        onClick={hardDrop}
                        disabled={isGameOver}
                        style={{
                            flex: 1.2,
                            padding: '12px 0',
                            borderRadius: '12px',
                            background: 'linear-gradient(180deg, #ef4444 0%, #b91c1c 100%)',
                            border: '2px solid #f87171',
                            color: '#ffffff',
                            fontSize: '0.92rem',
                            fontWeight: '900',
                            cursor: 'pointer',
                            letterSpacing: '1px',
                            boxShadow: '0 4px 10px rgba(239, 68, 68, 0.4), inset 0 1px 0 rgba(255,255,255,0.3)'
                        }}
                    >
                        ⚡ 즉시 하강 (DROP)
                    </button>
                </div>
            </div>
        </div>
    );
}
