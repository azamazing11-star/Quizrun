// 중상~최상급 사목(4목) AI 엔진 (전술 패턴 평가 + 알파-베타 미니맥스 탐색)

const SAMOK_AXES = [
    [0, 1],   // 가로
    [1, 0],   // 세로
    [1, 1],   // 대각선 ↘
    [1, -1]   // 대각선 ↙
];

const NEAR_DIRS = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1],
    [-2, 0], [2, 0], [0, -2], [0, 2],
    [-2, -2], [-2, 2], [2, -2], [2, 2]
];

// 특정 좌표에 color가 착수했을 때의 전술적 패턴 점수 및 위협 수 계산
function analyzeMoveTactics(board, r, c, color) {
    const opp = color === 'black' ? 'white' : 'black';
    let score = 0;
    let openThrees = 0;
    let threatsOfThree = 0;
    let openTwos = 0;

    for (let a = 0; a < SAMOK_AXES.length; a++) {
        const [dr, dc] = SAMOK_AXES[a];
        const line = [];
        for (let k = -4; k <= 4; k++) {
            if (k === 0) {
                line.push('M');
            } else {
                const cell = board[`${r + dr * k},${c + dc * k}`];
                line.push(cell === color ? 'M' : cell === opp ? 'O' : '.');
            }
        }
        const str = line.join('');

        // 1. 즉시 4목 완성
        if (str.includes('MMMM')) {
            return { score: 1000000, isWin: true, openThrees: 1, threatsOfThree: 2, openTwos: 0 };
        }

        // 2. 열린 3 (.MMM.) - 다음 수 무조건 승리
        if (str.includes('.MMM.')) {
            openThrees += 1;
            threatsOfThree += 1;
            score += 95000;
        } else {
            // 3. 한쪽 막힌 3 또는 띄엄 3 (MM.M, M.MM, OMMM., .MMMO)
            let axisThreeThreat = false;
            for (let start = 1; start <= 4; start++) {
                const win4 = str.slice(start, start + 4);
                if (!win4.includes('O')) {
                    let mCnt = 0;
                    for (let j = 0; j < 4; j++) if (win4[j] === 'M') mCnt++;
                    if (mCnt === 3) {
                        axisThreeThreat = true;
                        break;
                    }
                }
            }
            if (axisThreeThreat) {
                threatsOfThree += 1;
                if (str.includes('.MM.M.') || str.includes('.M.MM.')) {
                    score += 24000;
                } else {
                    score += 12500;
                }
            }
        }

        // 4. 열린 2 (.MM.. / ..MM. / .M.M.)
        if (str.includes('.MM..') || str.includes('..MM.')) {
            openTwos += 1;
            score += 2200;
        } else if (str.includes('.M.M.')) {
            openTwos += 1;
            score += 1350;
        } else {
            for (let start = 1; start <= 4; start++) {
                const win4 = str.slice(start, start + 4);
                if (!win4.includes('O')) {
                    let mCnt = 0;
                    for (let j = 0; j < 4; j++) if (win4[j] === 'M') mCnt++;
                    if (mCnt === 2) {
                        score += 260;
                        break;
                    }
                }
            }
        }
    }

    // 양수겸장(포크) 보너스
    if (threatsOfThree >= 2) {
        score += 88000;
    } else if (threatsOfThree >= 1 && openTwos >= 1) {
        score += 19000;
    } else if (openTwos >= 2) {
        score += 9800;
    }

    return { score, isWin: false, openThrees, threatsOfThree, openTwos };
}

// 전체 보드 정적 평가 (aiColor 기준)
function evaluateBoardState(board, aiColor, humanColor) {
    const keys = Object.keys(board);
    if (keys.length === 0) return 0;

    let aiTotal = 0;
    let humanTotal = 0;
    const visitedWindows = new Set();

    for (let i = 0; i < keys.length; i++) {
        const [r, c] = keys[i].split(',').map(Number);
        for (let a = 0; a < SAMOK_AXES.length; a++) {
            const [dr, dc] = SAMOK_AXES[a];
            for (let offset = -3; offset <= 0; offset++) {
                const sr = r + dr * offset;
                const sc = c + dc * offset;
                const wKey = `${sr},${sc},${dr},${dc}`;
                if (visitedWindows.has(wKey)) continue;
                visitedWindows.add(wKey);

                let aiCnt = 0;
                let huCnt = 0;
                for (let k = 0; k < 4; k++) {
                    const cell = board[`${sr + dr * k},${sc + dc * k}`];
                    if (cell === aiColor) aiCnt++;
                    else if (cell === humanColor) huCnt++;
                }
                if (aiCnt > 0 && huCnt > 0) continue;

                if (aiCnt > 0) {
                    if (aiCnt === 4) return 900000;
                    const before = board[`${sr - dr},${sc - dc}`];
                    const after = board[`${sr + dr * 4},${sc + dc * 4}`];
                    const openEnds = (before === undefined ? 1 : 0) + (after === undefined ? 1 : 0);
                    if (aiCnt === 3) aiTotal += openEnds === 2 ? 19000 : openEnds === 1 ? 3600 : 1200;
                    else if (aiCnt === 2) aiTotal += openEnds === 2 ? 440 : openEnds === 1 ? 130 : 40;
                    else aiTotal += 12;
                } else if (huCnt > 0) {
                    if (huCnt === 4) return -900000;
                    const before = board[`${sr - dr},${sc - dc}`];
                    const after = board[`${sr + dr * 4},${sc + dc * 4}`];
                    const openEnds = (before === undefined ? 1 : 0) + (after === undefined ? 1 : 0);
                    if (huCnt === 3) humanTotal += openEnds === 2 ? 23000 : openEnds === 1 ? 4600 : 1500;
                    else if (huCnt === 2) humanTotal += openEnds === 2 ? 520 : openEnds === 1 ? 150 : 50;
                    else humanTotal += 14;
                }
            }
        }
    }
    return aiTotal - humanTotal * 1.15;
}

// 유망 후보 수 생성 (기존 돌 주변 1~2칸 탐색 + 빠른 휴리스틱 정렬)
function getSortedCandidates(board, moveColor, oppColor, maxCount = 12) {
    const stoneKeys = Object.keys(board);
    if (stoneKeys.length === 0) return [{ r: 4, c: 4, quickScore: 100 }];

    let sumR = 0;
    let sumC = 0;
    const checked = new Set();
    const raw = [];

    for (let i = 0; i < stoneKeys.length; i++) {
        const [r, c] = stoneKeys[i].split(',').map(Number);
        sumR += r;
        sumC += c;
        for (let d = 0; d < NEAR_DIRS.length; d++) {
            const nr = r + NEAR_DIRS[d][0];
            const nc = c + NEAR_DIRS[d][1];
            const nkey = `${nr},${nc}`;
            if (!board[nkey] && !checked.has(nkey)) {
                checked.add(nkey);
                raw.push({ r: nr, c: nc });
            }
        }
    }

    const avgR = sumR / stoneKeys.length;
    const avgC = sumC / stoneKeys.length;

    const scored = raw.map(({ r, c }) => {
        const atk = analyzeMoveTactics(board, r, c, moveColor);
        const def = analyzeMoveTactics(board, r, c, oppColor);
        const distPenalty = Math.hypot(r - avgR, c - avgC) * 18;
        const quickScore = atk.score * 1.05 + def.score * 1.18 - distPenalty;
        return { r, c, quickScore, atk, def };
    });

    scored.sort((a, b) => b.quickScore - a.quickScore);
    return scored.slice(0, maxCount);
}

/**
 * 사목 AI 최선수 계산 (difficulty: 'hard' 중상 / 'master' 최상)
 */
export function calculateStrongSamokAIMove(currentStones, aiColor, humanColor, difficulty = 'hard') {
    const stoneKeys = Object.keys(currentStones);
    if (stoneKeys.length === 0) return { r: 4, c: 4 };

    // 첫 응수: 상대 돌에 대각선으로 바짝 붙어 중앙 장악
    if (stoneKeys.length === 1) {
        const [hr, hc] = stoneKeys[0].split(',').map(Number);
        const dr = hr >= 4 ? -1 : 1;
        const dc = hc >= 4 ? -1 : 1;
        return { r: hr + dr, c: hc + dc };
    }

    const isMaster = difficulty === 'master';
    const searchDepth = isMaster ? 4 : 3;
    const beamWidth = isMaster ? 10 : 12;

    const topCandidates = getSortedCandidates(currentStones, aiColor, humanColor, 20);
    if (topCandidates.length === 0) return { r: 4, c: 4 };

    // 1단계: AI 즉시 4목 승리 수
    const winNow = topCandidates.find(m => m.atk.isWin);
    if (winNow) return { r: winNow.r, c: winNow.c };

    // 2단계: 상대 즉시 4목 승리 방어 (필수)
    const blockNow = topCandidates.find(m => m.def.isWin);
    if (blockNow) return { r: blockNow.r, c: blockNow.c };

    // 3단계: AI가 열린 3 또는 양수겸장(3-3 포크)을 만들 수 있으면 즉시 공격
    const aiKiller = topCandidates.find(m => m.atk.openThrees >= 1 || m.atk.threatsOfThree >= 2);
    if (aiKiller) return { r: aiKiller.r, c: aiKiller.c };

    // 4단계: 알파-베타 미니맥스 탐색
    const boardCopy = { ...currentStones };
    const minimax = (depth, alpha, beta, maximizing) => {
        if (depth === 0) {
            return evaluateBoardState(boardCopy, aiColor, humanColor);
        }
        const curColor = maximizing ? aiColor : humanColor;
        const oppColor = maximizing ? humanColor : aiColor;
        const width = Math.max(6, beamWidth - (searchDepth - depth) * 2);
        const moves = getSortedCandidates(boardCopy, curColor, oppColor, width);
        if (moves.length === 0) return 0;

        if (maximizing) {
            let best = -Infinity;
            for (let i = 0; i < moves.length; i++) {
                const m = moves[i];
                if (m.atk.isWin) return 1000000 + depth * 1000;
                const key = `${m.r},${m.c}`;
                boardCopy[key] = aiColor;
                const val = minimax(depth - 1, alpha, beta, false);
                delete boardCopy[key];
                if (val > best) best = val;
                if (best > alpha) alpha = best;
                if (beta <= alpha) break;
            }
            return best;
        } else {
            let best = Infinity;
            for (let i = 0; i < moves.length; i++) {
                const m = moves[i];
                if (m.atk.isWin) return -1000000 - depth * 1000;
                const key = `${m.r},${m.c}`;
                boardCopy[key] = humanColor;
                const val = minimax(depth - 1, alpha, beta, true);
                delete boardCopy[key];
                if (val < best) best = val;
                if (best < beta) beta = best;
                if (beta <= alpha) break;
            }
            return best;
        }
    };

    const rootMoves = topCandidates.slice(0, beamWidth);
    let bestMove = rootMoves[0];
    let bestScore = -Infinity;
    let alpha = -Infinity;
    const beta = Infinity;

    for (let i = 0; i < rootMoves.length; i++) {
        const m = rootMoves[i];
        const key = `${m.r},${m.c}`;
        boardCopy[key] = aiColor;
        const val = minimax(searchDepth - 1, alpha, beta, false) + m.quickScore * 0.02;
        delete boardCopy[key];

        if (val > bestScore) {
            bestScore = val;
            bestMove = m;
        }
        if (bestScore > alpha) alpha = bestScore;
    }

    return { r: bestMove.r, c: bestMove.c };
}
