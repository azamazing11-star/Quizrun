// Simple Web Audio API Synthesizer for Retro Game Sounds
let _audioCtx = null;
export const getAudioCtx = () => {
    if (!_audioCtx) {
        const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
        if (AudioCtxClass) {
            _audioCtx = new AudioCtxClass();
        }
    }
    if (_audioCtx && _audioCtx.state === 'suspended') {
        _audioCtx.resume().catch(() => {});
    }
    return _audioCtx;
};

// Automatically unlock AudioContext on any user gesture
if (typeof window !== 'undefined') {
    const unlock = () => {
        const ctx = getAudioCtx();
        if (ctx && ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
}

export const playSound = (type) => {
    const audioCtx = getAudioCtx();
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
    }
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    const now = audioCtx.currentTime;

    switch (type) {
        case 'submit':
            // "Pop" sound
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(400, now);
            oscillator.frequency.exponentialRampToValueAtTime(100, now + 0.1);
            gainNode.gain.setValueAtTime(0.5, now);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
            oscillator.start(now);
            oscillator.stop(now + 0.1);
            break;

        case 'step':
            // Fast retro tick sound for ladder movement
            oscillator.type = 'triangle';
            oscillator.frequency.setValueAtTime(600, now);
            oscillator.frequency.exponentialRampToValueAtTime(200, now + 0.04);
            gainNode.gain.setValueAtTime(0.2, now);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.04);
            oscillator.start(now);
            oscillator.stop(now + 0.04);
            break;

        case 'correct':
            // "Ding ding!" (ascending)
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(523.25, now); // C5
            oscillator.frequency.setValueAtTime(659.25, now + 0.1); // E5
            gainNode.gain.setValueAtTime(0, now);
            gainNode.gain.linearRampToValueAtTime(0.5, now + 0.05);
            gainNode.gain.linearRampToValueAtTime(0, now + 0.3);
            oscillator.start(now);
            oscillator.stop(now + 0.3);
            break;

        case 'wrong':
            // "Buzzer" (descending/dissonant)
            oscillator.type = 'sawtooth';
            oscillator.frequency.setValueAtTime(300, now);
            oscillator.frequency.exponentialRampToValueAtTime(100, now + 0.3);
            gainNode.gain.setValueAtTime(0.5, now);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
            oscillator.start(now);
            oscillator.stop(now + 0.3);
            break;

        case 'reveal':
            // "Ta-da" / magic chime (Host result reveal)
            oscillator.type = 'triangle';
            oscillator.frequency.setValueAtTime(440, now); // A4
            oscillator.frequency.setValueAtTime(554.37, now + 0.1); // C#5
            oscillator.frequency.setValueAtTime(659.25, now + 0.2); // E5
            gainNode.gain.setValueAtTime(0, now);
            gainNode.gain.linearRampToValueAtTime(0.3, now + 0.1);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
            oscillator.start(now);
            oscillator.stop(now + 0.5);
            break;

        case 'fanfare':
            // "Fanfare" (Triumphant celebratory fanfare)
            oscillator.disconnect();
            gainNode.disconnect();
            const fanfareNotes = [
                { f: 523.25, d: 0.12 }, // C5
                { f: 659.25, d: 0.12 }, // E5
                { f: 783.99, d: 0.12 }, // G5
                { f: 1046.50, d: 0.22 }, // C6
                { f: 783.99, d: 0.12 }, // G5
                { f: 1046.50, d: 0.55 }  // C6 grand finish
            ];
            let ft = now;
            fanfareNotes.forEach((note, idx) => {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.type = idx >= 3 ? 'triangle' : 'square';
                osc.frequency.setValueAtTime(note.f, ft);

                gain.gain.setValueAtTime(0.25, ft);
                gain.gain.exponentialRampToValueAtTime(0.001, ft + note.d);

                osc.start(ft);
                osc.stop(ft + note.d);
                ft += note.d + 0.03;
            });
            break;

        case 'beep':
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(880, now);
            gainNode.gain.setValueAtTime(0.3, now);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
            oscillator.start(now);
            oscillator.stop(now + 0.15);
            break;

        case 'shutter':
            oscillator.type = 'sawtooth';
            oscillator.frequency.setValueAtTime(1400, now);
            oscillator.frequency.exponentialRampToValueAtTime(300, now + 0.09);
            gainNode.gain.setValueAtTime(0.5, now);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.09);
            oscillator.start(now);
            oscillator.stop(now + 0.09);
            break;

        case 'attention_bell': {
            oscillator.disconnect();
            gainNode.disconnect();
            // Clear classroom desk bell: two bright metallic chimes
            [0, 0.28].forEach((offset) => {
                [1046.5, 2093.0, 3135.96].forEach((freq, idx) => {
                    const osc = audioCtx.createOscillator();
                    const g = audioCtx.createGain();
                    osc.connect(g);
                    g.connect(audioCtx.destination);
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(freq, now + offset);
                    g.gain.setValueAtTime(0.32 / (idx + 1), now + offset);
                    g.gain.exponentialRampToValueAtTime(0.0008, now + offset + 1.1);
                    osc.start(now + offset);
                    osc.stop(now + offset + 1.15);
                });
            });
            break;
        }

        case 'tick':
            oscillator.type = 'triangle';
            oscillator.frequency.setValueAtTime(920, now);
            gainNode.gain.setValueAtTime(0.22, now);
            gainNode.gain.exponentialRampToValueAtTime(0.005, now + 0.05);
            oscillator.start(now);
            oscillator.stop(now + 0.05);
            break;

        case 'drumroll': {
            oscillator.disconnect();
            gainNode.disconnect();
            // Rapid snare-like hits building up to a cymbal crash
            const hits = 16;
            for (let i = 0; i < hits; i++) {
                const t = now + i * 0.08;
                const osc = audioCtx.createOscillator();
                const g = audioCtx.createGain();
                osc.connect(g);
                g.connect(audioCtx.destination);
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(150 + (i % 2) * 35 + i * 3, t);
                osc.frequency.exponentialRampToValueAtTime(65, t + 0.06);
                const vol = 0.14 + (i / hits) * 0.24;
                g.gain.setValueAtTime(vol, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
                osc.start(t);
                osc.stop(t + 0.07);
            }
            // Final impact hit
            const endT = now + hits * 0.08 + 0.04;
            const bufferSize = Math.floor(audioCtx.sampleRate * 0.45);
            const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audioCtx.sampleRate * 0.14));
            }
            const noise = audioCtx.createBufferSource();
            noise.buffer = buffer;
            const nGain = audioCtx.createGain();
            nGain.gain.setValueAtTime(0.32, endT);
            nGain.gain.exponentialRampToValueAtTime(0.001, endT + 0.45);
            noise.connect(nGain);
            nGain.connect(audioCtx.destination);
            noise.start(endT);
            break;
        }

        case 'applause': {
            oscillator.disconnect();
            gainNode.disconnect();
            // Layered filtered noise claps simulating classroom applause
            for (let c = 0; c < 14; c++) {
                const t = now + c * 0.09 + Math.random() * 0.04;
                const len = Math.floor(audioCtx.sampleRate * 0.11);
                const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
                const ch = buf.getChannelData(0);
                for (let i = 0; i < len; i++) {
                    ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audioCtx.sampleRate * 0.03));
                }
                const src = audioCtx.createBufferSource();
                src.buffer = buf;
                const filter = audioCtx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.value = 1100 + Math.random() * 900;
                filter.Q.value = 1.2;
                const g = audioCtx.createGain();
                const env = Math.sin((c / 14) * Math.PI);
                g.gain.setValueAtTime(0.18 + env * 0.22, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
                src.connect(filter);
                filter.connect(g);
                g.connect(audioCtx.destination);
                src.start(t);
            }
            break;
        }

        default:
            oscillator.disconnect();
            gainNode.disconnect();
            break;
    }
};
