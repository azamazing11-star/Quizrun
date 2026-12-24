import React, { useState, useEffect, useRef } from 'react';
import { playSound } from '../utils/audio';
import RhythmBoxingStage from './RhythmBoxingStage';

// 펀치 등급 판정 헬퍼
function getSpeedGrade(kmh) {
    if (kmh >= 65) return { label: '⚡ 라이트닝 피스트 (세계 챔피언급!)', color: '#fbbf24' };
    if (kmh >= 50) return { label: '🔥 음속 잽 (프로 복서급!)', color: '#38bdf8' };
    if (kmh >= 36) return { label: '💨 날카로운 스트레이트!', color: '#34d399' };
    return { label: '🥊 워밍업 잽!', color: '#cbd5e1' };
}

function getPowerGrade(kgf) {
    if (kgf >= 850) return { label: '💥 핵주먹 KO! (오락실 신기록!)', color: '#f87171' };
    if (kgf >= 680) return { label: '🔥 헤비급 강타!', color: '#fb923c' };
    if (kgf >= 500) return { label: '💪 묵직한 한 방!', color: '#fbbf24' };
    return { label: '🥊 가벼운 스윙!', color: '#cbd5e1' };
}

// Web Audio API 타격 임팩트 사운드
let punchAudioCtx = null;
function playPunchImpactSound(intensity = 0.8) {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!punchAudioCtx) punchAudioCtx = new AudioCtx();
        if (punchAudioCtx.state === 'suspended') punchAudioCtx.resume();
        const osc = punchAudioCtx.createOscillator();
        const gain = punchAudioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(160 + intensity * 95, punchAudioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(36, punchAudioCtx.currentTime + 0.18);
        gain.gain.setValueAtTime(Math.min(0.42, 0.18 + intensity * 0.22), punchAudioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, punchAudioCtx.currentTime + 0.2);
        osc.connect(gain);
        gain.connect(punchAudioCtx.destination);
        osc.start();
        osc.stop(punchAudioCtx.currentTime + 0.2);
    } catch (e) {}
}

const GAME_MODES = [
    { id: 'free', icon: '🥊', label: '자유 측정', desc: '잽 스피드 & 훅·어퍼 파워 측정' },
    { id: 'dual', icon: '🥊🥊', label: '쌍펀치', desc: '폰 2개로 왼손·오른손 원-투 콤보!' },
    { id: 'rhythm', icon: '🎵', label: '리듬 복싱', desc: '유튜브·MP3 비트에 맞춰 펀치!' },
    { id: 'rush', icon: '🔥', label: '10초 연타', desc: '10초 동안 콤보 연타 누적 파워' },
    { id: 'raid', icon: '🧱', label: '보스 레이드', desc: '전원 협동으로 보스 HP 격파!' },
    { id: 'command', icon: '🎯', label: '펀치 지령', desc: '랜덤 지령(잽·훅·어퍼) 순발력 대결' },
    { id: 'duel', icon: '🏆', label: '1:1 토너먼트', desc: '오락실 1:1 게이지 승부' }
];

function getBoxingWeightClass(maxPower, totalHits, avgExt) {
    const score = maxPower * 0.65 + totalHits * 8 + avgExt * 1.8;
    if (score >= 780) return { tier: '🏆 헤비급 월드 챔피언', color: '#fde047' };
    if (score >= 620) return { tier: '🔥 미들급 프로 파이터', color: '#fb923c' };
    if (score >= 480) return { tier: '⚡ 웰터급 스트라이커', color: '#38bdf8' };
    if (score >= 340) return { tier: '💨 라이트급 스피드스터', color: '#34d399' };
    return { tier: '🥊 플라이급 루키', color: '#cbd5e1' };
}

const COMMAND_META = {
    JAB: { icon: '⚡', label: '잽! (JAB)', color: '#38bdf8', bg: 'linear-gradient(135deg, #0284c7 0%, #1d4ed8 100%)' },
    HOOK: { icon: '💥', label: '훅! (HOOK)', color: '#f87171', bg: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)' },
    UPPERCUT: { icon: '🔥', label: '어퍼컷! (UPPER)', color: '#fbbf24', bg: 'linear-gradient(135deg, #ea580c 0%, #b45309 100%)' }
};

const LIVE_DIRECTIVES = [
    { id: 'JAB', icon: '⚡', label: '지금 잽! (JAB)', sub: '팔을 빠르고 길게 뻗어 잽을 날리세요!', bg: 'linear-gradient(135deg, #0284c7 0%, #1d4ed8 100%)', border: '#38bdf8' },
    { id: 'HOOK', icon: '💥', label: '지금 훅! (HOOK)', sub: '옆으로 강하게 회전하며 파워 훅!', bg: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)', border: '#f87171' },
    { id: 'UPPERCUT', icon: '🔥', label: '어퍼컷! (UPPER)', sub: '아래에서 위로 힘껏 올려치세요!', bg: 'linear-gradient(135deg, #ea580c 0%, #b45309 100%)', border: '#fbbf24' },
    { id: 'COMBO', icon: '🥊🥊', label: '원-투 연타 콤보!', sub: '쉬지 말고 연속 펀치 러시!!', bg: 'linear-gradient(135deg, #7c3aed 0%, #db2777 100%)', border: '#f472b6' },
    { id: 'GO', icon: '🚀', label: '전원 공격 개시!', sub: '지금 바로 힘껏 펀치를 시작하세요!', bg: 'linear-gradient(135deg, #059669 0%, #047857 100%)', border: '#34d399' },
    { id: 'STOP', icon: '🛑', label: '잠시 스톱!', sub: '호스트의 다음 지령을 기다려 주세요!', bg: 'linear-gradient(135deg, #334155 0%, #0f172a 100%)', border: '#94a3b8' }
];

export default function PunchGame({
    socket = null,
    pin = '',
    isHost = false,
    nickname = '플레이어',
    participants = [],
    baseScore = 0,
    onScoreUpdate = null
}) {
    // 게임 모드: 'free' | 'rush' | 'raid' | 'command' | 'duel'
    const [gameMode, setGameMode] = useState('free');
    // 스마트폰 측정 모드: 'auto' | 'jab' | 'power'
    const [punchMode, setPunchMode] = useState('auto');
    // 쌍펀치 모드용 손 선택: 'LEFT' | 'RIGHT'
    const [handSide, setHandSide] = useState('RIGHT');
    // 스마트폰 센서 상태
    const [sensorActive, setSensorActive] = useState(false);
    const [sensorError, setSensorError] = useState(null);
    const [liveG, setLiveG] = useState(0);
    // 📏 권투 자세 리치 길이 캘리브레이션 & 숏펀치(부정 연타) 방지 상태
    const [calibration, setCalibration] = useState({
        status: 'idle', // 'idle' | 'calibrating' | 'done'
        samples: [],
        targetStroke: 1.75,
        reachCm: 66,
        strictReachCheck: true
    });
    const [shortPunchWarn, setShortPunchWarn] = useState(null); // { pct, id }
    const [shortPunchCount, setShortPunchCount] = useState(0);
    // 📡 호스트 PC 리치 측정 지령 & 실시간 측정 현황판 + 상시 실시간 지령 배너
    const [reachCmdSession, setReachCmdSession] = useState({ active: false, sessionId: 0, targetReps: 3 });
    const [reachMonitors, setReachMonitors] = useState({}); // { [nickname]: { nickname, hand, status, step, totalSteps, liveReachCm, reachCm, liveG, updatedAt } }
    const [liveDirective, setLiveDirective] = useState(null); // { id, icon, label, sub, bg, border, ts }
    const [liveArmCm, setLiveArmCm] = useState(0); // 참가자 실시간 팔 뻗기 추정치(cm)
    const reachStreamLastAtRef = useRef(0);
    const liveDirectiveTimerRef = useRef(null);
    const sensorActiveRef = useRef(false);
    sensorActiveRef.current = sensorActive;
    // 🚨 메인 화면 실시간 부정(숏펀치) 경고등 + 🔥 칼로리/복싱 체급 리포트 상태
    const [hostFoulAlert, setHostFoulAlert] = useState(null); // { id, nickname, pct, foulCount }
    const [showFitnessReport, setShowFitnessReport] = useState(false);
    const [fitnessStats, setFitnessStats] = useState({
        validHits: 0,
        foulHits: 0,
        totalKcal: 0,
        maxPower: 0,
        speedSum: 0,
        speedCount: 0,
        extSum: 0
    });

    // 공용 타격/연출 상태
    const [latestHit, setLatestHit] = useState(null);
    const [bagShake, setBagShake] = useState(false);
    const [hitLog, setHitLog] = useState([]);
    const [leaderboard, setLeaderboard] = useState({});

    // [모드 1.5] 🥊🥊 쌍펀치 (두 손 원-투 콤보) 상태
    const [dualModeType, setDualModeType] = useState('challenge'); // 'challenge'(15초) | 'free'(자유)
    const [dualState, setDualState] = useState({
        phase: 'idle', // 'idle' | 'running' | 'finished'
        timeLeft: 15.0,
        endsAt: 0,
        leftHits: 0,
        rightHits: 0,
        leftPower: 0,
        rightPower: 0,
        leftLatest: null,
        rightLatest: null,
        leftShake: false,
        rightShake: false,
        lastHand: null,
        lastHitAt: 0,
        altCombo: 0,
        maxCombo: 0,
        totalScore: 0,
        bannerText: null,
        bestRecords: [] // [{ id, score, maxCombo, totalHits, leftHits, rightHits }]
    });

    // [모드 2] 🔥 10초 연타 콤보 러시 상태
    const [rushState, setRushState] = useState({
        phase: 'idle', // 'idle' | 'running' | 'finished'
        timeLeft: 10.0,
        endsAt: 0,
        scores: {} // { [nickname]: { nickname, hits, totalPower, combo, lastType } }
    });

    // [모드 3] 🧱 보스(벽돌) 격파 레이드 상태
    const [raidMaxHp, setRaidMaxHp] = useState(10000);
    const [raidState, setRaidState] = useState({
        phase: 'idle', // 'idle' | 'running' | 'cleared' | 'failed'
        hp: 10000,
        maxHp: 10000,
        timeLeft: 30,
        endsAt: 0,
        damages: {}, // { [nickname]: { nickname, damage, hits } }
        lastHitter: null,
        floatingDmg: null
    });

    // [모드 4] 🎯 펀치 지령 게임 상태
    const [cmdTotalRounds, setCmdTotalRounds] = useState(5);
    const [cmdState, setCmdState] = useState({
        phase: 'idle', // 'idle' | 'active' | 'between' | 'finished'
        round: 0,
        totalRounds: 5,
        targetType: null, // 'JAB' | 'HOOK' | 'UPPERCUT'
        roundStartedAt: 0,
        timeLeft: 2.8,
        roundAnswered: {}, // { [nickname]: { ok, reactionMs, punchType, pts } }
        scores: {} // { [nickname]: { nickname, points, successCount, totalReaction } }
    });

    // [모드 5] 🏆 1:1 펀치 머신 토너먼트 상태
    const [duelMaxAttempts, setDuelMaxAttempts] = useState(1); // 1 or 3
    const [duelState, setDuelState] = useState({
        phase: 'idle', // 'idle' | 'playing' | 'finished'
        p1Name: '1P (RED)',
        p2Name: '2P (BLUE)',
        turn: 'p1', // 'p1' | 'p2'
        p1Scores: [],
        p2Scores: [],
        p1Best: 0,
        p2Best: 0,
        winner: null
    });

    // 참가자 화면용 호스트 동기화 상태
    const [syncedHostState, setSyncedHostState] = useState({
        gameMode: 'free',
        rushPhase: 'idle',
        rushTimeLeft: 10,
        raidPhase: 'idle',
        raidHp: 10000,
        raidMaxHp: 10000,
        cmdPhase: 'idle',
        cmdTarget: null,
        cmdRound: 0,
        cmdTotal: 5,
        duelPhase: 'idle',
        duelTurn: 'p1',
        duelP1: '1P',
        duelP2: '2P'
    });

    const cooldownRef = useRef(0);
    const peakRef = useRef({ mag: 0, ax: 0, ay: 0, az: 0, rot: 0, samples: 0, active: false, startTime: 0, lastTime: 0, impulse: 0 });
    const calibrationRef = useRef(calibration);
    calibrationRef.current = calibration;
    const punchModeRef = useRef(punchMode);
    punchModeRef.current = punchMode;
    const handSideRef = useRef(handSide);
    handSideRef.current = handSide;
    const gameModeRef = useRef(gameMode);
    gameModeRef.current = gameMode;
    const dualModeTypeRef = useRef(dualModeType);
    dualModeTypeRef.current = dualModeType;
    const dualStateRef = useRef(dualState);
    dualStateRef.current = dualState;
    const syncedRef = useRef(syncedHostState);
    syncedRef.current = syncedHostState;
    const initialBaseRef = useRef(baseScore || 0);

    const rushStateRef = useRef(rushState);
    rushStateRef.current = rushState;
    const raidStateRef = useRef(raidState);
    raidStateRef.current = raidState;
    const cmdStateRef = useRef(cmdState);
    cmdStateRef.current = cmdState;
    const duelStateRef = useRef(duelState);
    duelStateRef.current = duelState;
    const duelMaxAttemptsRef = useRef(duelMaxAttempts);
    duelMaxAttemptsRef.current = duelMaxAttempts;

    // 호스트 -> 참가자 실시간 상태 브로드캐스트
    const broadcastHostState = (override = {}) => {
        if (!isHost || !socket || !pin) return;
        const payload = {
            gameMode: override.gameMode ?? gameModeRef.current,
            rushPhase: override.rushPhase ?? rushStateRef.current.phase,
            rushTimeLeft: override.rushTimeLeft ?? rushStateRef.current.timeLeft,
            raidPhase: override.raidPhase ?? raidStateRef.current.phase,
            raidHp: override.raidHp ?? raidStateRef.current.hp,
            raidMaxHp: override.raidMaxHp ?? raidStateRef.current.maxHp,
            cmdPhase: override.cmdPhase ?? cmdStateRef.current.phase,
            cmdTarget: override.cmdTarget !== undefined ? override.cmdTarget : cmdStateRef.current.targetType,
            cmdRound: override.cmdRound ?? cmdStateRef.current.round,
            cmdTotal: override.cmdTotal ?? cmdStateRef.current.totalRounds,
            duelPhase: override.duelPhase ?? duelStateRef.current.phase,
            duelTurn: override.duelTurn ?? duelStateRef.current.turn,
            duelP1: override.duelP1 ?? duelStateRef.current.p1Name,
            duelP2: override.duelP2 ?? duelStateRef.current.p2Name
        };
        socket.emit('room:message', {
            pin: String(pin).trim(),
            event: 'punch_game:state',
            payload
        });
    };

    // 모드 전환 시 브로드캐스트
    const handleSelectGameMode = (mId) => {
        setGameMode(mId);
        broadcastHostState({ gameMode: mId });
    };

    // ==================== 타이머 루프 (호스트 전용) ====================
    // 0) 🥊🥊 쌍펀치 15초 챌린지 타이머
    useEffect(() => {
        if (!isHost || dualState.phase !== 'running' || dualModeType !== 'challenge') return;
        const timer = setInterval(() => {
            const left = Math.max(0, (dualStateRef.current.endsAt - Date.now()) / 1000);
            if (left <= 0) {
                clearInterval(timer);
                const st = dualStateRef.current;
                const rec = {
                    id: Date.now(),
                    score: st.totalScore,
                    maxCombo: st.maxCombo,
                    totalHits: st.leftHits + st.rightHits,
                    leftHits: st.leftHits,
                    rightHits: st.rightHits
                };
                setDualState(prev => ({
                    ...prev,
                    phase: 'finished',
                    timeLeft: 0,
                    bannerText: `🏁 종료! 총점 ${st.totalScore.toLocaleString()}점 · 최대 원-투 ${st.maxCombo}콤보!`,
                    bestRecords: [rec, ...prev.bestRecords].sort((a, b) => b.score - a.score).slice(0, 5)
                }));
                broadcastHostState({ gameMode: 'dual' });
                try { playSound('correct'); } catch (e) {}
            } else {
                setDualState(prev => ({ ...prev, timeLeft: Number(left.toFixed(1)) }));
            }
        }, 100);
        return () => clearInterval(timer);
    }, [isHost, dualState.phase, dualModeType]);

    // 1) 10초 연타 러시 타이머
    useEffect(() => {
        if (!isHost || rushState.phase !== 'running') return;
        const timer = setInterval(() => {
            const left = Math.max(0, (rushStateRef.current.endsAt - Date.now()) / 1000);
            if (left <= 0) {
                clearInterval(timer);
                setRushState(prev => ({ ...prev, phase: 'finished', timeLeft: 0 }));
                broadcastHostState({ rushPhase: 'finished', rushTimeLeft: 0 });
                try { playSound('correct'); } catch (e) {}
            } else {
                setRushState(prev => ({ ...prev, timeLeft: Number(left.toFixed(1)) }));
            }
        }, 100);
        return () => clearInterval(timer);
    }, [isHost, rushState.phase]);

    // 2) 보스 레이드 30초 타이머
    useEffect(() => {
        if (!isHost || raidState.phase !== 'running') return;
        const timer = setInterval(() => {
            const left = Math.max(0, Math.ceil((raidStateRef.current.endsAt - Date.now()) / 1000));
            if (left <= 0) {
                clearInterval(timer);
                setRaidState(prev => prev.phase === 'running' ? { ...prev, phase: 'failed', timeLeft: 0 } : prev);
                broadcastHostState({ raidPhase: 'failed' });
                try { playSound('wrong'); } catch (e) {}
            } else {
                setRaidState(prev => ({ ...prev, timeLeft: left }));
            }
        }, 250);
        return () => clearInterval(timer);
    }, [isHost, raidState.phase]);

    // 3) 펀치 지령 라운드 타이머
    const startNextCommandRound = (nextRound, totalRounds) => {
        const types = ['JAB', 'HOOK', 'UPPERCUT'];
        const nextType = types[Math.floor(Math.random() * types.length)];
        const now = Date.now();
        setCmdState(prev => ({
            ...prev,
            phase: 'active',
            round: nextRound,
            totalRounds,
            targetType: nextType,
            roundStartedAt: now,
            timeLeft: 2.8,
            roundAnswered: {}
        }));
        broadcastHostState({
            gameMode: 'command',
            cmdPhase: 'active',
            cmdTarget: nextType,
            cmdRound: nextRound,
            cmdTotal: totalRounds
        });
        try { playSound('step'); } catch (e) {}
    };

    useEffect(() => {
        if (!isHost || cmdState.phase !== 'active') return;
        const timer = setInterval(() => {
            const elapsed = (Date.now() - cmdStateRef.current.roundStartedAt) / 1000;
            const left = Math.max(0, 2.8 - elapsed);
            if (left <= 0) {
                clearInterval(timer);
                const curRound = cmdStateRef.current.round;
                const totRounds = cmdStateRef.current.totalRounds;
                if (curRound >= totRounds) {
                    setCmdState(prev => ({ ...prev, phase: 'finished', timeLeft: 0 }));
                    broadcastHostState({ cmdPhase: 'finished', cmdTarget: null });
                    try { playSound('correct'); } catch (e) {}
                } else {
                    setCmdState(prev => ({ ...prev, phase: 'between', timeLeft: 0 }));
                    broadcastHostState({ cmdPhase: 'between', cmdTarget: null });
                    setTimeout(() => {
                        if (cmdStateRef.current.phase === 'between') {
                            startNextCommandRound(curRound + 1, totRounds);
                        }
                    }, 1000);
                }
            } else {
                setCmdState(prev => ({ ...prev, timeLeft: Number(left.toFixed(1)) }));
            }
        }, 100);
        return () => clearInterval(timer);
    }, [isHost, cmdState.phase, cmdState.round]);

    // ==================== 타격 이벤트 통합 처리 ====================
    const applyHitEvent = (hit) => {
        if (!hit) return;
        setLatestHit(hit);
        setBagShake(true);
        setTimeout(() => setBagShake(false), 320);
        playPunchImpactSound(Math.min(1, (hit.score || 500) / 1000));

        const pName = hit.nickname || '플레이어';

        // 기본 로그 & 자유측정 리더보드 + 🔥 칼로리/전투력 누적
        setHitLog(prev => [hit, ...prev].slice(0, 12));
        setFitnessStats(prev => {
            const kcalGain = Number((0.45 + ((hit.powerKgf || 400) / 1000) * 0.55).toFixed(2));
            return {
                ...prev,
                validHits: prev.validHits + 1,
                totalKcal: Number((prev.totalKcal + kcalGain).toFixed(2)),
                maxPower: Math.max(prev.maxPower, hit.powerKgf || 0),
                speedSum: prev.speedSum + (hit.speedKmh || 0),
                speedCount: prev.speedCount + (hit.speedKmh ? 1 : 0),
                extSum: prev.extSum + (typeof hit.extensionPct === 'number' ? hit.extensionPct : 100)
            };
        });
        setLeaderboard(prev => {
            const cur = prev[pName] || { nickname: pName, bestSpeed: 0, bestPower: 0, bestScore: 0, hits: 0 };
            return {
                ...prev,
                [pName]: {
                    nickname: pName,
                    bestSpeed: Math.max(cur.bestSpeed, hit.speedKmh || 0),
                    bestPower: Math.max(cur.bestPower, hit.powerKgf || 0),
                    bestScore: Math.max(cur.bestScore, hit.score || 0),
                    hits: cur.hits + 1
                }
            };
        });

        if (!isHost) return;

        const mode = gameModeRef.current;

        // [모드 1.5] 🥊🥊 쌍펀치 (왼손·오른손 원-투 콤보) 집계
        if (mode === 'dual') {
            const canAccept = dualModeTypeRef.current === 'free' || dualStateRef.current.phase === 'running';
            if (canAccept) {
                const hand = hit.hand === 'LEFT' ? 'LEFT' : 'RIGHT';
                const nowTs = Date.now();
                const basePts = Math.max(250, Math.round(hit.powerKgf || hit.score || 450));

                setDualState(prev => {
                    const isAlternating = prev.lastHand && prev.lastHand !== hand;
                    const isDoubleSimultaneous = isAlternating && (nowTs - prev.lastHitAt <= 360);
                    const nextCombo = isAlternating ? prev.altCombo + 1 : 1;
                    const nextMaxCombo = Math.max(prev.maxCombo, nextCombo);

                    let mult = 1.0;
                    let banner = null;
                    if (isDoubleSimultaneous) {
                        mult = 2.5;
                        banner = '⚡💥 더블 메테오 펀치!! (양손 동시 타격 2.5x!)';
                    } else if (isAlternating) {
                        mult = Math.min(2.0, 1.0 + Math.floor(nextCombo / 2) * 0.15);
                        banner = `🔥 원-투 ${nextCombo}콤보! (${mult.toFixed(2)}x 보너스)`;
                    } else if (prev.lastHand === hand) {
                        banner = `💡 반대쪽 손(${hand === 'LEFT' ? '오른손' : '왼손'})으로 치면 원-투 콤보 발동!`;
                    }

                    const gained = Math.round(basePts * mult);
                    return {
                        ...prev,
                        leftHits: prev.leftHits + (hand === 'LEFT' ? 1 : 0),
                        rightHits: prev.rightHits + (hand === 'RIGHT' ? 1 : 0),
                        leftPower: prev.leftPower + (hand === 'LEFT' ? gained : 0),
                        rightPower: prev.rightPower + (hand === 'RIGHT' ? gained : 0),
                        leftLatest: hand === 'LEFT' ? hit : prev.leftLatest,
                        rightLatest: hand === 'RIGHT' ? hit : prev.rightLatest,
                        leftShake: hand === 'LEFT' ? true : prev.leftShake,
                        rightShake: hand === 'RIGHT' ? true : prev.rightShake,
                        lastHand: hand,
                        lastHitAt: nowTs,
                        altCombo: nextCombo,
                        maxCombo: nextMaxCombo,
                        totalScore: prev.totalScore + gained,
                        bannerText: banner
                    };
                });

                setTimeout(() => {
                    setDualState(prev => ({
                        ...prev,
                        leftShake: hand === 'LEFT' ? false : prev.leftShake,
                        rightShake: hand === 'RIGHT' ? false : prev.rightShake
                    }));
                }, 260);
            }
        }

        // [모드 2] 10초 연타 콤보 러시 집계
        if (mode === 'rush' && rushStateRef.current.phase === 'running') {
            setRushState(prev => {
                const cur = prev.scores[pName] || { nickname: pName, hits: 0, totalPower: 0, combo: 0, lastType: null };
                const isComboUp = cur.lastType && cur.lastType !== hit.punchType;
                const nextCombo = isComboUp ? cur.combo + 1 : cur.combo + 1;
                const bonusMult = nextCombo >= 10 ? 1.5 : nextCombo >= 5 ? 1.25 : 1.0;
                const addedPower = Math.round((hit.powerKgf || hit.score || 400) * bonusMult);
                return {
                    ...prev,
                    scores: {
                        ...prev.scores,
                        [pName]: {
                            nickname: pName,
                            hits: cur.hits + 1,
                            totalPower: cur.totalPower + addedPower,
                            combo: nextCombo,
                            lastType: hit.punchType
                        }
                    }
                };
            });
        }

        // [모드 3] 협동 보스 격파 레이드 집계
        if (mode === 'raid' && raidStateRef.current.phase === 'running') {
            const dmg = Math.max(250, Math.round(hit.powerKgf || hit.score || 450));
            setRaidState(prev => {
                if (prev.phase !== 'running') return prev;
                const nextHp = Math.max(0, prev.hp - dmg);
                const cur = prev.damages[pName] || { nickname: pName, damage: 0, hits: 0 };
                const cleared = nextHp <= 0;
                if (cleared) {
                    try { playSound('correct'); } catch (e) {}
                    setTimeout(() => broadcastHostState({ raidPhase: 'cleared', raidHp: 0 }), 30);
                } else {
                    broadcastHostState({ raidPhase: 'running', raidHp: nextHp });
                }
                return {
                    ...prev,
                    hp: nextHp,
                    phase: cleared ? 'cleared' : 'running',
                    lastHitter: pName,
                    floatingDmg: { id: hit.id, nickname: pName, dmg, punchType: hit.punchType },
                    damages: {
                        ...prev.damages,
                        [pName]: {
                            nickname: pName,
                            damage: cur.damage + dmg,
                            hits: cur.hits + 1
                        }
                    }
                };
            });
        }

        // [모드 4] 펀치 지령 게임 판정
        if (mode === 'command' && cmdStateRef.current.phase === 'active') {
            const target = cmdStateRef.current.targetType;
            const reactionMs = Math.max(120, Date.now() - cmdStateRef.current.roundStartedAt);
            setCmdState(prev => {
                if (prev.phase !== 'active' || prev.roundAnswered[pName]) return prev;
                const ok = hit.punchType === target;
                const pts = ok ? Math.max(200, Math.round(1000 - reactionMs * 0.28)) : 0;
                const cur = prev.scores[pName] || { nickname: pName, points: 0, successCount: 0, totalReaction: 0 };
                return {
                    ...prev,
                    roundAnswered: {
                        ...prev.roundAnswered,
                        [pName]: { ok, reactionMs, punchType: hit.punchType, pts }
                    },
                    scores: {
                        ...prev.scores,
                        [pName]: {
                            nickname: pName,
                            points: cur.points + pts,
                            successCount: cur.successCount + (ok ? 1 : 0),
                            totalReaction: cur.totalReaction + (ok ? reactionMs : 0)
                        }
                    }
                };
            });
        }

        // [모드 5] 1:1 펀치 머신 토너먼트 집계
        if (mode === 'duel' && duelStateRef.current.phase === 'playing') {
            const scoreVal = Math.max(hit.powerKgf || 0, hit.score || 0);
            setDuelState(prev => {
                if (prev.phase !== 'playing') return prev;
                const maxAtt = duelMaxAttemptsRef.current;
                if (prev.turn === 'p1') {
                    const nextP1Scores = [...prev.p1Scores, scoreVal];
                    const nextP1Best = Math.max(prev.p1Best, scoreVal);
                    const nextP1Name = (prev.p1Name === '1P (RED)' && pName !== '호스트') ? pName : prev.p1Name;
                    const p1Done = nextP1Scores.length >= maxAtt;
                    const nextTurn = p1Done ? 'p2' : 'p1';
                    broadcastHostState({ duelPhase: 'playing', duelTurn: nextTurn, duelP1: nextP1Name });
                    return {
                        ...prev,
                        p1Name: nextP1Name,
                        p1Scores: nextP1Scores,
                        p1Best: nextP1Best,
                        turn: nextTurn
                    };
                } else {
                    const nextP2Scores = [...prev.p2Scores, scoreVal];
                    const nextP2Best = Math.max(prev.p2Best, scoreVal);
                    const nextP2Name = (prev.p2Name === '2P (BLUE)' && pName !== '호스트') ? pName : prev.p2Name;
                    const p2Done = nextP2Scores.length >= maxAtt;
                    if (p2Done) {
                        const winner = prev.p1Best > nextP2Best ? 'p1' : nextP2Best > prev.p1Best ? 'p2' : 'draw';
                        try { playSound('correct'); } catch (e) {}
                        broadcastHostState({ duelPhase: 'finished', duelTurn: 'p2', duelP2: nextP2Name });
                        return {
                            ...prev,
                            p2Name: nextP2Name,
                            p2Scores: nextP2Scores,
                            p2Best: nextP2Best,
                            phase: 'finished',
                            winner
                        };
                    }
                    return {
                        ...prev,
                        p2Name: nextP2Name,
                        p2Scores: nextP2Scores,
                        p2Best: nextP2Best
                    };
                }
            });
        }
    };

    // 소켓 실시간 수신
    useEffect(() => {
        if (!socket) return;
        const handleRoomMessage = (msg) => {
            const { event, payload } = msg || {};
            if (event === 'punch_game:hit' && payload) {
                applyHitEvent(payload);
            } else if (event === 'punch_game:foul' && payload && isHost) {
                setHostFoulAlert(payload);
                setFitnessStats(prev => ({ ...prev, foulHits: prev.foulHits + 1 }));
                try { playSound('wrong'); } catch (e) {}
                setTimeout(() => {
                    setHostFoulAlert(cur => (cur && cur.id === payload.id ? null : cur));
                }, 2400);
            } else if (event === 'punch_game:state' && payload && !isHost) {
                setSyncedHostState(prev => ({ ...prev, ...payload }));
            } else if (event === 'punch_game:reach_cmd' && payload && !isHost) {
                if (payload.active) {
                    setReachCmdSession({ active: true, sessionId: payload.sessionId || Date.now(), targetReps: payload.targetReps || 3 });
                    setCalibration(prev => ({ ...prev, status: 'calibrating', samples: [] }));
                    setLiveArmCm(0);
                    try { playSound('step'); } catch (e) {}
                    if (socket && pin) {
                        socket.emit('room:message', {
                            pin: String(pin).trim(),
                            event: 'punch_game:reach_progress',
                            payload: {
                                nickname: nickname || '플레이어',
                                hand: handSideRef.current,
                                status: sensorActiveRef.current ? 'calibrating' : 'waiting_sensor',
                                step: 0,
                                totalSteps: payload.targetReps || 3,
                                liveReachCm: 0,
                                reachCm: calibrationRef.current.reachCm || 66,
                                liveG: 0,
                                updatedAt: Date.now()
                            }
                        });
                    }
                } else {
                    setReachCmdSession(prev => ({ ...prev, active: false }));
                    setCalibration(prev => prev.status === 'calibrating'
                        ? { ...prev, status: 'done' }
                        : prev
                    );
                }
            } else if (event === 'punch_game:reach_progress' && payload && isHost) {
                const pName = payload.nickname || '플레이어';
                setReachMonitors(prev => ({
                    ...prev,
                    [pName]: {
                        ...prev[pName],
                        ...payload,
                        nickname: pName,
                        updatedAt: Date.now()
                    }
                }));
                if (payload.status === 'done') {
                    try { playSound('correct'); } catch (e) {}
                }
            } else if (event === 'punch_game:live_directive' && payload) {
                setLiveDirective(payload);
                try { playSound(payload.id === 'STOP' ? 'wrong' : 'step'); } catch (e) {}
                if (liveDirectiveTimerRef.current) clearTimeout(liveDirectiveTimerRef.current);
                if (payload.id !== 'STOP') {
                    liveDirectiveTimerRef.current = setTimeout(() => {
                        setLiveDirective(cur => (cur && cur.ts === payload.ts ? null : cur));
                    }, 3600);
                }
            }
        };
        socket.on('room:message', handleRoomMessage);
        return () => socket.off('room:message', handleRoomMessage);
    }, [socket, isHost, pin, nickname]);

    // 참가자 -> 호스트 실시간 리치 측정 진행 전송 헬퍼
    const emitReachProgress = (patch = {}) => {
        if (isHost || !socket || !pin) return;
        socket.emit('room:message', {
            pin: String(pin).trim(),
            event: 'punch_game:reach_progress',
            payload: {
                nickname: nickname || '플레이어',
                hand: handSideRef.current,
                status: patch.status || calibrationRef.current.status,
                step: patch.step ?? calibrationRef.current.samples.length,
                totalSteps: 3,
                liveReachCm: patch.liveReachCm ?? 0,
                reachCm: patch.reachCm ?? calibrationRef.current.reachCm,
                liveG: patch.liveG ?? 0,
                updatedAt: Date.now()
            }
        });
    };

    // 호스트 -> 전원 리치 측정 지령 발송 / 종료
    const handleSendReachCommand = () => {
        if (!isHost) return;
        const sessionId = Date.now();
        setReachCmdSession({ active: true, sessionId, targetReps: 3 });
        // 현재 접속 중인 참가자 목록으로 초기 현황판 시드
        const seeded = {};
        (participants || []).forEach(p => {
            const pName = typeof p === 'string' ? p : (p?.nickname || p?.name);
            if (pName && pName !== '호스트') {
                seeded[pName] = {
                    nickname: pName,
                    hand: 'RIGHT',
                    status: 'waiting_sensor',
                    step: 0,
                    totalSteps: 3,
                    liveReachCm: 0,
                    reachCm: 66,
                    liveG: 0,
                    updatedAt: sessionId
                };
            }
        });
        setReachMonitors(seeded);
        try { playSound('step'); } catch (e) {}
        if (socket && pin) {
            socket.emit('room:message', {
                pin: String(pin).trim(),
                event: 'punch_game:reach_cmd',
                payload: { active: true, sessionId, targetReps: 3 }
            });
        }
    };

    const handleFinishReachCommand = (autoStartCurrentMode = false) => {
        if (!isHost) return;
        setReachCmdSession(prev => ({ ...prev, active: false }));
        if (socket && pin) {
            socket.emit('room:message', {
                pin: String(pin).trim(),
                event: 'punch_game:reach_cmd',
                payload: { active: false, sessionId: reachCmdSession.sessionId }
            });
        }
        try { playSound('correct'); } catch (e) {}
        if (autoStartCurrentMode) {
            if (gameMode === 'dual') startDualMode(dualModeType);
            else if (gameMode === 'rush') startRushMode();
            else if (gameMode === 'raid') startRaidMode();
            else if (gameMode === 'command') startCommandMode();
            else if (gameMode === 'duel') startDuelMode();
        }
    };

    // 호스트 -> 전원 상시 실시간 퀵 지령 발송 (게임 진행 중에도 즉시 반영)
    const handleSendLiveDirective = (dirMeta) => {
        if (!isHost || !dirMeta) return;
        const payload = { ...dirMeta, ts: Date.now() };
        setLiveDirective(payload);
        try { playSound(dirMeta.id === 'STOP' ? 'wrong' : 'step'); } catch (e) {}
        if (liveDirectiveTimerRef.current) clearTimeout(liveDirectiveTimerRef.current);
        if (dirMeta.id !== 'STOP') {
            liveDirectiveTimerRef.current = setTimeout(() => {
                setLiveDirective(cur => (cur && cur.ts === payload.ts ? null : cur));
            }, 3600);
        }
        if (socket && pin) {
            socket.emit('room:message', {
                pin: String(pin).trim(),
                event: 'punch_game:live_directive',
                payload
            });
        }
    };

    // 호스트 PC 테스트용 리치 측정 시뮬레이터 (폰 없이도 실시간 리치 현황판 테스트 가능)
    const handleSimulateReachSample = () => {
        if (!isHost) return;
        const testName = 'PC 테스트 선수';
        setReachMonitors(prev => {
            const cur = prev[testName] || { nickname: testName, hand: 'RIGHT', status: 'calibrating', step: 0, totalSteps: 3, liveReachCm: 0, reachCm: 66, liveG: 0 };
            const nextStep = cur.step >= 3 ? 1 : cur.step + 1;
            const simReach = Math.round(62 + Math.random() * 16);
            const isDone = nextStep >= 3;
            try { playSound(isDone ? 'correct' : 'step'); } catch (e) {}
            return {
                ...prev,
                [testName]: {
                    ...cur,
                    status: isDone ? 'done' : 'calibrating',
                    step: nextStep,
                    liveReachCm: simReach,
                    reachCm: simReach,
                    liveG: Number((1.8 + Math.random() * 2.2).toFixed(1)),
                    updatedAt: Date.now()
                }
            };
        });
    };

    // 펀치 판정 & 전송
    const dispatchPunchHit = (punchType, speedKmh, powerKgf, overrideHand = null, reachMeta = null) => {
        const isSpeedType = punchType === 'JAB';
        const fullReachBonus = reachMeta && reachMeta.extensionPct >= 95 ? 1.1 : 1.0;
        const boostedPower = Math.min(999, Math.round(powerKgf * fullReachBonus));
        const boostedSpeed = Math.min(85, Number((speedKmh * (fullReachBonus > 1 ? 1.06 : 1)).toFixed(1)));
        const score = isSpeedType ? Math.round(boostedSpeed * 13) : boostedPower;
        const grade = isSpeedType ? getSpeedGrade(boostedSpeed) : getPowerGrade(boostedPower);

        const hitPayload = {
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            nickname: nickname || (isHost ? '호스트' : '플레이어'),
            hand: overrideHand || handSideRef.current, // 'LEFT' | 'RIGHT'
            punchType,
            speedKmh: boostedSpeed,
            powerKgf: boostedPower,
            extensionPct: reachMeta?.extensionPct ?? 100,
            reachCm: reachMeta?.reachCm ?? calibrationRef.current.reachCm,
            fullReachBonus: fullReachBonus > 1,
            score,
            grade,
            timestamp: Date.now()
        };

        applyHitEvent(hitPayload);

        if (onScoreUpdate) {
            onScoreUpdate(initialBaseRef.current + score);
        }

        if (socket && pin) {
            socket.emit('room:message', {
                pin: String(pin).trim(),
                event: 'punch_game:hit',
                payload: hitPayload
            });
            if (!isHost) {
                socket.emit('room:message', {
                    pin: String(pin).trim(),
                    event: 'game:player_stream',
                    payload: {
                        gameId: 'timeattack',
                        nickname: hitPayload.nickname,
                        score: initialBaseRef.current + score,
                        roundScore: score,
                        isAlive: true,
                        isFinished: false,
                        gameData: {
                            statusText: isSpeedType
                                ? `⚡ 잽 ${hitPayload.speedKmh} km/h!`
                                : `💥 ${punchType === 'UPPERCUT' ? '어퍼컷' : '훅'} 파워 ${hitPayload.powerKgf} kgf!`,
                            progressPct: Math.min(100, Math.round((score / 1000) * 100))
                        }
                    }
                });
                socket.emit('participant:updateScore', {
                    pin: String(pin).trim(),
                    score: initialBaseRef.current + score
                });
            }
        }
    };

    // 스마트폰 가속도계(DeviceMotionEvent) 실시간 펀치 감지
    useEffect(() => {
        if (!sensorActive) return;

        const onDeviceMotion = (e) => {
            const acc = e.acceleration && (e.acceleration.x !== null || e.acceleration.y !== null || e.acceleration.z !== null)
                ? e.acceleration
                : e.accelerationIncludingGravity;
            if (!acc) return;

            const ax = Number(acc.x || 0);
            const ay = Number(acc.y || 0);
            const az = Number(acc.z || 0);
            const usingGravity = !(e.acceleration && e.acceleration.x !== null);
            const rawMag = Math.sqrt(ax * ax + ay * ay + az * az);
            const netMag = usingGravity ? Math.max(0, rawMag - 9.81) : rawMag;

            const rot = e.rotationRate || {};
            const rotMag = Math.abs(rot.alpha || 0) + Math.abs(rot.beta || 0) + Math.abs(rot.gamma || 0);

            setLiveG(Number((netMag / 9.81).toFixed(1)));

            const now = Date.now();
            if (now < cooldownRef.current) return;

            const cal = calibrationRef.current;
            const isCalibrating = cal.status === 'calibrating';

            // 캘리브레이션 중에는 부드러운 접었다 폈다 동작(9.5 m/s²)도 감지
            const activeMode = isHost ? gameModeRef.current : syncedRef.current.gameMode;
            const isFastMode = activeMode === 'rush' || activeMode === 'raid' || activeMode === 'dual' || activeMode === 'rhythm';
            const threshold = isCalibrating ? 9.5 : (isFastMode ? 12.2 : 14.5);

            if (netMag > threshold) {
                if (!peakRef.current.active) {
                    peakRef.current.active = true;
                    peakRef.current.startTime = now;
                    peakRef.current.lastTime = now;
                    peakRef.current.impulse = 0;
                }
                const dtSec = Math.min(0.08, Math.max(0.012, (now - (peakRef.current.lastTime || now)) / 1000));
                peakRef.current.lastTime = now;
                peakRef.current.impulse += netMag * dtSec;
                peakRef.current.samples += 1;
                if (netMag > peakRef.current.mag) {
                    peakRef.current.mag = netMag;
                    peakRef.current.ax = Math.abs(ax);
                    peakRef.current.ay = Math.abs(ay);
                    peakRef.current.az = Math.abs(az);
                }
                if (rotMag > peakRef.current.rot) {
                    peakRef.current.rot = rotMag;
                }
                // 캘리브레이션 중 팔 뻗는 과정을 호스트 화면으로 실시간 스트리밍 (약 160ms 간격)
                if (isCalibrating && now - reachStreamLastAtRef.current >= 160) {
                    reachStreamLastAtRef.current = now;
                    const estLiveCm = Math.max(30, Math.min(88, Math.round(42 + peakRef.current.impulse * 9.5)));
                    setLiveArmCm(estLiveCm);
                    emitReachProgress({
                        status: 'calibrating',
                        step: cal.samples.length,
                        liveReachCm: estLiveCm,
                        liveG: Number((netMag / 9.81).toFixed(1))
                    });
                }
            } else if (peakRef.current.active && peakRef.current.samples >= 1) {
                const pk = peakRef.current;
                const strokeDurationMs = Math.max(15, now - pk.startTime);

                // [단계 A] 📏 리치 길이 캘리브레이션 (권투 자세 접었다 폈다 3회 측정 + 실시간 호스트 중계)
                if (isCalibrating) {
                    if (strokeDurationMs >= 65 && pk.impulse >= 0.7) {
                        const nextSamples = [...cal.samples, pk.impulse];
                        const avgImpNow = nextSamples.reduce((a, b) => a + b, 0) / nextSamples.length;
                        const estReachNow = Math.max(52, Math.min(86, Math.round(52 + avgImpNow * 7.2)));
                        setLiveArmCm(estReachNow);
                        try { playSound('step'); } catch (err) {}
                        if (nextSamples.length >= 3) {
                            const minTargetStroke = Math.max(1.05, Number((avgImpNow * 0.62).toFixed(2)));
                            setCalibration(prev => ({
                                ...prev,
                                status: 'done',
                                samples: nextSamples,
                                targetStroke: minTargetStroke,
                                reachCm: estReachNow
                            }));
                            setReachCmdSession(prev => ({ ...prev, active: false }));
                            emitReachProgress({
                                status: 'done',
                                step: 3,
                                liveReachCm: estReachNow,
                                reachCm: estReachNow,
                                liveG: Number((pk.mag / 9.81).toFixed(1))
                            });
                            try { playSound('correct'); } catch (err) {}
                        } else {
                            setCalibration(prev => ({ ...prev, samples: nextSamples, reachCm: estReachNow }));
                            emitReachProgress({
                                status: 'calibrating',
                                step: nextSamples.length,
                                liveReachCm: estReachNow,
                                reachCm: estReachNow,
                                liveG: Number((pk.mag / 9.81).toFixed(1))
                            });
                        }
                        cooldownRef.current = now + 500;
                    }
                    peakRef.current = { mag: 0, ax: 0, ay: 0, az: 0, rot: 0, samples: 0, active: false, startTime: 0, lastTime: 0, impulse: 0 };
                    return;
                }

                // [단계 B] 🚫 실전 숏펀치(팔 덜 뻗고 손목만 까딱거림) 자동 차단 검사
                const extensionPct = Math.min(125, Math.round((pk.impulse / Math.max(0.8, cal.targetStroke)) * 100));
                if (cal.strictReachCheck && (extensionPct < 60 || strokeDurationMs < 60)) {
                    const warnObj = { id: now, pct: Math.min(59, extensionPct) };
                    setShortPunchWarn(warnObj);
                    setShortPunchCount(c => {
                        const nextCnt = c + 1;
                        if (socket && pin) {
                            socket.emit('room:message', {
                                pin: String(pin).trim(),
                                event: 'punch_game:foul',
                                payload: {
                                    id: now,
                                    nickname: nickname || '플레이어',
                                    pct: warnObj.pct,
                                    foulCount: nextCnt
                                }
                            });
                        }
                        return nextCnt;
                    });
                    try { playSound('wrong'); } catch (err) {}
                    setTimeout(() => {
                        setShortPunchWarn(cur => (cur && cur.id === now ? null : cur));
                    }, 1300);
                    peakRef.current = { mag: 0, ax: 0, ay: 0, az: 0, rot: 0, samples: 0, active: false, startTime: 0, lastTime: 0, impulse: 0 };
                    cooldownRef.current = now + 220;
                    return;
                }

                const gForce = Math.min(12, pk.mag / 9.81);
                const mode = punchModeRef.current;

                let detectedType = 'JAB';
                if (mode === 'jab') {
                    detectedType = 'JAB';
                } else if (mode === 'power') {
                    detectedType = pk.ay > pk.ax * 1.15 ? 'UPPERCUT' : 'HOOK';
                } else {
                    if (pk.rot > 280 || pk.ax > pk.az * 1.15) {
                        detectedType = 'HOOK';
                    } else if (pk.ay > pk.az * 1.25 && pk.ay > pk.ax) {
                        detectedType = 'UPPERCUT';
                    } else {
                        detectedType = 'JAB';
                    }
                }

                const speedKmh = Math.min(82, Math.max(18, 16 + gForce * 6.8 + (pk.rot * 0.012)));
                const powerKgf = Math.min(999, Math.max(260, 220 + gForce * 78 + (pk.rot * 0.35)));

                dispatchPunchHit(detectedType, speedKmh, powerKgf, null, {
                    extensionPct,
                    reachCm: cal.reachCm
                });

                peakRef.current = { mag: 0, ax: 0, ay: 0, az: 0, rot: 0, samples: 0, active: false, startTime: 0, lastTime: 0, impulse: 0 };
                cooldownRef.current = now + (isFastMode ? 260 : 750);
            }
        };

        window.addEventListener('devicemotion', onDeviceMotion);
        return () => window.removeEventListener('devicemotion', onDeviceMotion);
    }, [sensorActive, isHost]);

    // 센서 시작 (iOS 권한 요청 포함)
    const handleStartSensor = async () => {
        setSensorError(null);
        try {
            if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
                setSensorError('이 기기는 가속도 센서를 지원하지 않습니다. 아래 펀치 테스트 버튼을 사용해 보세요!');
                return;
            }
            if (typeof window.DeviceMotionEvent.requestPermission === 'function') {
                const perm = await window.DeviceMotionEvent.requestPermission();
                if (perm !== 'granted') {
                    setSensorError('모션 센서 권한이 거부되었습니다. 사파리 설정에서 동작 및 방향 접근을 허용해 주세요.');
                    return;
                }
            }
            setSensorActive(true);
            setCalibration(prev => prev.status === 'done' ? prev : { ...prev, status: 'calibrating', samples: [] });
            emitReachProgress({ status: 'calibrating', step: 0, liveReachCm: 0, liveG: 0 });
            try { playSound('step'); } catch (e) {}
        } catch (err) {
            setSensorError('센서 연결 중 오류가 발생했습니다. HTTPS(QR 외부 주소) 환경에서 실행해 주세요.');
        }
    };

    const triggerSimulatedPunch = (type, overrideHand = null) => {
        const rand = 0.55 + Math.random() * 0.45;
        const speedKmh = type === 'JAB' ? 32 + rand * 42 : 26 + rand * 30;
        const powerKgf = type === 'JAB' ? 350 + rand * 320 : 480 + rand * 480;
        dispatchPunchHit(type, speedKmh, powerKgf, overrideHand);
    };

    const startDualMode = (type = dualModeType) => {
        setDualModeType(type);
        const endsAt = type === 'challenge' ? Date.now() + 15000 : 0;
        setDualState(prev => ({
            ...prev,
            phase: 'running',
            timeLeft: 15.0,
            endsAt,
            leftHits: 0,
            rightHits: 0,
            leftPower: 0,
            rightPower: 0,
            leftLatest: null,
            rightLatest: null,
            leftShake: false,
            rightShake: false,
            lastHand: null,
            lastHitAt: 0,
            altCombo: 0,
            maxCombo: 0,
            totalScore: 0,
            bannerText: type === 'challenge' ? '🥊🥊 15초 원-투 쌍펀치 시작! 양손을 번갈아 치세요!' : '♾️ 자유 쌍펀치 모드! 왼손·오른손 폰으로 자유롭게 쳐보세요!'
        }));
        broadcastHostState({ gameMode: 'dual' });
        try { playSound('step'); } catch (e) {}
    };

    // 모드별 시작 핸들러
    const startRushMode = () => {
        const endsAt = Date.now() + 10000;
        setRushState({ phase: 'running', timeLeft: 10.0, endsAt, scores: {} });
        broadcastHostState({ gameMode: 'rush', rushPhase: 'running', rushTimeLeft: 10 });
        try { playSound('step'); } catch (e) {}
    };

    const startRaidMode = () => {
        const endsAt = Date.now() + 30000;
        setRaidState({
            phase: 'running',
            hp: raidMaxHp,
            maxHp: raidMaxHp,
            timeLeft: 30,
            endsAt,
            damages: {},
            lastHitter: null,
            floatingDmg: null
        });
        broadcastHostState({ gameMode: 'raid', raidPhase: 'running', raidHp: raidMaxHp, raidMaxHp });
        try { playSound('step'); } catch (e) {}
    };

    const startCommandMode = () => {
        setCmdState({
            phase: 'idle',
            round: 0,
            totalRounds: cmdTotalRounds,
            targetType: null,
            roundStartedAt: 0,
            timeLeft: 2.8,
            roundAnswered: {},
            scores: {}
        });
        startNextCommandRound(1, cmdTotalRounds);
    };

    const startDuelMode = () => {
        setDuelState(prev => ({
            ...prev,
            phase: 'playing',
            turn: 'p1',
            p1Scores: [],
            p2Scores: [],
            p1Best: 0,
            p2Best: 0,
            winner: null
        }));
        broadcastHostState({
            gameMode: 'duel',
            duelPhase: 'playing',
            duelTurn: 'p1',
            duelP1: duelStateRef.current.p1Name,
            duelP2: duelStateRef.current.p2Name
        });
        try { playSound('step'); } catch (e) {}
    };

    const rankedPlayers = Object.values(leaderboard).sort((a, b) => b.bestScore - a.bestScore);
    const topSpeedPlayer = [...rankedPlayers].sort((a, b) => b.bestSpeed - a.bestSpeed)[0];
    const topPowerPlayer = [...rankedPlayers].sort((a, b) => b.bestPower - a.bestPower)[0];

    const punchLabelMap = {
        JAB: { icon: '⚡', name: '라이트닝 잽 (SPEED)', bg: 'linear-gradient(135deg, #0284c7 0%, #1d4ed8 100%)', border: '#38bdf8' },
        HOOK: { icon: '💥', name: '파워 훅 (POWER)', bg: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)', border: '#f87171' },
        UPPERCUT: { icon: '🔥', name: '어퍼컷 (POWER)', bg: 'linear-gradient(135deg, #ea580c 0%, #b91c1c 100%)', border: '#fbbf24' }
    };

    // ==================== 1. 호스트(메인 PC) 화면 ====================
    if (isHost) {
        const hitStyle = latestHit ? (punchLabelMap[latestHit.punchType] || punchLabelMap.JAB) : null;
        const rushRankings = Object.values(rushState.scores).sort((a, b) => b.totalPower - a.totalPower);
        const raidRankings = Object.values(raidState.damages).sort((a, b) => b.damage - a.damage);
        const raidHpPct = Math.max(0, Math.min(100, Math.round((raidState.hp / Math.max(1, raidState.maxHp)) * 100)));
        const cmdRankings = Object.values(cmdState.scores).sort((a, b) => b.points - a.points);

        return (
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '10px', userSelect: 'none' }}>
                {/* 상단 7개 게임 모드 선택 탭 */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                    gap: '5px',
                    background: '#f1f5f9',
                    padding: '6px',
                    borderRadius: '16px',
                    border: '1.5px solid #cbd5e1'
                }}>
                    {GAME_MODES.map(m => {
                        const active = gameMode === m.id;
                        return (
                            <button
                                key={m.id}
                                type="button"
                                onClick={() => handleSelectGameMode(m.id)}
                                style={{
                                    padding: '8px 6px',
                                    borderRadius: '11px',
                                    border: active ? '2px solid #0f172a' : '1px solid transparent',
                                    background: active ? 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)' : '#ffffff',
                                    color: active ? '#fde047' : '#334155',
                                    fontSize: '0.84rem',
                                    fontWeight: '950',
                                    cursor: 'pointer',
                                    boxShadow: active ? '0 4px 12px rgba(15,23,42,0.22)' : 'none',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '4px'
                                }}
                            >
                                <span>{m.icon}</span>
                                <span>{m.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* 📡 실시간 호스트 지령 & 게임 진행 컨트롤 바 (리치 측정 지령 + 상시 실시간 퀵 지령) */}
                <div style={{
                    background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                    borderRadius: '16px',
                    border: reachCmdSession.active ? '2px solid #facc15' : '1.5px solid #334155',
                    padding: '9px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    flexWrap: 'wrap',
                    boxShadow: '0 6px 18px rgba(15, 23, 42, 0.2)'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        {!reachCmdSession.active ? (
                            <button
                                type="button"
                                onClick={handleSendReachCommand}
                                style={{
                                    padding: '7px 13px',
                                    borderRadius: '10px',
                                    border: '1.5px solid #fde047',
                                    background: 'linear-gradient(135deg, #eab308 0%, #ca8a04 100%)',
                                    color: '#0f172a',
                                    fontSize: '0.82rem',
                                    fontWeight: '950',
                                    cursor: 'pointer',
                                    boxShadow: '0 4px 12px rgba(234, 179, 8, 0.35)'
                                }}
                            >
                                📏 전원 리치 측정 지령 보내기
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => handleFinishReachCommand(true)}
                                style={{
                                    padding: '7px 13px',
                                    borderRadius: '10px',
                                    border: '1.5px solid #86efac',
                                    background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                                    color: '#ffffff',
                                    fontSize: '0.82rem',
                                    fontWeight: '950',
                                    cursor: 'pointer',
                                    boxShadow: '0 4px 12px rgba(22, 163, 74, 0.4)'
                                }}
                            >
                                ✅ 리치 측정 완료 · 바로 게임 시작!
                            </button>
                        )}
                        <span style={{ fontSize: '0.72rem', fontWeight: '900', color: '#94a3b8', marginLeft: '2px' }}>
                            📢 실시간 지령:
                        </span>
                        {LIVE_DIRECTIVES.map(dir => (
                            <button
                                key={dir.id}
                                type="button"
                                onClick={() => handleSendLiveDirective(dir)}
                                style={{
                                    padding: '5px 9px',
                                    borderRadius: '8px',
                                    border: `1px solid ${dir.border}`,
                                    background: 'rgba(255,255,255,0.08)',
                                    color: '#f8fafc',
                                    fontSize: '0.75rem',
                                    fontWeight: '900',
                                    cursor: 'pointer'
                                }}
                            >
                                {dir.icon} {dir.label.split(' ')[0]}
                            </button>
                        ))}
                    </div>

                    {liveDirective && (
                        <button
                            type="button"
                            onClick={() => setLiveDirective(null)}
                            style={{
                                padding: '4px 9px',
                                borderRadius: '8px',
                                border: '1px solid rgba(255,255,255,0.25)',
                                background: 'rgba(255,255,255,0.1)',
                                color: '#e2e8f0',
                                fontSize: '0.72rem',
                                fontWeight: '850',
                                cursor: 'pointer'
                            }}
                        >
                            ✕ 지령 배너 닫기
                        </button>
                    )}
                </div>

                {/* 📢 호스트 실시간 퀵 지령 전광판 배너 */}
                {liveDirective && (
                    <div style={{
                        background: liveDirective.bg,
                        borderRadius: '16px',
                        border: `2.5px solid ${liveDirective.border}`,
                        padding: '12px 18px',
                        color: '#ffffff',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                        flexWrap: 'wrap',
                        boxShadow: '0 10px 26px rgba(15, 23, 42, 0.35)'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span style={{ fontSize: '1.8rem', lineHeight: 1 }}>{liveDirective.icon}</span>
                            <div>
                                <div style={{ fontSize: '1.12rem', fontWeight: '950' }}>📢 실시간 지령: {liveDirective.label}</div>
                                <div style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.9)', fontWeight: '800' }}>{liveDirective.sub}</div>
                            </div>
                        </div>
                        <span style={{
                            padding: '4px 12px', borderRadius: '999px',
                            background: 'rgba(0,0,0,0.25)', fontSize: '0.76rem', fontWeight: '900'
                        }}>
                            📡 모든 스마트폰에 실시간 전송됨
                        </span>
                    </div>
                )}

                {/* 📏 실시간 리치 측정 현황판 (리치 측정 지령 활성화 중 또는 측정 데이터 수신 시 표시) */}
                {(reachCmdSession.active || Object.keys(reachMonitors).length > 0) && (() => {
                    const monitorList = Object.values(reachMonitors).sort((a, b) => (b.step || 0) - (a.step || 0));
                    const doneCnt = monitorList.filter(m => m.status === 'done').length;
                    return (
                        <div style={{
                            background: 'linear-gradient(145deg, #0b1120 0%, #172554 100%)',
                            borderRadius: '18px',
                            border: reachCmdSession.active ? '2.5px solid #facc15' : '1.5px solid #38bdf8',
                            padding: '14px 16px',
                            color: '#ffffff',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '10px',
                            boxShadow: '0 10px 28px rgba(15, 23, 42, 0.32)'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <span style={{
                                        padding: '4px 10px', borderRadius: '999px',
                                        background: reachCmdSession.active ? '#facc15' : '#38bdf8',
                                        color: '#0f172a', fontSize: '0.76rem', fontWeight: '950'
                                    }}>
                                        {reachCmdSession.active ? '📡 실시간 리치 측정 지령 진행 중' : '📏 최근 리치 측정 현황'}
                                    </span>
                                    <span style={{ fontSize: '0.92rem', fontWeight: '950', color: '#fde047' }}>
                                        완료 {doneCnt} / {Math.max(monitorList.length, 1)}명
                                    </span>
                                    <span style={{ fontSize: '0.76rem', color: '#bfdbfe', fontWeight: '800' }}>
                                        (참가자들이 팔을 3회 쭉 뻗는 과정이 실시간으로 중계됩니다)
                                    </span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <button
                                        type="button"
                                        onClick={handleSimulateReachSample}
                                        style={{
                                            padding: '5px 10px', borderRadius: '8px',
                                            border: '1px solid #38bdf8', background: 'rgba(56, 189, 248, 0.18)',
                                            color: '#bae6fd', fontSize: '0.74rem', fontWeight: '900', cursor: 'pointer'
                                        }}
                                    >
                                        🧪 PC 리치 측정 테스트
                                    </button>
                                    {reachCmdSession.active ? (
                                        <button
                                            type="button"
                                            onClick={() => handleFinishReachCommand(false)}
                                            style={{
                                                padding: '5px 10px', borderRadius: '8px',
                                                border: '1px solid #86efac', background: '#16a34a',
                                                color: '#ffffff', fontSize: '0.74rem', fontWeight: '950', cursor: 'pointer'
                                            }}
                                        >
                                            ✅ 측정 종료
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => setReachMonitors({})}
                                            style={{
                                                padding: '5px 9px', borderRadius: '8px',
                                                border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(255,255,255,0.08)',
                                                color: '#cbd5e1', fontSize: '0.72rem', fontWeight: '850', cursor: 'pointer'
                                            }}
                                        >
                                            ✕ 닫기
                                        </button>
                                    )}
                                </div>
                            </div>

                            {monitorList.length === 0 ? (
                                <div style={{
                                    padding: '14px', borderRadius: '12px',
                                    background: 'rgba(255,255,255,0.06)', border: '1px dashed rgba(148, 163, 184, 0.45)',
                                    textAlign: 'center', fontSize: '0.84rem', color: '#cbd5e1', fontWeight: '800'
                                }}>
                                    📱 스마트폰 참가자들이 <strong>[시작하기]</strong>를 누르고 팔을 뻗으면 실시간 리치 게이지가 여기에 표시됩니다!
                                </div>
                            ) : (
                                <div style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                                    gap: '8px'
                                }}>
                                    {monitorList.map(m => {
                                        const shownCm = m.status === 'done' ? (m.reachCm || 66) : (m.liveReachCm || 0);
                                        const barPct = Math.max(6, Math.min(100, Math.round((shownCm / 90) * 100)));
                                        const isDone = m.status === 'done';
                                        return (
                                            <div key={m.nickname} style={{
                                                background: isDone ? 'rgba(22, 163, 74, 0.2)' : 'rgba(255,255,255,0.08)',
                                                border: isDone ? '1.5px solid #4ade80' : '1px solid rgba(148, 163, 184, 0.35)',
                                                borderRadius: '12px',
                                                padding: '9px 11px',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '6px'
                                            }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                                                    <span style={{ fontSize: '0.84rem', fontWeight: '950', color: '#ffffff' }}>
                                                        {m.hand === 'LEFT' ? '🔵' : '🔴'} {m.nickname}
                                                    </span>
                                                    <span style={{
                                                        fontSize: '0.72rem', fontWeight: '950',
                                                        padding: '2px 7px', borderRadius: '999px',
                                                        background: isDone ? '#22c55e' : m.status === 'calibrating' ? '#eab308' : '#475569',
                                                        color: isDone || m.status === 'calibrating' ? '#0f172a' : '#e2e8f0'
                                                    }}>
                                                        {isDone ? `✅ ${m.reachCm}cm` : m.status === 'calibrating' ? `측정 ${m.step || 0}/3` : '센서 대기'}
                                                    </span>
                                                </div>

                                                {/* 실시간 팔 뻗기 리치 게이지 */}
                                                <div style={{ position: 'relative', height: '14px', borderRadius: '999px', background: 'rgba(15, 23, 42, 0.7)', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.16)' }}>
                                                    <div style={{
                                                        width: `${barPct}%`,
                                                        height: '100%',
                                                        background: isDone
                                                            ? 'linear-gradient(90deg, #22c55e 0%, #86efac 100%)'
                                                            : 'linear-gradient(90deg, #38bdf8 0%, #fde047 100%)',
                                                        transition: 'width 0.16s ease-out',
                                                        borderRadius: '999px'
                                                    }} />
                                                    <span style={{
                                                        position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)',
                                                        fontSize: '0.66rem', fontWeight: '950', color: '#ffffff', textShadow: '0 1px 3px #000'
                                                    }}>
                                                        {shownCm > 0 ? `🥊 ${shownCm}cm` : '대기'} {m.liveG > 0 && !isDone ? `(${m.liveG}G)` : ''}
                                                    </span>
                                                </div>

                                                {/* 1~3회 체크 표시 */}
                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px' }}>
                                                    {[1, 2, 3].map(n => {
                                                        const passed = (m.step || 0) >= n || isDone;
                                                        return (
                                                            <div key={n} style={{
                                                                textAlign: 'center', fontSize: '0.68rem', fontWeight: '900',
                                                                padding: '2px 0', borderRadius: '6px',
                                                                background: passed ? 'rgba(74, 222, 128, 0.25)' : 'rgba(255,255,255,0.06)',
                                                                color: passed ? '#86efac' : '#94a3b8'
                                                            }}>
                                                                {passed ? `✓ ${n}회` : `${n}회`}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    );
                })()}

                {/* 🚨 메인 화면 실시간 부정(숏펀치) 경고등 전광판 */}
                {hostFoulAlert && (
                    <div style={{
                        background: 'linear-gradient(90deg, #991b1b 0%, #dc2626 50%, #b45309 100%)',
                        borderRadius: '14px',
                        border: '2.5px solid #fde047',
                        padding: '10px 16px',
                        color: '#ffffff',
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        gap: '10px',
                        fontSize: '0.96rem',
                        fontWeight: '950',
                        boxShadow: '0 8px 24px rgba(220, 38, 38, 0.45)'
                    }}>
                        <span>🚨 심판 경고!</span>
                        <span style={{ color: '#fde047' }}>[{hostFoulAlert.nickname}] 숏펀치 반칙!</span>
                        <span>(리치 {hostFoulAlert.pct}% · 누적 파울 {hostFoulAlert.foulCount}회 · 타격 무효!)</span>
                    </div>
                )}

                {/* ============ 모드 1: 🥊 자유 측정 ============ */}
                {gameMode === 'free' && (
                    <div style={{
                        background: 'linear-gradient(145deg, #090d16 0%, #1e1b4b 55%, #31102f 100%)',
                        borderRadius: '22px',
                        border: latestHit ? `3px solid ${hitStyle.border}` : '2.5px solid #475569',
                        padding: '18px 22px',
                        color: '#ffffff',
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 1.3fr) minmax(240px, 0.9fr)',
                        gap: '18px',
                        alignItems: 'center',
                        boxShadow: '0 14px 36px rgba(15, 23, 42, 0.4)'
                    }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '10px' }}>
                            <div style={{ fontSize: '0.82rem', fontWeight: '900', background: 'rgba(255,255,255,0.12)', padding: '4px 14px', borderRadius: '999px', color: '#fde047' }}>
                                🥊 자유 측정 모드 · QR 스캔 후 핸드폰을 쥐고 펀치!
                            </div>
                            <div style={{
                                fontSize: '4.4rem', lineHeight: 1,
                                transform: bagShake ? 'rotate(-22deg) scale(1.18) translateX(14px)' : 'rotate(0deg) scale(1)',
                                transition: 'transform 0.14s cubic-bezier(0.34, 1.56, 0.64, 1)',
                                filter: bagShake ? 'drop-shadow(0 0 28px #f87171)' : 'drop-shadow(0 6px 14px rgba(0,0,0,0.4))'
                            }}>
                                🥊
                            </div>
                            {latestHit ? (
                                <>
                                    <div style={{ padding: '4px 14px', borderRadius: '999px', background: hitStyle.bg, fontSize: '0.94rem', fontWeight: '950' }}>
                                        {hitStyle.icon} [{latestHit.nickname}] {hitStyle.name}
                                    </div>
                                    <div style={{ fontSize: '3.4rem', fontWeight: '950', fontFamily: 'monospace', lineHeight: 1.05, color: latestHit.punchType === 'JAB' ? '#38bdf8' : '#fbbf24' }}>
                                        {latestHit.punchType === 'JAB' ? `${latestHit.speedKmh} km/h` : `${latestHit.powerKgf} kgf`}
                                    </div>
                                    <div style={{ fontSize: '1.08rem', fontWeight: '950', color: latestHit.grade?.color || '#fde047' }}>
                                        {latestHit.grade?.label}
                                    </div>
                                    {typeof latestHit.extensionPct === 'number' && (
                                        <div style={{ fontSize: '0.78rem', fontWeight: '900', color: latestHit.fullReachBonus ? '#86efac' : '#cbd5e1', background: 'rgba(255,255,255,0.1)', padding: '3px 10px', borderRadius: '999px' }}>
                                            📏 펀치 신전율 {latestHit.extensionPct}% (리치 {latestHit.reachCm || 66}cm) {latestHit.fullReachBonus ? '· 🔥 풀리치 +10% 보너스!' : ''}
                                        </div>
                                    )}
                                </>
                            ) : (
                                <>
                                    <div style={{ fontSize: '1.45rem', fontWeight: '950', color: '#e2e8f0' }}>펀치 대기 중!</div>
                                    <div style={{ fontSize: '0.88rem', color: '#94a3b8', fontWeight: '700', lineHeight: 1.5 }}>
                                        오른쪽 QR 코드를 스마트폰으로 찍고 <strong>[시작]</strong>을 누른 뒤,<br />
                                        <strong style={{ color: '#38bdf8' }}>⚡ 잽(스피드)</strong> 또는 <strong style={{ color: '#fbbf24' }}>💥 훅·어퍼컷(파워)</strong>을 날려보세요!
                                    </div>
                                </>
                            )}
                        </div>

                        <div style={{ background: 'rgba(15, 23, 42, 0.72)', borderRadius: '16px', border: '1px solid rgba(148, 163, 184, 0.28)', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px', height: '100%', boxSizing: 'border-box' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                                <div style={{ background: 'rgba(2,132,199,0.22)', border: '1px solid #38bdf8', borderRadius: '12px', padding: '8px 10px' }}>
                                    <div style={{ fontSize: '0.72rem', color: '#7dd3fc', fontWeight: '900' }}>⚡ 최고 스피드</div>
                                    <div style={{ fontSize: '1.1rem', fontWeight: '950', color: '#ffffff', marginTop: '2px' }}>
                                        {topSpeedPlayer && topSpeedPlayer.bestSpeed > 0 ? `${topSpeedPlayer.bestSpeed} km/h` : '—'}
                                    </div>
                                    <div style={{ fontSize: '0.74rem', color: '#cbd5e1', fontWeight: '800' }}>{topSpeedPlayer?.nickname || '대기 중'}</div>
                                </div>
                                <div style={{ background: 'rgba(220,38,38,0.22)', border: '1px solid #f87171', borderRadius: '12px', padding: '8px 10px' }}>
                                    <div style={{ fontSize: '0.72rem', color: '#fca5a5', fontWeight: '900' }}>💥 최고 파워</div>
                                    <div style={{ fontSize: '1.1rem', fontWeight: '950', color: '#ffffff', marginTop: '2px' }}>
                                        {topPowerPlayer && topPowerPlayer.bestPower > 0 ? `${topPowerPlayer.bestPower} kgf` : '—'}
                                    </div>
                                    <div style={{ fontSize: '0.74rem', color: '#cbd5e1', fontWeight: '800' }}>{topPowerPlayer?.nickname || '대기 중'}</div>
                                </div>
                            </div>
                            <div style={{ fontSize: '0.84rem', fontWeight: '900', color: '#fde047' }}>🏆 실시간 펀치 랭킹</div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', maxHeight: '200px', overflowY: 'auto' }}>
                                {rankedPlayers.length === 0 ? (
                                    <div style={{ fontSize: '0.82rem', color: '#94a3b8', padding: '16px 0', textAlign: 'center' }}>아직 측정된 펀치 기록이 없습니다.</div>
                                ) : (
                                    rankedPlayers.slice(0, 8).map((p, idx) => (
                                        <div key={p.nickname} style={{
                                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                            padding: '6px 10px', borderRadius: '9px',
                                            background: idx === 0 ? 'rgba(250, 204, 21, 0.16)' : 'rgba(255,255,255,0.06)',
                                            border: idx === 0 ? '1px solid #facc15' : '1px solid rgba(255,255,255,0.08)',
                                            fontSize: '0.82rem', fontWeight: '850'
                                        }}>
                                            <span>{idx === 0 ? '👑' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`} {p.nickname}</span>
                                            <span style={{ color: '#fde047', fontWeight: '950' }}>{p.bestScore}점</span>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* ============ 모드 1.5: 🥊🥊 쌍펀치 (두 손 원-투 콤보) ============ */}
                {gameMode === 'dual' && (() => {
                    const totalDualHits = dualState.leftHits + dualState.rightHits;
                    const leftPct = totalDualHits > 0 ? Math.round((dualState.leftHits / totalDualHits) * 100) : 50;
                    const rightPct = 100 - leftPct;
                    return (
                        <div style={{
                            background: 'linear-gradient(135deg, #082f49 0%, #0f172a 50%, #450a0a 100%)',
                            borderRadius: '22px',
                            border: '2.5px solid #38bdf8',
                            padding: '18px 20px',
                            color: '#ffffff',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px',
                            boxShadow: '0 14px 36px rgba(15, 23, 42, 0.4)'
                        }}>
                            {/* 상단 컨트롤 바 */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                    <button
                                        type="button"
                                        onClick={() => startDualMode('challenge')}
                                        style={{
                                            padding: '6px 14px', borderRadius: '10px', border: 'none',
                                            background: 'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)',
                                            color: '#ffffff', fontSize: '0.84rem', fontWeight: '950', cursor: 'pointer'
                                        }}
                                    >
                                        ⏱️ 15초 원-투 챌린지 시작
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => startDualMode('free')}
                                        style={{
                                            padding: '6px 12px', borderRadius: '10px',
                                            border: dualModeType === 'free' ? '1.5px solid #fde047' : '1px solid rgba(255,255,255,0.28)',
                                            background: dualModeType === 'free' ? 'rgba(250,204,21,0.2)' : 'rgba(255,255,255,0.08)',
                                            color: '#ffffff', fontSize: '0.8rem', fontWeight: '900', cursor: 'pointer'
                                        }}
                                    >
                                        ♾️ 자유 쌍펀치
                                    </button>
                                </div>
                                <div style={{ fontSize: '0.8rem', fontWeight: '900', color: '#bae6fd' }}>
                                    📱 폰 2개로 QR 스캔 → 한쪽은 [🔵 왼손], 한쪽은 [🔴 오른손] 선택!
                                </div>
                            </div>

                            {/* 중앙 3단 아레나: 🔵 왼손 | ⚡ 중앙 콤보 & 점수 | 🔴 오른손 */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr 1fr', gap: '12px', alignItems: 'stretch' }}>
                                {/* 🔵 왼손 글러브 카드 */}
                                <div style={{
                                    background: dualState.leftShake ? 'rgba(14, 165, 233, 0.35)' : 'rgba(15, 23, 42, 0.72)',
                                    border: dualState.leftShake ? '3px solid #38bdf8' : '1.5px solid rgba(56, 189, 248, 0.45)',
                                    borderRadius: '16px', padding: '14px', textAlign: 'center',
                                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '6px',
                                    transition: 'all 0.12s ease'
                                }}>
                                    <div style={{ fontSize: '0.84rem', fontWeight: '950', color: '#7dd3fc' }}>🔵 왼손 (LEFT)</div>
                                    <div style={{
                                        fontSize: '3.6rem', lineHeight: 1,
                                        transform: dualState.leftShake ? 'scale(1.28) translateX(10px) rotate(12deg)' : 'scale(1) scaleX(-1)',
                                        transition: 'transform 0.12s ease'
                                    }}>
                                        🥊
                                    </div>
                                    <div style={{ fontSize: '1.35rem', fontWeight: '950', fontFamily: 'monospace', color: '#38bdf8' }}>
                                        {dualState.leftLatest
                                            ? (dualState.leftLatest.punchType === 'JAB' ? `${dualState.leftLatest.speedKmh} km/h` : `${dualState.leftLatest.powerKgf} kgf`)
                                            : '대기 중'}
                                    </div>
                                    <div style={{ fontSize: '0.76rem', color: '#cbd5e1', fontWeight: '850' }}>
                                        타격 {dualState.leftHits}회 · {dualState.leftPower.toLocaleString()}점
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => triggerSimulatedPunch(Math.random() > 0.4 ? 'JAB' : 'HOOK', 'LEFT')}
                                        style={{ marginTop: '4px', padding: '4px 10px', borderRadius: '8px', border: '1px solid #38bdf8', background: 'rgba(2,132,199,0.28)', color: '#e0f2fe', fontSize: '0.72rem', fontWeight: '900', cursor: 'pointer' }}
                                    >
                                        ⚡ PC 테스트: 왼손
                                    </button>
                                </div>

                                {/* ⚡ 중앙 점수 · 원투 콤보 · 타이머 */}
                                <div style={{
                                    background: 'rgba(15, 23, 42, 0.82)',
                                    border: '2px solid rgba(250, 204, 21, 0.5)',
                                    borderRadius: '16px', padding: '14px', textAlign: 'center',
                                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '6px'
                                }}>
                                    <div style={{ fontSize: '0.86rem', fontWeight: '950', color: '#fde047' }}>
                                        {dualModeType === 'challenge'
                                            ? (dualState.phase === 'running' ? `⏱ 남은 시간 ${dualState.timeLeft.toFixed(1)}초` : dualState.phase === 'finished' ? '🏁 15초 챌린지 완료!' : '⏱ 15초 원-투 챌린지')
                                            : '♾️ 자유 쌍펀치 연습 중'}
                                    </div>
                                    <div style={{ fontSize: '2.7rem', fontWeight: '950', fontFamily: 'monospace', lineHeight: 1.05, color: '#ffffff' }}>
                                        {dualState.totalScore.toLocaleString()}
                                        <span style={{ fontSize: '0.9rem', color: '#fde047', marginLeft: '4px' }}>점</span>
                                    </div>
                                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                                        <span style={{ padding: '4px 10px', borderRadius: '999px', background: 'rgba(249,115,22,0.28)', border: '1px solid #fb923c', fontSize: '0.82rem', fontWeight: '950', color: '#fed7aa' }}>
                                            🔥 원-투 {dualState.altCombo}콤보
                                        </span>
                                        <span style={{ padding: '4px 10px', borderRadius: '999px', background: 'rgba(250,204,21,0.18)', border: '1px solid #facc15', fontSize: '0.82rem', fontWeight: '950', color: '#fef08a' }}>
                                            🏆 최고 {dualState.maxCombo}콤보
                                        </span>
                                    </div>
                                    {dualState.bannerText && (
                                        <div style={{ fontSize: '0.8rem', fontWeight: '900', color: '#fde047', marginTop: '4px' }}>
                                            {dualState.bannerText}
                                        </div>
                                    )}
                                </div>

                                {/* 🔴 오른손 글러브 카드 */}
                                <div style={{
                                    background: dualState.rightShake ? 'rgba(239, 68, 68, 0.35)' : 'rgba(15, 23, 42, 0.72)',
                                    border: dualState.rightShake ? '3px solid #f87171' : '1.5px solid rgba(248, 113, 113, 0.45)',
                                    borderRadius: '16px', padding: '14px', textAlign: 'center',
                                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '6px',
                                    transition: 'all 0.12s ease'
                                }}>
                                    <div style={{ fontSize: '0.84rem', fontWeight: '950', color: '#fca5a5' }}>🔴 오른손 (RIGHT)</div>
                                    <div style={{
                                        fontSize: '3.6rem', lineHeight: 1,
                                        transform: dualState.rightShake ? 'scale(1.28) translateX(-10px) rotate(-12deg)' : 'scale(1)',
                                        transition: 'transform 0.12s ease'
                                    }}>
                                        🥊
                                    </div>
                                    <div style={{ fontSize: '1.35rem', fontWeight: '950', fontFamily: 'monospace', color: '#f87171' }}>
                                        {dualState.rightLatest
                                            ? (dualState.rightLatest.punchType === 'JAB' ? `${dualState.rightLatest.speedKmh} km/h` : `${dualState.rightLatest.powerKgf} kgf`)
                                            : '대기 중'}
                                    </div>
                                    <div style={{ fontSize: '0.76rem', color: '#cbd5e1', fontWeight: '850' }}>
                                        타격 {dualState.rightHits}회 · {dualState.rightPower.toLocaleString()}점
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => triggerSimulatedPunch(Math.random() > 0.4 ? 'HOOK' : 'UPPERCUT', 'RIGHT')}
                                        style={{ marginTop: '4px', padding: '4px 10px', borderRadius: '8px', border: '1px solid #f87171', background: 'rgba(220,38,38,0.28)', color: '#fee2e2', fontSize: '0.72rem', fontWeight: '900', cursor: 'pointer' }}
                                    >
                                        💥 PC 테스트: 오른손
                                    </button>
                                </div>
                            </div>

                            {/* 하단 양손 밸런스 게이지 & 최고 기록 */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', fontWeight: '900' }}>
                                    <span style={{ color: '#7dd3fc' }}>🔵 왼손 비율 {leftPct}%</span>
                                    <span style={{ color: '#e2e8f0' }}>⚖️ 양손 밸런스 (총 {totalDualHits}타)</span>
                                    <span style={{ color: '#fca5a5' }}>오른손 비율 {rightPct}% 🔴</span>
                                </div>
                                <div style={{ width: '100%', height: '12px', borderRadius: '999px', overflow: 'hidden', display: 'flex', background: 'rgba(255,255,255,0.12)' }}>
                                    <div style={{ width: `${leftPct}%`, height: '100%', background: 'linear-gradient(90deg, #0284c7, #38bdf8)', transition: 'width 0.2s ease' }} />
                                    <div style={{ width: `${rightPct}%`, height: '100%', background: 'linear-gradient(90deg, #f87171, #dc2626)', transition: 'width 0.2s ease' }} />
                                </div>
                            </div>
                        </div>
                    );
                })()}

                {/* ============ 모드 1.8: 🎵 리듬 복싱 (유튜브·MP3 비트 펀치) ============ */}
                {gameMode === 'rhythm' && (
                    <RhythmBoxingStage
                        latestHit={latestHit}
                        onSimulatePunch={triggerSimulatedPunch}
                    />
                )}

                {/* ============ 모드 2: 🔥 10초 연타 콤보 러시 ============ */}
                {gameMode === 'rush' && (
                    <div style={{
                        background: 'linear-gradient(145deg, #1e1b4b 0%, #7c2d12 100%)',
                        borderRadius: '22px',
                        border: rushState.phase === 'running' ? '3px solid #fb923c' : '2.5px solid #64748b',
                        padding: '20px 24px',
                        color: '#ffffff',
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 1.15fr) minmax(260px, 1fr)',
                        gap: '18px',
                        alignItems: 'center'
                    }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '12px' }}>
                            <div style={{ fontSize: '0.84rem', fontWeight: '900', background: 'rgba(255,255,255,0.14)', padding: '4px 14px', borderRadius: '999px', color: '#fed7aa' }}>
                                🔥 10초 연타 콤보 러시 · 5콤보 1.25x / 10콤보 1.5x 보너스!
                            </div>
                            <div style={{
                                fontSize: '4.2rem', fontWeight: '950', fontFamily: 'monospace', lineHeight: 1,
                                color: rushState.timeLeft <= 3 && rushState.phase === 'running' ? '#fca5a5' : '#fde047'
                            }}>
                                {rushState.timeLeft.toFixed(1)}s
                            </div>
                            <div style={{ fontSize: '1.05rem', fontWeight: '900', color: '#ffedd5' }}>
                                {rushState.phase === 'idle' && '시작 버튼을 누르면 10초 동안 폭풍 연타가 시작됩니다!'}
                                {rushState.phase === 'running' && '🔥 지금 미친 듯이 펀치를 연타하세요!!'}
                                {rushState.phase === 'finished' && (rushRankings[0] ? `🏆 1위: ${rushRankings[0].nickname} (${rushRankings[0].totalPower.toLocaleString()} kgf · ${rushRankings[0].hits}타!)` : '종료되었습니다!')}
                            </div>
                            <button
                                type="button"
                                onClick={startRushMode}
                                style={{
                                    padding: '12px 26px', borderRadius: '14px', border: 'none',
                                    background: 'linear-gradient(135deg, #f97316 0%, #dc2626 100%)',
                                    color: '#ffffff', fontSize: '1.04rem', fontWeight: '950', cursor: 'pointer',
                                    boxShadow: '0 8px 20px rgba(234, 88, 12, 0.45)'
                                }}
                            >
                                {rushState.phase === 'running' ? '🔄 10초 러시 다시 시작' : '🔥 10초 연타 러시 시작!'}
                            </button>
                        </div>

                        <div style={{ background: 'rgba(15, 23, 42, 0.72)', borderRadius: '16px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px', minHeight: '240px' }}>
                            <div style={{ fontSize: '0.88rem', fontWeight: '950', color: '#fde047' }}>⚡ 실시간 연타 누적 파워 순위</div>
                            {rushRankings.length === 0 ? (
                                <div style={{ fontSize: '0.84rem', color: '#cbd5e1', padding: '24px 0', textAlign: 'center' }}>
                                    러시 시작 후 펀치를 연타하면 실시간으로 집계됩니다!
                                </div>
                            ) : (
                                rushRankings.slice(0, 8).map((p, idx) => (
                                    <div key={p.nickname} style={{
                                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                        padding: '7px 10px', borderRadius: '10px',
                                        background: idx === 0 ? 'rgba(251, 146, 60, 0.25)' : 'rgba(255,255,255,0.08)',
                                        border: idx === 0 ? '1.5px solid #fb923c' : '1px solid rgba(255,255,255,0.1)',
                                        fontSize: '0.84rem', fontWeight: '900'
                                    }}>
                                        <span>{idx === 0 ? '👑' : `${idx + 1}.`} {p.nickname} <span style={{ color: '#fdba74', fontSize: '0.76rem' }}>({p.hits}연타)</span></span>
                                        <span style={{ color: '#fde047' }}>{p.totalPower.toLocaleString()} kgf</span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}

                {/* ============ 모드 3: 🧱 협동 보스(벽돌) 격파 레이드 ============ */}
                {gameMode === 'raid' && (
                    <div style={{
                        background: raidState.phase === 'cleared'
                            ? 'linear-gradient(145deg, #064e3b 0%, #0f172a 100%)'
                            : 'linear-gradient(145deg, #0f172a 0%, #3b0764 60%, #450a0a 100%)',
                        borderRadius: '22px',
                        border: raidState.phase === 'cleared' ? '3px solid #34d399' : '3px solid #a855f7',
                        padding: '18px 22px',
                        color: '#ffffff',
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 1.3fr) minmax(240px, 0.9fr)',
                        gap: '18px',
                        alignItems: 'center'
                    }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '10px' }}>
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                {[5000, 10000, 20000].map(hpOpt => (
                                    <button
                                        key={hpOpt}
                                        type="button"
                                        disabled={raidState.phase === 'running'}
                                        onClick={() => { setRaidMaxHp(hpOpt); setRaidState(prev => ({ ...prev, hp: hpOpt, maxHp: hpOpt })); }}
                                        style={{
                                            padding: '4px 10px', borderRadius: '8px',
                                            border: raidMaxHp === hpOpt ? '1.5px solid #fde047' : '1px solid rgba(255,255,255,0.25)',
                                            background: raidMaxHp === hpOpt ? 'rgba(250,204,21,0.22)' : 'rgba(255,255,255,0.08)',
                                            color: '#ffffff', fontSize: '0.76rem', fontWeight: '900', cursor: 'pointer'
                                        }}
                                    >
                                        HP {hpOpt.toLocaleString()}
                                    </button>
                                ))}
                                <span style={{ padding: '4px 10px', borderRadius: '8px', background: 'rgba(239,68,68,0.28)', fontSize: '0.8rem', fontWeight: '950', color: '#fecaca' }}>
                                    ⏱ {raidState.timeLeft}초
                                </span>
                            </div>

                            {/* 거대 보스 그래픽 */}
                            <div style={{
                                fontSize: '4.6rem', lineHeight: 1,
                                transform: bagShake ? 'scale(1.18) rotate(8deg)' : 'scale(1)',
                                transition: 'transform 0.1s ease',
                                filter: raidState.phase === 'cleared' ? 'drop-shadow(0 0 24px #34d399)' : 'drop-shadow(0 0 20px #a855f7)'
                            }}>
                                {raidState.phase === 'cleared' ? '💥🏆💥' : raidHpPct > 60 ? '🧱👹🧱' : raidHpPct > 25 ? '🔥👹⚡' : '💀💢💀'}
                            </div>

                            {/* 보스 HP 게이지 */}
                            <div style={{ width: '100%', maxWidth: '420px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', fontWeight: '950', marginBottom: '4px' }}>
                                    <span>🔥 거대 강철 벽돌 보스</span>
                                    <span style={{ color: '#fde047' }}>{raidState.hp.toLocaleString()} / {raidState.maxHp.toLocaleString()} ({raidHpPct}%)</span>
                                </div>
                                <div style={{ width: '100%', height: '22px', borderRadius: '999px', background: 'rgba(255,255,255,0.14)', overflow: 'hidden', border: '1.5px solid rgba(255,255,255,0.3)' }}>
                                    <div style={{
                                        width: `${raidHpPct}%`, height: '100%',
                                        background: raidHpPct > 50 ? 'linear-gradient(90deg, #ef4444, #f97316)' : 'linear-gradient(90deg, #dc2626, #fde047)',
                                        transition: 'width 0.15s ease'
                                    }} />
                                </div>
                            </div>

                            {raidState.floatingDmg && raidState.phase === 'running' && (
                                <div style={{ fontSize: '0.96rem', fontWeight: '950', color: '#fde047' }}>
                                    💥 [{raidState.floatingDmg.nickname}] -{raidState.floatingDmg.dmg.toLocaleString()} 데미지!
                                </div>
                            )}

                            {raidState.phase === 'cleared' && (
                                <div style={{ fontSize: '1.15rem', fontWeight: '950', color: '#6ee7b7' }}>
                                    🎉 보스 격파 성공! 막타 주인공: [{raidState.lastHitter}] · MVP: [{raidRankings[0]?.nickname}]!
                                </div>
                            )}
                            {raidState.phase === 'failed' && (
                                <div style={{ fontSize: '1.05rem', fontWeight: '950', color: '#fca5a5' }}>
                                    ⏰ 시간 초과! 남은 HP {raidState.hp.toLocaleString()} — 다시 도전해 보세요!
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={startRaidMode}
                                style={{
                                    padding: '10px 24px', borderRadius: '12px', border: 'none',
                                    background: 'linear-gradient(135deg, #9333ea 0%, #db2777 100%)',
                                    color: '#ffffff', fontSize: '0.98rem', fontWeight: '950', cursor: 'pointer'
                                }}
                            >
                                {raidState.phase === 'running' ? '🔄 레이드 재시작' : '🧱 보스 격파 레이드 시작!'}
                            </button>
                        </div>

                        <div style={{ background: 'rgba(15, 23, 42, 0.72)', borderRadius: '16px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px', minHeight: '240px' }}>
                            <div style={{ fontSize: '0.86rem', fontWeight: '950', color: '#e9d5ff' }}>⚔️ 실시간 보스 딜량 기여도</div>
                            {raidRankings.length === 0 ? (
                                <div style={{ fontSize: '0.82rem', color: '#cbd5e1', padding: '24px 0', textAlign: 'center' }}>
                                    모든 참가자가 스마트폰을 휘둘러<br />보스 HP를 0으로 만들어 보세요!
                                </div>
                            ) : (
                                raidRankings.slice(0, 8).map((p, idx) => (
                                    <div key={p.nickname} style={{
                                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                        padding: '6px 10px', borderRadius: '9px',
                                        background: idx === 0 ? 'rgba(168, 85, 247, 0.28)' : 'rgba(255,255,255,0.08)',
                                        fontSize: '0.82rem', fontWeight: '900'
                                    }}>
                                        <span>{idx === 0 ? '👑 MVP ' : `${idx + 1}. `}{p.nickname}</span>
                                        <span style={{ color: '#fde047' }}>{p.damage.toLocaleString()} dmg</span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}

                {/* ============ 모드 4: 🎯 펀치 지령 미니게임 ============ */}
                {gameMode === 'command' && (
                    <div style={{
                        background: 'linear-gradient(145deg, #0f172a 0%, #172554 100%)',
                        borderRadius: '22px',
                        border: cmdState.targetType ? `3px solid ${COMMAND_META[cmdState.targetType].color}` : '2.5px solid #38bdf8',
                        padding: '18px 22px',
                        color: '#ffffff',
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 1.25fr) minmax(240px, 0.95fr)',
                        gap: '18px',
                        alignItems: 'center'
                    }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '12px' }}>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                {[5, 10].map(r => (
                                    <button
                                        key={r}
                                        type="button"
                                        disabled={cmdState.phase === 'active' || cmdState.phase === 'between'}
                                        onClick={() => setCmdTotalRounds(r)}
                                        style={{
                                            padding: '4px 10px', borderRadius: '8px',
                                            border: cmdTotalRounds === r ? '1.5px solid #fde047' : '1px solid rgba(255,255,255,0.25)',
                                            background: cmdTotalRounds === r ? 'rgba(250,204,21,0.2)' : 'rgba(255,255,255,0.08)',
                                            color: '#ffffff', fontSize: '0.78rem', fontWeight: '900', cursor: 'pointer'
                                        }}
                                    >
                                        {r}라운드
                                    </button>
                                ))}
                                {cmdState.round > 0 && (
                                    <span style={{ fontSize: '0.84rem', fontWeight: '900', color: '#93c5fd' }}>
                                        ROUND {cmdState.round} / {cmdState.totalRounds}
                                    </span>
                                )}
                            </div>

                            {cmdState.phase === 'active' && cmdState.targetType ? (
                                <div style={{
                                    width: '100%', padding: '22px 14px', borderRadius: '18px',
                                    background: COMMAND_META[cmdState.targetType].bg,
                                    boxShadow: '0 10px 28px rgba(0,0,0,0.4)'
                                }}>
                                    <div style={{ fontSize: '3.6rem', lineHeight: 1 }}>{COMMAND_META[cmdState.targetType].icon}</div>
                                    <div style={{ fontSize: '2.3rem', fontWeight: '950', marginTop: '6px' }}>
                                        {COMMAND_META[cmdState.targetType].label}
                                    </div>
                                    <div style={{ fontSize: '1.1rem', fontWeight: '950', color: '#fde047', marginTop: '6px' }}>
                                        ⏱ 남은 시간 {cmdState.timeLeft.toFixed(1)}초!
                                    </div>
                                </div>
                            ) : cmdState.phase === 'between' ? (
                                <div style={{ fontSize: '1.6rem', fontWeight: '950', color: '#fde047', padding: '28px 0' }}>
                                    다음 지령 준비 중... 🥊
                                </div>
                            ) : cmdState.phase === 'finished' ? (
                                <div style={{ padding: '16px 0' }}>
                                    <div style={{ fontSize: '1.8rem', fontWeight: '950', color: '#fde047' }}>🏁 펀치 지령 게임 종료!</div>
                                    <div style={{ fontSize: '1rem', color: '#bae6fd', marginTop: '6px', fontWeight: '850' }}>
                                        {cmdRankings[0] ? `👑 우승: ${cmdRankings[0].nickname} (${cmdRankings[0].points}점 · ${cmdRankings[0].successCount}/${cmdState.totalRounds} 성공)` : '참여 기록 없음'}
                                    </div>
                                </div>
                            ) : (
                                <div style={{ fontSize: '0.96rem', color: '#cbd5e1', fontWeight: '750', lineHeight: 1.6, padding: '16px 0' }}>
                                    화면에 뜨는 랜덤 지령(<strong style={{ color: '#38bdf8' }}>⚡잽</strong> / <strong style={{ color: '#f87171' }}>💥훅</strong> / <strong style={{ color: '#fbbf24' }}>🔥어퍼컷</strong>)을 보고<br />
                                    <strong>2.8초 안에 정확한 기술</strong>로 펀치하세요! 빠를수록 고득점!
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={startCommandMode}
                                style={{
                                    padding: '10px 24px', borderRadius: '12px', border: 'none',
                                    background: 'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)',
                                    color: '#ffffff', fontSize: '0.98rem', fontWeight: '950', cursor: 'pointer'
                                }}
                            >
                                🎯 펀치 지령 게임 시작!
                            </button>
                        </div>

                        <div style={{ background: 'rgba(15, 23, 42, 0.72)', borderRadius: '16px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px', minHeight: '240px' }}>
                            <div style={{ fontSize: '0.86rem', fontWeight: '950', color: '#7dd3fc' }}>🎯 지령 성공 & 반응속도 순위</div>
                            {cmdRankings.length === 0 ? (
                                <div style={{ fontSize: '0.82rem', color: '#94a3b8', padding: '24px 0', textAlign: 'center' }}>
                                    지령에 맞춰 펀치한 참가자가 여기에 표시됩니다.
                                </div>
                            ) : (
                                cmdRankings.slice(0, 8).map((p, idx) => (
                                    <div key={p.nickname} style={{
                                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                        padding: '6px 10px', borderRadius: '9px',
                                        background: idx === 0 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255,255,255,0.08)',
                                        fontSize: '0.82rem', fontWeight: '900'
                                    }}>
                                        <span>{idx === 0 ? '👑' : `${idx + 1}.`} {p.nickname} <span style={{ color: '#93c5fd', fontSize: '0.74rem' }}>({p.successCount}성공)</span></span>
                                        <span style={{ color: '#fde047' }}>{p.points}점</span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}

                {/* ============ 모드 5: 🏆 1:1 펀치 머신 토너먼트 ============ */}
                {gameMode === 'duel' && (
                    <div style={{
                        background: 'linear-gradient(135deg, #450a0a 0%, #0f172a 50%, #172554 100%)',
                        borderRadius: '22px',
                        border: '2.5px solid #fbbf24',
                        padding: '18px 22px',
                        color: '#ffffff',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '14px'
                    }}>
                        {/* 상단 설정 바 */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                {[1, 3].map(att => (
                                    <button
                                        key={att}
                                        type="button"
                                        onClick={() => setDuelMaxAttempts(att)}
                                        style={{
                                            padding: '5px 10px', borderRadius: '8px',
                                            border: duelMaxAttempts === att ? '1.5px solid #fde047' : '1px solid rgba(255,255,255,0.25)',
                                            background: duelMaxAttempts === att ? 'rgba(250,204,21,0.22)' : 'rgba(255,255,255,0.08)',
                                            color: '#ffffff', fontSize: '0.78rem', fontWeight: '900', cursor: 'pointer'
                                        }}
                                    >
                                        {att === 1 ? '⚡ 단판 승부 (1회)' : '🔥 3회 중 최고기록'}
                                    </button>
                                ))}
                            </div>
                            <button
                                type="button"
                                onClick={startDuelMode}
                                style={{
                                    padding: '8px 20px', borderRadius: '10px', border: 'none',
                                    background: 'linear-gradient(135deg, #eab308 0%, #ea580c 100%)',
                                    color: '#0f172a', fontSize: '0.9rem', fontWeight: '950', cursor: 'pointer'
                                }}
                            >
                                🏆 1:1 대결 시작 / 초기화
                            </button>
                        </div>

                        {/* 좌우 1P vs 2P 오락실 게이지 대결 */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '14px', alignItems: 'center' }}>
                            {/* 1P RED */}
                            <div style={{
                                background: duelState.turn === 'p1' && duelState.phase === 'playing' ? 'rgba(239,68,68,0.28)' : 'rgba(15,23,42,0.65)',
                                border: duelState.turn === 'p1' && duelState.phase === 'playing' ? '3px solid #f87171' : '1.5px solid rgba(248,113,113,0.4)',
                                borderRadius: '16px', padding: '14px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '8px'
                            }}>
                                <input
                                    type="text"
                                    value={duelState.p1Name}
                                    onChange={(e) => setDuelState(prev => ({ ...prev, p1Name: e.target.value }))}
                                    style={{ textAlign: 'center', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '8px', color: '#fecaca', fontWeight: '950', fontSize: '0.96rem', padding: '4px 8px' }}
                                />
                                <div style={{ fontSize: '2.8rem', fontWeight: '950', fontFamily: 'monospace', color: '#fca5a5' }}>
                                    {duelState.p1Best}
                                </div>
                                <div style={{ width: '100%', height: '16px', borderRadius: '999px', background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
                                    <div style={{ width: `${Math.min(100, Math.round((duelState.p1Best / 1000) * 100))}%`, height: '100%', background: 'linear-gradient(90deg, #ef4444, #fbbf24)', transition: 'width 0.3s ease' }} />
                                </div>
                                <div style={{ fontSize: '0.78rem', color: '#fecaca', fontWeight: '850' }}>
                                    {duelState.turn === 'p1' && duelState.phase === 'playing' ? '🥊 지금 1P 펀치 차례!' : `시도: ${duelState.p1Scores.length}/${duelMaxAttempts}`}
                                </div>
                            </div>

                            <div style={{ fontSize: '2rem', fontWeight: '950', color: '#fde047' }}>VS</div>

                            {/* 2P BLUE */}
                            <div style={{
                                background: duelState.turn === 'p2' && duelState.phase === 'playing' ? 'rgba(59,130,246,0.28)' : 'rgba(15,23,42,0.65)',
                                border: duelState.turn === 'p2' && duelState.phase === 'playing' ? '3px solid #60a5fa' : '1.5px solid rgba(96,165,250,0.4)',
                                borderRadius: '16px', padding: '14px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '8px'
                            }}>
                                <input
                                    type="text"
                                    value={duelState.p2Name}
                                    onChange={(e) => setDuelState(prev => ({ ...prev, p2Name: e.target.value }))}
                                    style={{ textAlign: 'center', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '8px', color: '#bfdbfe', fontWeight: '950', fontSize: '0.96rem', padding: '4px 8px' }}
                                />
                                <div style={{ fontSize: '2.8rem', fontWeight: '950', fontFamily: 'monospace', color: '#93c5fd' }}>
                                    {duelState.p2Best}
                                </div>
                                <div style={{ width: '100%', height: '16px', borderRadius: '999px', background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
                                    <div style={{ width: `${Math.min(100, Math.round((duelState.p2Best / 1000) * 100))}%`, height: '100%', background: 'linear-gradient(90deg, #3b82f6, #38bdf8)', transition: 'width 0.3s ease' }} />
                                </div>
                                <div style={{ fontSize: '0.78rem', color: '#bfdbfe', fontWeight: '850' }}>
                                    {duelState.turn === 'p2' && duelState.phase === 'playing' ? '🥊 지금 2P 펀치 차례!' : `시도: ${duelState.p2Scores.length}/${duelMaxAttempts}`}
                                </div>
                            </div>
                        </div>

                        {duelState.phase === 'finished' && (
                            <div style={{ textAlign: 'center', padding: '10px', borderRadius: '12px', background: 'rgba(250, 204, 21, 0.2)', border: '1.5px solid #fde047', fontSize: '1.2rem', fontWeight: '950', color: '#fde047' }}>
                                {duelState.winner === 'draw'
                                    ? '🤝 무승부! 다시 한 번 승부하세요!'
                                    : `🏆 최종 승자: ${duelState.winner === 'p1' ? duelState.p1Name : duelState.p2Name} 승리!!`}
                            </div>
                        )}

                        {/* 접속 참가자 빠른 배정 버튼 */}
                        {participants.length > 0 && (
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', fontSize: '0.76rem', color: '#cbd5e1' }}>
                                <span style={{ fontWeight: '900' }}>👥 참가자 빠른 배정:</span>
                                {participants.slice(0, 8).map(pt => (
                                    <button
                                        key={pt.id || pt.nickname}
                                        type="button"
                                        onClick={() => {
                                            setDuelState(prev => prev.p1Name === '1P (RED)' || prev.p1Name === pt.nickname
                                                ? { ...prev, p1Name: pt.nickname }
                                                : { ...prev, p2Name: pt.nickname });
                                        }}
                                        style={{ padding: '3px 8px', borderRadius: '7px', border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(255,255,255,0.1)', color: '#ffffff', fontWeight: '850', cursor: 'pointer' }}
                                    >
                                        {pt.nickname}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* 🔥 실시간 칼로리 소모 & 복싱 체급/전투력 리포트 바 */}
                {(() => {
                    const avgExt = fitnessStats.validHits > 0 ? Math.round(fitnessStats.extSum / fitnessStats.validHits) : 100;
                    const avgSpd = fitnessStats.speedCount > 0 ? (fitnessStats.speedSum / fitnessStats.speedCount).toFixed(1) : '0.0';
                    const weightClass = getBoxingWeightClass(fitnessStats.maxPower, fitnessStats.validHits, avgExt);
                    return (
                        <div style={{
                            background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                            borderRadius: '14px',
                            border: '1.5px solid #334155',
                            padding: '9px 14px',
                            color: '#ffffff',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', fontSize: '0.8rem', fontWeight: '900' }}>
                                    <span style={{ color: weightClass.color }}>{weightClass.tier}</span>
                                    <span style={{ color: '#fb923c' }}>🔥 {fitnessStats.totalKcal.toFixed(1)} kcal</span>
                                    <span style={{ color: '#86efac' }}>✅ 유효펀치 {fitnessStats.validHits}타 (풀리치 {avgExt}%)</span>
                                    {fitnessStats.foulHits > 0 && (
                                        <span style={{ color: '#fca5a5' }}>🚨 숏펀치 반칙 {fitnessStats.foulHits}회</span>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowFitnessReport(v => !v)}
                                    style={{
                                        padding: '4px 10px', borderRadius: '8px',
                                        border: '1px solid #fde047', background: 'rgba(250,204,21,0.16)',
                                        color: '#fde047', fontSize: '0.74rem', fontWeight: '950', cursor: 'pointer'
                                    }}
                                >
                                    {showFitnessReport ? '리포트 접기 ▲' : '📊 복싱 전투력 리포트 보기 ▼'}
                                </button>
                            </div>
                            {showFitnessReport && (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.12)', textAlign: 'center' }}>
                                    <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: '10px', padding: '8px' }}>
                                        <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>🔥 누적 소모 칼로리</div>
                                        <div style={{ fontSize: '1.15rem', fontWeight: '950', color: '#fb923c' }}>{fitnessStats.totalKcal.toFixed(1)} kcal</div>
                                    </div>
                                    <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: '10px', padding: '8px' }}>
                                        <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>⚡ 평균 잽 스피드</div>
                                        <div style={{ fontSize: '1.15rem', fontWeight: '950', color: '#38bdf8' }}>{avgSpd} km/h</div>
                                    </div>
                                    <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: '10px', padding: '8px' }}>
                                        <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>💥 최고 펀치 파워</div>
                                        <div style={{ fontSize: '1.15rem', fontWeight: '950', color: '#f87171' }}>{fitnessStats.maxPower} kgf</div>
                                    </div>
                                    <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: '10px', padding: '8px' }}>
                                        <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>📏 평균 풀리치 정확도</div>
                                        <div style={{ fontSize: '1.15rem', fontWeight: '950', color: '#86efac' }}>{avgExt}%</div>
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })()}

                {/* 공용 하단: 호스트 PC 자체 테스트 버튼 + 최근 타격 로그 */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button type="button" onClick={() => triggerSimulatedPunch('JAB')} style={{ padding: '6px 12px', borderRadius: '9px', border: '1.5px solid #38bdf8', background: '#eff6ff', color: '#0369a1', fontSize: '0.78rem', fontWeight: '900', cursor: 'pointer' }}>
                            ⚡ PC 테스트: 잽
                        </button>
                        <button type="button" onClick={() => triggerSimulatedPunch('HOOK')} style={{ padding: '6px 12px', borderRadius: '9px', border: '1.5px solid #f87171', background: '#fef2f2', color: '#b91c1c', fontSize: '0.78rem', fontWeight: '900', cursor: 'pointer' }}>
                            💥 PC 테스트: 훅
                        </button>
                        <button type="button" onClick={() => triggerSimulatedPunch('UPPERCUT')} style={{ padding: '6px 12px', borderRadius: '9px', border: '1.5px solid #fbbf24', background: '#fefce8', color: '#b45309', fontSize: '0.78rem', fontWeight: '900', cursor: 'pointer' }}>
                            🔥 PC 테스트: 어퍼컷
                        </button>
                    </div>
                    {hitLog.length > 0 && (
                        <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', maxWidth: '60%' }}>
                            {hitLog.slice(0, 4).map((h) => (
                                <div key={h.id} style={{
                                    flexShrink: 0, padding: '5px 9px', borderRadius: '9px',
                                    background: h.punchType === 'JAB' ? '#eff6ff' : '#fef2f2',
                                    border: h.punchType === 'JAB' ? '1px solid #93c5fd' : '1px solid #fca5a5',
                                    fontSize: '0.74rem', fontWeight: '900', color: '#0f172a'
                                }}>
                                    {h.punchType === 'JAB' ? '⚡' : h.punchType === 'UPPERCUT' ? '🔥' : '💥'} {h.nickname}: {h.punchType === 'JAB' ? `${h.speedKmh}km/h` : `${h.powerKgf}kgf`}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // ==================== 2. 스마트폰 참가자 화면 ====================
    const activeHostModeMeta = GAME_MODES.find(m => m.id === syncedHostState.gameMode) || GAME_MODES[0];

    return (
        <div style={{ width: '100%', maxWidth: '460px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '10px', userSelect: 'none' }}>
            {/* 안전 안내 배너 */}
            <div style={{
                background: '#fef3c7', border: '1.5px solid #f59e0b', borderRadius: '12px',
                padding: '7px 10px', fontSize: '0.76rem', fontWeight: '900', color: '#92400e', textAlign: 'center'
            }}>
                ⚠️ 핸드폰을 꼭 쥐고 주변과 거리를 두고 펀치하세요!
            </div>

            {/* 📢 호스트 실시간 퀵 지령 팝업 배너 (스마트폰 참가자 화면) */}
            {liveDirective && (
                <div style={{
                    background: liveDirective.bg,
                    border: `2.5px solid ${liveDirective.border}`,
                    borderRadius: '14px',
                    padding: '12px 14px',
                    color: '#ffffff',
                    textAlign: 'center',
                    boxShadow: '0 8px 22px rgba(15, 23, 42, 0.35)'
                }}>
                    <div style={{ fontSize: '1.25rem', fontWeight: '950' }}>
                        {liveDirective.icon} {liveDirective.label}
                    </div>
                    <div style={{ fontSize: '0.8rem', fontWeight: '800', marginTop: '3px', color: 'rgba(255,255,255,0.92)' }}>
                        {liveDirective.sub}
                    </div>
                </div>
            )}

            {/* 📏 호스트 리치 측정 지령 배너 (센서 OFF 상태일 때 즉시 안내) */}
            {reachCmdSession.active && !sensorActive && (
                <div style={{
                    background: 'linear-gradient(135deg, #eab308 0%, #ca8a04 100%)',
                    border: '2px solid #fef08a',
                    borderRadius: '14px',
                    padding: '11px 12px',
                    color: '#0f172a',
                    textAlign: 'center',
                    fontSize: '0.88rem',
                    fontWeight: '950',
                    boxShadow: '0 6px 18px rgba(234, 179, 8, 0.4)'
                }}>
                    📢 호스트 지령: 지금 팔 리치 길이를 측정하세요!<br />
                    <span style={{ fontSize: '0.78rem', fontWeight: '850' }}>아래 [시작하기]를 누르고 팔을 3번 쭉 뻗으면 메인 화면에 실시간 표시됩니다!</span>
                </div>
            )}

            {/* 현재 호스트 진행 모드 배너 (지령/레이드/러시/1:1 실시간 표시) */}
            <div style={{
                background: '#0f172a', color: '#fde047', borderRadius: '12px', padding: '8px 12px',
                textAlign: 'center', fontSize: '0.84rem', fontWeight: '950', border: '1.5px solid #334155'
            }}>
                <div>{activeHostModeMeta.icon} 현재 모드: {activeHostModeMeta.label}</div>
                {syncedHostState.gameMode === 'command' && syncedHostState.cmdPhase === 'active' && syncedHostState.cmdTarget && (
                    <div style={{
                        marginTop: '6px', padding: '10px', borderRadius: '10px',
                        background: COMMAND_META[syncedHostState.cmdTarget].bg,
                        color: '#ffffff', fontSize: '1.3rem', fontWeight: '950'
                    }}>
                        {COMMAND_META[syncedHostState.cmdTarget].icon} 지금 {COMMAND_META[syncedHostState.cmdTarget].label}
                    </div>
                )}
                {syncedHostState.gameMode === 'raid' && syncedHostState.raidPhase === 'running' && (
                    <div style={{ marginTop: '4px', fontSize: '0.8rem', color: '#e9d5ff' }}>
                        🧱 보스 남은 HP: {syncedHostState.raidHp.toLocaleString()} — 힘껏 연타하세요!
                    </div>
                )}
                {syncedHostState.gameMode === 'rush' && syncedHostState.rushPhase === 'running' && (
                    <div style={{ marginTop: '4px', fontSize: '0.84rem', color: '#fed7aa' }}>
                        🔥 10초 연타 진행 중! 미친 듯이 휘두르세요!!
                    </div>
                )}
                {syncedHostState.gameMode === 'duel' && syncedHostState.duelPhase === 'playing' && (
                    <div style={{ marginTop: '4px', fontSize: '0.82rem', color: '#93c5fd' }}>
                        🏆 1:1 대결 중 · 현재 차례: {syncedHostState.duelTurn === 'p1' ? `🔴 ${syncedHostState.duelP1}` : `🔵 ${syncedHostState.duelP2}`}
                    </div>
                )}
                {syncedHostState.gameMode === 'dual' && (
                    <div style={{ marginTop: '4px', fontSize: '0.8rem', color: '#7dd3fc' }}>
                        🥊🥊 쌍펀치 모드! 아래에서 이 폰이 왼손인지 오른손인지 선택하세요!
                    </div>
                )}
            </div>

            {/* 쌍펀치용 왼손 / 오른손 선택 (쌍펀치 모드일 때 강조 표시, 평소에도 선택 가능) */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button
                    type="button"
                    onClick={() => setHandSide('LEFT')}
                    style={{
                        padding: '10px 6px', borderRadius: '12px',
                        border: handSide === 'LEFT' ? '2.5px solid #0284c7' : '1.5px solid #cbd5e1',
                        background: handSide === 'LEFT' ? 'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)' : '#ffffff',
                        color: handSide === 'LEFT' ? '#ffffff' : '#334155',
                        fontSize: '0.9rem', fontWeight: '950', cursor: 'pointer',
                        boxShadow: handSide === 'LEFT' ? '0 4px 12px rgba(2,132,199,0.35)' : 'none'
                    }}
                >
                    🔵 왼손 펀치 (LEFT)
                </button>
                <button
                    type="button"
                    onClick={() => setHandSide('RIGHT')}
                    style={{
                        padding: '10px 6px', borderRadius: '12px',
                        border: handSide === 'RIGHT' ? '2.5px solid #dc2626' : '1.5px solid #cbd5e1',
                        background: handSide === 'RIGHT' ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)' : '#ffffff',
                        color: handSide === 'RIGHT' ? '#ffffff' : '#334155',
                        fontSize: '0.9rem', fontWeight: '950', cursor: 'pointer',
                        boxShadow: handSide === 'RIGHT' ? '0 4px 12px rgba(220,38,38,0.35)' : 'none'
                    }}
                >
                    🔴 오른손 펀치 (RIGHT)
                </button>
            </div>

            {/* 종목 선택 (자동 / 잽 속도 / 훅·어퍼 파워) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                {[
                    { id: 'auto', label: '🥊 자동 판별' },
                    { id: 'jab', label: '⚡ 잽 (속도)' },
                    { id: 'power', label: '💥 훅·어퍼 (파워)' }
                ].map(m => (
                    <button
                        key={m.id}
                        type="button"
                        onClick={() => setPunchMode(m.id)}
                        style={{
                            padding: '8px 4px', borderRadius: '10px',
                            border: punchMode === m.id ? '2px solid #2563eb' : '1.5px solid #cbd5e1',
                            background: punchMode === m.id ? '#2563eb' : '#ffffff',
                            color: punchMode === m.id ? '#ffffff' : '#334155',
                            fontSize: '0.78rem', fontWeight: '900', cursor: 'pointer'
                        }}
                    >
                        {m.label}
                    </button>
                ))}
            </div>

            {/* 메인 센서 측정 카드 */}
            <div style={{
                background: sensorActive
                    ? 'linear-gradient(145deg, #0f172a 0%, #1e1b4b 60%, #4c0519 100%)'
                    : 'linear-gradient(145deg, #1e293b 0%, #0f172a 100%)',
                borderRadius: '22px',
                border: sensorActive ? '3px solid #f43f5e' : '2px solid #475569',
                padding: '20px 16px',
                color: '#ffffff',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '10px',
                boxShadow: '0 12px 30px rgba(15, 23, 42, 0.35)'
            }}>
                {!sensorActive ? (
                    <>
                        <div style={{ fontSize: '3.4rem' }}>🥊</div>
                        <div style={{ fontSize: '1.2rem', fontWeight: '950', color: '#fde047' }}>모션 센서 펀치 측정기</div>
                        <div style={{ fontSize: '0.84rem', color: '#cbd5e1', fontWeight: '700', lineHeight: 1.5 }}>
                            <strong>[시작하기]</strong>를 누르면 센서가 켜집니다.<br />
                            허공에 <strong>잽(속도)</strong> 또는 <strong>훅·어퍼컷(파워)</strong>을 날려보세요!
                        </div>
                        <button
                            type="button"
                            onClick={handleStartSensor}
                            style={{
                                width: '100%', padding: '14px', borderRadius: '14px', border: 'none',
                                background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                                color: '#ffffff', fontSize: '1.1rem', fontWeight: '950', cursor: 'pointer',
                                boxShadow: '0 8px 20px rgba(239, 68, 68, 0.4)'
                            }}
                        >
                            🥊 시작하기 (모션 센서 ON)
                        </button>
                    </>
                ) : calibration.status === 'calibrating' ? (
                    <>
                        <div style={{
                            display: 'inline-flex', alignItems: 'center', gap: '6px',
                            padding: '4px 12px', borderRadius: '999px',
                            background: 'rgba(250, 204, 21, 0.22)', border: '1px solid #fde047',
                            color: '#fef08a', fontSize: '0.78rem', fontWeight: '950'
                        }}>
                            📏 게임 전 리치 길이 측정 중 ({calibration.samples.length} / 3회)
                        </div>
                        <div style={{ fontSize: '3.2rem', lineHeight: 1 }}>🥊➡️💨</div>
                        <div style={{ fontSize: '1.05rem', fontWeight: '950', color: '#ffffff', lineHeight: 1.45 }}>
                            {handSide === 'LEFT' ? '🔵 왼손' : '🔴 오른손'}에 폰을 쥐고<br />
                            <span style={{ color: '#fde047' }}>권투 기본 자세에서 팔을 쭉 접었다 폈다!</span>
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#cbd5e1', fontWeight: '750' }}>
                            팔을 뻗는 과정이 메인 화면에 실시간으로 표시됩니다!
                            {liveArmCm > 0 && <strong style={{ color: '#38bdf8' }}> (현재 측정: {liveArmCm}cm)</strong>}
                        </div>
                        {/* 실시간 팔 뻗기 게이지 */}
                        <div style={{ width: '100%', height: '14px', borderRadius: '999px', background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
                            <div style={{
                                width: `${Math.max(8, Math.min(100, Math.round((liveArmCm / 90) * 100)))}%`,
                                height: '100%',
                                background: 'linear-gradient(90deg, #38bdf8 0%, #fde047 100%)',
                                transition: 'width 0.15s ease-out',
                                borderRadius: '999px'
                            }} />
                        </div>
                        {/* 3회 진행 바 */}
                        <div style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '4px' }}>
                            {[0, 1, 2].map(i => {
                                const done = calibration.samples.length > i;
                                return (
                                    <div key={i} style={{
                                        padding: '8px 4px', borderRadius: '10px',
                                        background: done ? '#22c55e' : 'rgba(255,255,255,0.12)',
                                        border: done ? '1.5px solid #86efac' : '1px solid rgba(255,255,255,0.2)',
                                        fontSize: '0.82rem', fontWeight: '950', color: '#ffffff'
                                    }}>
                                        {done ? `✅ ${i + 1}회 완료` : `${i + 1}회 대기`}
                                    </div>
                                );
                            })}
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setCalibration(prev => ({ ...prev, status: 'done', reachCm: 66, targetStroke: 1.75 }));
                                setReachCmdSession(prev => ({ ...prev, active: false }));
                                emitReachProgress({ status: 'done', step: 3, liveReachCm: 66, reachCm: 66, liveG: 0 });
                            }}
                            style={{
                                marginTop: '4px', padding: '7px 14px', borderRadius: '9px',
                                border: '1px solid rgba(255,255,255,0.28)', background: 'rgba(255,255,255,0.1)',
                                color: '#e2e8f0', fontSize: '0.76rem', fontWeight: '850', cursor: 'pointer'
                            }}
                        >
                            ⏭️ 기본 리치(66cm)로 바로 시작하기
                        </button>
                    </>
                ) : (
                    <>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center' }}>
                            <div style={{
                                display: 'inline-flex', alignItems: 'center', gap: '5px',
                                padding: '4px 10px', borderRadius: '999px',
                                background: 'rgba(34, 197, 94, 0.22)', border: '1px solid #4ade80',
                                color: '#86efac', fontSize: '0.74rem', fontWeight: '900'
                            }}>
                                ● 센서 ON · {liveG}G
                            </div>
                            <div style={{
                                display: 'inline-flex', alignItems: 'center', gap: '5px',
                                padding: '4px 10px', borderRadius: '999px',
                                background: 'rgba(56, 189, 248, 0.2)', border: '1px solid #38bdf8',
                                color: '#bae6fd', fontSize: '0.74rem', fontWeight: '900'
                            }}>
                                📏 내 리치 {calibration.reachCm}cm {calibration.strictReachCheck ? '· 숏펀치 차단 ON' : ''}
                            </div>
                        </div>

                        {shortPunchWarn && (
                            <div style={{
                                width: '100%', padding: '9px 10px', borderRadius: '12px',
                                background: 'rgba(239, 68, 68, 0.35)', border: '2px solid #f87171',
                                color: '#fecaca', fontSize: '0.84rem', fontWeight: '950'
                            }}>
                                ❌ 팔을 끝까지 뻗어주세요! (리치 {shortPunchWarn.pct}% · 숏펀치 무효!)
                            </div>
                        )}

                        <div style={{
                            fontSize: '3.6rem',
                            transform: bagShake ? 'scale(1.25) rotate(-14deg)' : 'scale(1)',
                            transition: 'transform 0.12s ease'
                        }}>
                            🥊
                        </div>

                        {latestHit && latestHit.nickname === nickname ? (
                            <>
                                <div style={{ fontSize: '0.94rem', fontWeight: '900', color: '#fde047' }}>
                                    {latestHit.punchType === 'JAB' ? '⚡ 잽 스피드' : latestHit.punchType === 'UPPERCUT' ? '🔥 어퍼컷 파워' : '💥 훅 파워'}
                                </div>
                                <div style={{ fontSize: '2.8rem', fontWeight: '950', fontFamily: 'monospace', lineHeight: 1 }}>
                                    {latestHit.punchType === 'JAB' ? `${latestHit.speedKmh} km/h` : `${latestHit.powerKgf} kgf`}
                                </div>
                                <div style={{ fontSize: '0.9rem', fontWeight: '900', color: latestHit.grade?.color }}>
                                    {latestHit.grade?.label}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: latestHit.fullReachBonus ? '#86efac' : '#cbd5e1', fontWeight: '850' }}>
                                    📏 뻗은 비율 {latestHit.extensionPct}% {latestHit.fullReachBonus ? '· 🔥 풀리치 +10% 보너스!' : ''} {shortPunchCount > 0 ? `(무효 ${shortPunchCount}회)` : ''}
                                </div>
                            </>
                        ) : (
                            <div style={{ fontSize: '1.02rem', fontWeight: '900', color: '#fef08a' }}>
                                지금 힘껏 팔을 끝까지 뻗어 펀치하세요! 💥
                            </div>
                        )}

                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center' }}>
                            <button
                                type="button"
                                onClick={() => {
                                    setCalibration(prev => ({ ...prev, status: 'calibrating', samples: [] }));
                                    setLiveArmCm(0);
                                    emitReachProgress({ status: 'calibrating', step: 0, liveReachCm: 0, liveG: 0 });
                                }}
                                style={{
                                    padding: '6px 11px', borderRadius: '8px',
                                    border: '1px solid #38bdf8', background: 'rgba(2,132,199,0.25)',
                                    color: '#e0f2fe', fontSize: '0.74rem', fontWeight: '900', cursor: 'pointer'
                                }}
                            >
                                🔄 리치 다시 재기
                            </button>
                            <button
                                type="button"
                                onClick={() => setCalibration(prev => ({ ...prev, strictReachCheck: !prev.strictReachCheck }))}
                                style={{
                                    padding: '6px 11px', borderRadius: '8px',
                                    border: '1px solid rgba(255,255,255,0.28)', background: 'rgba(255,255,255,0.1)',
                                    color: '#fde047', fontSize: '0.74rem', fontWeight: '900', cursor: 'pointer'
                                }}
                            >
                                {calibration.strictReachCheck ? '🛡️ 숏펀치 방지 ON' : '🔓 숏펀치 방지 OFF'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setSensorActive(false)}
                                style={{
                                    padding: '6px 11px', borderRadius: '8px',
                                    border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(255,255,255,0.1)',
                                    color: '#e2e8f0', fontSize: '0.74rem', fontWeight: '850', cursor: 'pointer'
                                }}
                            >
                                ⏹ 센서 중지
                            </button>
                        </div>
                    </>
                )}

                {sensorError && (
                    <div style={{ fontSize: '0.78rem', color: '#fca5a5', fontWeight: '850' }}>{sensorError}</div>
                )}
            </div>

            {/* 수동 펀치 버튼 (센서 미지원/테스트용) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                <button type="button" onClick={() => triggerSimulatedPunch('JAB')} style={{ padding: '9px 4px', borderRadius: '10px', border: '1px solid #93c5fd', background: '#eff6ff', color: '#1d4ed8', fontSize: '0.78rem', fontWeight: '900', cursor: 'pointer' }}>
                    ⚡ 잽 치기
                </button>
                <button type="button" onClick={() => triggerSimulatedPunch('HOOK')} style={{ padding: '9px 4px', borderRadius: '10px', border: '1px solid #fca5a5', background: '#fef2f2', color: '#dc2626', fontSize: '0.78rem', fontWeight: '900', cursor: 'pointer' }}>
                    💥 훅 치기
                </button>
                <button type="button" onClick={() => triggerSimulatedPunch('UPPERCUT')} style={{ padding: '9px 4px', borderRadius: '10px', border: '1px solid #fcd34d', background: '#fefce8', color: '#b45309', fontSize: '0.78rem', fontWeight: '900', cursor: 'pointer' }}>
                    🔥 어퍼컷 치기
                </button>
            </div>
        </div>
    );
}
