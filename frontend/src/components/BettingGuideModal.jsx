import React, { useState } from 'react';
import { X, ChevronLeft, ChevronRight, BookOpen } from 'lucide-react';

const GUIDE_TABS = [
    {
        id: 'news',
        step: 'STEP 1',
        tabLabel: '📰 뉴스 보기',
        title: '뉴스 브리핑을 듣고 시장 흐름을 읽으세요!',
        subtitle: '실제 역사 속 경제 뉴스가 아나운서 음성과 함께 대형 화면에 펼쳐집니다.',
        points: [
            { icon: '🎙️', head: '아나운서 속보 & 종목명 비공개', desc: '뉴스 시작 시 종목 이름은 화면에 XX로 가려지고, 음성에서는 "삐-" 효과음으로 처리됩니다.' },
            { icon: '🐣', head: '쉬운 뉴스 전환 지원', desc: '경제 용어가 어렵다면 상단의 [쉬운 뉴스] 버튼을 눌러 초등학생도 이해할 수 있는 버전으로 바꿀 수 있어요.' },
            { icon: '📊', head: '관련주 & 1년(월별) 미니 그래프', desc: '우측 시세판의 관련주 흐름(꺾은선 1칸 = 1개월 주기)을 보고 상승·하락 힌트를 추리해 보세요.' }
        ],
        renderVisual: () => (
            <div style={{
                background: 'linear-gradient(150deg, #0b1120 0%, #1e293b 100%)',
                borderRadius: '18px',
                border: '2px solid #38bdf8',
                padding: '14px',
                color: '#ffffff',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                boxShadow: '0 12px 28px rgba(2, 6, 23, 0.45)'
            }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                    <span style={{ background: '#dc2626', padding: '3px 9px', borderRadius: '999px', fontSize: '0.7rem', fontWeight: '950' }}>
                        🔴 BREAKING NEWS
                    </span>
                    <span style={{ background: 'rgba(253, 224, 71, 0.2)', color: '#fde047', padding: '3px 8px', borderRadius: '8px', fontSize: '0.7rem', fontWeight: '900' }}>
                        🎙️ 아나운서 낭독 중
                    </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: '8px' }}>
                    <div style={{ background: '#ffffff', color: '#0f172a', borderRadius: '12px', padding: '10px' }}>
                        <div style={{ fontSize: '0.68rem', fontWeight: '900', color: '#2563eb', marginBottom: '4px' }}>📰 팩트경제일보</div>
                        <div style={{ fontSize: '0.84rem', fontWeight: '950', lineHeight: 1.35 }}>
                            글로벌 AI 열풍에{' '}
                            <span style={{ background: '#0f172a', color: '#fde047', padding: '0 5px', borderRadius: '4px', letterSpacing: '0.06em' }}>XX</span>
                            {' '}신제품 주문 폭주!
                        </div>
                        <div style={{ marginTop: '6px', fontSize: '0.7rem', color: '#475569', background: '#fefce8', padding: '5px 7px', borderRadius: '6px', borderLeft: '3px solid #f59e0b' }}>
                            🐣 쉬운 뉴스 버튼으로 쉽게 읽기 가능
                        </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <div style={{ background: '#020617', border: '1.5px solid #6366f1', borderRadius: '10px', padding: '8px', textAlign: 'center' }}>
                            <div style={{ fontSize: '0.66rem', color: '#fde047', fontWeight: '900' }}>🔒 비공개 대표 종목</div>
                            <div style={{ fontSize: '0.86rem', fontWeight: '950', color: '#fde047', marginTop: '3px' }}>XX(비공개)</div>
                        </div>
                        <div style={{ background: '#ffffff', color: '#0f172a', borderRadius: '10px', padding: '7px' }}>
                            <div style={{ fontSize: '0.64rem', fontWeight: '900', color: '#475569', marginBottom: '4px' }}>📊 관련주 1년(월별) 흐름</div>
                            <svg width="100%" height="26" viewBox="0 0 110 26">
                                <path d="M 4 20 L 20 17 L 36 19 L 52 12 L 68 14 L 84 8 L 104 5" fill="none" stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                                <circle cx="104" cy="5" r="3" fill="#ef4444" />
                            </svg>
                        </div>
                    </div>
                </div>
            </div>
        )
    },
    {
        id: 'bet',
        step: 'STEP 2',
        tabLabel: '💰 배팅·전략',
        title: '상승·하락 예측과 전략 카드로 승부하세요!',
        subtitle: '각 조의 보유 현금으로 직접 배팅하거나 QR 스캔으로 스마트폰에서 배팅합니다.',
        points: [
            { icon: '📈', head: '상승(UP) / 하락(DOWN) + 금액 선택', desc: '25% · 50% · 올인 버튼 또는 직접 입력으로 원하는 금액을 배팅합니다.' },
            { icon: '⚡', head: '1회용 전략 카드 (2배 · 보험 · 찌라시)', desc: '⚡2배(적중 수익 2배), 🛡️보험(실패 손실 50% 감면), 📰찌라시(현금 20%로 핵심 힌트 열람)를 활용할 수 있어요.' },
            { icon: '💸', head: '여의도 사채업자 긴급 대출', desc: '현금이 부족하면 사채를 빌려 역전할 수 있지만, 최종 정산 시 원금+이자 100%가 차감됩니다!' }
        ],
        renderVisual: () => (
            <div style={{
                background: 'linear-gradient(150deg, #eff6ff 0%, #f8fafc 100%)',
                borderRadius: '18px',
                border: '2px solid #60a5fa',
                padding: '14px',
                color: '#0f172a',
                display: 'flex',
                flexDirection: 'column',
                gap: '9px',
                boxShadow: '0 10px 24px rgba(37, 99, 235, 0.14)'
            }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: '950', color: '#1e3a8a' }}>💰 1조 배팅 보드</span>
                    <span style={{ fontSize: '0.74rem', fontWeight: '900', background: '#dbeafe', color: '#1d4ed8', padding: '2px 8px', borderRadius: '999px' }}>
                        💵 보유 100만원
                    </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div style={{ background: '#dc2626', color: '#ffffff', borderRadius: '10px', padding: '9px', textAlign: 'center', fontWeight: '950', fontSize: '0.88rem', boxShadow: '0 4px 10px rgba(220,38,38,0.3)' }}>
                        📈 오른다 (UP)
                    </div>
                    <div style={{ background: '#ffffff', color: '#1d4ed8', border: '1.5px solid #93c5fd', borderRadius: '10px', padding: '9px', textAlign: 'center', fontWeight: '950', fontSize: '0.88rem' }}>
                        📉 떨어진다 (DOWN)
                    </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                    <div style={{ background: '#ffedd5', border: '1.5px solid #ea580c', color: '#c2410c', borderRadius: '8px', padding: '6px', textAlign: 'center', fontSize: '0.72rem', fontWeight: '950' }}>
                        ⚡ 2배 찬스
                    </div>
                    <div style={{ background: '#e0f2fe', border: '1.5px solid #0284c7', color: '#0369a1', borderRadius: '8px', padding: '6px', textAlign: 'center', fontSize: '0.72rem', fontWeight: '950' }}>
                        🛡️ 절반 보험
                    </div>
                    <div style={{ background: '#ede9fe', border: '1.5px solid #7c3aed', color: '#6d28d9', borderRadius: '8px', padding: '6px', textAlign: 'center', fontSize: '0.72rem', fontWeight: '950' }}>
                        📰 비밀 찌라시
                    </div>
                </div>
                <div style={{ background: '#1e293b', color: '#fde047', borderRadius: '9px', padding: '7px 10px', fontSize: '0.72rem', fontWeight: '900', display: 'flex', justifyContent: 'space-between' }}>
                    <span>🕶️ 여의도 사채업자</span>
                    <span style={{ color: '#fca5a5' }}>대출 가능 (이자 100%)</span>
                </div>
            </div>
        )
    },
    {
        id: 'result',
        step: 'STEP 3',
        tabLabel: '📊 결과·정산',
        title: '숨겨진 종목 공개 & 실시간 순위 확대창!',
        subtitle: '결과 확인 버튼을 누르면 2단계 대형 팝업으로 극적인 정산이 펼쳐집니다.',
        points: [
            { icon: '🔓', head: '1단계: 종목 정체 & 실제 등락률 공개', desc: '3-2-1 카운트다운 후 숨겨져 있던 실제 종목명과 상승/하락 폭이 대형 팝업으로 공개됩니다.' },
            { icon: '💼', head: '2단계: 조별 정산 & 실시간 순위 확대창', desc: '결과 창을 클릭하면 각 조의 [배팅 전 금액 → 최종 금액]과 순위가 큰 화면으로 표시됩니다.' },
            { icon: '📉', head: '3단계: 상세 주가 차트 & 경제 해설', desc: '한 번 더 클릭하면 당시 실제 주가 그래프와 왜 올랐는지/떨어졌는지 상세 해설을 볼 수 있어요.' }
        ],
        renderVisual: () => (
            <div style={{
                background: 'linear-gradient(150deg, #0f172a 0%, #1e1b4b 100%)',
                borderRadius: '18px',
                border: '2px solid #facc15',
                padding: '14px',
                color: '#ffffff',
                display: 'flex',
                flexDirection: 'column',
                gap: '9px',
                boxShadow: '0 12px 28px rgba(15, 23, 42, 0.45)'
            }}>
                <div style={{ background: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)', borderRadius: '12px', padding: '10px', textAlign: 'center', border: '1.5px solid #fca5a5' }}>
                    <div style={{ fontSize: '0.7rem', color: '#fef08a', fontWeight: '900' }}>🔓 종목 공개: 엔비디아 (NVIDIA)</div>
                    <div style={{ fontSize: '1.35rem', fontWeight: '950', marginTop: '2px' }}>📈 상승! +22.4%</div>
                </div>
                <div style={{ textAlign: 'center', fontSize: '0.7rem', color: '#94a3b8', fontWeight: '900' }}>▼ 화면 클릭 시 확대 정산창</div>
                <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: '11px', padding: '8px 10px', border: '1.5px solid #facc15', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '1rem' }}>👑</span>
                        <span style={{ fontSize: '0.82rem', fontWeight: '950' }}>1조</span>
                        <span style={{ fontSize: '0.68rem', fontWeight: '950', background: '#86efac', color: '#052e16', padding: '2px 7px', borderRadius: '999px' }}>
                            🎯 +4만 4,800원
                        </span>
                    </div>
                    <div style={{ fontSize: '0.72rem', fontWeight: '900', color: '#fde047' }}>
                        100만원 → 104만 4,800원
                    </div>
                </div>
            </div>
        )
    },
    {
        id: 'win',
        step: 'STEP 4',
        tabLabel: '🏆 최종 우승',
        title: '최종 순자산이 가장 높은 조가 우승합니다!',
        subtitle: '실제 등락률 비례 정산과 소수파 역전 보너스로 끝까지 긴장감이 이어집니다.',
        points: [
            { icon: '⚖️', head: '정확한 등락률 비례 정산', desc: '배팅한 금액 × 실제 등락률(%)만큼 원 단위까지 정확하게 더해지거나 차감됩니다.' },
            { icon: '🔥', head: '소수파 역전 보너스 (+20%)', desc: '다수와 반대 방향에 걸어 적중하면 수익에 +20% 보너스가 추가됩니다!' },
            { icon: '👑', head: '최종 우승 기준', desc: '모든 라운드 종료 후 [보유 현금 − 사채 원리금] 순자산이 가장 높은 조가 최종 우승을 차지합니다.' }
        ],
        renderVisual: () => (
            <div style={{
                background: 'linear-gradient(150deg, #1e293b 0%, #0f172a 100%)',
                borderRadius: '18px',
                border: '2px solid #fbbf24',
                padding: '14px',
                color: '#ffffff',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                boxShadow: '0 12px 28px rgba(15, 23, 42, 0.45)'
            }}>
                <div style={{ textAlign: 'center', fontSize: '0.84rem', fontWeight: '950', color: '#fde047' }}>
                    🏆 최종 순자산 랭킹 리포트
                </div>
                {[
                    { medal: '👑', name: '2조', badge: '🔥소수파+20%', net: '148만 2,000원', top: true },
                    { medal: '🥈', name: '4조', badge: '🎯 적중률 80%', net: '124만 6,500원', top: false },
                    { medal: '🥉', name: '1조', badge: '💸 사채 차감', net: '96만 4,000원', top: false }
                ].map((r, i) => (
                    <div key={i} style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        padding: '7px 10px', borderRadius: '10px',
                        background: r.top ? 'rgba(250, 204, 21, 0.2)' : 'rgba(255,255,255,0.06)',
                        border: r.top ? '1.5px solid #facc15' : '1px solid rgba(255,255,255,0.1)'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span>{r.medal}</span>
                            <span style={{ fontSize: '0.82rem', fontWeight: '950' }}>{r.name}</span>
                            <span style={{ fontSize: '0.66rem', color: '#cbd5e1', background: 'rgba(255,255,255,0.12)', padding: '1px 6px', borderRadius: '999px' }}>{r.badge}</span>
                        </div>
                        <span style={{ fontSize: '0.82rem', fontWeight: '950', color: r.top ? '#fde047' : '#93c5fd' }}>{r.net}</span>
                    </div>
                ))}
            </div>
        )
    }
];

export default function BettingGuideModal({ open, onClose }) {
    const [activeIdx, setActiveIdx] = useState(0);

    if (!open) return null;

    const current = GUIDE_TABS[activeIdx] || GUIDE_TABS[0];
    const isLast = activeIdx === GUIDE_TABS.length - 1;

    return (
        <div
            onClick={onClose}
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(2, 6, 23, 0.82)',
                zIndex: 10000,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '18px',
                backdropFilter: 'blur(6px)'
            }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    width: '100%',
                    maxWidth: '860px',
                    maxHeight: '92vh',
                    overflowY: 'auto',
                    background: '#ffffff',
                    borderRadius: '26px',
                    border: '3px solid #1e293b',
                    boxShadow: '0 28px 70px rgba(0, 0, 0, 0.55)',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden'
                }}
            >
                {/* 상단 헤더 */}
                <div style={{
                    background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)',
                    color: '#ffffff',
                    padding: '16px 22px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            width: '34px', height: '34px', borderRadius: '10px',
                            background: 'rgba(250, 204, 21, 0.2)', color: '#fde047'
                        }}>
                            <BookOpen size={19} />
                        </span>
                        <div>
                            <div style={{ fontSize: '1.15rem', fontWeight: '950', letterSpacing: '-0.3px' }}>
                                📰 배팅온팩트 (Betting on Fact) 게임 가이드
                            </div>
                            <div style={{ fontSize: '0.78rem', color: '#bfdbfe', fontWeight: '700' }}>
                                메뉴별 진행 방법을 한눈에 확인하고 바로 시작해 보세요!
                            </div>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="가이드 닫기"
                        style={{
                            width: '34px', height: '34px', borderRadius: '10px',
                            border: '1px solid rgba(255,255,255,0.28)',
                            background: 'rgba(255,255,255,0.12)',
                            color: '#ffffff', cursor: 'pointer',
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
                        }}
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* 메뉴별 탭 바 */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                    gap: '6px',
                    padding: '10px 18px',
                    background: '#f1f5f9',
                    borderBottom: '1.5px solid #e2e8f0'
                }}>
                    {GUIDE_TABS.map((t, idx) => {
                        const active = idx === activeIdx;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => setActiveIdx(idx)}
                                style={{
                                    padding: '9px 8px',
                                    borderRadius: '12px',
                                    border: active ? '2px solid #2563eb' : '1.5px solid #cbd5e1',
                                    background: active ? '#2563eb' : '#ffffff',
                                    color: active ? '#ffffff' : '#334155',
                                    fontSize: '0.86rem',
                                    fontWeight: '900',
                                    cursor: 'pointer',
                                    boxShadow: active ? '0 4px 12px rgba(37, 99, 235, 0.28)' : 'none',
                                    transition: 'all 0.14s ease'
                                }}
                            >
                                {t.tabLabel}
                            </button>
                        );
                    })}
                </div>

                {/* 본문: 좌측 이미지(미리보기 일러스트) + 우측 간략 설명 */}
                <div style={{
                    padding: '22px 24px',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                    gap: '22px',
                    alignItems: 'center',
                    background: '#ffffff'
                }}>
                    {/* 좌측: 화면 미리보기 비주얼 */}
                    <div>
                        {current.renderVisual()}
                    </div>

                    {/* 우측: 단계별 핵심 설명 */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <div>
                            <span style={{
                                display: 'inline-block',
                                fontSize: '0.72rem',
                                fontWeight: '950',
                                color: '#2563eb',
                                background: '#eff6ff',
                                border: '1px solid #bfdbfe',
                                padding: '2px 9px',
                                borderRadius: '999px',
                                marginBottom: '6px'
                            }}>
                                {current.step}
                            </span>
                            <h3 style={{ margin: 0, fontSize: '1.22rem', fontWeight: '950', color: '#0f172a', lineHeight: 1.3 }}>
                                {current.title}
                            </h3>
                            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#64748b', fontWeight: '700' }}>
                                {current.subtitle}
                            </p>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                            {current.points.map((pt, i) => (
                                <div key={i} style={{
                                    display: 'flex',
                                    gap: '10px',
                                    alignItems: 'flex-start',
                                    background: '#f8fafc',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '12px',
                                    padding: '10px 12px'
                                }}>
                                    <span style={{ fontSize: '1.15rem', lineHeight: 1.2, flexShrink: 0 }}>{pt.icon}</span>
                                    <div>
                                        <div style={{ fontSize: '0.88rem', fontWeight: '950', color: '#0f172a' }}>{pt.head}</div>
                                        <div style={{ fontSize: '0.8rem', color: '#475569', fontWeight: '700', lineHeight: 1.45, marginTop: '2px', wordBreak: 'keep-all' }}>
                                            {pt.desc}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* 하단 네비게이션 */}
                <div style={{
                    padding: '14px 22px',
                    background: '#f8fafc',
                    borderTop: '1.5px solid #e2e8f0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    flexWrap: 'wrap'
                }}>
                    <button
                        type="button"
                        disabled={activeIdx === 0}
                        onClick={() => setActiveIdx(prev => Math.max(0, prev - 1))}
                        style={{
                            display: 'inline-flex', alignItems: 'center', gap: '4px',
                            padding: '9px 14px', borderRadius: '10px',
                            border: '1.5px solid #cbd5e1', background: '#ffffff',
                            color: activeIdx === 0 ? '#94a3b8' : '#334155',
                            fontWeight: '900', fontSize: '0.86rem',
                            cursor: activeIdx === 0 ? 'not-allowed' : 'pointer'
                        }}
                    >
                        <ChevronLeft size={16} /> 이전
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {GUIDE_TABS.map((t, i) => (
                            <span
                                key={t.id}
                                onClick={() => setActiveIdx(i)}
                                style={{
                                    width: i === activeIdx ? '22px' : '8px',
                                    height: '8px',
                                    borderRadius: '999px',
                                    background: i === activeIdx ? '#2563eb' : '#cbd5e1',
                                    cursor: 'pointer',
                                    transition: 'all 0.16s ease'
                                }}
                            />
                        ))}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {!isLast && (
                            <button
                                type="button"
                                onClick={() => setActiveIdx(prev => Math.min(GUIDE_TABS.length - 1, prev + 1))}
                                style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '4px',
                                    padding: '9px 16px', borderRadius: '10px',
                                    border: 'none', background: '#2563eb', color: '#ffffff',
                                    fontWeight: '900', fontSize: '0.86rem', cursor: 'pointer'
                                }}
                            >
                                다음 <ChevronRight size={16} />
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            style={{
                                padding: '9px 18px', borderRadius: '10px',
                                border: 'none',
                                background: isLast
                                    ? 'linear-gradient(135deg, #16a34a 0%, #059669 100%)'
                                    : '#0f172a',
                                color: '#ffffff',
                                fontWeight: '950', fontSize: '0.88rem', cursor: 'pointer',
                                boxShadow: isLast ? '0 6px 16px rgba(22, 163, 74, 0.35)' : 'none'
                            }}
                        >
                            {isLast ? '🚀 확인 완료 · 게임 시작하기' : '바로 시작하기'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
