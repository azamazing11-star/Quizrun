import React, { useState, useEffect, useRef } from 'react';

// 유튜브 URL에서 videoId 추출
function extractYouTubeId(url) {
    if (!url) return null;
    const str = String(url).trim();
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
        /^([a-zA-Z0-9_-]{11})$/
    ];
    for (const p of patterns) {
        const m = str.match(p);
        if (m && m[1]) return m[1];
    }
    return null;
}

// Web Audio API 신스 드럼(킥/스네어) 비트 생성기
let rhythmAudioCtx = null;
function playSynthBeat(isKick = true) {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!rhythmAudioCtx) rhythmAudioCtx = new AudioCtx();
        if (rhythmAudioCtx.state === 'suspended') rhythmAudioCtx.resume();
        const now = rhythmAudioCtx.currentTime;
        const osc = rhythmAudioCtx.createOscillator();
        const gain = rhythmAudioCtx.createGain();
        if (isKick) {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(145, now);
            osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
            gain.gain.setValueAtTime(0.32, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
            osc.connect(gain);
            gain.connect(rhythmAudioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.14);
        } else {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(240, now);
            osc.frequency.exponentialRampToValueAtTime(95, now + 0.08);
            gain.gain.setValueAtTime(0.18, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
            osc.connect(gain);
            gain.connect(rhythmAudioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.09);
        }
    } catch (e) {}
}

// 업로드된 오디오 파일(MP3/WAV/M4A)에서 실제 비트 온셋(피크 타임스탬프) 자동 추출
async function extractBeatsFromAudioFile(file) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const channelData = audioBuffer.getChannelData(0);
    const sampleRate = audioBuffer.sampleRate;
    const durationSec = audioBuffer.duration;

    // 40ms 윈도우별 RMS 에너지 계산
    const windowSize = Math.floor(sampleRate * 0.04);
    const energies = [];
    for (let i = 0; i < channelData.length; i += windowSize) {
        let sumSq = 0;
        const end = Math.min(channelData.length, i + windowSize);
        for (let j = i; j < end; j++) {
            sumSq += channelData[j] * channelData[j];
        }
        energies.push(Math.sqrt(sumSq / Math.max(1, end - i)));
    }

    // 이동 평균 대비 로컬 에너지 피크 추출 (최소 0.42초 간격으로 실전 펀치 가능하게)
    const notes = [];
    let lastBeatTime = 0.8;
    let idCounter = 1;
    for (let i = 3; i < energies.length - 3; i++) {
        const t = i * 0.04;
        if (t < 1.2 || t > durationSec - 0.5) continue;
        let localAvg = 0;
        const start = Math.max(0, i - 14);
        const end = Math.min(energies.length, i + 14);
        for (let k = start; k < end; k++) localAvg += energies[k];
        localAvg /= Math.max(1, end - start);

        const cur = energies[i];
        const isLocalMax = cur > energies[i - 1] && cur >= energies[i + 1];
        if (isLocalMax && cur > Math.max(0.055, localAvg * 1.32) && (t - lastBeatTime >= 0.44)) {
            const lane = (idCounter % 2 === 1) ? 'LEFT' : 'RIGHT';
            const punchType = cur > localAvg * 1.75 ? (lane === 'LEFT' ? 'HOOK' : 'UPPERCUT') : 'JAB';
            notes.push({
                id: `u_${idCounter++}`,
                timeSec: Number(t.toFixed(3)),
                lane,
                punchType,
                judged: false
            });
            lastBeatTime = t;
        }
    }

    // 비트가 너무 적게 잡힌 조용한 곡이라면 0.65초 간격 기본 비트 보강
    if (notes.length < 10) {
        notes.length = 0;
        for (let t = 1.5, idx = 1; t < Math.min(durationSec - 0.5, 180); t += 0.65, idx++) {
            notes.push({
                id: `f_${idx}`,
                timeSec: Number(t.toFixed(3)),
                lane: idx % 2 === 1 ? 'LEFT' : 'RIGHT',
                punchType: idx % 4 === 0 ? 'HOOK' : 'JAB',
                judged: false
            });
        }
    }

    try { ctx.close(); } catch (e) {}
    return { durationSec, notes };
}

// BPM 기반 노트 패턴 생성 (내장 비트 / 유튜브용)
function generateBpmNotes(bpm, durationSec = 90) {
    const interval = 60 / Math.max(60, Math.min(200, Number(bpm) || 120));
    const notes = [];
    let idx = 1;
    for (let t = 1.6; t < durationSec; t += interval) {
        const lane = idx % 2 === 1 ? 'LEFT' : 'RIGHT';
        const punchType = idx % 4 === 0 ? 'HOOK' : (idx % 6 === 0 ? 'UPPERCUT' : 'JAB');
        notes.push({
            id: `b_${idx++}`,
            timeSec: Number(t.toFixed(3)),
            lane,
            punchType,
            judged: false
        });
    }
    return notes;
}

const SPEED_OPTIONS = [0.75, 1.0, 1.25, 1.5];

export default function RhythmBoxingStage({ latestHit = null, onSimulatePunch = null }) {
    // 음악 소스: 'synth'(내장 비트) | 'youtube'(유튜브 링크) | 'upload'(MP3/WAV 업로드)
    const [sourceType, setSourceType] = useState('synth');
    const [bpm, setBpm] = useState(118);
    const [playbackRate, setPlaybackRate] = useState(1.0);

    // 유튜브 상태
    const [ytInput, setYtInput] = useState('');
    const [ytVideoId, setYtVideoId] = useState('');
    const [ytList, setYtList] = useState([
        { title: '🥊 복싱 트레이닝 비트 (기본)', id: '', bpm: 120 }
    ]);
    const ytPlayerRef = useRef(null);
    const ytContainerId = 'quizrun-rhythm-yt-player';

    // 업로드 오디오 상태
    const [uploadedTrack, setUploadedTrack] = useState(null); // { name, url, durationSec, notes }
    const [isAnalyzingAudio, setIsAnalyzingAudio] = useState(false);
    const audioElRef = useRef(null);

    // 탭 템포 측정
    const tapTimesRef = useRef([]);

    // 리듬 게임 플레이 상태
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTimeSec, setCurrentTimeSec] = useState(0);
    const [notes, setNotes] = useState([]);
    const [stats, setStats] = useState({ score: 0, combo: 0, maxCombo: 0, perfect: 0, great: 0, miss: 0 });
    const [judgeFlash, setJudgeFlash] = useState(null); // { text, color, lane, id }

    const notesRef = useRef([]);
    const isPlayingRef = useRef(false);
    const currentTimeRef = useRef(0);
    const startPerfRef = useRef(0);
    const lastSynthBeatIdxRef = useRef(-1);
    const lastProcessedHitIdRef = useRef(null);
    const playbackRateRef = useRef(playbackRate);
    playbackRateRef.current = playbackRate;

    // 유튜브 IFrame API 스크립트 로더
    useEffect(() => {
        if (sourceType !== 'youtube' || !ytVideoId) return;
        const initPlayer = () => {
            if (!window.YT || !window.YT.Player) return;
            try {
                if (ytPlayerRef.current && ytPlayerRef.current.destroy) {
                    ytPlayerRef.current.destroy();
                }
            } catch (e) {}
            ytPlayerRef.current = new window.YT.Player(ytContainerId, {
                height: '185',
                width: '100%',
                videoId: ytVideoId,
                playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
                events: {
                    onReady: (ev) => {
                        try { ev.target.setPlaybackRate(playbackRateRef.current); } catch (e) {}
                    }
                }
            });
        };

        if (window.YT && window.YT.Player) {
            initPlayer();
        } else {
            if (!document.getElementById('yt-iframe-api-script')) {
                const tag = document.createElement('script');
                tag.id = 'yt-iframe-api-script';
                tag.src = 'https://www.youtube.com/iframe_api';
                document.body.appendChild(tag);
            }
            window.onYouTubeIframeAPIReady = initPlayer;
        }
    }, [sourceType, ytVideoId]);

    // 배속 변경 시 유튜브 / 업로드 오디오 실시간 반영
    useEffect(() => {
        if (audioElRef.current) {
            audioElRef.current.playbackRate = playbackRate;
        }
        if (ytPlayerRef.current && typeof ytPlayerRef.current.setPlaybackRate === 'function') {
            try { ytPlayerRef.current.setPlaybackRate(playbackRate); } catch (e) {}
        }
    }, [playbackRate]);

    // 게임 시작
    const handleStartRhythm = () => {
        let initialNotes = [];
        if (sourceType === 'upload' && uploadedTrack) {
            initialNotes = uploadedTrack.notes.map(n => ({ ...n, judged: false }));
        } else {
            initialNotes = generateBpmNotes(bpm, 120);
        }

        notesRef.current = initialNotes;
        setNotes(initialNotes);
        setStats({ score: 0, combo: 0, maxCombo: 0, perfect: 0, great: 0, miss: 0 });
        setJudgeFlash(null);
        currentTimeRef.current = 0;
        setCurrentTimeSec(0);
        lastSynthBeatIdxRef.current = -1;
        startPerfRef.current = performance.now();
        isPlayingRef.current = true;
        setIsPlaying(true);

        if (sourceType === 'upload' && audioElRef.current) {
            audioElRef.current.currentTime = 0;
            audioElRef.current.playbackRate = playbackRate;
            audioElRef.current.play().catch(() => {});
        } else if (sourceType === 'youtube' && ytPlayerRef.current && typeof ytPlayerRef.current.playVideo === 'function') {
            try {
                ytPlayerRef.current.seekTo(0, true);
                ytPlayerRef.current.setPlaybackRate(playbackRate);
                ytPlayerRef.current.playVideo();
            } catch (e) {}
        }
    };

    const handleStopRhythm = () => {
        isPlayingRef.current = false;
        setIsPlaying(false);
        if (audioElRef.current) {
            try { audioElRef.current.pause(); } catch (e) {}
        }
        if (ytPlayerRef.current && typeof ytPlayerRef.current.pauseVideo === 'function') {
            try { ytPlayerRef.current.pauseVideo(); } catch (e) {}
        }
    };

    // 60fps 리듬 루프
    useEffect(() => {
        if (!isPlaying) return;
        let rafId = null;

        const tick = (nowPerf) => {
            if (!isPlayingRef.current) return;

            let songSec = 0;
            if (sourceType === 'upload' && audioElRef.current && !audioElRef.current.paused) {
                songSec = audioElRef.current.currentTime;
            } else if (sourceType === 'youtube' && ytPlayerRef.current && typeof ytPlayerRef.current.getCurrentTime === 'function') {
                const ytT = ytPlayerRef.current.getCurrentTime();
                songSec = typeof ytT === 'number' && ytT > 0 ? ytT : ((nowPerf - startPerfRef.current) / 1000) * playbackRateRef.current;
            } else {
                songSec = ((nowPerf - startPerfRef.current) / 1000) * playbackRateRef.current;
                // 내장 신스 비트 재생
                const beatInterval = 60 / Math.max(60, bpm);
                const beatIdx = Math.floor(songSec / beatInterval);
                if (beatIdx > lastSynthBeatIdxRef.current) {
                    lastSynthBeatIdxRef.current = beatIdx;
                    playSynthBeat(beatIdx % 2 === 0);
                }
            }

            currentTimeRef.current = songSec;
            setCurrentTimeSec(songSec);

            // 지나친 노트 MISS 처리
            let missedNow = 0;
            for (const n of notesRef.current) {
                if (!n.judged && songSec - n.timeSec > 0.34) {
                    n.judged = true;
                    missedNow++;
                }
            }
            if (missedNow > 0) {
                setStats(prev => ({ ...prev, combo: 0, miss: prev.miss + missedNow }));
                setJudgeFlash({ id: Date.now(), text: '💨 MISS', color: '#94a3b8', lane: 'BOTH' });
            }

            rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);
        return () => { if (rafId) cancelAnimationFrame(rafId); };
    }, [isPlaying, sourceType, bpm]);

    // 펀치 판정 함수 (스마트폰 센서 + PC 키보드 + 터치 패드 공용)
    const evaluateRhythmPunch = (hand = null) => {
        if (!isPlayingRef.current) return;
        const t = currentTimeRef.current;

        // 판정선 주변(±0.34초) 가장 가까운 미판정 노트 찾기
        let bestNote = null;
        let bestDelta = 999;
        for (const n of notesRef.current) {
            if (n.judged) continue;
            const delta = Math.abs(n.timeSec - t);
            if (delta <= 0.34) {
                // 지정된 손과 같은 레인을 우선 매칭하되, 1폰 플레이도 원활하도록 허용
                const lanePenalty = (hand && n.lane !== hand) ? 0.09 : 0;
                if (delta + lanePenalty < bestDelta) {
                    bestDelta = delta + lanePenalty;
                    bestNote = n;
                }
            }
        }

        if (!bestNote) return;

        const actualDelta = Math.abs(bestNote.timeSec - t);
        bestNote.judged = true;

        if (actualDelta <= 0.16) {
            setStats(prev => {
                const nextCombo = prev.combo + 1;
                return {
                    ...prev,
                    score: prev.score + 300 + nextCombo * 15,
                    combo: nextCombo,
                    maxCombo: Math.max(prev.maxCombo, nextCombo),
                    perfect: prev.perfect + 1
                };
            });
            setJudgeFlash({ id: Date.now(), text: '✨ PERFECT!', color: '#fde047', lane: bestNote.lane });
        } else {
            setStats(prev => {
                const nextCombo = prev.combo + 1;
                return {
                    ...prev,
                    score: prev.score + 150 + nextCombo * 8,
                    combo: nextCombo,
                    maxCombo: Math.max(prev.maxCombo, nextCombo),
                    great: prev.great + 1
                };
            });
            setJudgeFlash({ id: Date.now(), text: '👍 GREAT!', color: '#38bdf8', lane: bestNote.lane });
        }
    };

    // 스마트폰에서 펀치가 들어오면 자동으로 리듬 판정!
    useEffect(() => {
        if (!latestHit || !latestHit.id || latestHit.id === lastProcessedHitIdRef.current) return;
        lastProcessedHitIdRef.current = latestHit.id;
        evaluateRhythmPunch(latestHit.hand || null);
    }, [latestHit]);

    // PC 키보드 지원 (A = 왼손, L / Enter = 오른손, Space = 자동)
    useEffect(() => {
        if (!isPlaying) return;
        const onKeyDown = (e) => {
            if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
            if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
                e.preventDefault();
                evaluateRhythmPunch('LEFT');
            } else if (e.code === 'KeyL' || e.code === 'ArrowRight' || e.code === 'Enter') {
                e.preventDefault();
                evaluateRhythmPunch('RIGHT');
            } else if (e.code === 'Space') {
                e.preventDefault();
                evaluateRhythmPunch(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isPlaying]);

    // 유튜브 URL 추가
    const handleAddYouTube = () => {
        const vid = extractYouTubeId(ytInput);
        if (!vid) {
            alert('올바른 유튜브 링크를 입력해 주세요! (예: https://youtu.be/...)');
            return;
        }
        setYtVideoId(vid);
        setSourceType('youtube');
        setYtList(prev => {
            if (prev.some(x => x.id === vid)) return prev;
            return [{ title: `▶️ 유튜브 곡 (${vid.slice(0, 6)})`, id: vid, bpm }, ...prev].slice(0, 6);
        });
        setYtInput('');
    };

    // MP3/WAV 음악 업로드 및 자동 비트 추출
    const handleUploadMusic = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setIsAnalyzingAudio(true);
        try {
            const { durationSec, notes: extracted } = await extractBeatsFromAudioFile(file);
            const url = URL.createObjectURL(file);
            setUploadedTrack({ name: file.name, url, durationSec, notes: extracted });
            setSourceType('upload');
        } catch (err) {
            alert('음악 파일 분석에 실패했습니다. MP3, WAV, M4A 파일을 사용해 주세요.');
        } finally {
            setIsAnalyzingAudio(false);
            if (e.target) e.target.value = '';
        }
    };

    // BPM 탭 측정
    const handleTapBpm = () => {
        const now = performance.now();
        const arr = [...tapTimesRef.current.filter(t => now - t < 3000), now];
        tapTimesRef.current = arr;
        if (arr.length >= 2) {
            const diffs = [];
            for (let i = 1; i < arr.length; i++) diffs.push(arr[i] - arr[i - 1]);
            const avgMs = diffs.reduce((a, b) => a + b, 0) / diffs.length;
            const est = Math.max(70, Math.min(185, Math.round(60000 / avgMs)));
            setBpm(est);
        }
    };

    // 화면에 보일 노트 (현재 시간 기준 -0.2초 ~ +2.1초)
    const lookAheadSec = 2.0;
    const visibleNotes = notes.filter(n => !n.judged && n.timeSec >= currentTimeSec - 0.18 && n.timeSec <= currentTimeSec + lookAheadSec);
    const totalJudged = stats.perfect + stats.great + stats.miss;
    const accPct = totalJudged > 0 ? Math.round(((stats.perfect + stats.great * 0.7) / totalJudged) * 100) : 100;

    return (
        <div style={{
            background: 'linear-gradient(145deg, #090d16 0%, #1e1b4b 55%, #3b0764 100%)',
            borderRadius: '22px',
            border: '2.5px solid #c084fc',
            padding: '16px 18px',
            color: '#ffffff',
            display: 'grid',
            gridTemplateColumns: 'minmax(260px, 0.95fr) minmax(0, 1.35fr)',
            gap: '16px',
            alignItems: 'stretch'
        }}>
            {/* 좌측: 음악 소스(유튜브 링크 / MP3 업로드 / 내장 비트) & 배속 컨트롤 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', background: 'rgba(15,23,42,0.72)', borderRadius: '16px', padding: '12px', border: '1px solid rgba(192,132,252,0.3)' }}>
                <div style={{ fontSize: '0.92rem', fontWeight: '950', color: '#f0abfc' }}>
                    🎵 리듬 복싱 · 비트 음악 컨트롤
                </div>

                {/* 소스 선택 탭 */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                    {[
                        { id: 'synth', label: '🎹 내장 비트' },
                        { id: 'youtube', label: '▶️ 유튜브' },
                        { id: 'upload', label: '🎵 음악 파일' }
                    ].map(s => (
                        <button
                            key={s.id}
                            type="button"
                            onClick={() => { handleStopRhythm(); setSourceType(s.id); }}
                            style={{
                                padding: '6px 4px', borderRadius: '9px',
                                border: sourceType === s.id ? '2px solid #f0abfc' : '1px solid rgba(255,255,255,0.2)',
                                background: sourceType === s.id ? 'rgba(192,132,252,0.28)' : 'rgba(255,255,255,0.06)',
                                color: '#ffffff', fontSize: '0.74rem', fontWeight: '900', cursor: 'pointer'
                            }}
                        >
                            {s.label}
                        </button>
                    ))}
                </div>

                {/* 유튜브 링크 추가 UI */}
                {sourceType === 'youtube' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <div style={{ display: 'flex', gap: '5px' }}>
                            <input
                                type="text"
                                value={ytInput}
                                onChange={(e) => setYtInput(e.target.value)}
                                placeholder="유튜브 링크 붙여넣기 (youtu.be/...)"
                                style={{ flex: 1, padding: '7px 9px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(255,255,255,0.1)', color: '#ffffff', fontSize: '0.76rem' }}
                            />
                            <button
                                type="button"
                                onClick={handleAddYouTube}
                                style={{ padding: '7px 10px', borderRadius: '8px', border: 'none', background: '#ef4444', color: '#ffffff', fontSize: '0.76rem', fontWeight: '950', cursor: 'pointer' }}
                            >
                                추가
                            </button>
                        </div>
                        {ytVideoId ? (
                            <div style={{ borderRadius: '10px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.2)' }}>
                                <div id={ytContainerId} />
                            </div>
                        ) : (
                            <div style={{ fontSize: '0.74rem', color: '#cbd5e1', background: 'rgba(255,255,255,0.06)', padding: '10px', borderRadius: '10px', textAlign: 'center' }}>
                                원하는 신나는 유튜브 곡 링크를 붙여넣고 <strong>[추가]</strong>를 눌러주세요!
                            </div>
                        )}
                    </div>
                )}

                {/* 내 음악 파일 업로드 (자동 비트 추출) */}
                {sourceType === 'upload' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <label style={{
                            padding: '10px', borderRadius: '10px', border: '1.5px dashed #38bdf8',
                            background: 'rgba(2,132,199,0.18)', textAlign: 'center', cursor: 'pointer',
                            fontSize: '0.8rem', fontWeight: '900', color: '#bae6fd'
                        }}>
                            {isAnalyzingAudio ? '🔍 음악 파형 비트 자동 추출 중...' : '📂 MP3 / WAV 음악 업로드 (자동 비트 분석!)'}
                            <input type="file" accept="audio/*" onChange={handleUploadMusic} style={{ display: 'none' }} />
                        </label>
                        {uploadedTrack && (
                            <div style={{ fontSize: '0.76rem', color: '#86efac', background: 'rgba(16,185,129,0.15)', padding: '8px 10px', borderRadius: '9px', fontWeight: '850' }}>
                                ✅ {uploadedTrack.name}<br />
                                🥁 실제 비트 <strong>{uploadedTrack.notes.length}개</strong> 자동 매핑 완료!
                            </div>
                        )}
                        <audio ref={audioElRef} src={uploadedTrack?.url || undefined} style={{ display: 'none' }} />
                    </div>
                )}

                {/* BPM 설정 (내장 비트 / 유튜브용) */}
                {sourceType !== 'upload' && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', background: 'rgba(255,255,255,0.07)', padding: '7px 10px', borderRadius: '10px' }}>
                        <span style={{ fontSize: '0.76rem', fontWeight: '900', color: '#fde047' }}>🥁 BPM: {bpm}</span>
                        <input
                            type="range" min={80} max={170} value={bpm}
                            onChange={(e) => setBpm(Number(e.target.value))}
                            style={{ flex: 1 }}
                        />
                        <button
                            type="button"
                            onClick={handleTapBpm}
                            style={{ padding: '4px 8px', borderRadius: '7px', border: '1px solid #fde047', background: 'rgba(250,204,21,0.2)', color: '#fef08a', fontSize: '0.7rem', fontWeight: '900', cursor: 'pointer' }}
                        >
                            탭 측정
                        </button>
                    </div>
                )}

                {/* 음악 배속 선택 */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                    <span style={{ fontSize: '0.76rem', fontWeight: '900', color: '#cbd5e1' }}>⏩ 음악 배속:</span>
                    <div style={{ display: 'flex', gap: '4px' }}>
                        {SPEED_OPTIONS.map(sp => (
                            <button
                                key={sp}
                                type="button"
                                onClick={() => setPlaybackRate(sp)}
                                style={{
                                    padding: '4px 8px', borderRadius: '7px',
                                    border: playbackRate === sp ? '1.5px solid #fde047' : '1px solid rgba(255,255,255,0.22)',
                                    background: playbackRate === sp ? 'rgba(250,204,21,0.24)' : 'rgba(255,255,255,0.08)',
                                    color: '#ffffff', fontSize: '0.74rem', fontWeight: '900', cursor: 'pointer'
                                }}
                            >
                                {sp}x
                            </button>
                        ))}
                    </div>
                </div>

                {/* 시작 / 정지 버튼 */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '6px', marginTop: 'auto' }}>
                    <button
                        type="button"
                        onClick={isPlaying ? handleStopRhythm : handleStartRhythm}
                        style={{
                            padding: '11px', borderRadius: '12px', border: 'none',
                            background: isPlaying ? '#ef4444' : 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)',
                            color: '#ffffff', fontSize: '0.94rem', fontWeight: '950', cursor: 'pointer',
                            boxShadow: '0 6px 16px rgba(168,85,247,0.4)'
                        }}
                    >
                        {isPlaying ? '⏹ 리듬 복싱 중지' : '🎵 비트 펀치 시작!'}
                    </button>
                </div>
            </div>

            {/* 우측: 2레인 네온 리듬 복싱 하이웨이 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {/* 상단 점수 · 콤보 · 정확도 바 */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', textAlign: 'center' }}>
                    <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: '10px', padding: '6px' }}>
                        <div style={{ fontSize: '0.68rem', color: '#cbd5e1', fontWeight: '850' }}>SCORE</div>
                        <div style={{ fontSize: '1.1rem', fontWeight: '950', color: '#fde047', fontFamily: 'monospace' }}>{stats.score.toLocaleString()}</div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: '10px', padding: '6px' }}>
                        <div style={{ fontSize: '0.68rem', color: '#cbd5e1', fontWeight: '850' }}>COMBO</div>
                        <div style={{ fontSize: '1.1rem', fontWeight: '950', color: '#f0abfc' }}>{stats.combo} 🔥</div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: '10px', padding: '6px' }}>
                        <div style={{ fontSize: '0.68rem', color: '#cbd5e1', fontWeight: '850' }}>정확도</div>
                        <div style={{ fontSize: '1.1rem', fontWeight: '950', color: '#86efac' }}>{accPct}%</div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: '10px', padding: '6px' }}>
                        <div style={{ fontSize: '0.68rem', color: '#cbd5e1', fontWeight: '850' }}>P / G / M</div>
                        <div style={{ fontSize: '0.88rem', fontWeight: '950', color: '#e2e8f0', marginTop: '3px' }}>{stats.perfect}/{stats.great}/{stats.miss}</div>
                    </div>
                </div>

                {/* 2레인 노트 낙하 영역 */}
                <div style={{
                    position: 'relative',
                    height: '265px',
                    borderRadius: '16px',
                    background: 'linear-gradient(180deg, #020617 0%, #0f172a 75%, #1e1b4b 100%)',
                    border: '2px solid rgba(192, 132, 252, 0.45)',
                    overflow: 'hidden',
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr'
                }}>
                    {/* 좌/우 레인 구분선 */}
                    <div style={{ borderRight: '1.5px dashed rgba(255,255,255,0.16)', position: 'relative' }}>
                        <div style={{ position: 'absolute', top: '8px', left: '50%', transform: 'translateX(-50%)', fontSize: '0.76rem', fontWeight: '950', color: '#7dd3fc', opacity: 0.85 }}>
                            🔵 왼손 (키: A)
                        </div>
                    </div>
                    <div style={{ position: 'relative' }}>
                        <div style={{ position: 'absolute', top: '8px', left: '50%', transform: 'translateX(-50%)', fontSize: '0.76rem', fontWeight: '950', color: '#fca5a5', opacity: 0.85 }}>
                            🔴 오른손 (키: L)
                        </div>
                    </div>

                    {/* 판정선 (82% 위치) */}
                    <div style={{
                        position: 'absolute', left: 0, right: 0, top: '82%', height: '6px',
                        background: 'linear-gradient(90deg, #38bdf8, #fde047, #f87171)',
                        boxShadow: '0 0 14px #fde047', zIndex: 2
                    }} />

                    {/* 낙하하는 비트 펀치 노트들 */}
                    {visibleNotes.map(n => {
                        const progress = 1 - ((n.timeSec - currentTimeSec) / lookAheadSec);
                        const topPct = Math.max(-5, Math.min(96, progress * 82));
                        const isLeft = n.lane === 'LEFT';
                        return (
                            <div
                                key={n.id}
                                style={{
                                    position: 'absolute',
                                    top: `${topPct}%`,
                                    left: isLeft ? '25%' : '75%',
                                    transform: 'translate(-50%, -50%)',
                                    padding: '6px 14px',
                                    borderRadius: '999px',
                                    background: isLeft
                                        ? 'linear-gradient(135deg, #0284c7, #38bdf8)'
                                        : 'linear-gradient(135deg, #dc2626, #fb923c)',
                                    border: '2px solid #ffffff',
                                    color: '#ffffff',
                                    fontSize: '0.82rem',
                                    fontWeight: '950',
                                    boxShadow: isLeft ? '0 0 14px #38bdf8' : '0 0 14px #f87171',
                                    zIndex: 3,
                                    whiteSpace: 'nowrap'
                                }}
                            >
                                🥊 {n.punchType === 'JAB' ? '잽' : n.punchType === 'HOOK' ? '훅' : '어퍼'}
                            </div>
                        );
                    })}

                    {/* 판정 텍스트 팝업 */}
                    {judgeFlash && (
                        <div style={{
                            position: 'absolute', top: '42%', left: '50%', transform: 'translate(-50%, -50%)',
                            fontSize: '2.1rem', fontWeight: '950', color: judgeFlash.color,
                            textShadow: '0 4px 18px rgba(0,0,0,0.85)', zIndex: 5, pointerEvents: 'none'
                        }}>
                            {judgeFlash.text}
                        </div>
                    )}

                    {!isPlaying && (
                        <div style={{
                            position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
                            alignItems: 'center', justifyContent: 'center', background: 'rgba(2,6,23,0.55)',
                            zIndex: 4, textAlign: 'center', padding: '12px'
                        }}>
                            <div style={{ fontSize: '1.15rem', fontWeight: '950', color: '#fde047' }}>
                                🎵 비트에 맞춰 스마트폰 펀치를 날려보세요!
                            </div>
                            <div style={{ fontSize: '0.8rem', color: '#cbd5e1', marginTop: '4px' }}>
                                유튜브 링크 추가 · MP3 업로드 자동 비트 추출 · 배속(0.75x~1.5x) 지원!
                            </div>
                        </div>
                    )}
                </div>

                {/* 하단 PC/터치 직타 패드 */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <button
                        type="button"
                        onClick={() => { evaluateRhythmPunch('LEFT'); if (onSimulatePunch) onSimulatePunch('JAB', 'LEFT'); }}
                        style={{ padding: '8px', borderRadius: '10px', border: '1.5px solid #38bdf8', background: 'rgba(2,132,199,0.28)', color: '#e0f2fe', fontSize: '0.82rem', fontWeight: '950', cursor: 'pointer' }}
                    >
                        🔵 왼손 펀치 판정 (A)
                    </button>
                    <button
                        type="button"
                        onClick={() => { evaluateRhythmPunch('RIGHT'); if (onSimulatePunch) onSimulatePunch('HOOK', 'RIGHT'); }}
                        style={{ padding: '8px', borderRadius: '10px', border: '1.5px solid #f87171', background: 'rgba(220,38,38,0.28)', color: '#fee2e2', fontSize: '0.82rem', fontWeight: '950', cursor: 'pointer' }}
                    >
                        🔴 오른손 펀치 판정 (L)
                    </button>
                </div>
            </div>
        </div>
    );
}
