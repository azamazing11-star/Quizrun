import React, { useState, useEffect, useRef } from 'react';
import { playSound } from '../utils/audio';
import { isTypingTarget } from '../utils/gameControls';
import GameFinishBanner from './GameFinishBanner';

const TARGET_OPTIONS = [5, 7, 10, 15];
const ROUND_OPTIONS = [1, 3, 5, 10];
const CPR_TARGET_PRESSES = 30; // 국제 심폐소생술 1주기 = 30회 가슴압박 (분당 100~120회)
const CPR_METRONOME_MS = 545;  // 정확히 110 BPM (60000 / 110 = 545.45ms)

// Web Audio API 110 BPM 메트로놈 비프음 & AED 경고음
let sharedAudioCtx = null;
function playCprTone(freq = 880, durationMs = 70, volume = 0.14) {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
        if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume();
        const osc = sharedAudioCtx.createOscillator();
        const gain = sharedAudioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, sharedAudioCtx.currentTime);
        gain.gain.setValueAtTime(volume, sharedAudioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, sharedAudioCtx.currentTime + durationMs / 1000);
        osc.connect(gain);
        gain.connect(sharedAudioCtx.destination);
        osc.start();
        osc.stop(sharedAudioCtx.currentTime + durationMs / 1000);
    } catch (e) {}
}

function getCprGrade(bpm, consistency) {
    if (bpm >= 100 && bpm <= 120) {
        if (consistency >= 80) return { label: '🚑 완벽한 골든타임 소생! (CPR 마스터)', color: '#34d399', pts: 100, rescued: true };
        return { label: '❤️ 환자 심장 박동 회복! (100~120 BPM 명중)', color: '#4ade80', pts: 90, rescued: true };
    }
    if ((bpm >= 90 && bpm < 100) || (bpm > 120 && bpm <= 130)) {
        return { label: '🩺 양호한 압박 속도! (조금만 더 정밀하게)', color: '#38bdf8', pts: 70, rescued: true };
    }
    if (bpm < 90) {
        return { label: '⚠️ 너무 느립니다! (분당 100~120회로 더 빠르게!)', color: '#fb923c', pts: 35, rescued: false };
    }
    return { label: '⚠️ 너무 빠릅니다! (충분한 깊이를 위해 100~120회 유지!)', color: '#f87171', pts: 35, rescued: false };
}

function getBlindGrade(diffSec) {
    if (diffSec <= 0.05) return { label: '👑 신의 영역! (소름)', color: '#fbbf24', pts: 100 };
    if (diffSec <= 0.15) return { label: '⚡ 인간 원자시계!', color: '#34d399', pts: 80 };
    if (diffSec <= 0.35) return { label: '🔥 놀라운 시간 감각!', color: '#38bdf8', pts: 60 };
    if (diffSec <= 0.70) return { label: '👍 꽤 정확해요!', color: '#a78bfa', pts: 40 };
    if (diffSec <= 1.50) return { label: '🙂 살짝 아쉽네요!', color: '#fb923c', pts: 20 };
    return { label: '😅 다시 집중해봐요!', color: '#f87171', pts: 10 };
}

function emitBlindStream({
    socket, pin, nickname, baseScore = 0, roundScore = 0,
    isFinished = false, gameData = {}, onScoreUpdate
}) {
    const totalScore = (baseScore || 0) + (roundScore || 0);
    if (onScoreUpdate) onScoreUpdate(totalScore);
    if (!socket || !pin || !nickname) return;
    socket.emit('room:message', {
        pin: String(pin).trim(),
        event: 'game:player_stream',
        payload: {
            gameId: 'nunchi_game',
            nickname,
            score: totalScore,
            roundScore: roundScore || 0,
            isAlive: true,
            isFinished: !!isFinished,
            gameData
        }
    });
    socket.emit('participant:updateScore', { pin: String(pin).trim(), score: totalScore });
}

export default function NunchiGame({
    socket,
    pin,
    isHost = true,
    nickname = '플레이어',
    myScore = 0,
    onScoreUpdate
}) {
    const [playMode, setPlayMode] = useState('1p'); // '1p' | '2p' | 'cpr'
    const [targetSec, setTargetSec] = useState(10);
    const [totalRounds, setTotalRounds] = useState(5);
    const [currentRound, setCurrentRound] = useState(1);

    // 'ready' | 'running' | 'result' | 'finished'
    const [phase, setPhase] = useState('ready');
    const [elapsedSec, setElapsedSec] = useState(0);
    const [records, setRecords] = useState([]); // [{ round, time, diff, pts, grade }]
    const [roundScore, setRoundScore] = useState(0);
    const [lastRecord, setLastRecord] = useState(null);

    // PC 2인용 동시 기록 상태
    const [p1StopTime, setP1StopTime] = useState(null);
    const [p2StopTime, setP2StopTime] = useState(null);
    const [p2Wins, setP2Wins] = useState({ p1: 0, p2: 0 });

    // ❤️ CPR 심폐소생술 리듬 모드 상태 (110 BPM 메트로놈 + 1인/2인 교대 릴레이 + AED 3단계 미션)
    const [cprSubMode, setCprSubMode] = useState('1p'); // '1p'(30회) | 'relay'(2인 교대 60회)
    const [cprMetronomeOn, setCprMetronomeOn] = useState(true);
    const [cprAedOn, setCprAedOn] = useState(true);
    const [cprStage, setCprStage] = useState('ready'); // 'ready' | 'p1' | 'handoff' | 'p2' | 'aed_pad' | 'aed_analyze' | 'aed_shock' | 'result'
    const [cprPressTimes, setCprPressTimes] = useState([]);
    const [cprP1Summary, setCprP1Summary] = useState(null);
    const [cprHandoffLeft, setCprHandoffLeft] = useState(5.0);
    const [cprHandoffSec, setCprHandoffSec] = useState(null);
    const [cprPulse, setCprPulse] = useState(false);
    const [cprResult, setCprResult] = useState(null);

    // ⚡ AED 3단계 상태
    const [aedPadsPlaced, setAedPadsPlaced] = useState({ rightCollar: false, leftRib: false });
    const [aedAnalyzeLeft, setAedAnalyzeLeft] = useState(2.0);
    const [aedShockReadyAt, setAedShockReadyAt] = useState(0);
    const [aedShockMs, setAedShockMs] = useState(null);
    const [aedWarning, setAedWarning] = useState(null);

    const cprPressRef = useRef([]);
    cprPressRef.current = cprPressTimes;
    const cprStageRef = useRef(cprStage);
    cprStageRef.current = cprStage;
    const cprSubModeRef = useRef(cprSubMode);
    cprSubModeRef.current = cprSubMode;
    const cprP1SummaryRef = useRef(cprP1Summary);
    cprP1SummaryRef.current = cprP1Summary;
    const cprHandoffStartRef = useRef(0);
    const cprHandoffSecRef = useRef(null);
    cprHandoffSecRef.current = cprHandoffSec;
    const cprAedOnRef = useRef(cprAedOn);
    cprAedOnRef.current = cprAedOn;
    const metronomeTimerRef = useRef(null);
    const handoffTimerRef = useRef(null);
    const analyzeTimerRef = useRef(null);

    const startTimeRef = useRef(0);
    const rafRef = useRef(null);
    const initialBaseRef = useRef(myScore || 0);

    const stateRef = useRef({
        playMode, phase, targetSec, totalRounds, currentRound,
        records, roundScore, p1StopTime, p2StopTime
    });
    stateRef.current = {
        playMode, phase, targetSec, totalRounds, currentRound,
        records, roundScore, p1StopTime, p2StopTime
    };

    const blindStartSec = targetSec <= 5 ? 2.0 : 3.0;
    const isBlinded = phase === 'running' && elapsedSec >= blindStartSec;

    const stopCprTimers = () => {
        if (metronomeTimerRef.current) { clearInterval(metronomeTimerRef.current); metronomeTimerRef.current = null; }
        if (handoffTimerRef.current) { clearInterval(handoffTimerRef.current); handoffTimerRef.current = null; }
        if (analyzeTimerRef.current) { clearInterval(analyzeTimerRef.current); analyzeTimerRef.current = null; }
    };

    const stopLoop = () => {
        if (rafRef.current) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }
        stopCprTimers();
    };

    useEffect(() => {
        return () => stopLoop();
    }, []);

    const startRound = () => {
        stopLoop();
        startTimeRef.current = performance.now();
        setElapsedSec(0);
        setLastRecord(null);
        setP1StopTime(null);
        setP2StopTime(null);
        setPhase('running');
        try { playSound('step'); } catch (e) {}

        const tick = (now) => {
            const sec = (now - startTimeRef.current) / 1000;
            setElapsedSec(sec);
            // 최대 목표시간 + 15초 초과 시 자동 종료 방지용 상한
            if (sec < stateRef.current.targetSec + 15) {
                rafRef.current = requestAnimationFrame(tick);
            }
        };
        rafRef.current = requestAnimationFrame(tick);
    };

    // 1인용 정지 처리
    const stop1P = () => {
        const st = stateRef.current;
        if (st.phase !== 'running') return;
        stopLoop();

        const finalSec = Number(((performance.now() - startTimeRef.current) / 1000).toFixed(2));
        const diff = Number(Math.abs(finalSec - st.targetSec).toFixed(2));
        const grade = getBlindGrade(diff);
        const rec = {
            round: st.currentRound,
            time: finalSec,
            diff,
            pts: grade.pts,
            grade
        };
        const nextRecords = [...st.records, rec];
        const nextScore = st.roundScore + grade.pts;

        setElapsedSec(finalSec);
        setLastRecord(rec);
        setRecords(nextRecords);
        setRoundScore(nextScore);

        try { playSound(diff <= 0.35 ? 'correct' : 'submit'); } catch (e) {}

        const isLast = st.currentRound >= st.totalRounds;
        setPhase(isLast ? 'finished' : 'result');

        const avgDiff = (nextRecords.reduce((a, r) => a + r.diff, 0) / nextRecords.length).toFixed(2);
        emitBlindStream({
            socket, pin, nickname,
            baseScore: initialBaseRef.current,
            roundScore: nextScore,
            isFinished: isLast,
            onScoreUpdate,
            gameData: {
                statusText: isLast
                    ? `⏱️ 블라인드 ${st.targetSec} 완료! 평균 오차 ${avgDiff}초 (+${nextScore}점)`
                    : `⏱️ ${st.currentRound}/${st.totalRounds}R · ${finalSec.toFixed(2)}초 (오차 ${diff.toFixed(2)}초)`,
                progressPct: Math.round((st.currentRound / st.totalRounds) * 100)
            }
        });
    };

    // PC 2인용 정지 처리 (1P: 왼쪽 Shift, 2P: 오른쪽 Shift / Enter)
    const stop2P = (playerNum) => {
        const st = stateRef.current;
        if (st.phase !== 'running') return;
        const nowSec = Number(((performance.now() - startTimeRef.current) / 1000).toFixed(2));

        let nextP1 = st.p1StopTime;
        let nextP2 = st.p2StopTime;
        if (playerNum === 1 && nextP1 === null) {
            nextP1 = nowSec;
            setP1StopTime(nowSec);
            try { playSound('step'); } catch (e) {}
        } else if (playerNum === 2 && nextP2 === null) {
            nextP2 = nowSec;
            setP2StopTime(nowSec);
            try { playSound('step'); } catch (e) {}
        } else {
            return;
        }

        if (nextP1 !== null && nextP2 !== null) {
            stopLoop();
            const d1 = Number(Math.abs(nextP1 - st.targetSec).toFixed(2));
            const d2 = Number(Math.abs(nextP2 - st.targetSec).toFixed(2));
            const winner = d1 < d2 ? '1P' : d2 < d1 ? '2P' : '무승부';
            if (winner === '1P') setP2Wins(prev => ({ ...prev, p1: prev.p1 + 1 }));
            if (winner === '2P') setP2Wins(prev => ({ ...prev, p2: prev.p2 + 1 }));

            const rec = { round: st.currentRound, p1: nextP1, d1, p2: nextP2, d2, winner };
            setLastRecord(rec);
            setRecords(prev => [...prev, rec]);
            try { playSound('correct'); } catch (e) {}
            setPhase(st.currentRound >= st.totalRounds ? 'finished' : 'result');
        }
    };

    // 110 BPM 가이드 메트로놈 시작 (처음 5회 동안 재생 후 6회째 자동 무음)
    const startGuideMetronome = () => {
        if (metronomeTimerRef.current) clearInterval(metronomeTimerRef.current);
        if (!cprMetronomeOn) return;
        let beats = 0;
        playCprTone(920, 65, 0.14);
        metronomeTimerRef.current = setInterval(() => {
            beats += 1;
            if (beats >= 5 || cprPressRef.current.length >= 6) {
                clearInterval(metronomeTimerRef.current);
                metronomeTimerRef.current = null;
                return;
            }
            playCprTone(beats % 2 === 0 ? 920 : 760, 60, 0.13);
        }, CPR_METRONOME_MS);
    };

    const calcCprStats = (times) => {
        const totalDurationSec = Math.max(0.5, (times[times.length - 1] - times[0]) / 1000);
        const avgBpm = Math.round(((times.length - 1) / totalDurationSec) * 60);
        const intervals = [];
        for (let i = 1; i < times.length; i++) intervals.push((times[i] - times[i - 1]) / 1000);
        const meanInt = intervals.reduce((a, b) => a + b, 0) / Math.max(1, intervals.length);
        const variance = intervals.reduce((a, b) => a + Math.pow(b - meanInt, 2), 0) / Math.max(1, intervals.length);
        const stdDev = Math.sqrt(variance);
        const consistency = Math.max(0, Math.min(100, Math.round(100 - (stdDev / Math.max(0.05, meanInt)) * 160)));
        return { bpm: avgBpm, totalSec: Number(totalDurationSec.toFixed(2)), consistency };
    };

    const finalizeCprReport = (p1Stats, p2Stats = null, handoffSecVal = null, shockMsVal = null) => {
        stopCprTimers();
        const combinedBpm = p2Stats ? Math.round((p1Stats.bpm + p2Stats.bpm) / 2) : p1Stats.bpm;
        const combinedCons = p2Stats ? Math.round((p1Stats.consistency + p2Stats.consistency) / 2) : p1Stats.consistency;
        const totalSec = p2Stats ? Number((p1Stats.totalSec + p2Stats.totalSec).toFixed(2)) : p1Stats.totalSec;
        const grade = getCprGrade(combinedBpm, combinedCons);
        const handoffBonus = (handoffSecVal !== null && handoffSecVal <= 5.0) ? 20 : 0;
        const aedBonus = shockMsVal !== null ? 50 : 0;
        const totalPts = grade.pts + handoffBonus + aedBonus;

        const resObj = {
            bpm: combinedBpm,
            totalSec,
            consistency: combinedCons,
            p1Stats,
            p2Stats,
            handoffSec: handoffSecVal,
            shockMs: shockMsVal,
            aedBonus,
            handoffBonus,
            totalPts,
            grade
        };
        const nextScore = stateRef.current.roundScore + totalPts;
        setCprResult(resObj);
        setRoundScore(nextScore);
        setCprStage('result');
        setPhase('result');
        try { playSound(grade.rescued ? 'correct' : 'wrong'); } catch (e) {}

        emitBlindStream({
            socket, pin, nickname,
            baseScore: initialBaseRef.current,
            roundScore: nextScore,
            isFinished: false,
            onScoreUpdate,
            gameData: {
                statusText: `❤️ CPR 완료! ${combinedBpm} BPM · 균일도 ${combinedCons}%${shockMsVal ? ` · ⚡AED ${shockMsVal}ms` : ''}`,
                progressPct: 100
            }
        });
    };

    // ⚡ AED 2단계 (심장 리듬 분석 2초 — 손 떼기!)
    const startAedAnalyze = () => {
        stopCprTimers();
        setCprStage('aed_analyze');
        setAedAnalyzeLeft(2.0);
        setAedWarning(null);
        playCprTone(660, 120, 0.14);
        const startAt = performance.now();
        analyzeTimerRef.current = setInterval(() => {
            const left = Math.max(0, 2.0 - (performance.now() - startAt) / 1000);
            setAedAnalyzeLeft(Number(left.toFixed(1)));
            if (left <= 0) {
                clearInterval(analyzeTimerRef.current);
                analyzeTimerRef.current = null;
                setCprStage('aed_shock');
                setAedShockReadyAt(performance.now());
                playCprTone(1180, 180, 0.18);
            }
        }, 100);
    };

    const handleAedPadClick = (padKey) => {
        if (cprStageRef.current !== 'aed_pad') return;
        if (padKey === 'wrong') {
            setAedWarning('⚠️ 올바른 패드 위치가 아닙니다! [우측 쇄골 아래]와 [좌측 겨드랑이 아래 갈비뼈]를 누르세요!');
            try { playSound('wrong'); } catch (e) {}
            return;
        }
        setAedWarning(null);
        setAedPadsPlaced(prev => {
            const next = { ...prev, [padKey]: true };
            playCprTone(880, 70, 0.14);
            if (next.rightCollar && next.leftRib) {
                setTimeout(() => startAedAnalyze(), 220);
            }
            return next;
        });
    };

    const handleAedShockTrigger = () => {
        if (cprStageRef.current !== 'aed_shock') return;
        const ms = Math.max(50, Math.round(performance.now() - aedShockReadyAt));
        setAedShockMs(ms);
        playCprTone(1320, 220, 0.2);
        const p1St = cprP1SummaryRef.current;
        const p2St = cprSubModeRef.current === 'relay' ? calcCprStats(cprPressRef.current) : null;
        finalizeCprReport(p1St, p2St, cprHandoffSecRef.current, ms);
    };

    const enterAedOrFinish = (p1Stats, p2Stats = null, handoffSecVal = null) => {
        setCprP1Summary(p1Stats);
        cprP1SummaryRef.current = p1Stats;
        if (cprAedOnRef.current) {
            stopCprTimers();
            setAedPadsPlaced({ rightCollar: false, leftRib: false });
            setAedShockMs(null);
            setAedWarning(null);
            setCprStage('aed_pad');
            playCprTone(1040, 140, 0.16);
        } else {
            finalizeCprReport(p1Stats, p2Stats, handoffSecVal, null);
        }
    };

    // ❤️ CPR 가슴압박 처리 (110 BPM 메트로놈 + 1인/2인 교대 + AED 연계)
    const handleCprPress = (actorPlayer = null) => {
        const st = stateRef.current;
        if (st.playMode !== 'cpr') return;
        const stage = cprStageRef.current;
        const now = performance.now();

        if (stage === 'aed_analyze') {
            setAedWarning('⚠️ 분석 중 환자에게 손을 대면 안 됩니다! 분석을 다시 시작합니다.');
            try { playSound('wrong'); } catch (e) {}
            startAedAnalyze();
            return;
        }
        if (stage === 'aed_shock') {
            handleAedShockTrigger();
            return;
        }
        if (stage === 'aed_pad') return;

        if (stage === 'ready' || stage === 'result') {
            stopCprTimers();
            startTimeRef.current = now;
            setCprPressTimes([now]);
            setCprP1Summary(null);
            setCprHandoffSec(null);
            setCprResult(null);
            setCprStage('p1');
            setPhase('running');
            setCprPulse(true);
            setTimeout(() => setCprPulse(false), 110);
            startGuideMetronome();
            return;
        }

        // 2인 교대 대기 상태 -> 2P가 5초 안에 첫 압박을 누르면 즉시 2주기 시작!
        if (stage === 'handoff') {
            if (actorPlayer === 1) return; // 2P(우Shift/Enter/클릭)만 교대 시작
            if (handoffTimerRef.current) { clearInterval(handoffTimerRef.current); handoffTimerRef.current = null; }
            const hSec = Number(((now - cprHandoffStartRef.current) / 1000).toFixed(2));
            setCprHandoffSec(hSec);
            cprHandoffSecRef.current = hSec;
            setCprPressTimes([now]);
            setCprStage('p2');
            setCprPulse(true);
            setTimeout(() => setCprPulse(false), 110);
            startGuideMetronome();
            return;
        }

        if (stage === 'p1' && cprSubModeRef.current === 'relay' && actorPlayer === 2) return;
        if (stage === 'p2' && actorPlayer === 1) return;

        const nextTimes = [...cprPressRef.current, now];
        setCprPressTimes(nextTimes);
        setCprPulse(true);
        setTimeout(() => setCprPulse(false), 110);
        if (nextTimes.length >= 6 && metronomeTimerRef.current) {
            clearInterval(metronomeTimerRef.current);
            metronomeTimerRef.current = null;
        }
        try { playSound('step'); } catch (e) {}

        if (nextTimes.length >= CPR_TARGET_PRESSES) {
            if (metronomeTimerRef.current) { clearInterval(metronomeTimerRef.current); metronomeTimerRef.current = null; }
            const curStats = calcCprStats(nextTimes);

            if (stage === 'p1' && cprSubModeRef.current === 'relay') {
                // 2인 교대 모드: 1P 30회 완료 -> 5초 바통터치 카운트다운!
                setCprP1Summary(curStats);
                cprP1SummaryRef.current = curStats;
                setCprStage('handoff');
                setCprHandoffLeft(5.0);
                cprHandoffStartRef.current = performance.now();
                playCprTone(1040, 140, 0.16);
                handoffTimerRef.current = setInterval(() => {
                    const left = Math.max(0, 5.0 - (performance.now() - cprHandoffStartRef.current) / 1000);
                    setCprHandoffLeft(Number(left.toFixed(1)));
                    if (left <= 0) {
                        clearInterval(handoffTimerRef.current);
                        handoffTimerRef.current = null;
                    }
                }, 100);
                return;
            }

            if (stage === 'p2') {
                enterAedOrFinish(cprP1SummaryRef.current, curStats, cprHandoffSecRef.current);
            } else {
                enterAedOrFinish(curStats, null, null);
            }
        }
    };

    const handleNextOrRestart = () => {
        const st = stateRef.current;
        if (st.playMode === 'cpr') {
            handleCprPress();
            return;
        }
        if (st.phase === 'result') {
            setCurrentRound(r => r + 1);
            startRound();
        } else if (st.phase === 'ready') {
            startRound();
        } else if (st.phase === 'finished') {
            resetAll(st.playMode, st.targetSec, st.totalRounds);
        }
    };

    const resetAll = (nextMode = playMode, nextTarget = targetSec, nextRounds = totalRounds) => {
        stopLoop();
        setPlayMode(nextMode);
        setTargetSec(nextTarget);
        setTotalRounds(nextRounds);
        setCurrentRound(1);
        setPhase('ready');
        setElapsedSec(0);
        setRecords([]);
        setRoundScore(0);
        setLastRecord(null);
        setP1StopTime(null);
        setP2StopTime(null);
        setP2Wins({ p1: 0, p2: 0 });
        setCprPressTimes([]);
        setCprP1Summary(null);
        setCprHandoffSec(null);
        setCprStage('ready');
        setCprResult(null);
        setAedPadsPlaced({ rightCollar: false, leftRib: false });
        setAedShockMs(null);
        setAedWarning(null);
    };

    // 키보드 조작 (1인용: Space / Enter, PC 2인용: 1P 왼쪽 Shift, 2P 오른쪽 Shift / Enter)
    useEffect(() => {
        const onKeyDown = (e) => {
            if (isTypingTarget(e.target) || e.repeat) return;
            const st = stateRef.current;
            const code = e.code || '';
            const loc = e.location || 0;
            const keyCode = e.keyCode || e.which || 0;

            if (st.playMode === '2p') {
                const isLeftShift = code === 'ShiftLeft' || (loc === 1 && (e.key === 'Shift' || keyCode === 16));
                const isRightShift = code === 'ShiftRight' || (loc === 2 && (e.key === 'Shift' || e.key === 'Process' || keyCode === 16));
                const isEnter = code === 'Enter' || code === 'NumpadEnter' || e.key === 'Enter';

                if (st.phase === 'running') {
                    if (isLeftShift) {
                        e.preventDefault();
                        stop2P(1);
                    } else if (isRightShift || isEnter) {
                        e.preventDefault();
                        stop2P(2);
                    }
                } else if (code === 'Space' || isEnter) {
                    e.preventDefault();
                    handleNextOrRestart();
                }
                return;
            }

            // ❤️ CPR 모드: 1인(Space/Enter) / 2인 교대(1P 좌Shift, 2P 우Shift/Enter) / AED 충격(Space)
            if (st.playMode === 'cpr') {
                const isLeftShift = code === 'ShiftLeft' || (loc === 1 && (e.key === 'Shift' || keyCode === 16));
                const isRightShift = code === 'ShiftRight' || (loc === 2 && (e.key === 'Shift' || e.key === 'Process' || keyCode === 16));
                const isEnter = code === 'Enter' || code === 'NumpadEnter' || e.key === 'Enter';
                const isSpace = code === 'Space';

                if (cprSubModeRef.current === 'relay') {
                    if (isLeftShift) { e.preventDefault(); handleCprPress(1); return; }
                    if (isRightShift || isEnter) { e.preventDefault(); handleCprPress(2); return; }
                    if (isSpace && (cprStageRef.current === 'ready' || cprStageRef.current === 'result' || cprStageRef.current === 'aed_shock' || cprStageRef.current === 'aed_analyze')) {
                        e.preventDefault();
                        handleCprPress(null);
                    }
                } else if (isSpace || isEnter) {
                    e.preventDefault();
                    handleCprPress(null);
                }
                return;
            }

            // 1인용 모드: Space 또는 Enter
            if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') {
                e.preventDefault();
                if (st.phase === 'running') stop1P();
                else handleNextOrRestart();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    // 통계 계산 (1인용)
    const valid1PRecords = playMode === '1p' ? records : [];
    const bestDiff = valid1PRecords.length > 0 ? Math.min(...valid1PRecords.map(r => r.diff)) : null;
    const avgDiff = valid1PRecords.length > 0
        ? (valid1PRecords.reduce((a, r) => a + r.diff, 0) / valid1PRecords.length).toFixed(2)
        : null;

    return (
        <div style={{ width: '100%', maxWidth: '620px', margin: '0 auto', padding: '4px', userSelect: 'none' }}>
            {/* 상단 설정 바 (모드 / 목표 초 / 라운드 수) */}
            <div style={{
                background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                borderRadius: '16px',
                padding: '10px 14px',
                marginBottom: '10px',
                color: '#ffffff',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                boxShadow: '0 6px 18px rgba(15, 23, 42, 0.22)'
            }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    <div style={{ display: 'flex', gap: '5px' }}>
                        <button
                            type="button"
                            onClick={() => resetAll('1p', targetSec, totalRounds)}
                            style={{
                                padding: '4px 10px',
                                borderRadius: '8px',
                                border: playMode === '1p' ? '2px solid #38bdf8' : '1px solid #475569',
                                background: playMode === '1p' ? '#0284c7' : '#1e293b',
                                color: '#ffffff',
                                fontSize: '0.78rem',
                                fontWeight: '900',
                                cursor: 'pointer'
                            }}
                        >
                            👤 1인용 (기록 도전)
                        </button>
                        {isHost && (
                            <button
                                type="button"
                                onClick={() => resetAll('2p', targetSec, totalRounds)}
                                style={{
                                    padding: '4px 10px',
                                    borderRadius: '8px',
                                    border: playMode === '2p' ? '2px solid #f472b6' : '1px solid #475569',
                                    background: playMode === '2p' ? '#db2777' : '#1e293b',
                                    color: '#ffffff',
                                    fontSize: '0.78rem',
                                    fontWeight: '900',
                                    cursor: 'pointer'
                                }}
                            >
                                👥 PC 2인용
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => resetAll('cpr', targetSec, totalRounds)}
                            style={{
                                padding: '4px 10px',
                                borderRadius: '8px',
                                border: playMode === 'cpr' ? '2px solid #f87171' : '1px solid #475569',
                                background: playMode === 'cpr' ? '#dc2626' : '#1e293b',
                                color: '#ffffff',
                                fontSize: '0.78rem',
                                fontWeight: '900',
                                cursor: 'pointer'
                            }}
                        >
                            ❤️ CPR 심폐소생술
                        </button>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.76rem', fontWeight: '850' }}>
                        <span style={{ color: '#94a3b8' }}>목표:</span>
                        {TARGET_OPTIONS.map(sec => (
                            <button
                                key={sec}
                                type="button"
                                disabled={phase === 'running'}
                                onClick={() => resetAll(playMode, sec, totalRounds)}
                                style={{
                                    padding: '3px 7px',
                                    borderRadius: '7px',
                                    border: targetSec === sec ? '1.5px solid #fbbf24' : '1px solid #475569',
                                    background: targetSec === sec ? '#d97706' : '#334155',
                                    color: '#ffffff',
                                    fontSize: '0.74rem',
                                    fontWeight: '900',
                                    cursor: phase === 'running' ? 'not-allowed' : 'pointer'
                                }}
                            >
                                {sec}초
                            </button>
                        ))}
                    </div>
                </div>

                {/* 라운드 선택 & 현재 전적 */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '6px',
                    paddingTop: '6px',
                    borderTop: '1px solid rgba(255,255,255,0.12)',
                    fontSize: '0.82rem',
                    fontWeight: '900'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <span style={{ color: '#94a3b8', fontSize: '0.74rem' }}>라운드:</span>
                        {ROUND_OPTIONS.map(r => (
                            <button
                                key={r}
                                type="button"
                                disabled={phase === 'running'}
                                onClick={() => resetAll(playMode, targetSec, r)}
                                style={{
                                    padding: '2px 7px',
                                    borderRadius: '6px',
                                    border: totalRounds === r ? '1.5px solid #38bdf8' : '1px solid #475569',
                                    background: totalRounds === r ? '#0369a1' : '#1e293b',
                                    color: '#ffffff',
                                    fontSize: '0.72rem',
                                    fontWeight: '900',
                                    cursor: phase === 'running' ? 'not-allowed' : 'pointer'
                                }}
                            >
                                {r}R
                            </button>
                        ))}
                    </div>

                    {playMode === '2p' ? (
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <span style={{ color: '#60a5fa' }}>1P {p2Wins.p1}승</span>
                            <span style={{ color: '#94a3b8' }}>:</span>
                            <span style={{ color: '#fb7185' }}>2P {p2Wins.p2}승</span>
                        </div>
                    ) : (
                        <div style={{ display: 'flex', gap: '10px' }}>
                            <span style={{ color: '#38bdf8' }}>진행 {currentRound}/{totalRounds}R</span>
                            {bestDiff !== null && <span style={{ color: '#34d399' }}>최고 오차 {bestDiff.toFixed(2)}초</span>}
                            <span style={{ color: '#fbbf24' }}>+{roundScore}점</span>
                        </div>
                    )}
                </div>
            </div>

            {/* 메인 카드: ❤️ CPR 심폐소생술 모드 (110 BPM 메트로놈 + 2인 교대 릴레이 + AED 3단계 미션) */}
            {playMode === 'cpr' ? (() => {
                const pressCount = cprPressTimes.length;
                const isPressingStage = cprStage === 'p1' || cprStage === 'p2';
                const isCprBlinded = isPressingStage && pressCount >= 6;
                let liveBpm = 0;
                if (pressCount >= 2) {
                    const recentStart = Math.max(0, pressCount - 4);
                    const dt = (cprPressTimes[pressCount - 1] - cprPressTimes[recentStart]) / 1000;
                    if (dt > 0.05) liveBpm = Math.round(((pressCount - 1 - recentStart) / dt) * 60);
                }
                const inGoldenZone = liveBpm >= 100 && liveBpm <= 120;

                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {/* CPR 세부 옵션 바 (1인 / 2인 교대 · 110 BPM 메트로놈 · AED 미션) */}
                        <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: '6px',
                            background: '#fff1f2',
                            border: '1.5px solid #fda4af',
                            borderRadius: '12px',
                            padding: '6px 10px'
                        }}>
                            <div style={{ display: 'flex', gap: '5px' }}>
                                <button
                                    type="button"
                                    onClick={() => { setCprSubMode('1p'); resetAll('cpr', targetSec, totalRounds); }}
                                    style={{
                                        padding: '4px 9px', borderRadius: '8px', cursor: 'pointer', fontSize: '0.76rem', fontWeight: '900',
                                        border: cprSubMode === '1p' ? '2px solid #dc2626' : '1px solid #fda4af',
                                        background: cprSubMode === '1p' ? '#dc2626' : '#ffffff',
                                        color: cprSubMode === '1p' ? '#ffffff' : '#991b1b'
                                    }}
                                >
                                    👤 1인 CPR (30회)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setCprSubMode('relay'); resetAll('cpr', targetSec, totalRounds); }}
                                    style={{
                                        padding: '4px 9px', borderRadius: '8px', cursor: 'pointer', fontSize: '0.76rem', fontWeight: '900',
                                        border: cprSubMode === 'relay' ? '2px solid #dc2626' : '1px solid #fda4af',
                                        background: cprSubMode === 'relay' ? '#dc2626' : '#ffffff',
                                        color: cprSubMode === 'relay' ? '#ffffff' : '#991b1b'
                                    }}
                                >
                                    🚑 2인 교대 릴레이 (60회)
                                </button>
                            </div>
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                <button
                                    type="button"
                                    onClick={() => setCprMetronomeOn(v => !v)}
                                    style={{
                                        padding: '3px 8px', borderRadius: '7px', cursor: 'pointer', fontSize: '0.72rem', fontWeight: '900',
                                        border: cprMetronomeOn ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                                        background: cprMetronomeOn ? '#e0f2fe' : '#ffffff',
                                        color: cprMetronomeOn ? '#0369a1' : '#64748b'
                                    }}
                                >
                                    {cprMetronomeOn ? '🎵 110 BPM 가이드 ON' : '🔇 가이드 OFF'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setCprAedOn(v => !v)}
                                    style={{
                                        padding: '3px 8px', borderRadius: '7px', cursor: 'pointer', fontSize: '0.72rem', fontWeight: '900',
                                        border: cprAedOn ? '1.5px solid #d97706' : '1px solid #cbd5e1',
                                        background: cprAedOn ? '#fef3c7' : '#ffffff',
                                        color: cprAedOn ? '#b45309' : '#64748b'
                                    }}
                                >
                                    {cprAedOn ? '⚡ AED 미션 ON' : '⚡ AED 미션 OFF'}
                                </button>
                            </div>
                        </div>

                        <div
                            onClick={() => { if (cprStage !== 'aed_pad') handleCprPress(null); }}
                            style={{
                                minHeight: '320px',
                                borderRadius: '24px',
                                padding: '22px 20px',
                                background: cprStage === 'result'
                                    ? (cprResult?.grade?.rescued
                                        ? 'linear-gradient(145deg, #064e3b 0%, #065f46 100%)'
                                        : 'linear-gradient(145deg, #7f1d1d 0%, #450a0a 100%)')
                                    : cprStage.startsWith('aed')
                                        ? 'linear-gradient(145deg, #0f172a 0%, #1e3a8a 100%)'
                                        : cprStage === 'handoff'
                                            ? 'linear-gradient(145deg, #7c2d12 0%, #c2410c 100%)'
                                            : isCprBlinded
                                                ? 'linear-gradient(145deg, #18181b 0%, #3f1d2e 100%)'
                                                : 'linear-gradient(145deg, #450a0a 0%, #991b1b 100%)',
                                border: cprStage.startsWith('aed') ? '3px solid #facc15' : isCprBlinded ? '3px solid #f43f5e' : '3px solid #fca5a5',
                                color: '#ffffff',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                textAlign: 'center',
                                gap: '12px',
                                cursor: cprStage === 'aed_pad' ? 'default' : 'pointer',
                                boxShadow: '0 14px 36px rgba(153, 27, 27, 0.35)'
                            }}
                        >
                            <div style={{
                                fontSize: '0.82rem',
                                fontWeight: '900',
                                background: 'rgba(255,255,255,0.16)',
                                padding: '4px 14px',
                                borderRadius: '999px'
                            }}>
                                {cprStage.startsWith('aed')
                                    ? '⚡ AED 자동심장충격기 골든타임 미션'
                                    : cprSubMode === 'relay'
                                        ? '🚑 2인 교대 CPR 릴레이 · 1P 30회(좌Shift) → 5초 내 교대 → 2P 30회(우Shift/Enter)'
                                        : '🚑 대한심폐소생협회 표준 · 목표 분당 100~120회 (30회 압박)'}
                            </div>

                            {/* 1. 대기 화면 */}
                            {cprStage === 'ready' && (
                                <>
                                    <div style={{ fontSize: '3.6rem', lineHeight: 1 }}>❤️‍🔥</div>
                                    <div style={{ fontSize: '1.3rem', fontWeight: '950', color: '#fef08a' }}>
                                        {cprSubMode === 'relay' ? '2인 교대 CPR 릴레이 + AED 챌린지' : '블라인드 CPR 심폐소생술 + AED 챌린지'}
                                    </div>
                                    <div style={{ fontSize: '0.92rem', color: '#fecaca', fontWeight: '800', lineHeight: 1.55, wordBreak: 'keep-all' }}>
                                        처음 <strong>5회</strong> 동안 <strong>110 BPM 가이드음 & 실시간 BPM</strong>으로 리듬을 익힌 뒤,<br />
                                        <strong>6회부터 무음 블라인드!</strong> {cprSubMode === 'relay' ? '1P(좌Shift) 30회 → 2P(우Shift/Enter) 30회 교대 후 ' : '30회 압박 후 '}
                                        {cprAedOn ? '⚡ AED 3단계 미션까지 완수하세요!' : '정확한 속도를 측정합니다!'}
                                    </div>
                                    <div style={{
                                        marginTop: '4px', padding: '11px 28px', borderRadius: '14px',
                                        background: '#ffffff', color: '#b91c1c', fontSize: '1.05rem', fontWeight: '950',
                                        boxShadow: '0 8px 20px rgba(0,0,0,0.28)'
                                    }}>
                                        ✋ 첫 번째 가슴압박 시작! ({cprSubMode === 'relay' ? '1P 좌Shift / 클릭' : '클릭 / 터치 / Space'})
                                    </div>
                                </>
                            )}

                            {/* 2. 가슴압박 진행 (p1 / p2) */}
                            {isPressingStage && (
                                <>
                                    {cprSubMode === 'relay' && (
                                        <span style={{
                                            padding: '3px 12px', borderRadius: '999px', fontWeight: '950', fontSize: '0.84rem',
                                            background: cprStage === 'p1' ? '#2563eb' : '#e11d48'
                                        }}>
                                            {cprStage === 'p1' ? '👤 1P 압박 중 (좌 Shift)' : '👤 2P 교대 압박 중 (우 Shift / Enter)'}
                                        </span>
                                    )}
                                    <div style={{ fontSize: '4rem', lineHeight: 1, transform: cprPulse ? 'scale(1.24)' : 'scale(1)', transition: 'transform 0.08s ease' }}>
                                        ❤️
                                    </div>
                                    <div style={{ fontSize: '2.5rem', fontWeight: '950', fontFamily: 'monospace' }}>
                                        {pressCount} <span style={{ fontSize: '1.35rem', color: '#fca5a5' }}>/ {CPR_TARGET_PRESSES}회</span>
                                    </div>
                                    <div style={{ width: '100%', maxWidth: '360px', height: '12px', borderRadius: '999px', background: 'rgba(255,255,255,0.2)', overflow: 'hidden' }}>
                                        <div style={{ width: `${Math.min(100, (pressCount / CPR_TARGET_PRESSES) * 100)}%`, height: '100%', background: 'linear-gradient(90deg, #f87171 0%, #fbbf24 100%)', transition: 'width 0.08s ease' }} />
                                    </div>
                                    <div style={{
                                        padding: '8px 16px', borderRadius: '12px',
                                        background: isCprBlinded ? 'rgba(244, 63, 94, 0.28)' : inGoldenZone ? 'rgba(34, 197, 94, 0.3)' : 'rgba(255,255,255,0.14)',
                                        border: isCprBlinded ? '1.5px solid #fb7185' : '1px solid rgba(255,255,255,0.3)',
                                        fontSize: '1rem', fontWeight: '950',
                                        color: isCprBlinded ? '#fde047' : inGoldenZone ? '#86efac' : '#ffffff'
                                    }}>
                                        {isCprBlinded
                                            ? '🙈 무음 & BPM 블라인드! 지금 리듬을 끝까지 유지하세요!'
                                            : pressCount < 2
                                                ? '🎵 110 BPM 비프음에 맞춰 일정하게 압박하세요!'
                                                : `실시간 속도: ${liveBpm} BPM ${inGoldenZone ? '✅ 골든존 (100~120)!' : liveBpm < 100 ? '⬆️ 조금 더 빠르게!' : '⬇️ 조금만 천천히!'}`}
                                    </div>
                                </>
                            )}

                            {/* 3. 2인 교대 바통터치 (5초 제한) */}
                            {cprStage === 'handoff' && (
                                <>
                                    <div style={{ fontSize: '2.2rem', fontWeight: '950', color: '#fde047' }}>
                                        🔄 2P 즉시 교대하세요!
                                    </div>
                                    <div style={{ fontSize: '3.6rem', fontWeight: '950', fontFamily: 'monospace', color: cprHandoffLeft <= 2 ? '#fca5a5' : '#ffffff' }}>
                                        {cprHandoffLeft.toFixed(1)}초
                                    </div>
                                    <div style={{ fontSize: '0.96rem', fontWeight: '850', color: '#ffedd5' }}>
                                        1P 완료 ({cprP1Summary?.bpm} BPM)! 가슴압박 중단 5초 이내에<br />
                                        <strong>2P가 [오른쪽 Shift / Enter / 클릭]</strong>으로 바로 이어가세요!
                                    </div>
                                </>
                            )}

                            {/* 4. ⚡ AED 1단계: 패드 부착 */}
                            {cprStage === 'aed_pad' && (
                                <>
                                    <div style={{ fontSize: '1.22rem', fontWeight: '950', color: '#fde047' }}>
                                        ⚡ 1단계: AED 패드 2개를 올바른 위치에 부착하세요!
                                    </div>
                                    <div style={{ position: 'relative', width: '240px', height: '180px', background: 'rgba(255,255,255,0.08)', borderRadius: '18px', border: '1.5px solid rgba(147,197,253,0.4)' }}>
                                        {/* 상반신 실루엣 */}
                                        <svg viewBox="0 0 240 180" width="240" height="180" style={{ position: 'absolute', inset: 0 }}>
                                            <circle cx="120" cy="26" r="18" fill="#cbd5e1" opacity="0.35" />
                                            <path d="M 55 180 L 65 65 Q 120 45 175 65 L 185 180 Z" fill="#cbd5e1" opacity="0.28" stroke="#93c5fd" strokeWidth="1.5" />
                                            <text x="120" y="95" textAnchor="middle" fill="#94a3b8" fontSize="11" fontWeight="800">환자 앞가슴 (마주본 방향)</text>
                                        </svg>
                                        {/* 정답 1: 환자 우측 쇄골 아래 (화면 왼쪽 상단) */}
                                        <button
                                            type="button"
                                            onClick={(e) => { e.stopPropagation(); handleAedPadClick('rightCollar'); }}
                                            style={{
                                                position: 'absolute', top: '62px', left: '66px',
                                                padding: '6px 8px', borderRadius: '9px', cursor: 'pointer', fontSize: '0.72rem', fontWeight: '950',
                                                border: aedPadsPlaced.rightCollar ? '2px solid #4ade80' : '2px dashed #fde047',
                                                background: aedPadsPlaced.rightCollar ? '#16a34a' : 'rgba(250,204,21,0.22)',
                                                color: '#ffffff'
                                            }}
                                        >
                                            {aedPadsPlaced.rightCollar ? '✅ 우측 쇄골' : '우측 쇄골 아래'}
                                        </button>
                                        {/* 오답 함정: 배 중앙 */}
                                        <button
                                            type="button"
                                            onClick={(e) => { e.stopPropagation(); handleAedPadClick('wrong'); }}
                                            style={{
                                                position: 'absolute', bottom: '18px', left: '92px',
                                                padding: '5px 8px', borderRadius: '9px', cursor: 'pointer', fontSize: '0.68rem', fontWeight: '850',
                                                border: '1.5px dashed rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.1)', color: '#cbd5e1'
                                            }}
                                        >
                                            배 중앙
                                        </button>
                                        {/* 정답 2: 환자 좌측 겨드랑이 아래 갈비뼈 (화면 오른쪽 하단) */}
                                        <button
                                            type="button"
                                            onClick={(e) => { e.stopPropagation(); handleAedPadClick('leftRib'); }}
                                            style={{
                                                position: 'absolute', bottom: '36px', right: '42px',
                                                padding: '6px 8px', borderRadius: '9px', cursor: 'pointer', fontSize: '0.72rem', fontWeight: '950',
                                                border: aedPadsPlaced.leftRib ? '2px solid #4ade80' : '2px dashed #fde047',
                                                background: aedPadsPlaced.leftRib ? '#16a34a' : 'rgba(250,204,21,0.22)',
                                                color: '#ffffff'
                                            }}
                                        >
                                            {aedPadsPlaced.leftRib ? '✅ 좌측 옆구리' : '좌측 겨드랑이 아래'}
                                        </button>
                                    </div>
                                    {aedWarning && <div style={{ fontSize: '0.82rem', color: '#fca5a5', fontWeight: '900' }}>{aedWarning}</div>}
                                </>
                            )}

                            {/* 5. ⚡ AED 2단계: 분석 중 손 떼기 */}
                            {cprStage === 'aed_analyze' && (
                                <>
                                    <div style={{ fontSize: '1.4rem', fontWeight: '950', color: '#fde047' }}>
                                        🔍 2단계: 심장 리듬 분석 중...
                                    </div>
                                    <div style={{ fontSize: '3.6rem', fontWeight: '950', fontFamily: 'monospace', color: '#38bdf8' }}>
                                        {aedAnalyzeLeft.toFixed(1)}s
                                    </div>
                                    <div style={{ fontSize: '1.05rem', fontWeight: '950', color: '#fca5a5', background: 'rgba(220,38,38,0.25)', padding: '8px 18px', borderRadius: '12px' }}>
                                        🚫 모두 환자에게서 물러나세요! (클릭·키보드 금지!)
                                    </div>
                                    {aedWarning && <div style={{ fontSize: '0.84rem', color: '#fef08a', fontWeight: '900' }}>{aedWarning}</div>}
                                </>
                            )}

                            {/* 6. ⚡ AED 3단계: 전기 충격 버튼 */}
                            {cprStage === 'aed_shock' && (
                                <>
                                    <div style={{ fontSize: '1.45rem', fontWeight: '950', color: '#fde047' }}>
                                        ⚡ 3단계: 제세동(전기 충격) 필요!
                                    </div>
                                    <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); handleAedShockTrigger(); }}
                                        style={{
                                            padding: '22px 46px',
                                            borderRadius: '20px',
                                            border: '3px solid #fef08a',
                                            background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                                            color: '#ffffff',
                                            fontSize: '1.55rem',
                                            fontWeight: '950',
                                            cursor: 'pointer',
                                            boxShadow: '0 0 32px rgba(239, 68, 68, 0.75)'
                                        }}
                                    >
                                        ⚡ 지금 충격 버튼 누르기! (Space)
                                    </button>
                                </>
                            )}

                            {/* 7. 최종 종합 결과 */}
                            {cprStage === 'result' && cprResult && (
                                <>
                                    <div style={{ fontSize: '3rem', fontWeight: '950', fontFamily: 'monospace', lineHeight: 1.05 }}>
                                        {cprResult.bpm} <span style={{ fontSize: '1.35rem' }}>BPM</span>
                                    </div>
                                    <div style={{ fontSize: '1.2rem', fontWeight: '950', color: cprResult.grade.color }}>
                                        {cprResult.grade.label}
                                    </div>
                                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center', fontSize: '0.84rem', fontWeight: '850' }}>
                                        {cprResult.p2Stats ? (
                                            <>
                                                <span style={{ background: 'rgba(37,99,235,0.3)', padding: '5px 10px', borderRadius: '9px' }}>1P: {cprResult.p1Stats.bpm} BPM</span>
                                                <span style={{ background: 'rgba(225,29,72,0.3)', padding: '5px 10px', borderRadius: '9px' }}>2P: {cprResult.p2Stats.bpm} BPM</span>
                                                <span style={{ background: 'rgba(255,255,255,0.15)', padding: '5px 10px', borderRadius: '9px' }}>
                                                    교대 공백: <strong>{cprResult.handoffSec}초</strong> {cprResult.handoffSec <= 5 ? '✅(+20)' : '⚠️'}
                                                </span>
                                            </>
                                        ) : (
                                            <span style={{ background: 'rgba(255,255,255,0.14)', padding: '5px 10px', borderRadius: '9px' }}>
                                                ⏱️ 30회: <strong>{cprResult.totalSec}초</strong>
                                            </span>
                                        )}
                                        <span style={{ background: 'rgba(255,255,255,0.14)', padding: '5px 10px', borderRadius: '9px' }}>
                                            📊 균일도: <strong>{cprResult.consistency}%</strong>
                                        </span>
                                        {cprResult.shockMs !== null && (
                                            <span style={{ background: 'rgba(250,204,21,0.22)', color: '#fef08a', padding: '5px 10px', borderRadius: '9px' }}>
                                                ⚡ AED 충격: <strong>{cprResult.shockMs}ms</strong> (+50)
                                            </span>
                                        )}
                                        <span style={{ background: 'rgba(34,197,94,0.28)', color: '#86efac', padding: '5px 12px', borderRadius: '9px', fontWeight: '950' }}>
                                            총 +{cprResult.totalPts}점
                                        </span>
                                    </div>
                                    <div style={{
                                        marginTop: '6px', padding: '10px 26px', borderRadius: '12px',
                                        background: '#ffffff', color: '#0f172a', fontWeight: '950', fontSize: '0.96rem'
                                    }}>
                                        🔄 다시 심폐소생술 도전하기 (클릭 / Space)
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                );
            })() : (
            <div
                onClick={() => {
                    if (playMode === '1p') {
                        if (phase === 'running') stop1P();
                        else handleNextOrRestart();
                    } else if (phase !== 'running') {
                        handleNextOrRestart();
                    }
                }}
                style={{
                    minHeight: '300px',
                    borderRadius: '24px',
                    padding: '24px 20px',
                    background: phase === 'running'
                        ? (isBlinded
                            ? 'linear-gradient(145deg, #020617 0%, #1e1b4b 60%, #312e81 100%)'
                            : 'linear-gradient(145deg, #0f172a 0%, #1e3a8a 100%)')
                        : phase === 'result' || phase === 'finished'
                            ? 'linear-gradient(145deg, #1e1b4b 0%, #312e81 100%)'
                            : 'linear-gradient(145deg, #1e293b 0%, #0f172a 100%)',
                    border: isBlinded ? '3px solid #a78bfa' : '3px solid #38bdf8',
                    color: '#ffffff',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    gap: '12px',
                    cursor: (playMode === '1p' || phase !== 'running') ? 'pointer' : 'default',
                    boxShadow: '0 14px 36px rgba(15, 23, 42, 0.32)',
                    position: 'relative',
                    overflow: 'hidden'
                }}
            >
                <div style={{
                    fontSize: '0.84rem',
                    fontWeight: '900',
                    background: 'rgba(255,255,255,0.14)',
                    padding: '4px 14px',
                    borderRadius: '999px',
                    letterSpacing: '0.04em'
                }}>
                    ROUND {currentRound} / {totalRounds} · 목표 {targetSec}.00초
                </div>

                {/* 메인 시계 숫자 표시 */}
                {phase === 'ready' && (
                    <>
                        <div style={{ fontSize: '3.6rem', fontWeight: '950', fontFamily: 'monospace', color: '#38bdf8', lineHeight: 1.1 }}>
                            {targetSec}.00s
                        </div>
                        <div style={{ fontSize: '1.05rem', fontWeight: '850', color: '#e2e8f0', lineHeight: 1.5, wordBreak: 'keep-all' }}>
                            시작 후 <strong>{blindStartSec}초</strong>가 지나면 숫자가 가려집니다!<br />
                            정확히 <strong style={{ color: '#fde047' }}>{targetSec}.00초</strong>에 멈춰보세요!
                        </div>
                        <div style={{
                            marginTop: '6px',
                            padding: '11px 28px',
                            borderRadius: '14px',
                            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                            color: '#ffffff',
                            fontSize: '1.08rem',
                            fontWeight: '950',
                            boxShadow: '0 8px 20px rgba(16, 185, 129, 0.38)'
                        }}>
                            ▶ 시작하기 (클릭 / 터치 / Space)
                        </div>
                    </>
                )}

                {phase === 'running' && (
                    <>
                        <div style={{
                            fontSize: '4.4rem',
                            fontWeight: '950',
                            fontFamily: 'monospace',
                            lineHeight: 1,
                            color: isBlinded ? '#c4b5fd' : '#38bdf8',
                            textShadow: isBlinded ? '0 0 24px rgba(167, 139, 250, 0.65)' : '0 0 20px rgba(56, 189, 248, 0.45)'
                        }}>
                            {isBlinded ? '??.??' : elapsedSec.toFixed(2)}
                        </div>

                        <div style={{ fontSize: '1rem', fontWeight: '900', color: isBlinded ? '#fde047' : '#cbd5e1' }}>
                            {isBlinded
                                ? `🙈 블라인드 작동! 속으로 세다가 ${targetSec}.00초에 멈추세요!`
                                : `👀 ${blindStartSec}초까지 리듬을 익히세요...`}
                        </div>

                        {playMode === '2p' ? (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', width: '100%', maxWidth: '420px', marginTop: '8px' }}>
                                <button
                                    type="button"
                                    disabled={p1StopTime !== null}
                                    onClick={(e) => { e.stopPropagation(); stop2P(1); }}
                                    style={{
                                        padding: '14px 10px',
                                        borderRadius: '14px',
                                        border: '2px solid #60a5fa',
                                        background: p1StopTime !== null ? '#1e3a8a' : '#2563eb',
                                        color: '#ffffff',
                                        fontWeight: '950',
                                        fontSize: '0.96rem',
                                        cursor: p1StopTime !== null ? 'default' : 'pointer'
                                    }}
                                >
                                    {p1StopTime !== null ? '✅ 1P 멈춤 완료!' : '1P 멈추기 (좌 Shift)'}
                                </button>
                                <button
                                    type="button"
                                    disabled={p2StopTime !== null}
                                    onClick={(e) => { e.stopPropagation(); stop2P(2); }}
                                    style={{
                                        padding: '14px 10px',
                                        borderRadius: '14px',
                                        border: '2px solid #fda4af',
                                        background: p2StopTime !== null ? '#881337' : '#e11d48',
                                        color: '#ffffff',
                                        fontWeight: '950',
                                        fontSize: '0.96rem',
                                        cursor: p2StopTime !== null ? 'default' : 'pointer'
                                    }}
                                >
                                    {p2StopTime !== null ? '✅ 2P 멈춤 완료!' : '2P 멈추기 (우 Shift / Enter)'}
                                </button>
                            </div>
                        ) : (
                            <div style={{
                                marginTop: '6px',
                                padding: '12px 32px',
                                borderRadius: '14px',
                                background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                                color: '#ffffff',
                                fontSize: '1.12rem',
                                fontWeight: '950',
                                boxShadow: '0 8px 22px rgba(239, 68, 68, 0.4)'
                            }}>
                                ✋ 지금 멈추기! (클릭 / Space)
                            </div>
                        )}
                    </>
                )}

                {(phase === 'result' || phase === 'finished') && lastRecord && (
                    playMode === '2p' ? (
                        <>
                            <div style={{ fontSize: '1.8rem', fontWeight: '950', color: '#fde047' }}>
                                {lastRecord.winner === '무승부' ? '🤝 완벽한 무승부!' : `🏆 ${lastRecord.winner} 라운드 승리!`}
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', width: '100%', maxWidth: '420px' }}>
                                <div style={{ background: 'rgba(37,99,235,0.28)', border: '1.5px solid #60a5fa', borderRadius: '14px', padding: '12px' }}>
                                    <div style={{ fontSize: '0.82rem', color: '#93c5fd', fontWeight: '900' }}>1P 기록</div>
                                    <div style={{ fontSize: '1.7rem', fontWeight: '950', fontFamily: 'monospace' }}>{lastRecord.p1.toFixed(2)}s</div>
                                    <div style={{ fontSize: '0.82rem', color: '#fde047', fontWeight: '850' }}>오차 {lastRecord.d1.toFixed(2)}초</div>
                                </div>
                                <div style={{ background: 'rgba(225,29,72,0.28)', border: '1.5px solid #fda4af', borderRadius: '14px', padding: '12px' }}>
                                    <div style={{ fontSize: '0.82rem', color: '#fda4af', fontWeight: '900' }}>2P 기록</div>
                                    <div style={{ fontSize: '1.7rem', fontWeight: '950', fontFamily: 'monospace' }}>{lastRecord.p2.toFixed(2)}s</div>
                                    <div style={{ fontSize: '0.82rem', color: '#fde047', fontWeight: '850' }}>오차 {lastRecord.d2.toFixed(2)}초</div>
                                </div>
                            </div>
                            <div style={{
                                marginTop: '6px',
                                padding: '10px 26px',
                                borderRadius: '12px',
                                background: '#10b981',
                                fontWeight: '950',
                                fontSize: '1rem'
                            }}>
                                {phase === 'finished' ? '🔄 새 게임 시작 (Space)' : `▶ 다음 라운드 (${currentRound + 1}/${totalRounds})`}
                            </div>
                        </>
                    ) : (
                        <>
                            <div style={{ fontSize: '3.9rem', fontWeight: '950', fontFamily: 'monospace', lineHeight: 1, color: '#ffffff' }}>
                                {lastRecord.time.toFixed(2)}s
                            </div>
                            <div style={{ fontSize: '1.35rem', fontWeight: '950', color: lastRecord.grade.color }}>
                                {lastRecord.grade.label}
                            </div>
                            <div style={{
                                fontSize: '0.96rem',
                                fontWeight: '850',
                                background: 'rgba(255,255,255,0.12)',
                                padding: '6px 16px',
                                borderRadius: '10px'
                            }}>
                                목표 {targetSec}.00초 대비 오차 <strong style={{ color: '#fde047' }}>{lastRecord.diff.toFixed(2)}초</strong> (+{lastRecord.pts}점)
                            </div>
                            <div style={{
                                marginTop: '6px',
                                padding: '10px 26px',
                                borderRadius: '12px',
                                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                fontWeight: '950',
                                fontSize: '1rem'
                            }}>
                                {phase === 'finished'
                                    ? `🏆 ${totalRounds}R 완료! 평균 오차 ${avgDiff}초 · 재도전`
                                    : `▶ 다음 라운드 (${currentRound + 1}/${totalRounds})`}
                            </div>
                        </>
                    )
                )}
            </div>
            )}

            {/* 하단 라운드별 기록 보드 */}
            {records.length > 0 && (
                <div style={{
                    marginTop: '10px',
                    background: '#ffffff',
                    borderRadius: '14px',
                    border: '1.5px solid #e2e8f0',
                    padding: '10px 12px'
                }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', fontSize: '0.82rem', fontWeight: '900', color: '#334155' }}>
                        <span>📊 라운드별 기록</span>
                        {playMode === '1p' && avgDiff !== null && (
                            <span style={{ color: '#2563eb' }}>평균 오차: {avgDiff}초</span>
                        )}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(5, records.length)}, minmax(0, 1fr))`, gap: '6px' }}>
                        {records.map((r, idx) => (
                            <div
                                key={idx}
                                style={{
                                    padding: '6px 4px',
                                    borderRadius: '10px',
                                    background: playMode === '1p' && r.diff === bestDiff ? '#ecfdf5' : '#f8fafc',
                                    border: playMode === '1p' && r.diff === bestDiff ? '1.5px solid #10b981' : '1px solid #e2e8f0',
                                    textAlign: 'center'
                                }}
                            >
                                <div style={{ fontSize: '0.7rem', fontWeight: '850', color: '#64748b' }}>
                                    {r.round}R {playMode === '1p' && r.diff === bestDiff ? '🏆' : ''}
                                </div>
                                {playMode === '2p' ? (
                                    <div style={{ fontSize: '0.76rem', fontWeight: '950', color: '#0f172a' }}>
                                        {r.winner}
                                    </div>
                                ) : (
                                    <>
                                        <div style={{ fontSize: '0.88rem', fontWeight: '950', color: '#0f172a' }}>{r.time.toFixed(2)}s</div>
                                        <div style={{ fontSize: '0.68rem', fontWeight: '850', color: '#2563eb' }}>±{r.diff.toFixed(2)}s</div>
                                    </>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <GameFinishBanner
                show={phase === 'finished'}
                type="win"
                title={playMode === '2p'
                    ? (p2Wins.p1 > p2Wins.p2 ? `🏆 1P 최종 승리! (${p2Wins.p1}:${p2Wins.p2})` : p2Wins.p2 > p2Wins.p1 ? `🏆 2P 최종 승리! (${p2Wins.p2}:${p2Wins.p1})` : `🤝 최종 무승부! (${p2Wins.p1}:${p2Wins.p2})`)
                    : `⏱️ 블라인드 ${targetSec} 완료!`}
                subtitle={playMode === '2p'
                    ? `총 ${totalRounds}라운드 대결 완료!`
                    : `평균 오차 ${avgDiff}초 · 최고 오차 ${bestDiff !== null ? bestDiff.toFixed(2) : '0.00'}초`}
                scoreText={playMode === '2p' ? `${p2Wins.p1} : ${p2Wins.p2}` : `+${roundScore}점`}
                onRestart={() => resetAll(playMode, targetSec, totalRounds)}
                restartText="다시 도전하기"
            />
        </div>
    );
}
