import React, { useState, useEffect } from 'react';
import { useGlobalSession } from '../context/GlobalSessionContext';
import Confetti from 'react-confetti';
import { playSound } from '../utils/audio';
import { formatKoreanMoney } from '../utils/format';
import RoomChat from './RoomChat';
import FloatingReactions from './FloatingReactions';
import { 
    Trophy, 
    Settings, 
    Monitor, 
    Globe, 
    Edit3, 
    Check, 
    Users, 
    Sparkles, 
    RefreshCw, 
    TrendingUp, 
    ArrowLeft, 
    RotateCcw, X, XCircle, MessageSquare 
} from 'lucide-react';

export default function RightSidebar({ socket, isStockGame: propIsStockGame = false, onExitToLobby, onEndGameAndExit, onEndGame, onEndCurrentGame, onOpenFinalLeaderboard }) {
    useEffect(() => {
        if (!socket) return;
        const handleWinnerSync = (data) => {
            const { open } = data || {};
            if (open) {
                try { playSound('fanfare'); } catch(e){}
                setConfettiActive(true);
                setShowWinnerModal(true);
            } else {
                setShowWinnerModal(false);
            }
        };
        socket.on('game:winner_modal_sync', handleWinnerSync);
        return () => {
            socket.off('game:winner_modal_sync', handleWinnerSync);
        };
    }, [socket]);
    const [isStockGameSynced, setIsStockGameSynced] = useState(() => {
        try {
            return sessionStorage.getItem('quizrun_active_game_mode') === 'stock_game';
        } catch (e) {
            return false;
        }
    });

    // 주식 게임 모드에서 Host(진행자)의 시연용 실시간 자산 상태
    const [hostStockAsset, setHostStockAsset] = useState(() => {
        try {
            const saved = sessionStorage.getItem('quizrun_stock_host_total_asset');
            if (saved) return Number(saved);
            const pSaved = sessionStorage.getItem('quizrun_stock_host_portfolio');
            if (pSaved) {
                const p = JSON.parse(pSaved);
                return p.cash !== undefined ? p.cash : 1000000;
            }
        } catch (e) {}
        return 1000000;
    });

    useEffect(() => {
        let seedBc;
        try {
            seedBc = new BroadcastChannel('quizrun_stock_seed_sync');
            seedBc.onmessage = (event) => {
                const { type, amount } = event.data || {};
                if (type === 'BULK_SET_SEED' && amount) {
                    setHostStockAsset(amount);
                    try { sessionStorage.setItem('quizrun_stock_host_total_asset', String(amount)); } catch (e) {}
                }
            };
        } catch (e) {}

        const handleHostEvt = (e) => {
            const asset = e.detail?.totalAsset !== undefined ? e.detail.totalAsset : e.detail?.asset;
            if (asset !== undefined) {
                setHostStockAsset(Number(asset));
            }
        };
        window.addEventListener('quizrun:host_portfolio_update', handleHostEvt);

        return () => {
            if (seedBc) try { seedBc.close(); } catch (e) {}
            window.removeEventListener('quizrun:host_portfolio_update', handleHostEvt);
        };
    }, []);

    useEffect(() => {
        if (!socket) return;
        const handleWinnerModalSync = (data) => {
            if (data?.open) {
                try { playSound('fanfare'); } catch (e) {}
                setConfettiActive(true);
                setShowWinnerModal(true);
            } else {
                setShowWinnerModal(false);
                setConfettiActive(false);
            }
        };
        socket.on('game:winner_modal_sync', handleWinnerModalSync);
        const onSessionEnd = () => {
            setShowWinnerModal(false);
            setConfettiActive(false);
        };
        window.addEventListener('quizrun_session_ended', onSessionEnd);
        return () => {
            socket.off('game:winner_modal_sync', handleWinnerModalSync);
            window.removeEventListener('quizrun_session_ended', onSessionEnd);
        };
    }, [socket]);

    useEffect(() => {
        let bc;
        try {
            bc = new BroadcastChannel('quizrun_screen_sync');
            bc.onmessage = (event) => {
                const { type, payload } = event.data || {};
                if (type === 'WINNER_MODAL_SYNC') {
                    if (payload?.open) {
                        try { playSound('fanfare'); } catch(e){}
                        setConfettiActive(true);
                        setShowWinnerModal(true);
                    } else {
                        setShowWinnerModal(false);
                    }
                } else if (type === 'STOCK_GAME_SCREEN_UPDATE' || (type === 'MODE_CHANGE' && payload?.mode === 'stock_game')) {
                    setIsStockGameSynced(true);
                    try { sessionStorage.setItem('quizrun_active_game_mode', 'stock_game'); } catch (e) {}
                } else if (type === 'MODE_CHANGE') {
                    setShowWinnerModal(false);
                    setConfettiActive(false);
                    if (payload?.mode === 'stock_game') {
                        setIsStockGameSynced(true);
                        try { sessionStorage.setItem('quizrun_active_game_mode', 'stock_game'); } catch (e) {}
                    } else {
                        setIsStockGameSynced(false);
                        try { sessionStorage.removeItem('quizrun_active_game_mode'); } catch (e) {}
                    }
                } else if (type === 'STOCK_GAME_HOST_PORTFOLIO_UPDATE') {
                    const asset = payload?.totalAsset !== undefined ? payload.totalAsset : (payload?.asset !== undefined ? payload.asset : (event.data?.totalAsset !== undefined ? event.data.totalAsset : event.data?.asset));
                    if (asset !== undefined) {
                        setHostStockAsset(Number(asset));
                    }
                } else if (type === 'STATE_UPDATE' || type === 'HOST_PONG') {
                    if (payload?.mode === 'stock_game') {
                        setIsStockGameSynced(true);
                        try { sessionStorage.setItem('quizrun_active_game_mode', 'stock_game'); } catch (e) {}
                    } else if (payload?.mode && payload.mode !== 'stock_game') {
                        setIsStockGameSynced(false);
                        try { sessionStorage.removeItem('quizrun_active_game_mode'); } catch (e) {}
                    }
                }
            };
        } catch (e) {}
        return () => {
            if (bc) try { bc.close(); } catch (e) {}
        };
    }, []);

    
    const [stockSyncData, setStockSyncData] = useState(null);
    useEffect(() => {
        if (!socket) return;
        const handleStockSync = (data) => {
            const payload = data?.payload || data;
            if (payload) {
                setStockSyncData(payload);
                setIsStockGameSynced(true);
            }
        };
        socket.on('stock_game:state_sync', handleStockSync);
        return () => {
            socket.off('stock_game:state_sync', handleStockSync);
        };
    }, [socket]);

    const isStockGame = Boolean(propIsStockGame || isStockGameSynced);

    const {
        gameMode,
        setGameMode,
        participantCount,
        setParticipantCount,
        scores,
        adjustScore,
        setExactScore,
        resetScores,
        endSession,
        onlinePin,
        setOnlinePin,
        serverIp,
        setServerIp,
        publicUrl,
        setPublicUrl,
        onlineParticipants,
        setOnlineParticipants,
        createOnlineRoom,
        teamModeCount = 0,
        setTeamModeCount
    } = useGlobalSession();

    const TEAM_STYLES = {
        1: { name: '레드팀', emoji: '🔴', color: '#dc2626', bg: '#fef2f2', border: '#fecaca' },
        2: { name: '블루팀', emoji: '🔵', color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
        3: { name: '그린팀', emoji: '🟢', color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
        4: { name: '옐로팀', emoji: '🟡', color: '#d97706', bg: '#fffbeb', border: '#fde68a' }
    };

    const handleSelectTeamCount = (count, shuffle = false) => {
        if (setTeamModeCount) setTeamModeCount(count);
        if (socket && onlinePin) {
            socket.emit('host:assignTeams', { pin: String(onlinePin).trim(), teamCount: count, shuffle });
        }
        if (gameMode === 'online' && Array.isArray(onlineParticipants) && onlineParticipants.length > 0) {
            const ordered = shuffle ? [...onlineParticipants].sort(() => Math.random() - 0.5) : onlineParticipants;
            const teamMap = {};
            ordered.forEach((p, idx) => {
                teamMap[p.nickname] = count > 0 ? ((idx % count) + 1) : null;
            });
            setOnlineParticipants(onlineParticipants.map(p => ({ ...p, team: count > 0 ? (shuffle || !p.team || p.team > count ? teamMap[p.nickname] : p.team) : null })));
        }
    };

    const [editingNum, setEditingNum] = useState(null);
    const [tempScoreVal, setTempScoreVal] = useState('');
    const [showWinnerModal, setShowWinnerModal] = useState(false);
    const [confettiActive, setConfettiActive] = useState(false);
    const [bulkAmount, setBulkAmount] = useState(1000000);
    const [percentInputs, setPercentInputs] = useState({});
    const [sidebarTab, setSidebarTab] = useState('scores'); // 'scores' | 'chat'
    const [unreadChatCount, setUnreadChatCount] = useState(0);
    // Classroom Random Presenter Roulette states
    const [showRouletteModal, setShowRouletteModal] = useState(false);
    const [rouletteSpinning, setRouletteSpinning] = useState(false);
    const [rouletteDisplay, setRouletteDisplay] = useState('');
    const [rouletteWinner, setRouletteWinner] = useState(null);
    const [rouletteBonusGiven, setRouletteBonusGiven] = useState(false);

    // Feature #2: Classroom 3-Second Quick Poll states
    const [showPollModal, setShowPollModal] = useState(false);
    const [pollQuestionInput, setPollQuestionInput] = useState('');
    const [pollType, setPollType] = useState('ox'); // 'ox' | '4choice'
    const [activePoll, setActivePoll] = useState(null);

    // Feature #3: Classroom Big Countdown Timer & Attention Bell states
    const [showBigTimerModal, setShowBigTimerModal] = useState(false);
    const [bigTimerTotal, setBigTimerTotal] = useState(180);
    const [bigTimerLeft, setBigTimerLeft] = useState(180);
    const [bigTimerRunning, setBigTimerRunning] = useState(false);
    const [showAttentionFlash, setShowAttentionFlash] = useState(false);

    // Quick Buzzer (선착순 손들기) states
    const [showBuzzerModal, setShowBuzzerModal] = useState(false);
    const [buzzerQuestionInput, setBuzzerQuestionInput] = useState('');
    const [activeBuzzer, setActiveBuzzer] = useState(null);
    const [buzzerAwardedMap, setBuzzerAwardedMap] = useState({});

    useEffect(() => {
        if (!socket) return;
        const onBuzzerUpdate = (bz) => {
            if (!bz) return;
            setActiveBuzzer(prev => {
                const prevLen = prev?.winners?.length || 0;
                const nextLen = bz?.winners?.length || 0;
                if (nextLen === 1 && prevLen === 0) {
                    try { playSound('correct'); } catch (e) {}
                } else if (nextLen > prevLen) {
                    try { playSound('tick'); } catch (e) {}
                }
                if (!prev || prev.startedAt !== bz.startedAt) {
                    setBuzzerAwardedMap({});
                }
                return bz;
            });
        };
        socket.on('room:quickBuzzerUpdate', onBuzzerUpdate);
        return () => socket.off('room:quickBuzzerUpdate', onBuzzerUpdate);
    }, [socket]);

    const handleStartQuickBuzzer = () => {
        setBuzzerAwardedMap({});
        if (socket && onlinePin) {
            socket.emit('host:startQuickBuzzer', {
                pin: String(onlinePin).trim(),
                question: buzzerQuestionInput.trim()
            });
        } else {
            setActiveBuzzer({
                active: true,
                question: buzzerQuestionInput.trim() || '선착순 손들기! 가장 먼저 눌러보세요!',
                startedAt: Date.now(),
                winners: []
            });
        }
        try { playSound('reveal'); } catch (e) {}
    };

    const handleResetQuickBuzzer = () => {
        setBuzzerAwardedMap({});
        if (socket && onlinePin) {
            socket.emit('host:resetQuickBuzzer', { pin: String(onlinePin).trim() });
        } else {
            setActiveBuzzer(prev => prev ? { ...prev, active: true, startedAt: Date.now(), winners: [] } : null);
        }
        try { playSound('reveal'); } catch (e) {}
    };

    const handleEndQuickBuzzer = () => {
        if (socket && onlinePin) {
            socket.emit('host:endQuickBuzzer', { pin: String(onlinePin).trim() });
        }
        setActiveBuzzer(prev => prev ? { ...prev, active: false } : null);
    };

    useEffect(() => {
        if (!socket) return;
        const onPollUpdate = (poll) => {
            if (poll) setActivePoll(poll);
        };
        socket.on('room:quickPollUpdate', onPollUpdate);
        return () => socket.off('room:quickPollUpdate', onPollUpdate);
    }, [socket]);

    useEffect(() => {
        if (!bigTimerRunning) return;
        if (bigTimerLeft <= 0) {
            setBigTimerRunning(false);
            try { playSound('fanfare'); } catch (e) {}
            return;
        }
        const id = setInterval(() => {
            setBigTimerLeft(prev => {
                if (prev <= 11 && prev > 1) {
                    try { playSound('tick'); } catch (e) {}
                }
                return Math.max(0, prev - 1);
            });
        }, 1000);
        return () => clearInterval(id);
    }, [bigTimerRunning, bigTimerLeft]);

    const triggerAttentionBell = () => {
        try { playSound('attention_bell'); } catch (e) {}
        setShowAttentionFlash(true);
        setTimeout(() => setShowAttentionFlash(false), 3200);
    };

    const handleStartQuickPoll = (selectedType) => {
        const typeToUse = selectedType || pollType;
        setPollType(typeToUse);
        if (socket && onlinePin) {
            socket.emit('host:startQuickPoll', {
                pin: String(onlinePin).trim(),
                type: typeToUse,
                question: pollQuestionInput.trim()
            });
        } else {
            const options = typeToUse === '4choice'
                ? ['① 1번', '② 2번', '③ 3번', '④ 4번']
                : ['⭕ O (찬성/맞다)', '❌ X (반대/아니다)'];
            setActivePoll({
                active: true,
                type: typeToUse,
                question: pollQuestionInput.trim() || (typeToUse === '4choice' ? '즉석 4지선다 투표!' : '즉석 OX 투표!'),
                options,
                counts: options.map(() => 0),
                totalVotes: 0
            });
        }
        try { playSound('reveal'); } catch (e) {}
    };

    const handleEndQuickPoll = () => {
        if (socket && onlinePin) {
            socket.emit('host:endQuickPoll', { pin: String(onlinePin).trim() });
        }
        setActivePoll(prev => prev ? { ...prev, active: false } : null);
        try { playSound('correct'); } catch (e) {}
    };

    const startPresenterRoulette = () => {
        const pool = realParticipants.length > 0
            ? realParticipants.map(p => ({ label: String(p.num), rawNum: p.rawNum, isOnline: p.isOnline }))
            : Array.from({ length: 20 }, (_, i) => ({ label: `${i + 1}번`, rawNum: i + 1, isOnline: false, fallback: true }));
        setShowRouletteModal(true);
        setRouletteWinner(null);
        setRouletteBonusGiven(false);
        setRouletteSpinning(true);

        const totalSteps = 22;
        let step = 0;
        const winner = pool[Math.floor(Math.random() * pool.length)];

        const tickNext = () => {
            step++;
            if (step < totalSteps) {
                const randItem = pool[Math.floor(Math.random() * pool.length)];
                setRouletteDisplay(randItem.label);
                try { playSound('tick'); } catch (e) {}
                const delay = 45 + Math.floor((step / totalSteps) * (step / totalSteps) * 180);
                setTimeout(tickNext, delay);
            } else {
                setRouletteDisplay(winner.label);
                setRouletteWinner(winner);
                setRouletteSpinning(false);
                try { playSound('fanfare'); } catch (e) {}
            }
        };
        tickNext();
    };

    useEffect(() => {
        if (!socket) return;
        const handleChatMessage = () => {
            if (sidebarTab !== 'chat') {
                setUnreadChatCount(prev => prev + 1);
            }
        };
        socket.on('chat:message', handleChatMessage);
        return () => {
            socket.off('chat:message', handleChatMessage);
        };
    }, [socket, sidebarTab]);


        const handleEndCurrentGameInternal = () => {
        if (!window.confirm("현재 진행 중인 게임만 종료하고 홈 화면으로 이동하시겠습니까?\n모든 참가자는 현재 점수를 그대로 유지한 채 대기 상태가 됩니다.")) {
            return;
        }
        try {
            localStorage.removeItem('quizrun_active_game_session');
            sessionStorage.removeItem('quizrun_last_host_state');
            localStorage.removeItem('quizrun_active_game_id');
            window.dispatchEvent(new Event('storage'));
            window.dispatchEvent(new Event('quizrun_session_ended'));

            const bc = new BroadcastChannel('quizrun_screen_sync');
            bc.postMessage({ type: 'MODE_CHANGE', payload: { mode: 'home' } });
            setTimeout(() => bc.close(), 300);
        } catch (e) {}

        if (socket && onlinePin) {
            socket.emit('host:endCurrentGame', { pin: String(onlinePin).trim() });
        }
        if (onEndCurrentGame) {
            onEndCurrentGame();
        } else {
            navigate('/', { state: { pin: onlinePin } });
        }
    };

    const handleOpenFinalResultsInternal = () => {
        if (socket && onlinePin) {
            socket.emit('host:showFinalLeaderboard', { pin: String(onlinePin).trim() });
        }
        if (onOpenFinalLeaderboard) {
            onOpenFinalLeaderboard();
        } else {
            handleOpenWinnerModal();
        }
    };

    const handleCloseAndTerminateSession = () => {
        if (!window.confirm("최종 결과창을 닫고 전체 세션을 완전히 종료하시겠습니까?\n모든 참가자의 접속이 해제되며 사이트가 처음 상태로 돌아갑니다.")) {
            return;
        }
        if (socket && onlinePin) {
            socket.emit('host:endSession', { pin: String(onlinePin).trim() });
        }
        endSession(socket);
        handleCloseWinnerModal();
        navigate('/');
    };

    const handleResetAllScores = () => {
        if (window.confirm("모든 참가자의 점수를 0점으로 초기화하시겠습니까?")) {
            resetScores();
            if (socket && onlinePin) {
                socket.emit('host:resetScores', { pin: onlinePin });
            }
        }
    };

    // Detect if this window is the Sub-Monitor screen
    const isSubScreen = Boolean(
        typeof window !== 'undefined' && (
            window.location.search.includes('subscreen=true') ||
            window.location.pathname.startsWith('/screen') ||
            window.name === 'QuizrunSubScreenWindow' ||
            sessionStorage.getItem('is_subscreen') === 'true'
        )
    );

    useEffect(() => {
        if (!socket) return;

        const handleParticipantsUpdate = (participants) => {
            if (Array.isArray(participants)) {
                if (participants.length === 0 && onlineParticipants.length > 0) return;
                setOnlineParticipants(participants);
            }
        };

        const handleStateUpdate = (data) => {
            if (data && data.participants && Array.isArray(data.participants)) {
                if (data.participants.length === 0 && onlineParticipants.length > 0) return;
                setOnlineParticipants(data.participants);
            }
        };

        const handleTunnelUpdate = (data) => {
            if (data && data.publicUrl) {
                setPublicUrl(data.publicUrl);
            }
        };

        socket.on('host:participantsUpdated', handleParticipantsUpdate);
        socket.on('room:stateUpdate', handleStateUpdate);
        socket.on('tunnel:updated', handleTunnelUpdate);

        return () => {
            socket.off('host:participantsUpdated', handleParticipantsUpdate);
            socket.off('room:stateUpdate', handleStateUpdate);
            socket.off('tunnel:updated', handleTunnelUpdate);
        };
    }, [socket]);



    const handleStartInlineEdit = (num, currentScore) => {
        setEditingNum(num);
        setTempScoreVal(String(currentScore));
    };

    // 주식 게임 모드 진입 시 오프라인 참여자 기본 투자금(100만원) 자동 초기화 (전원 0원인 경우)
    useEffect(() => {
        if (isStockGame) {
            if (gameMode === 'offline' && scores.length > 0 && scores.every(s => !s.score || s.score === 0)) {
                scores.forEach(s => setExactScore(s.num, 1000000));
            }
        }
    }, [isStockGame, gameMode]);

    const handleSaveInlineEdit = (num) => {
        if (tempScoreVal !== '') {
            const val = parseInt(tempScoreVal, 10);
            if (!isNaN(val)) {
                const finalVal = Math.max(0, val);
                if (gameMode === 'online') {
                    if (socket && onlinePin) {
                        socket.emit('host:adjustScore', { pin: onlinePin, nickname: num, exactScore: finalVal });
                    }
                    setOnlineParticipants(prev => prev.map(p => {
                        if (p.nickname === num) {
                            if (isStockGame) {
                                try {
                                    const bc = new BroadcastChannel('quizrun_stock_seed_sync');
                                    bc.postMessage({ type: 'SINGLE_SET_SEED', id: p.id || num, amount: finalVal });
                                    setTimeout(() => bc.close(), 300);
                                } catch (e) {}
                            }
                            return { ...p, score: finalVal };
                        }
                        return p;
                    }));
                } else {
                    const numVal = typeof num === 'string' ? parseInt(num.replace(/[^0-9]/g, ''), 10) : num;
                    setExactScore(numVal, finalVal);
                    if (isStockGame) {
                        try {
                            const bc = new BroadcastChannel('quizrun_stock_seed_sync');
                            bc.postMessage({ type: 'SINGLE_SET_SEED', id: numVal, amount: finalVal });
                            setTimeout(() => bc.close(), 300);
                        } catch (e) {}
                    }
                }
            }
        }
        setEditingNum(null);
    };

    const handleDeltaScore = (num, delta) => {
        if (gameMode === 'online') {
            if (socket && onlinePin) {
                socket.emit('host:adjustScore', { pin: onlinePin, nickname: num, delta });
            }
            setOnlineParticipants(prev => prev.map(p => {
                if (p.nickname === num) {
                    const nextScore = Math.max(0, (p.score || 0) + delta);
                    if (isStockGame) {
                        try {
                            const bc = new BroadcastChannel('quizrun_stock_seed_sync');
                            bc.postMessage({ type: 'SINGLE_SET_SEED', id: p.id || num, amount: nextScore });
                            setTimeout(() => bc.close(), 300);
                        } catch (e) {}
                    }
                    return { ...p, score: nextScore };
                }
                return p;
            }));
        } else {
            const numVal = typeof num === 'string' ? parseInt(num.replace(/[^0-9]/g, ''), 10) : num;
            adjustScore(numVal, delta);
            if (isStockGame) {
                const target = scores.find(s => s.num === numVal);
                const nextScore = Math.max(0, (target ? target.score : 0) + delta);
                try {
                    const bc = new BroadcastChannel('quizrun_stock_seed_sync');
                    bc.postMessage({ type: 'SINGLE_SET_SEED', id: numVal, amount: nextScore });
                    setTimeout(() => bc.close(), 300);
                } catch (e) {}
            }
        }
    };

    // % 가산/차감 적용 핸들러
    const handleApplyPercent = (key, currentScore) => {
        const rawInput = percentInputs[key];
        const rate = parseFloat(rawInput);
        if (isNaN(rate)) {
            setPercentInputs(prev => ({ ...prev, [key]: '0' }));
            return;
        }

        const baseScore = Number(currentScore) > 0 ? Number(currentScore) : 1000000;
        const nextScore = Math.max(0, Math.round(baseScore * (1 + rate / 100)));

        if (gameMode === 'online') {
            if (socket && onlinePin) {
                socket.emit('host:adjustScore', { pin: onlinePin, nickname: key, exactScore: nextScore });
            }
            setOnlineParticipants(prev => prev.map(p => {
                if (p.nickname === key) {
                    if (isStockGame) {
                        try {
                            const bc = new BroadcastChannel('quizrun_stock_seed_sync');
                            bc.postMessage({ type: 'SINGLE_SET_SEED', id: p.id || key, amount: nextScore });
                            setTimeout(() => bc.close(), 300);
                        } catch (e) {}
                    }
                    return { ...p, score: nextScore };
                }
                return p;
            }));
        } else {
            const numVal = typeof key === 'string' ? parseInt(key.replace(/[^0-9]/g, ''), 10) : key;
            setExactScore(numVal, nextScore);
            if (isStockGame) {
                try {
                    const bc = new BroadcastChannel('quizrun_stock_seed_sync');
                    bc.postMessage({ type: 'SINGLE_SET_SEED', id: numVal, amount: nextScore });
                    setTimeout(() => bc.close(), 300);
                } catch (e) {}
            }
        }

        // 적용 후 빈 칸(입력창)을 '0'으로 초기화
        setPercentInputs(prev => ({ ...prev, [key]: '0' }));
    };

    // 초기 투자금 일괄 적용 핸들러
    const handleApplyBulkAmount = (customAmt) => {
        const amt = customAmt !== undefined ? customAmt : (Number(bulkAmount) || 1000000);
        if (gameMode === 'online') {
            if (socket && onlinePin) {
                onlineParticipants.forEach(p => {
                    socket.emit('host:adjustScore', { pin: onlinePin, nickname: p.nickname, exactScore: amt });
                });
            }
            setOnlineParticipants(prev => prev.map(p => ({ ...p, score: amt })));
        } else {
            scores.forEach(s => setExactScore(s.num, amt));
        }
        if (isStockGame) {
            try {
                const bc = new BroadcastChannel('quizrun_stock_seed_sync');
                bc.postMessage({ type: 'BULK_SET_SEED', amount: amt });
                setTimeout(() => bc.close(), 300);
            } catch (e) {}
        }
    };

    const handleOpenWinnerModal = () => {
        playSound('fanfare');
        setConfettiActive(true);
        setShowWinnerModal(true);
        try {
            const bc = new BroadcastChannel('quizrun_screen_sync');
            bc.postMessage({ type: 'WINNER_MODAL_SYNC', payload: { open: true } });
            setTimeout(() => bc.close(), 300);
        } catch (e) {}
        if (socket && onlinePin) {
            socket.emit('game:winner_modal_sync', { pin: onlinePin, open: true });
        }
    };

    const handleCloseWinnerModal = () => {
        setShowWinnerModal(false);
        setConfettiActive(false);
        try {
            const bc = new BroadcastChannel('quizrun_screen_sync');
            bc.postMessage({ type: 'WINNER_MODAL_SYNC', payload: { open: false } });
            setTimeout(() => bc.close(), 300);
        } catch (e) {}
        if (socket && onlinePin) {
            socket.emit('game:winner_modal_sync', { pin: onlinePin, open: false });
        }
    };

    const handleResetScoresOnly = () => {
        const msg = isStockGame 
            ? "모든 참가자의 자산을 초기화하시겠습니까? (1,000,000원으로 재설정됩니다)"
            : "모든 참가자의 점수를 초기화하시겠습니까? (이전 퀴즈와 게임의 누적 점수가 0점이 됩니다)";
        if (!window.confirm(msg)) return;

        const resetVal = isStockGame ? 1000000 : 0;
        if (gameMode === 'online') {
            if (socket && onlinePin) {
                if (isStockGame) {
                    onlineParticipants.forEach(p => {
                        socket.emit('host:adjustScore', { pin: onlinePin, nickname: p.nickname, exactScore: resetVal });
                    });
                } else {
                    socket.emit('host:resetScores', { pin: onlinePin });
                }
            }
            setOnlineParticipants(prev => prev.map(p => ({ ...p, score: resetVal })));
        } else {
            if (isStockGame) {
                scores.forEach(s => setExactScore(s.num, resetVal));
            } else {
                resetScores();
            }
        }
        if (isStockGame) {
            try {
                const bc = new BroadcastChannel('quizrun_stock_seed_sync');
                bc.postMessage({ type: 'BULK_SET_SEED', amount: resetVal });
                setTimeout(() => bc.close(), 300);
            } catch (e) {}
        }
        setShowWinnerModal(false);
    };

        const activeScores = gameMode === 'online' 
        ? onlineParticipants.map(p => {
            let finalScore = Number(p.score) || 0;
            if (isStockGame) {
                const port = stockSyncData?.portfolios?.[p.nickname] || stockSyncData?.portfolios?.[p.id];
                if (port) {
                    const cash = port.cash !== undefined ? port.cash : (port.seedMoney || 1000000);
                    let stockVal = 0;
                    if (port.holdings && stockSyncData?.stocks) {
                        Object.entries(port.holdings).forEach(([k, q]) => {
                            const price = stockSyncData.stocks[k]?.prices?.[stockSyncData.year] ?? stockSyncData.stocks[k]?.prices?.[2015] ?? 0;
                            stockVal += (q || 0) * price;
                        });
                    }
                    finalScore = Math.round(cash + stockVal);
                } else if (finalScore === 0) {
                    finalScore = 1000000;
                }
            }
            return {
                num: p.nickname,
                score: finalScore,
                isOnline: true,
                team: p.team || null,
                streak: p.streak || 0
            };
        })
        : scores.map((s, idx) => ({ 
            num: `${s.num}번`, 
            rawNum: s.num,
            score: (isStockGame && (!s.score || s.score === 0)) ? 1000000 : (s.score || 0), 
            isOnline: false,
            team: teamModeCount > 0 ? ((idx % teamModeCount) + 1) : null
        }));

    // 순위 산정 시 Host는 제외하여 참가자 순위(1위, 2위, 3위...)를 순수하게 보장
    const realParticipants = isStockGame
        ? activeScores.filter(s => String(s.num).toLowerCase() !== 'host')
        : activeScores;

    const hasAnyScore = isStockGame
        ? realParticipants.some(s => Number(s.score) > 0 && Number(s.score) !== (realParticipants[0]?.score || 0))
        : realParticipants.some(s => Number(s.score) > 0);

    const sortedParticipants = hasAnyScore
        ? [...realParticipants].sort((a, b) => Number(b.score) - Number(a.score))
        : [...realParticipants];

    // Host는 맨 위에 표시되지만 순위(메달)에는 포함되지 않음 (진행자 시연용)
    const hostEntry = isStockGame ? {
        num: 'Host',
        score: hostStockAsset !== undefined ? hostStockAsset : 1000000,
        isHost: true
    } : null;

    const sortedScores = hostEntry
        ? [hostEntry, ...sortedParticipants]
        : sortedParticipants;

    const maxScore = sortedParticipants.length > 0 ? Math.max(...sortedParticipants.map(s => s.score)) : 0;

    // Compute live Team Battle standings
    const teamStandings = (() => {
        if (!teamModeCount || teamModeCount <= 0 || isStockGame) return [];
        const totals = {};
        for (let t = 1; t <= teamModeCount; t++) {
            totals[t] = { teamId: t, score: 0, memberCount: 0, ...(TEAM_STYLES[t] || TEAM_STYLES[1]) };
        }
        realParticipants.forEach((p, idx) => {
            const tid = (p.team && p.team >= 1 && p.team <= teamModeCount) ? p.team : ((idx % teamModeCount) + 1);
            if (totals[tid]) {
                totals[tid].score += Number(p.score) || 0;
                totals[tid].memberCount += 1;
            }
        });
        return Object.values(totals).sort((a, b) => b.score - a.score);
    })();
    const maxTeamScore = teamStandings.length > 0 ? Math.max(1, ...teamStandings.map(t => t.score)) : 1;



    return (
        <>
            {/* Docked Glass Sidebar Panel */}
            <aside style={{
                width: '320px',
                minWidth: '320px',
                height: (isStockGame || isSubScreen) ? '100vh' : 'calc(100vh - 30px)',
                position: (isStockGame || isSubScreen) ? 'relative' : 'sticky',
                top: (isStockGame || isSubScreen) ? 0 : '15px',
                marginRight: (isStockGame || isSubScreen) ? 0 : '15px',
                backgroundColor: 'rgba(255, 255, 255, 0.98)',
                backdropFilter: 'blur(20px)',
                borderRadius: (isStockGame || isSubScreen) ? '0' : '24px',
                borderLeft: '1.5px solid rgba(226, 232, 240, 0.9)',
                borderTop: (isStockGame || isSubScreen) ? 'none' : '1.5px solid rgba(226, 232, 240, 0.9)',
                borderBottom: (isStockGame || isSubScreen) ? 'none' : '1.5px solid rgba(226, 232, 240, 0.9)',
                borderRight: (isStockGame || isSubScreen) ? 'none' : '1.5px solid rgba(226, 232, 240, 0.9)',
                boxShadow: (isStockGame || isSubScreen) ? '-4px 0 25px rgba(0, 0, 0, 0.08)' : '0 10px 30px rgba(0, 0, 0, 0.06), 0 4px 12px rgba(14, 165, 233, 0.05)',
                zIndex: 100,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                boxSizing: 'border-box'
            }}>
                {/* Header */}
                <div style={{
                    padding: '1.1rem 1.3rem',
                    borderBottom: '1px solid #f1f5f9',
                    background: 'linear-gradient(135deg, rgba(248,250,252,0.8) 0%, rgba(241,245,249,0.9) 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '800', fontSize: '1rem', color: 'var(--text)' }}>
                        <div style={{
                            width: '30px',
                            height: '30px',
                            borderRadius: '10px',
                            background: isStockGame ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : 'linear-gradient(135deg, var(--primary) 0%, #0284c7 100%)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'white',
                            boxShadow: isStockGame ? '0 4px 10px rgba(16, 185, 129, 0.3)' : '0 4px 10px rgba(14, 165, 233, 0.3)'
                        }}>
                            {isStockGame ? <TrendingUp size={16} /> : <Trophy size={16} />}
                        </div>
                        <span>{isStockGame ? '실시간 누적 금액' : '실시간 누적 점수판'}</span>
                    </div>

                    {gameMode === 'online' ? (
                        <span style={{
                            fontSize: '0.78rem',
                            fontWeight: '900',
                            color: onlineParticipants.length > 0 ? '#059669' : '#64748b',
                            background: onlineParticipants.length > 0 ? '#dcfce7' : '#f1f5f9',
                            padding: '3px 9px',
                            borderRadius: '12px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '5px'
                        }}>
                            <span style={{
                                width: '7px',
                                height: '7px',
                                borderRadius: '50%',
                                background: onlineParticipants.length > 0 ? '#10b981' : '#94a3b8'
                            }} />
                            {onlineParticipants.length}명 접속
                        </span>
                    ) : (
                        <button
                            onClick={handleResetAllScores}
                            style={{
                                padding: '4px 9px',
                                fontSize: '0.72rem',
                                fontWeight: '800',
                                color: '#ef4444',
                                background: '#fef2f2',
                                border: '1px solid #fecaca',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '3px',
                                boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                                transition: 'all 0.15s ease'
                            }}
                            title="모든 참가자의 점수를 0점으로 초기화합니다"
                        >
                            <RotateCcw size={11} />
                            0점 초기화
                        </button>
                    )}
                </div>

                
                {/* Real-time Tabs: [Scoreboard/Assets] vs [Chat Window] */}
                <div style={{
                    display: 'flex',
                    padding: '6px 12px',
                    backgroundColor: '#f8fafc',
                    borderBottom: '1px solid #e2e8f0',
                    gap: '6px'
                }}>
                    <button
                        type="button"
                        onClick={() => setSidebarTab('scores')}
                        style={{
                            flex: 1,
                            padding: '6px 10px',
                            borderRadius: '10px',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            border: 'none',
                            cursor: 'pointer',
                            backgroundColor: sidebarTab === 'scores' ? '#ffffff' : 'transparent',
                            color: sidebarTab === 'scores' ? 'var(--text)' : '#64748b',
                            boxShadow: sidebarTab === 'scores' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '5px',
                            transition: 'all 0.15s ease'
                        }}
                    >
                        <span>{isStockGame ? '📊 누적 자산' : '📊 점수판'}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setSidebarTab('chat');
                            setUnreadChatCount(0);
                        }}
                        style={{
                            flex: 1,
                            padding: '6px 10px',
                            borderRadius: '10px',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            border: 'none',
                            cursor: 'pointer',
                            backgroundColor: sidebarTab === 'chat' ? '#ffffff' : 'transparent',
                            color: sidebarTab === 'chat' ? '#0284c7' : '#64748b',
                            boxShadow: sidebarTab === 'chat' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '5px',
                            position: 'relative',
                            transition: 'all 0.15s ease'
                        }}
                    >
                        <MessageSquare size={14} />
                        <span>실시간 대화</span>
                        {unreadChatCount > 0 && sidebarTab !== 'chat' && (
                            <span
                                style={{
                                    backgroundColor: '#f59e0b',
                                    color: '#ffffff',
                                    fontSize: '0.68rem',
                                    fontWeight: '900',
                                    padding: '1px 6px',
                                    borderRadius: '10px',
                                    marginLeft: '2px',
                                    animation: 'kakaoPulse 1.2s infinite'
                                }}
                            >
                                {unreadChatCount > 99 ? '99+' : unreadChatCount}
                            </span>
                        )}
                    </button>
                </div>

                {sidebarTab === 'chat' ? (
                    <div style={{ flex: 1, minHeight: 0 }}>
                        <RoomChat
                            socket={socket}
                            pin={onlinePin}
                            currentUser={{ nickname: '진행자', isHost: true }}
                            isHost={true}
                        />
                    </div>
                ) : (
                <div style={{ flex: 1, overflowY: 'auto', padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.8rem', minHeight: 0 }}>
                    {/* Stock Game Bulk Investment Toolbar */}
                    {isStockGame && (
                        <div style={{
                            padding: '10px 12px',
                            background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
                            borderRadius: '14px',
                            border: '1.5px solid #86efac',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '0.78rem', fontWeight: '900', color: '#166534', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <TrendingUp size={13} /> 초기 투자금 일괄 적용
                                </span>
                                <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#15803d' }}>
                                    현재: {formatKoreanMoney(bulkAmount)}
                                </span>
                            </div>
                            
                            {/* Preset Buttons */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px' }}>
                                {[
                                    { label: '100만', value: 1000000 },
                                    { label: '500만', value: 5000000 },
                                    { label: '1천만', value: 10000000 },
                                    { label: '1억', value: 100000000 }
                                ].map(item => (
                                    <button
                                        key={item.value}
                                        type="button"
                                        onClick={() => {
                                            setBulkAmount(item.value);
                                            handleApplyBulkAmount(item.value);
                                        }}
                                        style={{
                                            padding: '4px 2px',
                                            fontSize: '0.72rem',
                                            fontWeight: '800',
                                            borderRadius: '8px',
                                            border: bulkAmount === item.value ? '1.5px solid #16a34a' : '1px solid #bbf7d0',
                                            background: bulkAmount === item.value ? '#16a34a' : 'white',
                                            color: bulkAmount === item.value ? 'white' : '#166534',
                                            cursor: 'pointer',
                                            transition: 'all 0.1s ease'
                                        }}
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </div>

                            {/* Custom Input & Apply Button */}
                            <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                                <input
                                    type="number"
                                    value={bulkAmount}
                                    onChange={(e) => setBulkAmount(Number(e.target.value) || 0)}
                                    placeholder="금액(원)"
                                    style={{
                                        flex: 1,
                                        minWidth: 0,
                                        padding: '4px 8px',
                                        borderRadius: '8px',
                                        border: '1px solid #86efac',
                                        fontSize: '0.78rem',
                                        fontWeight: '800',
                                        background: 'white',
                                        color: '#166534',
                                        textAlign: 'right'
                                    }}
                                />
                                <button
                                    type="button"
                                    onClick={() => handleApplyBulkAmount(bulkAmount)}
                                    style={{
                                        padding: '4px 10px',
                                        borderRadius: '8px',
                                        border: 'none',
                                        background: '#16a34a',
                                        color: 'white',
                                        fontSize: '0.76rem',
                                        fontWeight: '900',
                                        cursor: 'pointer',
                                        whiteSpace: 'nowrap',
                                        boxShadow: '0 2px 4px rgba(22,163,74,0.2)'
                                    }}
                                >
                                    전체 적용
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Team Battle Mode Selector & Live Team Scoreboard */}
                    {!isStockGame && !isSubScreen && (
                        <div style={{
                            padding: '8px 10px',
                            background: teamModeCount > 0 ? 'linear-gradient(135deg, #eef2ff 0%, #f5f3ff 100%)' : '#f8fafc',
                            borderRadius: '14px',
                            border: teamModeCount > 0 ? '1.5px solid #c7d2fe' : '1px solid #e2e8f0',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                                <span style={{ fontSize: '0.75rem', fontWeight: '900', color: teamModeCount > 0 ? '#4338ca' : '#475569' }}>
                                    🏆 {teamModeCount > 0 ? `모둠 팀전 (${teamModeCount}팀)` : '진행 방식'}
                                </span>
                                <div style={{ display: 'flex', gap: '3px' }}>
                                    {[0, 2, 3, 4].map(cnt => (
                                        <button
                                            key={cnt}
                                            type="button"
                                            onClick={() => handleSelectTeamCount(cnt, false)}
                                            style={{
                                                padding: '2px 7px',
                                                borderRadius: '7px',
                                                border: teamModeCount === cnt ? '1.5px solid #4f46e5' : '1px solid #cbd5e1',
                                                background: teamModeCount === cnt ? '#4f46e5' : 'white',
                                                color: teamModeCount === cnt ? 'white' : '#475569',
                                                fontSize: '0.7rem',
                                                fontWeight: '800',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            {cnt === 0 ? '개인' : `${cnt}팀`}
                                        </button>
                                    ))}
                                    {teamModeCount > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => handleSelectTeamCount(teamModeCount, true)}
                                            title="팀 랜덤 다시 섞기"
                                            style={{
                                                padding: '2px 6px',
                                                borderRadius: '7px',
                                                border: '1px solid #a5b4fc',
                                                background: 'white',
                                                color: '#4338ca',
                                                fontSize: '0.7rem',
                                                fontWeight: '800',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            🔀
                                        </button>
                                    )}
                                </div>
                            </div>

                            {teamModeCount > 0 && teamStandings.length > 0 && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '2px' }}>
                                    {teamStandings.map((t, tIdx) => (
                                        <div key={t.teamId} style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            padding: '4px 8px',
                                            borderRadius: '9px',
                                            background: t.bg,
                                            border: `1px solid ${t.border}`
                                        }}>
                                            <span style={{ fontSize: '0.75rem', fontWeight: '900', minWidth: '18px' }}>
                                                {tIdx === 0 && t.score > 0 ? '👑' : `${tIdx + 1}`}
                                            </span>
                                            <span style={{ fontSize: '0.76rem', fontWeight: '900', color: t.color, minWidth: '58px' }}>
                                                {t.emoji} {t.name}
                                            </span>
                                            <div style={{ flex: 1, height: '6px', background: 'rgba(255,255,255,0.8)', borderRadius: '4px', overflow: 'hidden' }}>
                                                <div style={{
                                                    width: `${Math.max(4, Math.round((t.score / maxTeamScore) * 100))}%`,
                                                    height: '100%',
                                                    background: t.color,
                                                    borderRadius: '4px',
                                                    transition: 'width 0.4s ease'
                                                }} />
                                            </div>
                                            <span style={{ fontSize: '0.78rem', fontWeight: '900', color: t.color, minWidth: '42px', textAlign: 'right' }}>
                                                {t.score}점
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Online Mode Content */}
                    {gameMode === 'online' ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minHeight: 0 }}>
                            {onlineParticipants.length === 0 ? (
                                <div style={{
                                    padding: '2.5rem 1rem',
                                    background: '#f8fafc',
                                    borderRadius: '16px',
                                    border: '1.5px dashed #cbd5e1',
                                    textAlign: 'center',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '8px',
                                    flex: 1
                                }}>
                                    <span style={{ fontSize: '2rem' }}>📱</span>
                                    <span style={{ fontSize: '0.88rem', fontWeight: '800', color: 'var(--text)' }}>참여자를 기다리고 있습니다</span>
                                    <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>
                                        스마트폰으로 메인 화면의 QR 코드를<br />스캔해 입장해주세요!
                                    </span>
                                </div>
                            ) : (
                                <div style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '6px',
                                    flex: 1,
                                    overflowY: 'auto',
                                    paddingRight: '2px'
                                }}>
                                        {sortedScores.map((p, idx) => {
                                            const isHost = !!p.isHost;
                                            const realRankIdx = hostEntry ? idx - 1 : idx;
                                            const isEditing = editingNum === p.num;
                                            const isGold = !isHost && hasAnyScore && realRankIdx === 0 && p.score > 0;
                                            const rankBadge = isHost
                                                ? '시연'
                                                : (hasAnyScore 
                                                    ? (realRankIdx === 0 && p.score > 0 ? '👑 1위' : realRankIdx === 1 && p.score > 0 ? '🥈 2위' : realRankIdx === 2 && p.score > 0 ? '🥉 3위' : `#${realRankIdx + 1}`) 
                                                    : `${realRankIdx + 1}`);

                                            return (
                                                <div
                                                    key={p.num}
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'space-between',
                                                        padding: '8px 10px',
                                                        background: isHost 
                                                            ? 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)' 
                                                            : (isGold ? 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)' : 'white'),
                                                        borderRadius: '14px',
                                                        border: isHost 
                                                            ? '1.5px solid #c4b5fd' 
                                                            : (isGold ? '1.5px solid #fcd34d' : '1.5px solid #e2e8f0'),
                                                        boxShadow: isHost ? '0 2px 8px rgba(99,102,241,0.08)' : '0 2px 5px rgba(0,0,0,0.02)'
                                                    }}
                                                >
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                                                        <span style={{
                                                            fontWeight: '900',
                                                            fontSize: isHost ? '0.76rem' : (realRankIdx < 3 ? '0.98rem' : '0.82rem'),
                                                            color: isHost ? '#3730a3' : (realRankIdx < 3 ? 'inherit' : '#64748b'),
                                                            background: isHost ? '#e0e7ff' : 'transparent',
                                                            padding: isHost ? '2px 5px' : '0',
                                                            borderRadius: isHost ? '5px' : '0',
                                                            minWidth: isHost ? '36px' : '24px',
                                                            textAlign: 'center'
                                                        }}>
                                                            {rankBadge}
                                                        </span>
                                                        <span style={{
                                                            fontWeight: '800',
                                                            fontSize: '0.88rem',
                                                            color: isHost ? '#4f46e5' : 'var(--text)',
                                                            overflow: 'hidden',
                                                            textOverflow: 'ellipsis',
                                                            whiteSpace: 'nowrap',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            gap: '4px'
                                                        }}>
                                                            {teamModeCount > 0 && !isHost && (() => {
                                                                const tid = (p.team && p.team >= 1 && p.team <= teamModeCount) ? p.team : ((realRankIdx % teamModeCount) + 1);
                                                                const st = TEAM_STYLES[tid] || TEAM_STYLES[1];
                                                                return (
                                                                    <span style={{ fontSize: '0.68rem', padding: '1px 5px', borderRadius: '6px', background: st.bg, color: st.color, border: `1px solid ${st.border}`, fontWeight: '900', flexShrink: 0 }}>
                                                                        {st.emoji}
                                                                    </span>
                                                                );
                                                            })()}
                                                            {p.num}
                                                            {!isHost && (p.streak || 0) >= 3 && (
                                                                <span style={{ fontSize: '0.68rem', padding: '1px 5px', borderRadius: '8px', background: '#fff7ed', color: '#ea580c', border: '1px solid #fdba74', fontWeight: '900', flexShrink: 0 }}>
                                                                    🔥{p.streak}
                                                                </span>
                                                            )}
                                                        </span>
                                                    </div>

                                                    {/* Score / Amount & Direct Host Controls */}
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                        {isHost ? (
                                                            <span
                                                                style={{
                                                                    fontSize: isStockGame ? '0.82rem' : '0.92rem',
                                                                    fontWeight: '900',
                                                                    color: '#4338ca',
                                                                    padding: '3px 8px',
                                                                    borderRadius: '8px',
                                                                    background: 'rgba(255, 255, 255, 0.9)',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: '2px',
                                                                    boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
                                                                }}
                                                            >
                                                                {isStockGame ? formatKoreanMoney(p.score) : `${p.score}점`}
                                                            </span>
                                                        ) : isEditing ? (
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                                                                <input
                                                                    type="number"
                                                                    value={tempScoreVal}
                                                                    onChange={(e) => setTempScoreVal(e.target.value)}
                                                                    onKeyDown={(e) => {
                                                                        if (e.key === 'Enter') handleSaveInlineEdit(p.num);
                                                                    }}
                                                                    autoFocus
                                                                    style={{
                                                                        width: isStockGame ? '86px' : '50px',
                                                                        padding: '2px 4px',
                                                                        borderRadius: '8px',
                                                                        border: '2px solid var(--primary)',
                                                                        fontSize: '0.82rem',
                                                                        fontWeight: '800',
                                                                        textAlign: isStockGame ? 'right' : 'center'
                                                                    }}
                                                                />
                                                                <button
                                                                    onClick={() => handleSaveInlineEdit(p.num)}
                                                                    style={{ background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '6px', padding: '3px 5px', cursor: 'pointer' }}
                                                                >
                                                                    <Check size={13} />
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <span
                                                                onClick={() => handleStartInlineEdit(p.num, p.score)}
                                                                title="클릭하여 금액 직접 수정"
                                                                style={{
                                                                    fontSize: isStockGame ? '0.8rem' : '0.92rem',
                                                                    fontWeight: '900',
                                                                    color: isGold ? '#b45309' : (isStockGame ? '#059669' : 'var(--primary)'),
                                                                    cursor: 'pointer',
                                                                    padding: '2px 6px',
                                                                    borderRadius: '8px',
                                                                    background: isGold ? 'rgba(255,255,255,0.8)' : (isStockGame ? '#ecfdf5' : '#f1f5f9'),
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: '2px',
                                                                    maxWidth: isStockGame ? '100px' : 'auto',
                                                                    overflow: 'hidden',
                                                                    textOverflow: 'ellipsis',
                                                                    whiteSpace: 'nowrap'
                                                                }}
                                                            >
                                                                {isStockGame ? formatKoreanMoney(p.score) : `${p.score}점`} <Edit3 size={10} style={{ opacity: 0.4, flexShrink: 0 }} />
                                                            </span>
                                                        )}

                                                        {!isHost && (isStockGame ? (
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                                                                <input
                                                                    type="number"
                                                                    value={percentInputs[p.num] !== undefined ? percentInputs[p.num] : '0'}
                                                                    onChange={(e) => {
                                                                        const val = e.target.value;
                                                                        setPercentInputs(prev => ({ ...prev, [p.num]: val }));
                                                                    }}
                                                                    onKeyDown={(e) => {
                                                                        if (e.key === 'Enter') handleApplyPercent(p.num, p.score);
                                                                    }}
                                                                    placeholder="0"
                                                                    style={{
                                                                        width: '38px',
                                                                        padding: '2px 3px',
                                                                        borderRadius: '6px',
                                                                        border: '1.5px solid #cbd5e1',
                                                                        fontSize: '0.76rem',
                                                                        fontWeight: '800',
                                                                        textAlign: 'right',
                                                                        background: 'white',
                                                                        color: 'var(--text)'
                                                                    }}
                                                                />
                                                                <span style={{ fontSize: '0.72rem', fontWeight: '900', color: '#64748b' }}>%</span>
                                                                <button
                                                                    onClick={() => handleApplyPercent(p.num, p.score)}
                                                                    title="입력한 %만큼 금액 가산/반영"
                                                                    style={{
                                                                        padding: '2px 6px',
                                                                        height: '24px',
                                                                        borderRadius: '6px',
                                                                        border: 'none',
                                                                        background: '#10b981',
                                                                        color: 'white',
                                                                        fontWeight: '800',
                                                                        fontSize: '0.72rem',
                                                                        cursor: 'pointer',
                                                                        whiteSpace: 'nowrap',
                                                                        boxShadow: '0 1px 3px rgba(16,185,129,0.3)'
                                                                    }}
                                                                >
                                                                    적용
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <div style={{ display: 'flex', gap: '2px' }}>
                                                                <button
                                                                    onClick={() => handleDeltaScore(p.num, -10)}
                                                                    title="10점 감점"
                                                                    style={{
                                                                        width: '24px',
                                                                        height: '24px',
                                                                        borderRadius: '7px',
                                                                        border: 'none',
                                                                        background: '#fef2f2',
                                                                        color: '#ef4444',
                                                                        fontWeight: '800',
                                                                        fontSize: '0.85rem',
                                                                        cursor: 'pointer'
                                                                    }}
                                                                >−</button>
                                                                <button
                                                                    onClick={() => handleDeltaScore(p.num, 10)}
                                                                    title="10점 가산"
                                                                    style={{
                                                                        width: '24px',
                                                                        height: '24px',
                                                                        borderRadius: '7px',
                                                                        border: 'none',
                                                                        background: '#f0fdf4',
                                                                        color: '#16a34a',
                                                                        fontWeight: '800',
                                                                        fontSize: '0.85rem',
                                                                        cursor: 'pointer'
                                                                    }}
                                                                >+</button>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                    ) : (
                        /* Offline Mode Content */
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', flex: 1, minHeight: 0 }}>
                            {/* Participant Count Selector */}
                            <div style={{
                                padding: '0.65rem 0.95rem',
                                background: '#f8fafc',
                                borderRadius: '14px',
                                border: '1.5px solid #e2e8f0',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.86rem', fontWeight: '800', color: 'var(--text)' }}>
                                    <Users size={15} color="var(--primary)" />
                                    <span>참가 인원수</span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <button
                                        onClick={() => setParticipantCount(Math.max(0, participantCount - 1))}
                                        style={{
                                            width: '28px',
                                            height: '28px',
                                            borderRadius: '8px',
                                            border: '1.5px solid #cbd5e1',
                                            background: 'white',
                                            fontWeight: '800',
                                            fontSize: '1rem',
                                            cursor: 'pointer',
                                            color: 'var(--text-muted)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}
                                    >−</button>
                                    <span style={{ fontSize: '1.05rem', fontWeight: '900', color: 'var(--primary)', minWidth: '36px', textAlign: 'center' }}>
                                        {participantCount}명
                                    </span>
                                    <button
                                        onClick={() => setParticipantCount(participantCount + 1)}
                                        style={{
                                            width: '28px',
                                            height: '28px',
                                            borderRadius: '8px',
                                            border: 'none',
                                            background: 'var(--primary)',
                                            color: 'white',
                                            fontWeight: '800',
                                            fontSize: '1rem',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            boxShadow: '0 2px 6px rgba(14, 165, 233, 0.3)'
                                        }}
                                    >+</button>
                                </div>
                            </div>

                            {/* Offline Live Scoreboard */}
                            {participantCount > 0 && (
                                <div style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '6px',
                                    flex: 1,
                                    overflowY: 'auto',
                                    paddingRight: '2px'
                                }}>
                                        {scores.map((p) => {
                                            const isEditing = editingNum === p.num;
                                            return (
                                                <div
                                                    key={p.num}
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'space-between',
                                                        padding: '8px 12px',
                                                        background: 'white',
                                                        borderRadius: '14px',
                                                        border: '1.5px solid #e2e8f0',
                                                        boxShadow: '0 2px 6px rgba(0,0,0,0.02)'
                                                    }}
                                                >
                                                    <span style={{ fontWeight: '800', fontSize: '0.88rem', color: 'var(--text)' }}>
                                                        {p.num}번
                                                    </span>

                                                    {/* Score / Amount & Controls */}
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                        {isEditing ? (
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                                <input
                                                                    type="number"
                                                                    value={tempScoreVal}
                                                                    onChange={(e) => setTempScoreVal(e.target.value)}
                                                                    onKeyDown={(e) => {
                                                                        if (e.key === 'Enter') handleSaveInlineEdit(p.num);
                                                                    }}
                                                                    autoFocus
                                                                    style={{
                                                                        width: isStockGame ? '86px' : '52px',
                                                                        padding: '2px 4px',
                                                                        borderRadius: '8px',
                                                                        border: '2px solid var(--primary)',
                                                                        fontSize: '0.82rem',
                                                                        fontWeight: '800',
                                                                        textAlign: isStockGame ? 'right' : 'center'
                                                                    }}
                                                                />
                                                                <button
                                                                    onClick={() => handleSaveInlineEdit(p.num)}
                                                                    style={{ background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '8px', padding: '3px 6px', cursor: 'pointer' }}
                                                                >
                                                                    <Check size={13} />
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <span
                                                                onClick={() => handleStartInlineEdit(p.num, p.score)}
                                                                title="클릭하여 금액 직접 수정"
                                                                style={{
                                                                    fontSize: isStockGame ? '0.8rem' : '0.95rem',
                                                                    fontWeight: '900',
                                                                    color: isStockGame ? '#059669' : 'var(--primary)',
                                                                    cursor: 'pointer',
                                                                    padding: '2px 8px',
                                                                    borderRadius: '8px',
                                                                    background: isStockGame ? '#ecfdf5' : '#f1f5f9',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: '3px',
                                                                    maxWidth: isStockGame ? '100px' : 'auto',
                                                                    overflow: 'hidden',
                                                                    textOverflow: 'ellipsis',
                                                                    whiteSpace: 'nowrap'
                                                                }}
                                                            >
                                                                {isStockGame ? formatKoreanMoney(p.score) : `${p.score}점`} <Edit3 size={11} style={{ opacity: 0.5, flexShrink: 0 }} />
                                                            </span>
                                                        )}

                                                        {/* +/- Buttons or % Input */}
                                                        {isStockGame ? (
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                                                                <input
                                                                    type="number"
                                                                    value={percentInputs[p.num] !== undefined ? percentInputs[p.num] : '0'}
                                                                    onChange={(e) => {
                                                                        const val = e.target.value;
                                                                        setPercentInputs(prev => ({ ...prev, [p.num]: val }));
                                                                    }}
                                                                    onKeyDown={(e) => {
                                                                        if (e.key === 'Enter') handleApplyPercent(p.num, p.score);
                                                                    }}
                                                                    placeholder="0"
                                                                    style={{
                                                                        width: '38px',
                                                                        padding: '2px 3px',
                                                                        borderRadius: '6px',
                                                                        border: '1.5px solid #cbd5e1',
                                                                        fontSize: '0.76rem',
                                                                        fontWeight: '800',
                                                                        textAlign: 'right',
                                                                        background: 'white',
                                                                        color: 'var(--text)'
                                                                    }}
                                                                />
                                                                <span style={{ fontSize: '0.72rem', fontWeight: '900', color: '#64748b' }}>%</span>
                                                                <button
                                                                    onClick={() => handleApplyPercent(p.num, p.score)}
                                                                    title="입력한 %만큼 금액 가산/반영"
                                                                    style={{
                                                                        padding: '2px 6px',
                                                                        height: '24px',
                                                                        borderRadius: '6px',
                                                                        border: 'none',
                                                                        background: '#10b981',
                                                                        color: 'white',
                                                                        fontWeight: '800',
                                                                        fontSize: '0.72rem',
                                                                        cursor: 'pointer',
                                                                        whiteSpace: 'nowrap',
                                                                        boxShadow: '0 1px 3px rgba(16,185,129,0.3)'
                                                                    }}
                                                                >
                                                                    적용
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <div style={{ display: 'flex', gap: '3px' }}>
                                                                <button
                                                                    onClick={() => handleDeltaScore(p.num, -10)}
                                                                    title="10점 감점"
                                                                    style={{
                                                                        width: '26px',
                                                                        height: '26px',
                                                                        borderRadius: '8px',
                                                                        border: 'none',
                                                                        background: '#fef2f2',
                                                                        color: '#ef4444',
                                                                        fontWeight: '800',
                                                                        fontSize: '0.9rem',
                                                                        cursor: 'pointer'
                                                                    }}
                                                                >−</button>
                                                                <button
                                                                    onClick={() => handleDeltaScore(p.num, 10)}
                                                                    title="10점 가산"
                                                                    style={{
                                                                        width: '26px',
                                                                        height: '26px',
                                                                        borderRadius: '8px',
                                                                        border: 'none',
                                                                        background: '#f0fdf4',
                                                                        color: '#16a34a',
                                                                        fontWeight: '800',
                                                                        fontSize: '0.9rem',
                                                                        cursor: 'pointer'
                                                                    }}
                                                                >+</button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                    )}
                </div>

                )}

                {/* Bottom Actions */}
                <div style={{
                    padding: '0.85rem 1.1rem',
                    borderTop: '1px solid #f1f5f9',
                    background: 'linear-gradient(180deg, rgba(255,255,255,0.95) 0%, #f8fafc 100%)',
                    backdropFilter: 'blur(10px)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px'
                }}>
                    {/* Classroom Instant Soundboard & Random Presenter Roulette */}
                    {!isSubScreen && (
                        <div style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '5px',
                            padding: '7px 8px',
                            borderRadius: '12px',
                            background: '#ffffff',
                            border: '1px solid #e2e8f0',
                            marginBottom: '4px'
                        }}>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '4px', marginBottom: '2px' }}>
                                <button
                                    type="button"
                                    onClick={startPresenterRoulette}
                                    style={{
                                        padding: '5px 4px',
                                        borderRadius: '8px',
                                        border: 'none',
                                        background: 'linear-gradient(135deg, #ec4899, #8b5cf6)',
                                        color: 'white',
                                        fontSize: '0.71rem',
                                        fontWeight: '900',
                                        cursor: 'pointer'
                                    }}
                                    title="접속 중인 학생 중에서 발표자를 랜덤으로 뽑습니다"
                                >
                                    🎡 발표자
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowPollModal(true)}
                                    style={{
                                        padding: '5px 4px',
                                        borderRadius: '8px',
                                        border: 'none',
                                        background: activePoll?.active ? 'linear-gradient(135deg, #10b981, #059669)' : 'linear-gradient(135deg, #3b82f6, #2563eb)',
                                        color: 'white',
                                        fontSize: '0.71rem',
                                        fontWeight: '900',
                                        cursor: 'pointer'
                                    }}
                                    title="학생 스마트폰으로 3초 즉석 OX/4지선다 투표를 보냅니다"
                                >
                                    🗳️ {activePoll?.active ? '투표중' : '즉석투표'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowBigTimerModal(true)}
                                    style={{
                                        padding: '5px 4px',
                                        borderRadius: '8px',
                                        border: 'none',
                                        background: bigTimerRunning ? 'linear-gradient(135deg, #f97316, #dc2626)' : 'linear-gradient(135deg, #f59e0b, #d97706)',
                                        color: 'white',
                                        fontSize: '0.71rem',
                                        fontWeight: '900',
                                        cursor: 'pointer'
                                    }}
                                    title="빔프로젝터용 대형 수업 타이머와 조용히 집중 벨을 엽니다"
                                >
                                    ⏰ {bigTimerRunning ? `${Math.floor(bigTimerLeft / 60)}:${String(bigTimerLeft % 60).padStart(2, '0')}` : '타이머·벨'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowBuzzerModal(true)}
                                    style={{
                                        padding: '5px 4px',
                                        borderRadius: '8px',
                                        border: 'none',
                                        background: activeBuzzer?.active ? 'linear-gradient(135deg, #ef4444, #dc2626)' : 'linear-gradient(135deg, #f97316, #ea580c)',
                                        color: 'white',
                                        fontSize: '0.71rem',
                                        fontWeight: '900',
                                        cursor: 'pointer'
                                    }}
                                    title="구두 질문 후 학생 스마트폰으로 0.01초 선착순 손들기를 받습니다"
                                >
                                    🖐️ {activeBuzzer?.active ? `손들기(${activeBuzzer.winners?.length || 0})` : '손들기'}
                                </button>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '4px' }}>
                                {[
                                    { id: 'drumroll', emoji: '🥁', label: '두구' },
                                    { id: 'applause', emoji: '👏', label: '박수' },
                                    { id: 'correct', emoji: '🔔', label: '딩동' },
                                    { id: 'wrong', emoji: '😱', label: '땡!' },
                                    { id: 'fanfare', emoji: '🎉', label: '환호' }
                                ].map(sfx => (
                                    <button
                                        key={sfx.id}
                                        type="button"
                                        onClick={() => { try { playSound(sfx.id); } catch (e) {} }}
                                        title={sfx.label}
                                        style={{
                                            padding: '4px 2px',
                                            borderRadius: '8px',
                                            border: '1px solid #e2e8f0',
                                            background: '#f8fafc',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '1px',
                                            fontSize: '0.68rem',
                                            fontWeight: '800',
                                            color: '#334155'
                                        }}
                                    >
                                        <span style={{ fontSize: '0.95rem', lineHeight: 1 }}>{sfx.emoji}</span>
                                        <span>{sfx.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Two Core Lifecycle Buttons: 1. 게임 종료 (현재 게임만 종료, 점수 유지) / 2. 최종 게임 종료 (결과 발표) */}
                    <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                        <button
                            onClick={onEndCurrentGame || handleEndCurrentGameInternal}
                            title="현재 게임만 종료하고 홈으로 돌아갑니다 (참여자 접속 및 점수 유지)"
                            style={{
                                flex: 1,
                                padding: '10px 8px',
                                borderRadius: '12px',
                                border: '1.5px solid #cbd5e1',
                                background: '#f8fafc',
                                color: '#475569',
                                fontWeight: '800',
                                fontSize: '0.86rem',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '4px',
                                transition: 'all 0.15s'
                            }}
                        >
                            <XCircle size={15} color="#ef4444" /> 🛑 게임 종료
                        </button>
                    </div>
                    <button
                        onClick={onOpenFinalLeaderboard || handleOpenFinalResultsInternal}
                        style={{
                            width: '100%',
                            padding: '12px 16px',
                            borderRadius: '16px',
                            border: 'none',
                            background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                            color: 'white',
                            fontWeight: '900',
                            fontSize: '1.02rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            boxShadow: '0 6px 18px rgba(245, 158, 11, 0.4)',
                            transition: 'all 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
                        onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                    >
                        <Trophy size={19} /> 🏆 최종 게임 종료 (결과 발표)
                    </button>
                </div>
            </aside>

            {/* Winner Screen / Final Standings Celebration Modal */}
            {showWinnerModal && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    background: 'rgba(0,0,0,0.65)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 20000,
                    backdropFilter: 'blur(10px)'
                }}>
                    {confettiActive && <Confetti recycle={false} numberOfPieces={550} />}
                    <div style={{
                        position: 'relative',
                        padding: '2.5rem',
                        maxWidth: '520px',
                        width: '92%',
                        textAlign: 'center',
                        background: 'white',
                        borderRadius: '28px',
                        boxShadow: '0 25px 60px rgba(0,0,0,0.3)',
                        maxHeight: '90vh',
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden'
                    }}>
                        <button
                            type="button"
                            onClick={handleCloseWinnerModal}
                            style={{
                                position: 'absolute',
                                top: '16px',
                                right: '16px',
                                background: '#f1f5f9',
                                border: 'none',
                                borderRadius: '50%',
                                width: '36px',
                                height: '36px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                fontSize: '1.1rem',
                                fontWeight: 'bold',
                                color: '#64748b',
                                boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
                                zIndex: 10
                            }}
                            title="닫기"
                        >
                            ✕
                        </button>
                        <div style={{ fontSize: '3.6rem', lineHeight: '1', marginBottom: '0.5rem' }}>🏆</div>
                        <h2 style={{ fontSize: '2rem', margin: '0 0 0.3rem', color: '#d97706', fontWeight: '900', fontFamily: 'Jua, sans-serif' }}>
                            {isStockGame ? '최종 투자 수익 결과 발표!' : '최종 게임 결과 발표!'}
                        </h2>
                        <p style={{ color: 'var(--text-muted)', margin: '0 0 1.2rem', fontSize: '0.92rem' }}>
                            {isStockGame ? '모든 연도의 투자 게임이 종료되었습니다. 최종 투자 자산 순위표를 확인하세요!' : '모든 라운드가 종료되었습니다. 최종 순위표를 확인하세요!'}
                        </p>

                        {/* Host Demonstration Banner (Stock Game) */}
                        {hostEntry && (
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '10px 16px',
                                background: 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)',
                                borderRadius: '14px',
                                border: '1.5px solid #c4b5fd',
                                marginBottom: '1.2rem',
                                boxShadow: '0 2px 8px rgba(99, 102, 241, 0.08)'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <span style={{ fontSize: '1.25rem' }}>📊</span>
                                    <div style={{ textAlign: 'left' }}>
                                        <div style={{ fontWeight: '900', color: '#4338ca', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                            Host (진행자 시연 자산)
                                            <span style={{ fontSize: '0.7rem', background: '#c7d2fe', color: '#3730a3', padding: '1px 5px', borderRadius: '4px', fontWeight: '900' }}>순위 제외</span>
                                        </div>
                                        <div style={{ fontSize: '0.73rem', color: '#6366f1', fontWeight: '700' }}>
                                            * 설명/시연용으로 순위 메달 산정에서 제외됩니다.
                                        </div>
                                    </div>
                                </div>
                                <span style={{ fontWeight: '900', color: '#4338ca', fontSize: '1.15rem' }}>
                                    {formatKoreanMoney(hostEntry.score)}
                                </span>
                            </div>
                        )}

                        {/* Top 3 Podium (Real Participants Only) */}
                        {sortedParticipants.length >= 2 && (
                            <div style={{
                                display: 'flex',
                                alignItems: 'flex-end',
                                justifyContent: 'center',
                                gap: '10px',
                                marginBottom: '1.4rem',
                                padding: '10px 0'
                            }}>
                                {/* 2nd Place */}
                                {sortedParticipants[1] && (
                                    <div style={{
                                        flex: 1,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        background: 'linear-gradient(180deg, #f1f5f9 0%, #e2e8f0 100%)',
                                        borderRadius: '16px 16px 10px 10px',
                                        padding: '12px 8px',
                                        border: '2px solid #cbd5e1'
                                    }}>
                                        <span style={{ fontSize: '1.8rem' }}>🥈</span>
                                        <span style={{ fontWeight: '900', fontSize: '0.92rem', color: '#475569', marginTop: '2px', wordBreak: 'break-all' }}>
                                            {gameMode === 'online' ? sortedParticipants[1].num : `${sortedParticipants[1].num}번`}
                                        </span>
                                        <span style={{ fontSize: isStockGame ? '0.95rem' : '1.1rem', fontWeight: '900', color: isStockGame ? '#059669' : 'var(--primary)', marginTop: '4px' }}>
                                            {isStockGame ? formatKoreanMoney(sortedParticipants[1].score) : `${sortedParticipants[1].score}점`}
                                        </span>
                                        <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748b' }}>2위</span>
                                    </div>
                                )}

                                {/* 1st Place */}
                                {sortedParticipants[0] && (
                                    <div style={{
                                        flex: 1.2,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        background: 'linear-gradient(180deg, #fef3c7 0%, #fde68a 100%)',
                                        borderRadius: '20px 20px 12px 12px',
                                        padding: '16px 10px',
                                        border: '2.5px solid #f59e0b',
                                        boxShadow: '0 8px 24px rgba(245, 158, 11, 0.35)',
                                        transform: 'translateY(-10px)'
                                    }}>
                                        <span style={{ fontSize: '2.4rem' }}>👑</span>
                                        <span style={{ fontWeight: '900', fontSize: '1.05rem', color: '#92400e', marginTop: '2px', wordBreak: 'break-all' }}>
                                            {gameMode === 'online' ? sortedParticipants[0].num : `${sortedParticipants[0].num}번`}
                                        </span>
                                        <span style={{ fontSize: isStockGame ? '1.15rem' : '1.4rem', fontWeight: '900', color: '#b45309', marginTop: '4px' }}>
                                            {isStockGame ? formatKoreanMoney(sortedParticipants[0].score) : `${sortedParticipants[0].score}점`}
                                        </span>
                                        <span style={{ fontSize: '0.78rem', fontWeight: '900', color: '#d97706', background: 'white', padding: '2px 8px', borderRadius: '10px', marginTop: '4px' }}>
                                            {isStockGame ? '👑 1위 (최고 투자왕)' : '👑 1위 (챔피언)'}
                                        </span>
                                    </div>
                                )}

                                {/* 3rd Place */}
                                {sortedParticipants[2] && (
                                    <div style={{
                                        flex: 1,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        background: 'linear-gradient(180deg, #ffedd5 0%, #fed7aa 100%)',
                                        borderRadius: '16px 16px 10px 10px',
                                        padding: '10px 8px',
                                        border: '2px solid #fdba74'
                                    }}>
                                        <span style={{ fontSize: '1.6rem' }}>🥉</span>
                                        <span style={{ fontWeight: '900', fontSize: '0.88rem', color: '#9a3412', marginTop: '2px', wordBreak: 'break-all' }}>
                                            {gameMode === 'online' ? sortedParticipants[2].num : `${sortedParticipants[2].num}번`}
                                        </span>
                                        <span style={{ fontSize: isStockGame ? '0.92rem' : '1.05rem', fontWeight: '900', color: '#c2410c', marginTop: '4px' }}>
                                            {isStockGame ? formatKoreanMoney(sortedParticipants[2].score) : `${sortedParticipants[2].score}점`}
                                        </span>
                                        <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#ea580c' }}>3위</span>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Full Standings List */}
                        <div style={{
                            flex: 1,
                            overflowY: 'auto',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px',
                            marginBottom: '1.5rem',
                            paddingRight: '2px',
                            maxHeight: '220px'
                        }}>
                            {sortedScores.map((p, idx) => {
                                const isHost = !!p.isHost;
                                const realIdx = hostEntry ? idx - 1 : idx;
                                const isWinner = !isHost && p.score === maxScore && maxScore > 0;
                                const rankTitle = isHost 
                                    ? 'Host' 
                                    : (realIdx === 0 ? '👑 1위 ' : realIdx === 1 ? '🥈 2위 ' : realIdx === 2 ? '🥉 3위 ' : `#${realIdx + 1} `);
                                const displayName = isHost ? '' : (gameMode === 'online' ? p.num : `${p.num}번`);

                                return (
                                    <div
                                        key={p.num}
                                        style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            padding: '0.75rem 1.2rem',
                                            borderRadius: '14px',
                                            background: isHost
                                                ? 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)'
                                                : (isWinner ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' : '#f8fafc'),
                                            color: isHost ? '#4338ca' : (isWinner ? 'white' : 'var(--text)'),
                                            border: isHost ? '1.5px solid #c4b5fd' : (isWinner ? 'none' : '1.5px solid #e2e8f0'),
                                            boxShadow: isWinner ? '0 4px 14px rgba(245,158,11,0.35)' : 'none'
                                        }}
                                    >
                                        <span style={{ fontWeight: '800', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            {rankTitle} {displayName}
                                            {isHost && (
                                                <span style={{ fontSize: '0.7rem', background: '#c7d2fe', color: '#3730a3', padding: '1px 6px', borderRadius: '4px', fontWeight: '900' }}>
                                                    진행자 시연 [순위 제외]
                                                </span>
                                            )}
                                        </span>
                                        <span style={{ fontSize: isStockGame ? '1.1rem' : '1.25rem', fontWeight: '900', color: isHost ? '#4338ca' : (isStockGame && !isWinner ? '#059669' : 'inherit') }}>
                                            {isStockGame ? formatKoreanMoney(p.score) : `${p.score}점`}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Action Buttons */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {isSubScreen ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '1.2rem' }}>
                                    <button
                                        type="button"
                                        style={{
                                            width: '100%',
                                            padding: '12px',
                                            borderRadius: '14px',
                                            border: 'none',
                                            background: '#64748b',
                                            color: 'white',
                                            fontWeight: '900',
                                            fontSize: '0.98rem',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '6px'
                                        }}
                                        onClick={handleCloseWinnerModal}
                                    >
                                        <X size={18} /> 결과창 닫기
                                    </button>
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '1.2rem' }}>
                                    <button
                                        style={{
                                            width: '100%',
                                            padding: '13px',
                                            borderRadius: '14px',
                                            border: 'none',
                                            background: '#ef4444',
                                            color: 'white',
                                            fontWeight: '900',
                                            fontSize: '1.02rem',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '6px',
                                            boxShadow: '0 4px 14px rgba(239, 68, 68, 0.35)'
                                        }}
                                        onClick={handleCloseAndTerminateSession}
                                        title="결과창을 닫고 모든 참가자 퇴장 및 사이트 첫 화면으로 초기화"
                                    >
                                        <X size={18} /> 최종 결과창 닫기 (전체 세션 종료)
                                    </button>
                                    <div style={{ display: 'flex', gap: '8px' }}>
                                        <button
                                            style={{
                                                flex: 1,
                                                padding: '10px',
                                                borderRadius: '12px',
                                                border: '1.5px solid #cbd5e1',
                                                background: '#f8fafc',
                                                color: '#475569',
                                                fontWeight: '800',
                                                fontSize: '0.86rem',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '4px'
                                            }}
                                            onClick={() => {
                                                handleCloseWinnerModal();
                                                if (onEndCurrentGame) onEndCurrentGame();
                                                else handleEndCurrentGameInternal();
                                            }}
                                            title="모든 참여자는 현재 점수를 유지한 채 대기 상태가 됩니다"
                                        >
                                            <RotateCcw size={14} /> 현재 게임만 종료하고 홈으로
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Classroom Quick Buzzer (선착순 손들기) Modal */}
            {showBuzzerModal && (
                <div
                    onClick={() => setShowBuzzerModal(false)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.72)',
                        backdropFilter: 'blur(6px)',
                        zIndex: 99999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px'
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            width: '100%',
                            maxWidth: '500px',
                            background: 'white',
                            borderRadius: '26px',
                            padding: '24px',
                            boxShadow: '0 25px 60px rgba(0,0,0,0.35)',
                            border: '2px solid #fed7aa',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '14px'
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h3 style={{ margin: 0, fontSize: '1.35rem', fontWeight: '900', color: '#c2410c' }}>
                                🖐️ 선착순 손들기 버저 (0.01초 측정)
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowBuzzerModal(false)}
                                style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: '32px', height: '32px', cursor: 'pointer', fontWeight: '900', color: '#475569' }}
                            >
                                ✕
                            </button>
                        </div>

                        <input
                            type="text"
                            value={buzzerQuestionInput}
                            onChange={(e) => setBuzzerQuestionInput(e.target.value)}
                            placeholder="문제/안내 입력 (비워두고 말로 질문한 뒤 바로 시작 가능!)"
                            style={{
                                width: '100%',
                                padding: '10px 14px',
                                borderRadius: '12px',
                                border: '1.5px solid #cbd5e1',
                                fontSize: '0.9rem',
                                fontWeight: '700',
                                boxSizing: 'border-box'
                            }}
                        />

                        <div style={{ display: 'flex', gap: '8px' }}>
                            <button
                                type="button"
                                onClick={handleStartQuickBuzzer}
                                style={{
                                    flex: 1,
                                    padding: '12px 14px',
                                    borderRadius: '14px',
                                    border: 'none',
                                    background: 'linear-gradient(135deg, #f97316, #ea580c)',
                                    color: 'white',
                                    fontWeight: '950',
                                    fontSize: '0.96rem',
                                    cursor: 'pointer',
                                    boxShadow: '0 4px 12px rgba(234, 88, 12, 0.3)'
                                }}
                            >
                                🖐️ 손들기 시작! (학생 폰에 버튼 띄우기)
                            </button>
                            {activeBuzzer?.active && (
                                <button
                                    type="button"
                                    onClick={handleResetQuickBuzzer}
                                    style={{
                                        padding: '12px 14px',
                                        borderRadius: '14px',
                                        border: '1.5px solid #fdba74',
                                        background: '#fff7ed',
                                        color: '#c2410c',
                                        fontWeight: '900',
                                        fontSize: '0.88rem',
                                        cursor: 'pointer'
                                    }}
                                    title="순위를 비우고 다음 문제로 바로 시작합니다"
                                >
                                    🔄 다음 문제
                                </button>
                            )}
                        </div>

                        {activeBuzzer && (
                            <div style={{
                                padding: '14px',
                                borderRadius: '18px',
                                background: '#fff7ed',
                                border: activeBuzzer.active ? '2px solid #fb923c' : '1.5px solid #cbd5e1',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '8px'
                            }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontWeight: '900', fontSize: '0.95rem', color: '#9a3412' }}>
                                        {activeBuzzer.question}
                                    </span>
                                    <span style={{
                                        fontSize: '0.76rem',
                                        fontWeight: '900',
                                        padding: '3px 9px',
                                        borderRadius: '10px',
                                        background: activeBuzzer.active ? '#ffedd5' : '#e2e8f0',
                                        color: activeBuzzer.active ? '#c2410c' : '#475569'
                                    }}>
                                        {activeBuzzer.active ? `🟢 대기 중 (${activeBuzzer.winners?.length || 0}명)` : '🏁 종료됨'}
                                    </span>
                                </div>

                                {(activeBuzzer.winners || []).length === 0 ? (
                                    <div style={{ textAlign: 'center', padding: '18px 8px', color: '#9a3412', fontWeight: '700', fontSize: '0.88rem' }}>
                                        🖐️ 학생들의 스마트폰에 <strong>[저요!]</strong> 버튼이 떴습니다. 가장 먼저 누른 순서대로 여기에 표시됩니다!
                                    </div>
                                ) : (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '240px', overflowY: 'auto' }}>
                                        {activeBuzzer.winners.map((w, idx) => {
                                            const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
                                            const awarded = Boolean(buzzerAwardedMap[w.nickname]);
                                            return (
                                                <div key={w.nickname} style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    padding: '9px 12px',
                                                    borderRadius: '12px',
                                                    background: idx === 0 ? 'linear-gradient(135deg, #fef3c7, #fde68a)' : 'white',
                                                    border: idx === 0 ? '2px solid #f59e0b' : '1px solid #fed7aa'
                                                }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                        <span style={{ fontSize: idx < 3 ? '1.25rem' : '0.9rem', fontWeight: '900', minWidth: '28px' }}>{medal}</span>
                                                        <span style={{ fontWeight: '900', fontSize: '1rem', color: '#0f172a' }}>{w.nickname}</span>
                                                        <span style={{ fontSize: '0.8rem', fontWeight: '800', color: '#ea580c', background: 'rgba(255,255,255,0.8)', padding: '2px 7px', borderRadius: '8px' }}>
                                                            {Number(w.elapsedSec).toFixed(2)}초
                                                        </span>
                                                    </div>
                                                    {!isStockGame && (
                                                        <button
                                                            type="button"
                                                            disabled={awarded}
                                                            onClick={() => {
                                                                if (socket && onlinePin) {
                                                                    socket.emit('host:adjustScore', { pin: String(onlinePin).trim(), nickname: w.nickname, delta: 10 });
                                                                }
                                                                setOnlineParticipants(prev => prev.map(p => p.nickname === w.nickname ? { ...p, score: (Number(p.score) || 0) + 10 } : p));
                                                                setBuzzerAwardedMap(prev => ({ ...prev, [w.nickname]: true }));
                                                                try { playSound('correct'); } catch (e) {}
                                                            }}
                                                            style={{
                                                                padding: '4px 10px',
                                                                borderRadius: '8px',
                                                                border: 'none',
                                                                background: awarded ? '#10b981' : '#2563eb',
                                                                color: 'white',
                                                                fontSize: '0.76rem',
                                                                fontWeight: '900',
                                                                cursor: awarded ? 'default' : 'pointer'
                                                            }}
                                                        >
                                                            {awarded ? '✓ 지급됨' : '+10점'}
                                                        </button>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {activeBuzzer.active && (
                                    <button
                                        type="button"
                                        onClick={handleEndQuickBuzzer}
                                        style={{
                                            marginTop: '4px',
                                            padding: '9px 14px',
                                            borderRadius: '12px',
                                            border: 'none',
                                            background: '#ef4444',
                                            color: 'white',
                                            fontWeight: '900',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        🏁 손들기 종료 (학생 화면 닫기)
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Classroom 3-Second Quick Poll Modal */}
            {showPollModal && (
                <div
                    onClick={() => setShowPollModal(false)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.7)',
                        backdropFilter: 'blur(6px)',
                        zIndex: 99999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px'
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            width: '100%',
                            maxWidth: '500px',
                            background: 'white',
                            borderRadius: '26px',
                            padding: '24px',
                            boxShadow: '0 25px 60px rgba(0,0,0,0.35)',
                            border: '2px solid #bfdbfe',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '14px'
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h3 style={{ margin: 0, fontSize: '1.35rem', fontWeight: '900', color: '#1d4ed8' }}>
                                🗳️ 교실 3초 즉석 투표
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowPollModal(false)}
                                style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: '32px', height: '32px', cursor: 'pointer', fontWeight: '900', color: '#475569' }}
                            >
                                ✕
                            </button>
                        </div>

                        <input
                            type="text"
                            value={pollQuestionInput}
                            onChange={(e) => setPollQuestionInput(e.target.value)}
                            placeholder="질문 입력 (비워두면 말로 질문하고 바로 투표 시작!)"
                            style={{
                                width: '100%',
                                padding: '10px 14px',
                                borderRadius: '12px',
                                border: '1.5px solid #cbd5e1',
                                fontSize: '0.92rem',
                                fontWeight: '700',
                                boxSizing: 'border-box'
                            }}
                        />

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                            <button
                                type="button"
                                onClick={() => handleStartQuickPoll('ox')}
                                style={{
                                    padding: '12px 10px',
                                    borderRadius: '14px',
                                    border: 'none',
                                    background: 'linear-gradient(135deg, #10b981, #059669)',
                                    color: 'white',
                                    fontWeight: '900',
                                    fontSize: '0.95rem',
                                    cursor: 'pointer'
                                }}
                            >
                                ⭕❌ OX 투표 바로 시작
                            </button>
                            <button
                                type="button"
                                onClick={() => handleStartQuickPoll('4choice')}
                                style={{
                                    padding: '12px 10px',
                                    borderRadius: '14px',
                                    border: 'none',
                                    background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
                                    color: 'white',
                                    fontWeight: '900',
                                    fontSize: '0.95rem',
                                    cursor: 'pointer'
                                }}
                            >
                                ①②③④ 4지선다 시작
                            </button>
                        </div>

                        {activePoll && (
                            <div style={{
                                padding: '16px',
                                borderRadius: '18px',
                                background: '#f8fafc',
                                border: activePoll.active ? '2px solid #10b981' : '1.5px solid #cbd5e1',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '10px'
                            }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontWeight: '900', fontSize: '1rem', color: '#0f172a' }}>{activePoll.question}</span>
                                    <span style={{
                                        fontSize: '0.78rem',
                                        fontWeight: '900',
                                        padding: '3px 10px',
                                        borderRadius: '10px',
                                        background: activePoll.active ? '#dcfce7' : '#e2e8f0',
                                        color: activePoll.active ? '#15803d' : '#475569'
                                    }}>
                                        {activePoll.active ? `🟢 투표 진행 중 (${activePoll.totalVotes || 0}명)` : `🏁 마감됨 (${activePoll.totalVotes || 0}명)`}
                                    </span>
                                </div>

                                {(activePoll.options || []).map((opt, idx) => {
                                    const count = (activePoll.counts && activePoll.counts[idx]) || 0;
                                    const total = activePoll.totalVotes || 0;
                                    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                                    const barColors = activePoll.type === 'ox'
                                        ? ['#10b981', '#ef4444']
                                        : ['#ef4444', '#3b82f6', '#10b981', '#f59e0b'];
                                    return (
                                        <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', fontWeight: '800', color: '#334155' }}>
                                                <span>{opt}</span>
                                                <span style={{ color: barColors[idx % barColors.length] }}>{count}표 ({pct}%)</span>
                                            </div>
                                            <div style={{ width: '100%', height: '14px', background: '#e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
                                                <div style={{
                                                    width: `${pct}%`,
                                                    height: '100%',
                                                    background: barColors[idx % barColors.length],
                                                    borderRadius: '8px',
                                                    transition: 'width 0.35s ease'
                                                }} />
                                            </div>
                                        </div>
                                    );
                                })}

                                {activePoll.active && (
                                    <button
                                        type="button"
                                        onClick={handleEndQuickPoll}
                                        style={{
                                            marginTop: '4px',
                                            padding: '9px 14px',
                                            borderRadius: '12px',
                                            border: 'none',
                                            background: '#ef4444',
                                            color: 'white',
                                            fontWeight: '900',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        🏁 투표 마감하기 (학생 화면 닫기)
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Classroom Big Countdown Timer & Attention Bell Modal */}
            {showBigTimerModal && (
                <div
                    onClick={() => setShowBigTimerModal(false)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.82)',
                        backdropFilter: 'blur(8px)',
                        zIndex: 99999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px'
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            width: '100%',
                            maxWidth: '560px',
                            background: 'white',
                            borderRadius: '28px',
                            padding: '28px 24px',
                            textAlign: 'center',
                            boxShadow: '0 25px 60px rgba(0,0,0,0.45)',
                            border: bigTimerRunning && bigTimerLeft <= 10 ? '3px solid #ef4444' : '2px solid #fde68a'
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                            <h3 style={{ margin: 0, fontSize: '1.35rem', fontWeight: '900', color: '#b45309' }}>
                                ⏰ 수업용 대형 타이머 & 집중 벨
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowBigTimerModal(false)}
                                style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: '34px', height: '34px', cursor: 'pointer', fontWeight: '900', color: '#475569' }}
                            >
                                ✕
                            </button>
                        </div>

                        {/* Attention Bell Button */}
                        <button
                            type="button"
                            onClick={triggerAttentionBell}
                            style={{
                                width: '100%',
                                padding: '12px 16px',
                                borderRadius: '16px',
                                border: 'none',
                                background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
                                color: 'white',
                                fontWeight: '950',
                                fontSize: '1.05rem',
                                cursor: 'pointer',
                                marginBottom: '16px',
                                boxShadow: '0 6px 18px rgba(234, 88, 12, 0.35)'
                            }}
                        >
                            🔔 집중 벨 울리기 ("조용히! 선생님을 봐주세요!")
                        </button>

                        {/* Giant Digital Clock */}
                        <div style={{
                            padding: '24px 16px',
                            borderRadius: '22px',
                            background: bigTimerLeft <= 10 && bigTimerRunning ? '#fef2f2' : '#0f172a',
                            color: bigTimerLeft <= 10 && bigTimerRunning ? '#dc2626' : '#ffffff',
                            marginBottom: '14px',
                            border: bigTimerLeft <= 10 && bigTimerRunning ? '3px solid #ef4444' : 'none'
                        }}>
                            <div style={{ fontFamily: 'monospace', fontSize: '5.2rem', fontWeight: '950', lineHeight: 1, letterSpacing: '3px' }}>
                                {String(Math.floor(bigTimerLeft / 60)).padStart(2, '0')}:{String(bigTimerLeft % 60).padStart(2, '0')}
                            </div>
                            <div style={{ width: '100%', height: '10px', background: 'rgba(255,255,255,0.2)', borderRadius: '6px', overflow: 'hidden', marginTop: '16px' }}>
                                <div style={{
                                    width: `${bigTimerTotal > 0 ? Math.round((bigTimerLeft / bigTimerTotal) * 100) : 0}%`,
                                    height: '100%',
                                    background: bigTimerLeft <= 10 ? '#ef4444' : '#38bdf8',
                                    transition: 'width 0.4s linear'
                                }} />
                            </div>
                        </div>

                        {/* Quick Presets */}
                        <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' }}>
                            {[
                                { label: '30초', sec: 30 },
                                { label: '1분', sec: 60 },
                                { label: '2분', sec: 120 },
                                { label: '3분', sec: 180 },
                                { label: '5분', sec: 300 },
                                { label: '10분', sec: 600 }
                            ].map(p => (
                                <button
                                    key={p.sec}
                                    type="button"
                                    onClick={() => {
                                        setBigTimerRunning(false);
                                        setBigTimerTotal(p.sec);
                                        setBigTimerLeft(p.sec);
                                    }}
                                    style={{
                                        padding: '6px 12px',
                                        borderRadius: '10px',
                                        border: bigTimerTotal === p.sec ? '2px solid #2563eb' : '1px solid #cbd5e1',
                                        background: bigTimerTotal === p.sec ? '#eff6ff' : '#f8fafc',
                                        color: bigTimerTotal === p.sec ? '#1d4ed8' : '#334155',
                                        fontWeight: '800',
                                        fontSize: '0.84rem',
                                        cursor: 'pointer'
                                    }}
                                >
                                    {p.label}
                                </button>
                            ))}
                        </div>

                        {/* Start / Pause / +30s / Reset */}
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                            <button
                                type="button"
                                onClick={() => {
                                    if (bigTimerLeft <= 0) setBigTimerLeft(bigTimerTotal);
                                    setBigTimerRunning(prev => !prev);
                                }}
                                style={{
                                    flex: 1.5,
                                    padding: '12px 16px',
                                    borderRadius: '14px',
                                    border: 'none',
                                    background: bigTimerRunning ? '#f59e0b' : '#2563eb',
                                    color: 'white',
                                    fontWeight: '900',
                                    fontSize: '1.05rem',
                                    cursor: 'pointer'
                                }}
                            >
                                {bigTimerRunning ? '⏸ 일시정지' : '▶ 타이머 시작'}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setBigTimerTotal(prev => prev + 30);
                                    setBigTimerLeft(prev => prev + 30);
                                }}
                                style={{
                                    padding: '12px 14px',
                                    borderRadius: '14px',
                                    border: '1.5px solid #cbd5e1',
                                    background: 'white',
                                    color: '#334155',
                                    fontWeight: '900',
                                    cursor: 'pointer'
                                }}
                            >
                                +30초
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setBigTimerRunning(false);
                                    setBigTimerLeft(bigTimerTotal);
                                }}
                                style={{
                                    padding: '12px 14px',
                                    borderRadius: '14px',
                                    border: '1.5px solid #cbd5e1',
                                    background: '#f8fafc',
                                    color: '#475569',
                                    fontWeight: '800',
                                    cursor: 'pointer'
                                }}
                            >
                                ↺ 초기화
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Full-screen Attention Bell Flash Overlay */}
            {showAttentionFlash && (
                <div
                    onClick={() => setShowAttentionFlash(false)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(234, 88, 12, 0.92)',
                        zIndex: 100000,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        textAlign: 'center',
                        cursor: 'pointer'
                    }}
                >
                    <div style={{ fontSize: '6rem', marginBottom: '12px' }}>🔔</div>
                    <div style={{ fontSize: '3.2rem', fontWeight: '950', letterSpacing: '-1px' }}>
                        잠시 주목해 주세요!
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: '800', opacity: 0.95, marginTop: '10px' }}>
                        🤫 이야기를 멈추고 선생님을 봐주세요
                    </div>
                </div>
            )}

            {/* Random Presenter Roulette Modal */}
            {showRouletteModal && (
                <div
                    onClick={() => !rouletteSpinning && setShowRouletteModal(false)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.7)',
                        backdropFilter: 'blur(6px)',
                        zIndex: 99999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px'
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            width: '100%',
                            maxWidth: '400px',
                            background: 'white',
                            borderRadius: '26px',
                            padding: '28px 24px',
                            textAlign: 'center',
                            boxShadow: '0 25px 60px rgba(0,0,0,0.35)',
                            border: '2px solid #e9d5ff'
                        }}
                    >
                        <div style={{ fontSize: '2.4rem', marginBottom: '6px' }}>🎡</div>
                        <h3 style={{ margin: '0 0 6px', fontSize: '1.4rem', fontWeight: '900', color: '#6d28d9' }}>
                            랜덤 발표자 뽑기
                        </h3>
                        <p style={{ margin: '0 0 18px', fontSize: '0.82rem', color: '#64748b', fontWeight: '600' }}>
                            {realParticipants.length > 0
                                ? `현재 참여 중인 ${realParticipants.length}명 중에서 랜덤 추첨!`
                                : '참여자가 없어 1~20번 중 랜덤 번호를 뽑습니다.'}
                        </p>

                        <div style={{
                            padding: '22px 16px',
                            borderRadius: '20px',
                            background: rouletteWinner
                                ? 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)'
                                : 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)',
                            border: rouletteWinner ? '3px solid #f59e0b' : '2px solid #c4b5fd',
                            marginBottom: '18px',
                            boxShadow: rouletteWinner ? '0 8px 24px rgba(245,158,11,0.3)' : 'none'
                        }}>
                            <div style={{ fontSize: '0.82rem', fontWeight: '900', color: rouletteWinner ? '#b45309' : '#6d28d9', marginBottom: '4px' }}>
                                {rouletteSpinning ? '두구두구두구... 🥁' : '🎉 오늘의 발표자 당첨!'}
                            </div>
                            <div style={{ fontSize: '2.4rem', fontWeight: '950', color: rouletteWinner ? '#92400e' : '#4c1d95', wordBreak: 'keep-all' }}>
                                {rouletteDisplay || '...'}
                            </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {rouletteWinner && !rouletteWinner.fallback && !isStockGame && (
                                <button
                                    type="button"
                                    disabled={rouletteBonusGiven}
                                    onClick={() => {
                                        if (rouletteWinner.isOnline) {
                                            if (socket && onlinePin) {
                                                socket.emit('host:adjustScore', { pin: String(onlinePin).trim(), nickname: rouletteWinner.label, delta: 10 });
                                            }
                                            setOnlineParticipants(prev => prev.map(p => p.nickname === rouletteWinner.label ? { ...p, score: (Number(p.score) || 0) + 10 } : p));
                                        } else if (rouletteWinner.rawNum !== undefined) {
                                            adjustScore(rouletteWinner.rawNum, 10);
                                        }
                                        setRouletteBonusGiven(true);
                                        try { playSound('correct'); } catch (e) {}
                                    }}
                                    style={{
                                        padding: '10px 16px',
                                        borderRadius: '14px',
                                        border: 'none',
                                        background: rouletteBonusGiven ? '#10b981' : 'linear-gradient(135deg, #f59e0b, #d97706)',
                                        color: 'white',
                                        fontWeight: '900',
                                        fontSize: '0.92rem',
                                        cursor: rouletteBonusGiven ? 'default' : 'pointer'
                                    }}
                                >
                                    {rouletteBonusGiven ? '✅ 발표 보너스 +10점 지급 완료!' : '⭐ 발표 보너스 +10점 주기'}
                                </button>
                            )}
                            <div style={{ display: 'flex', gap: '8px' }}>
                                <button
                                    type="button"
                                    disabled={rouletteSpinning}
                                    onClick={startPresenterRoulette}
                                    style={{
                                        flex: 1,
                                        padding: '10px 14px',
                                        borderRadius: '14px',
                                        border: 'none',
                                        background: rouletteSpinning ? '#cbd5e1' : 'linear-gradient(135deg, #ec4899, #8b5cf6)',
                                        color: 'white',
                                        fontWeight: '900',
                                        fontSize: '0.92rem',
                                        cursor: rouletteSpinning ? 'not-allowed' : 'pointer'
                                    }}
                                >
                                    🔄 다시 뽑기
                                </button>
                                <button
                                    type="button"
                                    disabled={rouletteSpinning}
                                    onClick={() => setShowRouletteModal(false)}
                                    style={{
                                        padding: '10px 18px',
                                        borderRadius: '14px',
                                        border: '1px solid #cbd5e1',
                                        background: '#f8fafc',
                                        color: '#475569',
                                        fontWeight: '800',
                                        cursor: rouletteSpinning ? 'not-allowed' : 'pointer'
                                    }}
                                >
                                    닫기
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}