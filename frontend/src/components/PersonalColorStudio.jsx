import React, { useState, useEffect, useRef } from 'react';
import { playSound } from '../utils/audio';

// ==================== 퍼스널컬러 4계절 + 8세부톤 마스터 데이터 (셀럽·무드 포함) ====================
const SEASON_PROFILES = {
    spring_light: {
        id: 'spring_light',
        seasonKey4: 'spring',
        season: '봄 웜톤',
        subType: '스프링 라이트 (Spring Light)',
        emoji: '🌸',
        tagline: '화사하고 생기 넘치는 햇살 피부! 맑고 밝은 파스텔 웜톤이 얼굴을 확 살려줘요.',
        gradient: 'linear-gradient(135deg, #fef3c7 0%, #fbcfe8 50%, #fed7aa 100%)',
        accent: '#f59e0b',
        bestColors: [
            { name: '피치 코랄', hex: '#FF9E80' },
            { name: '버터 옐로우', hex: '#FFE082' },
            { name: '살구 핑크', hex: '#FFAB91' },
            { name: '민트 라임', hex: '#A5D6A7' },
            { name: '크림 아이보리', hex: '#FFF8E1' },
            { name: '라이트 카멜', hex: '#D7A86E' }
        ],
        worstColors: [
            { name: '칠흑 블랙', hex: '#111827' },
            { name: '딥 버건디', hex: '#581C37' },
            { name: '차콜 그레이', hex: '#374151' }
        ],
        metal: '라이트 골드 · 샴페인 골드',
        hairColor: '밀크 브라운 · 허니 골드 브라운 · 애프리콧 브라운',
        celebs: '아이유 · 수지 · 윤아 · 박보검 · 송중기',
        brands: '코스(COS) 파스텔 · 마르디 메크르디 · 폴로 랄프로렌 크림',
        keywords: ['화사함', '청량한 웜톤', '아이보리 베이스', '코랄 포인트']
    },
    spring_bright: {
        id: 'spring_bright',
        seasonKey4: 'spring',
        season: '봄 웜톤',
        subType: '스프링 브라이트 (Spring Bright)',
        emoji: '🌼',
        tagline: '또렷하고 발랄한 에너지! 채도가 높고 선명한 웜 컬러가 가장 돋보여요.',
        gradient: 'linear-gradient(135deg, #fde68a 0%, #fb923c 55%, #f472b6 100%)',
        accent: '#ea580c',
        bestColors: [
            { name: '선명한 코랄', hex: '#FF6F61' },
            { name: '선플라워 옐로', hex: '#FFCA28' },
            { name: '애플 그린', hex: '#66BB6A' },
            { name: '아쿠아 터콰이즈', hex: '#26C6DA' },
            { name: '웜 화이트', hex: '#FFFDF5' },
            { name: '오렌지 레드', hex: '#FF5722' }
        ],
        worstColors: [
            { name: '탁한 카키', hex: '#556B2F' },
            { name: '뮤트 라벤더', hex: '#9E95B2' },
            { name: '다크 브라운', hex: '#3E2723' }
        ],
        metal: '유광 옐로우 골드 · 로즈 골드',
        hairColor: '초코 브라운 · 오렌지 브라운 · 웜 블랙',
        celebs: '장원영 · 나연 · 유인나 · 차은우(웜 스타일) · 정해인',
        brands: '아미(AMI) · 키츠네 · 자라(ZARA) 비비드 라인',
        keywords: ['생기발랄', '고채도 포인트', '선명한 대비', '오렌지 레드']
    },
    summer_light: {
        id: 'summer_light',
        seasonKey4: 'summer',
        season: '여름 쿨톤',
        subType: '서머 라이트 (Summer Light)',
        emoji: '🌊',
        tagline: '맑고 청순한 투명 피부! 부드러운 파스텔 블루·라벤더 계열이 찰떡이에요.',
        gradient: 'linear-gradient(135deg, #e0f2fe 0%, #ddd6fe 55%, #fce7f3 100%)',
        accent: '#0284c7',
        bestColors: [
            { name: '베이비 스카이', hex: '#90CAF9' },
            { name: '라벤더 핑크', hex: '#CE93D8' },
            { name: '소프트 로즈', hex: '#F48FB1' },
            { name: '페일 민트', hex: '#80CBC4' },
            { name: '퓨어 화이트', hex: '#F8FAFC' },
            { name: '실버 그레이', hex: '#CBD5E1' }
        ],
        worstColors: [
            { name: '머스타드 옐로', hex: '#CA8A04' },
            { name: '오렌지 브라운', hex: '#C2410C' },
            { name: '올리브 카키', hex: '#65A30D' }
        ],
        metal: '화이트 골드 · 밝은 실버',
        hairColor: '애쉬 브라운 · 코코아 애쉬 · 내추럴 다크브라운',
        celebs: '손예진 · 태연 · 미연 · 이종석 · 임시완',
        brands: '르메르 라이트 · 빈폴 스카이 · 이미스(EMIS) 파스텔',
        keywords: ['청순·투명', '파스텔 쿨톤', '실버 액세서리', '화이트 셔츠']
    },
    summer_mute: {
        id: 'summer_mute',
        seasonKey4: 'summer',
        season: '여름 쿨톤',
        subType: '서머 뮤트 (Summer Mute)',
        emoji: '🪻',
        tagline: '차분하고 우아한 분위기 미인/미남! 회색빛이 살짝 감도는 소프트 쿨톤이 고급스러워요.',
        gradient: 'linear-gradient(135deg, #e2e8f0 0%, #c4b5fd 55%, #f5d0fe 100%)',
        accent: '#7c3aed',
        bestColors: [
            { name: '더스티 로즈', hex: '#D48C9E' },
            { name: '그레이시 블루', hex: '#78909C' },
            { name: '모브 라벤더', hex: '#9575CD' },
            { name: '세이지 민트', hex: '#80A89E' },
            { name: '쿨 베이지', hex: '#D7CCC8' },
            { name: '소프트 네이비', hex: '#3949AB' }
        ],
        worstColors: [
            { name: '형광 오렌지', hex: '#FF6D00' },
            { name: '네온 옐로우', hex: '#EEFF41' },
            { name: '비비드 레드', hex: '#D50000' }
        ],
        metal: '무광 실버 · 플래티넘 · 펄(진주)',
        hairColor: '애쉬 그레이 · 애쉬 베이지 · 소프트 블랙',
        celebs: '김태리 · 김고은 · 전지현 · 공유 · 박서준',
        brands: '아워레가시 · 마뗑킴 그레이 · 무신사 스탠다드 모노',
        keywords: ['우아함', '톤온톤 코디', '모브·그레이시', '미니멀 시크']
    },
    autumn_mute: {
        id: 'autumn_mute',
        seasonKey4: 'autumn',
        season: '가을 웜톤',
        subType: '어텀 뮤트 (Autumn Mute)',
        emoji: '🍂',
        tagline: '포근하고 지적인 클래식 무드! 차분한 베이지·카멜·올리브 계열이 세련되게 어울려요.',
        gradient: 'linear-gradient(135deg, #fef3c7 0%, #d6b892 55%, #a7f3d0 100%)',
        accent: '#b45309',
        bestColors: [
            { name: '오트밀 베이지', hex: '#D6C7B2' },
            { name: '소프트 카멜', hex: '#C68B59' },
            { name: '올리브 세이지', hex: '#8A9A5B' },
            { name: '테라코타 로즈', hex: '#C97A63' },
            { name: '머스타드 골드', hex: '#D4A34A' },
            { name: '모카 브라운', hex: '#7B5E4B' }
        ],
        worstColors: [
            { name: '핫핑크', hex: '#EC4899' },
            { name: '아이스 블루', hex: '#BAE6FD' },
            { name: '형광 라임', hex: '#A3E635' }
        ],
        metal: '무광 골드 · 브론즈 · 엔틱 골드',
        hairColor: '밀크티 브라운 · 카키 브라운 · 웜 모카',
        celebs: '신세경 · 정유미 · 이성경 · 류준열 · 최우식',
        brands: '버버리 클래식 · 에잇세컨즈 어스톤 · 포터리(Pottery)',
        keywords: ['올드머니 룩', '내추럴 어스톤', '트렌치·니트', '베이지 레이어드']
    },
    autumn_deep: {
        id: 'autumn_deep',
        seasonKey4: 'autumn',
        season: '가을 웜톤',
        subType: '어텀 딥 (Autumn Deep)',
        emoji: '🍁',
        tagline: '깊이 있고 카리스마 있는 성숙한 매력! 짙은 버건디·다크 카키·초콜릿 컬러가 압도적이에요.',
        gradient: 'linear-gradient(135deg, #92400e 0%, #7f1d1d 55%, #1e293b 100%)',
        accent: '#9a3412',
        bestColors: [
            { name: '에스프레소 브라운', hex: '#4E342E' },
            { name: '딥 카키', hex: '#4B5320' },
            { name: '브릭 레드', hex: '#A52A2A' },
            { name: '딥 머스타드', hex: '#B8860B' },
            { name: '포레스트 그린', hex: '#1B5E20' },
            { name: '다크 테라코타', hex: '#9E3B24' }
        ],
        worstColors: [
            { name: '페일 핑크', hex: '#FCE7F3' },
            { name: '연하늘색', hex: '#E0F2FE' },
            { name: '라벤더 파스텔', hex: '#EDE9FE' }
        ],
        metal: '딥 골드 · 빈티지 브라스',
        hairColor: '다크 초코 브라운 · 에스프레소 · 딥 레드브라운',
        celebs: '제니 · 화사 · 한소희(웜) · 하정우 · 김우빈',
        brands: '생로랑 딥톤 · 바버(Barbour) · 질스튜어트 브라운',
        keywords: ['고급 카리스마', '레더·스웨이드', '딥 어스톤', '가을 아우터']
    },
    winter_bright: {
        id: 'winter_bright',
        seasonKey4: 'winter',
        season: '겨울 쿨톤',
        subType: '윈터 브라이트 (Winter Bright)',
        emoji: '❄️',
        tagline: '도시적이고 또렷한 이목구비! 선명한 블랙·화이트·로얄블루·푸시아가 시선을 사로잡아요.',
        gradient: 'linear-gradient(135deg, #1e1b4b 0%, #1d4ed8 55%, #be185d 100%)',
        accent: '#2563eb',
        bestColors: [
            { name: '로얄 블루', hex: '#2563EB' },
            { name: '퓨어 블랙', hex: '#0F172A' },
            { name: '스노우 화이트', hex: '#FFFFFF' },
            { name: '체리 푸시아', hex: '#E11D48' },
            { name: '에메랄드 그린', hex: '#059669' },
            { name: '아이스 실버', hex: '#E2E8F0' }
        ],
        worstColors: [
            { name: '누드 베이지', hex: '#D6C7B2' },
            { name: '카멜 브라운', hex: '#B47B47' },
            { name: '머스타드', hex: '#CA8A04' }
        ],
        metal: '유광 실버 · 화이트 골드 · 크리스탈',
        hairColor: '블루 블랙 · 제트 블랙 · 쿨 다크브라운',
        celebs: '카리나 · 지수 · 현아 · 이동욱 · 차은우(쿨 스타일)',
        brands: '프라다 미니멀 · 시스템 옴므 · 렉토(RECTO)',
        keywords: ['모던 시크', '흑백 고대비', '비비드 포인트', '스트럭처드 핏']
    },
    winter_deep: {
        id: 'winter_deep',
        seasonKey4: 'winter',
        season: '겨울 쿨톤',
        subType: '윈터 딥 (Winter Deep)',
        emoji: '🌌',
        tagline: '강렬하고 세련된 아우라! 차콜·다크 네이비·딥 와인 컬러로 시크한 룩을 완성해 보세요.',
        gradient: 'linear-gradient(135deg, #0f172a 0%, #312e81 55%, #581c87 100%)',
        accent: '#4f46e5',
        bestColors: [
            { name: '미드나잇 네이비', hex: '#1E3A8A' },
            { name: '딥 와인 버건디', hex: '#6B1D3A' },
            { name: '다크 차콜', hex: '#1F2937' },
            { name: '딥 플럼', hex: '#4C1D95' },
            { name: '파인 그린', hex: '#064E3B' },
            { name: '크리스프 화이트', hex: '#F8FAFC' }
        ],
        worstColors: [
            { name: '피치 오렌지', hex: '#FDBA74' },
            { name: '파스텔 옐로', hex: '#FEF08A' },
            { name: '밝은 카멜', hex: '#D9A066' }
        ],
        metal: '실버 · 건메탈 · 블랙 오닉스',
        hairColor: '딥 블랙 · 다크 애쉬 · 블루 블랙',
        celebs: '김혜수 · 선미 · 서예지 · 이수혁 · 현빈',
        brands: '타임 옴므 · 띠어리(Theory) · 우영미 모노톤',
        keywords: ['시크 모던', '다크 모노톤', '테일러드 코트', '강렬한 대비']
    }
};

const SEASON_QUIZ_OPTIONS = [
    { key: 'spring', emoji: '🌸', label: '봄 웜톤', color: '#f59e0b', bg: '#fef3c7' },
    { key: 'summer', emoji: '🌊', label: '여름 쿨톤', color: '#0284c7', bg: '#e0f2fe' },
    { key: 'autumn', emoji: '🍁', label: '가을 웜톤', color: '#b45309', bg: '#ffedd5' },
    { key: 'winter', emoji: '❄️', label: '겨울 쿨톤', color: '#4f46e5', bg: '#e0e7ff' }
];

const BODY_TYPES = [
    { id: 'auto', label: '🤖 사진 자동 추정', desc: '사진 비율로 자동 분석' },
    { id: 'straight', label: '📐 스트레이트형', desc: '탄탄하고 입체적·어깨/골반 균형' },
    { id: 'wave', label: '🎀 웨이브형', desc: '상체가 슬림·허리선 강조 유리' },
    { id: 'natural', label: '🌿 내추럴형', desc: '골격감·오버핏/레이어드 찰떡' },
    { id: 'inverted', label: '🔺 역삼각형', desc: '어깨가 넓고 당당한 실루엣' },
    { id: 'round', label: '✨ 소프트·볼륨형', desc: '부드러운 곡선·세로 라인 추천' }
];

// 💄 TPO 상황별 코디 탭 메타
const TPO_TABS = [
    { id: 'daily', icon: '🎒', label: '캠퍼스·출근' },
    { id: 'date', icon: '💘', label: '소개팅·데이트' },
    { id: 'interview', icon: '💼', label: '면접·발표' },
    { id: 'wedding', icon: '💐', label: '결혼식 하객' }
];

// 👓 얼굴형별 안경테 & 헤어스타일 추천 데이터
const FACE_SHAPE_PROFILES = {
    oval: {
        id: 'oval',
        label: '계란형 (Oval)',
        emoji: '🥚',
        glasses: '대부분의 프레임 소화! 보스턴 라운드·하금테·슬림 메탈테 추천',
        hair: '가르마 펌 · 레이어드 C컬 · 사이드 뱅 등 어떤 기장도 조화로움'
    },
    round: {
        id: 'round',
        label: '둥근형 (Round)',
        emoji: '🌕',
        glasses: '시선을 분산시키는 스퀘어(사각) 뿔테 · 다각형(폴리곤) 메탈테 추천',
        hair: '정수리 볼륨 + 시스루 뱅 / 애즈펌으로 세로 길이를 살려주면 슬림!'
    },
    square: {
        id: 'square',
        label: '각진형 (Square)',
        emoji: '🔷',
        glasses: '부드러운 라운드(동그란) 테 · 오벌(타원형) 티타늄 프레임 추천',
        hair: '광대~턱선을 자연스럽게 감싸는 S컬 웨이브 · 내추럴 쉐도우 펌'
    },
    long: {
        id: 'long',
        label: '긴 얼굴형 (Long)',
        emoji: '📏',
        glasses: '상하 폭이 넓은 빅 라운드 · 보스턴 뿔테 · 웰링턴 프레임 추천',
        hair: '풀뱅/시스루 뱅 앞머리 + 옆볼륨을 살리는 중단발 레이어드 / 댄디 펌'
    },
    heart: {
        id: 'heart',
        label: '하트형 (Heart)',
        emoji: '💜',
        glasses: '하단이 부드러운 슬림 오벌 · 림리스(무테) · 투명 뿔테 추천',
        hair: '턱선 아래로 볼륨이 떨어지는 태슬컷·빌드펌 · 자연스러운 쉼표머리'
    }
};

// 💑 두 사람의 퍼스널컬러 궁합 & 시밀러룩 계산기
function computeCoupleChemistry(p1, p2) {
    if (!p1 || !p2) return null;
    const s1 = p1.seasonProfile.seasonKey4;
    const s2 = p2.seasonProfile.seasonKey4;
    const pairKey = [s1, s2].sort().join('_');

    const pairMap = {
        spring_spring: { score: 97, title: '🌸☀️ 햇살 가득 트윈 웜톤 듀오!', tip: '크림 아이보리 + 피치 코랄·버터 옐로우로 화사한 피크닉 시밀러룩을 맞춰보세요!' },
        summer_summer: { score: 96, title: '🌊💎 청량 투명 파스텔 듀오!', tip: '퓨어 화이트 + 베이비 블루·라벤더 톤온톤으로 청순하고 시원한 커플룩 완성!' },
        autumn_autumn: { score: 98, title: '🍁☕ 클래식 올드머니 감성 듀오!', tip: '오트밀 베이지 + 카멜·모카 브라운 트렌치/니트로 분위기 있는 가을 화보 룩!' },
        winter_winter: { score: 97, title: '❄️🖤 시크 모던 하이패션 듀오!', tip: '블랙 & 화이트 고대비 + 로얄블루·실버 포인트로 도시적인 런웨이 커플룩!' },
        autumn_spring: { score: 94, title: '🌸🍂 따뜻한 골든아워 웜톤 시너지!', tip: '아이보리·오트밀을 공통 베이스로 두고, 한 분은 코랄·한 분은 카멜 포인트로 조화롭게!' },
        summer_winter: { score: 95, title: '🌊❄️ 세련된 아이스 쿨톤 시너지!', tip: '화이트·실버 그레이를 공통 컬러로 맞추고, 라이트 블루와 네이비로 명도 대비를 주면 완벽!' },
        spring_summer: { score: 91, title: '🌸🌊 맑고 부드러운 파스텔 하모니!', tip: '밝은 화이트·아이보리·페일 민트처럼 명도가 높은 맑은 파스텔 톤으로 통일하면 찰떡!' },
        autumn_winter: { score: 92, title: '🍁❄️ 깊이감 있는 럭셔리 딥 듀오!', tip: '다크 네이비·딥 버건디·차콜처럼 무게감 있는 딥 컬러에 골드/실버 포인트로 고급스럽게!' },
        spring_winter: { score: 89, title: '🌼❄️ 선명한 고채도 화보 대비 듀오!', tip: '깨끗한 화이트를 중심으로 한 분은 웜 비비드, 한 분은 쿨 블랙&블루로 시선 집중 룩!' },
        autumn_summer: { score: 90, title: '🪻🍂 차분하고 우아한 소프트 뮤트 듀오!', tip: '그레이시 베이지·세이지 민트·더스티 로즈 같은 저채도 소프트 톤으로 감각적인 커플룩!' }
    };

    const meta = pairMap[pairKey] || pairMap.spring_summer;
    return {
        ...meta,
        palette: [
            p1.seasonProfile.bestColors[0],
            p1.seasonProfile.bestColors[4] || p1.seasonProfile.bestColors[1],
            p2.seasonProfile.bestColors[0],
            p2.seasonProfile.bestColors[4] || p2.seasonProfile.bestColors[1]
        ]
    };
}

function buildFashionRecommendation({ seasonProfile, heightCm, bodyType, genderStyle }) {
    const h = Number(heightCm) || 170;
    const isTall = (genderStyle === 'female' ? h >= 167 : h >= 178);
    const isPetite = (genderStyle === 'female' ? h <= 159 : h <= 169);

    const best1 = seasonProfile.bestColors[0];
    const best2 = seasonProfile.bestColors[1];
    const best3 = seasonProfile.bestColors[4] || seasonProfile.bestColors[2];

    const heightAdvice = isTall
        ? `키 ${h}cm의 시원한 비율을 살려 롱 코트, 와이드 슬랙스, 톤온톤 상하의 분리 스타일이 멋지게 어울립니다.`
        : isPetite
            ? `키 ${h}cm 비율을 극대화하려면 하이웨이스트 하의 + 크롭/허리선 강조 상의, 상하의 유사 컬러(세로 라인) 매치를 추천합니다.`
            : `키 ${h}cm의 황금 밸런스! 크롭 기장부터 세미 오버핏까지 다양한 실루엣을 폭넓게 소화할 수 있습니다.`;

    const bodyMap = {
        straight: {
            title: '깔끔한 직선 테일러드 & 정핏 스타일',
            top: `${best3.name} 브이넥 니트 또는 탄탄한 코튼 셔츠 (과한 프릴/오버핏보다 정핏 추천)`,
            outer: `${best1.name} 포인트 테일러드 블레이저 / 싱글 코트`,
            bottom: '일자(스트레이트) 슬랙스 또는 생지 데님 (발목 살짝 보이는 깔끔한 기장)',
            avoid: '너무 흐물거리는 시폰 소재, 목을 꽉 감싸는 답답한 하이넥'
        },
        wave: {
            title: '하이웨이스트 & 소프트 레이어드 스타일',
            top: `${best1.name} 크롭 가디건, 보트넥/스퀘어넥 블라우스 또는 부드러운 니트`,
            outer: `${best3.name} 숏 자켓, 트위드 자켓 또는 허리 벨트 코트`,
            bottom: '하이웨이스트 A라인 스커트 / 세미 부츠컷 팬츠 (시선을 위로 끌어올리기)',
            avoid: '어깨선이 너무 내려온 무거운 빅 오버핏, 골반에 걸치는 로우라이즈 팬츠'
        },
        natural: {
            title: '여유로운 세미 오버핏 & 내추럴 텍스처 스타일',
            top: `${best2.name} 린넨/코튼 루즈핏 셔츠, 굵은 짜임의 케이블 니트`,
            outer: `${best1.name} 트렌치코트, 워크 자켓 또는 넉넉한 핏의 카디건`,
            bottom: '와이드 슬랙스, 카고 팬츠, 롱 플리츠 스커트 (자연스럽게 떨어지는 핏)',
            avoid: '몸에 지나치게 딱 붙는 스키니 핏, 너무 얇고 반짝이는 소재'
        },
        inverted: {
            title: '어깨선 분산 & 하체 볼륨 밸런스 스타일',
            top: `${best3.name} 래글런(나그랑) 티셔츠, V넥 셔츠 (어깨 패드 없는 자연스러운 라인)`,
            outer: `${best2.name} 오픈 카라 자켓, 드롭 숄더 가디건`,
            bottom: '와이드 팬츠, 턱(Tuck) 디테일 슬랙스, 플레어 실루엣으로 하체 밸런스 강화',
            avoid: '어깨 패드가 강한 파워숄더, 가로 스트라이프 보트넥'
        },
        round: {
            title: '세로 라인 강조 & 샤프한 레이어드 스타일',
            top: `${best1.name} 오픈 V넥 셔츠 또는 세로 골지 니트 (목선 시원하게 열기)`,
            outer: `${best3.name} 세로로 길게 떨어지는 롱 가디건 / 싱글 브레스트 자켓`,
            bottom: '어두운 톤의 세미 와이드 슬랙스 + 앞코가 슬림한 로퍼/스니커즈',
            avoid: '허리 밴딩이 두껍게 뭉치는 하의, 목을 답답하게 가리는 터틀넥'
        }
    };

    const effectiveBody = bodyMap[bodyType] ? bodyType : 'straight';
    const b = bodyMap[effectiveBody];

    const lookDaily = genderStyle === 'female'
        ? `${best1.name} 니트/블라우스 + ${best3.name} 아우터 + 하이웨이스트 ${effectiveBody === 'natural' ? '와이드 팬츠' : '스트레이트 데님'} + ${seasonProfile.metal.split('·')[0].trim()} 주얼리`
        : `${best3.name} 세미오버 셔츠 + ${best1.name} 포인트 이너/가디건 + ${effectiveBody === 'wave' ? '테이퍼드 슬랙스' : '세미 와이드 슬랙스'} + 깔끔한 로퍼/스니커즈`;

    const lookFormal = genderStyle === 'female'
        ? `${best2.name} 포인트 원피스 또는 ${best3.name} 테일러드 셋업 + 미니 백 + ${seasonProfile.metal.split('·')[0].trim()} 이어링`
        : `${best3.name} 톤 싱글 블레이저 + ${best1.name} 타이/포켓치프 포인트 + 다크 톤 슬랙스 + 더비 슈즈`;

    const tpoLooks = {
        daily: {
            title: '🎒 캠퍼스 · 데일리 출근룩',
            outfit: lookDaily,
            tip: `${best3.name} 베이직 아이템에 ${best1.name} 가방/이너로 부담 없이 생기를 더하세요.`
        },
        date: {
            title: '💘 소개팅 · 설레는 데이트룩',
            outfit: genderStyle === 'female'
                ? `${best1.name} 소프트 니트/블라우스 + 하이웨이스트 ${effectiveBody === 'natural' ? '롱 스커트' : 'A라인 스커트'} + ${seasonProfile.metal.split('·')[0].trim()} 목걸이`
                : `${best1.name} 컬러감의 깔끔한 니트/가디건 + ${best3.name} 셔츠 레이어드 + 슬랙스 + 로퍼`,
            tip: `얼굴 바로 아래 상의에 베스트 컬러(${best1.name})를 배치하면 첫인상이 훨씬 화사해집니다!`
        },
        interview: {
            title: '💼 면접 · 중요 발표룩',
            outfit: genderStyle === 'female'
                ? `${best3.name} 깔끔한 이너 블라우스 + 톤다운 테일러드 자켓 + 정핏 슬랙스/H라인 스커트`
                : `${best3.name} 드레스 셔츠 + 다크 네이비/차콜 수트 + ${best2.name} 신뢰감 있는 포인트 타이`,
            tip: `신뢰감 있는 단정한 실루엣을 유지하되, 얼굴빛을 밝혀주는 ${best3.name} 톤 이너가 핵심!`
        },
        wedding: {
            title: '💐 결혼식 하객 · 격식룩',
            outfit: lookFormal,
            tip: `신부와 겹치는 올화이트는 피하고, ${best2.name}·${best1.name} 톤온톤 셋업이나 자켓으로 품격 있게!`
        }
    };

    return { heightAdvice, bodyStyleTitle: b.title, top: b.top, outer: b.outer, bottom: b.bottom, avoid: b.avoid, lookDaily, lookFormal, tpoLooks };
}

function rgbToLab(r, g, b) {
    let sr = r / 255, sg = g / 255, sb = b / 255;
    sr = sr > 0.04045 ? Math.pow((sr + 0.055) / 1.055, 2.4) : sr / 12.92;
    sg = sg > 0.04045 ? Math.pow((sg + 0.055) / 1.055, 2.4) : sg / 12.92;
    sb = sb > 0.04045 ? Math.pow((sb + 0.055) / 1.055, 2.4) : sb / 12.92;

    let x = (sr * 0.4124 + sg * 0.3576 + sb * 0.1805) / 0.95047;
    let y = (sr * 0.2126 + sg * 0.7152 + sb * 0.0722) / 1.00000;
    let z = (sr * 0.0193 + sg * 0.1192 + sb * 0.9505) / 1.08883;

    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : (7.787 * t) + 16 / 116);
    x = f(x); y = f(y); z = f(z);

    return { L: (116 * y) - 16, a: 500 * (x - y), b: 200 * (y - z) };
}

function rgbToHex(r, g, b) {
    const toHex = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// 추출된 RGB로부터 퍼스널컬러 진단 객체 생성
function classifyFromRgb({ avgR, avgG, avgB, darkRatio, userHeight, userBodyType, genderStyle, aspect, faceRatio, photoDataUrl, wbApplied, samplePoint }) {
    const lab = rgbToLab(avgR, avgG, avgB);
    const skinHex = rgbToHex(avgR, avgG, avgB);

    const warmIndex = Number((lab.b - lab.a * 0.45).toFixed(1));
    const isWarm = warmIndex >= 11.2;
    const isLight = lab.L >= 66;
    const isHighContrast = darkRatio >= 0.16;

    let seasonKey = 'spring_light';
    if (isWarm) {
        seasonKey = isLight
            ? (isHighContrast ? 'spring_bright' : 'spring_light')
            : (isHighContrast ? 'autumn_deep' : 'autumn_mute');
    } else {
        seasonKey = isLight
            ? (isHighContrast ? 'summer_light' : 'summer_mute')
            : (isHighContrast ? 'winter_bright' : 'winter_deep');
    }

    const seasonProfile = SEASON_PROFILES[seasonKey];

    let resolvedBodyType = userBodyType;
    if (!resolvedBodyType || resolvedBodyType === 'auto') {
        if (aspect >= 1.55) {
            resolvedBodyType = Number(userHeight) >= 174 ? 'natural' : 'straight';
        } else if (aspect <= 1.1) {
            resolvedBodyType = genderStyle === 'female' ? 'wave' : 'inverted';
        } else {
            resolvedBodyType = genderStyle === 'female' ? 'wave' : 'straight';
        }
    }

    // 👓 피부 영역 가로/세로 비율로 얼굴형 자동 추정
    let faceShapeKey = 'oval';
    if (typeof faceRatio === 'number' && !Number.isNaN(faceRatio)) {
        if (faceRatio >= 1.38) faceShapeKey = 'long';
        else if (faceRatio <= 0.96) faceShapeKey = 'round';
        else if (faceRatio <= 1.08) faceShapeKey = genderStyle === 'male' ? 'square' : 'heart';
        else faceShapeKey = 'oval';
    }
    const faceShape = FACE_SHAPE_PROFILES[faceShapeKey] || FACE_SHAPE_PROFILES.oval;

    const fashion = buildFashionRecommendation({ seasonProfile, heightCm: userHeight, bodyType: resolvedBodyType, genderStyle });
    const bodyMeta = BODY_TYPES.find(b => b.id === resolvedBodyType) || BODY_TYPES[1];

    return {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        photoDataUrl,
        skinHex,
        wbApplied: Boolean(wbApplied),
        samplePoint: samplePoint || null, // { xPct, yPct }
        metrics: {
            toneType: isWarm ? '웜톤 (Warm)' : '쿨톤 (Cool)',
            warmScore: Math.max(10, Math.min(95, Math.round(50 + (warmIndex - 11.2) * 4.5))),
            brightness: Math.max(20, Math.min(96, Math.round(lab.L * 1.1))),
            contrast: isHighContrast ? '높음 (또렷함)' : '부드러움 (소프트)'
        },
        seasonKey,
        seasonProfile,
        faceShape,
        heightCm: Number(userHeight) || 170,
        genderStyle,
        bodyType: resolvedBodyType,
        bodyLabel: bodyMeta.label,
        fashion,
        timestamp: Date.now()
    };
}

// 이미지 분석 (자동 화이트밸런스 보정 + 스포이드 특정 좌표 샘플링 지원)
function analyzePortraitImage(fileOrDataUrl, userHeight, userBodyType, genderStyle, options = {}) {
    const { autoWhiteBalance = true, samplePoint = null } = options;
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            try {
                const maxW = 180;
                const scale = Math.min(1, maxW / img.width);
                const w = Math.max(40, Math.round(img.width * scale));
                const h = Math.max(40, Math.round(img.height * scale));

                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, w, h);

                const rawData = ctx.getImageData(0, 0, w, h).data;

                // 실내 노란 조명 자동 화이트밸런스 보정 (Gray-World 기반 완화 보정)
                let gainR = 1, gainG = 1, gainB = 1;
                if (autoWhiteBalance) {
                    let sumR = 0, sumG = 0, sumB = 0, cnt = 0;
                    for (let i = 0; i < rawData.length; i += 16) {
                        const r = rawData[i], g = rawData[i + 1], b = rawData[i + 2];
                        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
                        if (lum > 35 && lum < 235) {
                            sumR += r; sumG += g; sumB += b; cnt++;
                        }
                    }
                    if (cnt > 20) {
                        const mR = sumR / cnt, mG = sumG / cnt, mB = sumB / cnt;
                        const gray = (mR + mG + mB) / 3;
                        // 과보정 방지를 위해 55% 강도로 부드럽게 보정
                        gainR = 1 + ((gray / Math.max(1, mR)) - 1) * 0.55;
                        gainG = 1 + ((gray / Math.max(1, mG)) - 1) * 0.55;
                        gainB = 1 + ((gray / Math.max(1, mB)) - 1) * 0.55;
                    }
                }

                const clamp = (v) => Math.max(0, Math.min(255, v));

                // 대비감(어두운 픽셀 비율) 측정
                let darkCount = 0, totalCenter = 0;
                const xStart = Math.floor(w * 0.2), xEnd = Math.floor(w * 0.8);
                const yStart = Math.floor(h * 0.1), yEnd = Math.floor(h * 0.65);

                let rSum = 0, gSum = 0, bSum = 0, skinCount = 0;
                let minSkinX = w, maxSkinX = 0, minSkinY = h, maxSkinY = 0;

                for (let y = yStart; y < yEnd; y++) {
                    for (let x = xStart; x < xEnd; x++) {
                        const idx = (y * w + x) * 4;
                        const r = clamp(rawData[idx] * gainR);
                        const g = clamp(rawData[idx + 1] * gainG);
                        const b = clamp(rawData[idx + 2] * gainB);
                        totalCenter++;
                        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
                        if (lum < 58) darkCount++;

                        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
                        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
                        if (cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173 && lum > 55 && lum < 240) {
                            if (x < minSkinX) minSkinX = x;
                            if (x > maxSkinX) maxSkinX = x;
                            if (y < minSkinY) minSkinY = y;
                            if (y > maxSkinY) maxSkinY = y;
                            if (!samplePoint) {
                                rSum += r; gSum += g; bSum += b; skinCount++;
                            }
                        }
                    }
                }

                const skinW = Math.max(1, maxSkinX - minSkinX);
                const skinH = Math.max(1, maxSkinY - minSkinY);
                const faceRatio = (maxSkinX > minSkinX && maxSkinY > minSkinY) ? Number((skinH / skinW).toFixed(2)) : 1.18;

                let avgR = 212, avgG = 175, avgB = 152;
                if (samplePoint) {
                    // 사용자가 직접 터치한 볼/목 좌표 7x7 영역 평균 샘플링
                    const cx = Math.max(3, Math.min(w - 4, Math.round(samplePoint.xPct * w)));
                    const cy = Math.max(3, Math.min(h - 4, Math.round(samplePoint.yPct * h)));
                    let sr = 0, sg = 0, sb = 0, sc = 0;
                    for (let dy = -3; dy <= 3; dy++) {
                        for (let dx = -3; dx <= 3; dx++) {
                            const idx = ((cy + dy) * w + (cx + dx)) * 4;
                            sr += clamp(rawData[idx] * gainR);
                            sg += clamp(rawData[idx + 1] * gainG);
                            sb += clamp(rawData[idx + 2] * gainB);
                            sc++;
                        }
                    }
                    if (sc > 0) { avgR = sr / sc; avgG = sg / sc; avgB = sb / sc; }
                } else if (skinCount >= 25) {
                    avgR = rSum / skinCount; avgG = gSum / skinCount; avgB = bSum / skinCount;
                } else {
                    let tr = 0, tg = 0, tb = 0, tc = 0;
                    for (let y = Math.floor(h * 0.25); y < Math.floor(h * 0.55); y++) {
                        for (let x = Math.floor(w * 0.35); x < Math.floor(w * 0.65); x++) {
                            const idx = (y * w + x) * 4;
                            tr += clamp(rawData[idx] * gainR);
                            tg += clamp(rawData[idx + 1] * gainG);
                            tb += clamp(rawData[idx + 2] * gainB);
                            tc++;
                        }
                    }
                    if (tc > 0) { avgR = tr / tc; avgG = tg / tc; avgB = tb / tc; }
                }

                const thumbCanvas = document.createElement('canvas');
                const thumbScale = Math.min(1, 380 / Math.max(img.width, img.height));
                thumbCanvas.width = Math.max(120, Math.round(img.width * thumbScale));
                thumbCanvas.height = Math.max(120, Math.round(img.height * thumbScale));
                const tCtx = thumbCanvas.getContext('2d');
                tCtx.drawImage(img, 0, 0, thumbCanvas.width, thumbCanvas.height);
                const photoDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.75);

                resolve(classifyFromRgb({
                    avgR, avgG, avgB,
                    darkRatio: totalCenter > 0 ? darkCount / totalCenter : 0.15,
                    userHeight, userBodyType, genderStyle,
                    aspect: h / Math.max(1, w),
                    faceRatio,
                    photoDataUrl,
                    wbApplied: autoWhiteBalance,
                    samplePoint
                }));
            } catch (err) {
                reject(err);
            }
        };
        img.onerror = () => reject(new Error('이미지를 불러올 수 없습니다.'));
        img.src = fileOrDataUrl;
    });
}

// ==================== 인스타 스토리용 AI 룩북 결과 카드 PNG 생성 및 저장 ====================
function downloadLookbookCardPng(result) {
    if (!result || !result.seasonProfile) return;
    const sp = result.seasonProfile;
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 1140;
    const ctx = canvas.getContext('2d');

    // 배경 그라데이션
    const bgGrad = ctx.createLinearGradient(0, 0, 720, 1140);
    bgGrad.addColorStop(0, '#0f172a');
    bgGrad.addColorStop(0.55, '#1e1b4b');
    bgGrad.addColorStop(1, '#31102f');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 720, 1140);

    // 상단 타이틀
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('QUIZRUN AI PERSONAL COLOR & FASHION CARD', 360, 56);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px sans-serif';
    ctx.fillText(`${sp.emoji} ${sp.subType}`, 360, 110);

    ctx.fillStyle = '#fbcfe8';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`${result.nickname} 님 · ${result.heightCm}cm · ${result.bodyLabel}`, 360, 152);

    const finishDraw = (portraitImg) => {
        // 드레이핑 컬러 박스 + 원형/라운드 사진
        ctx.fillStyle = sp.bestColors[0].hex;
        ctx.beginPath();
        ctx.roundRect(140, 180, 440, 340, 28);
        ctx.fill();

        if (portraitImg) {
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(164, 200, 392, 300, 22);
            ctx.clip();
            const ratio = Math.max(392 / portraitImg.width, 300 / portraitImg.height);
            const dw = portraitImg.width * ratio;
            const dh = portraitImg.height * ratio;
            ctx.drawImage(portraitImg, 164 + (392 - dw) / 2, 200 + (300 - dh) / 2, dw, dh);
            ctx.restore();
        }

        // 베스트 컬러 6색 팔레트
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 22px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('✅ MY BEST COLOR PALETTE', 48, 566);

        sp.bestColors.forEach((c, i) => {
            const bx = 48 + i * 106;
            ctx.fillStyle = c.hex;
            ctx.beginPath();
            ctx.roundRect(bx, 584, 94, 72, 14);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.45)';
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.fillStyle = '#e2e8f0';
            ctx.font = 'bold 14px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(c.name.slice(0, 6), bx + 47, 678);
        });

        // 같은 톤 셀럽 & 추천 스타일 박스
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.beginPath();
        ctx.roundRect(44, 706, 632, 370, 22);
        ctx.fill();

        ctx.textAlign = 'left';
        const drawLine = (label, text, y, color = '#ffffff') => {
            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 20px sans-serif';
            ctx.fillText(label, 70, y);
            ctx.fillStyle = color;
            ctx.font = 'bold 19px sans-serif';
            ctx.fillText(text.length > 34 ? text.slice(0, 34) + '…' : text, 70, y + 28);
        };

        drawLine('✨ 같은 톤 대표 셀럽', sp.celebs || '', 750, '#fbcfe8');
        drawLine('👕 추천 상의 / 아우터', `${result.fashion.top}`, 824);
        drawLine('👖 추천 하의 / 핏', `${result.fashion.bottom}`, 898);
        drawLine('🌟 데일리 추천 룩', `${result.fashion.lookDaily}`, 972, '#86efac');

        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 17px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`피부톤 ${result.metrics.toneType} · 명도 ${result.metrics.brightness}점 · 메탈: ${sp.metal}`, 360, 1110);

        const link = document.createElement('a');
        link.download = `personal-color-${result.nickname || 'card'}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => finishDraw(img);
    img.onerror = () => finishDraw(null);
    img.src = result.photoDataUrl;
}

export default function PersonalColorStudio({
    socket = null,
    pin = '',
    isHost = false,
    nickname = '참가자'
}) {
    const [heightCm, setHeightCm] = useState(170);
    const [genderStyle, setGenderStyle] = useState('female');
    const [bodyType, setBodyType] = useState('auto');
    const [autoWhiteBalance, setAutoWhiteBalance] = useState(true);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [errorMsg, setErrorMsg] = useState(null);

    const [resultsList, setResultsList] = useState([]);
    const [activeResult, setActiveResult] = useState(null);

    // 🎨 가상 드레이핑: 단일 vs 2분할 Before/After 비교
    const [compareMode, setCompareMode] = useState(false);
    const [drapeBestColor, setDrapeBestColor] = useState(null);
    const [drapeWorstColor, setDrapeWorstColor] = useState(null);
    // 💄 TPO 상황별 코디 탭 ('daily' | 'date' | 'interview' | 'wedding')
    const [activeTpo, setActiveTpo] = useState('daily');
    // 💑 커플 궁합 & 📊 모임 분포 차트 오버레이 모드 ('none' | 'couple' | 'stats')
    const [hostSpecialPanel, setHostSpecialPanel] = useState('none');
    const [couplePickIds, setCouplePickIds] = useState([null, null]);

    // 🗳️ 단체 "퍼스널컬러 맞히기!" 퀴즈 투표 상태
    const [quizState, setQuizState] = useState({
        phase: 'off', // 'off' | 'voting' | 'revealed'
        targetId: null,
        targetNickname: '',
        targetPhoto: '',
        answerSeasonKey4: null,
        votes: {} // { [voterNickname]: 'spring' | 'summer' | 'autumn' | 'winter' }
    });
    const [myQuizVote, setMyQuizVote] = useState(null);

    const cameraInputRef = useRef(null);
    const galleryInputRef = useRef(null);

    // 소켓 실시간 수신
    useEffect(() => {
        if (!socket) return;
        const handleRoomMessage = (msg) => {
            const { event, payload } = msg || {};
            if (event === 'personal_color:result' && payload) {
                setResultsList(prev => {
                    const filtered = prev.filter(r => r.id !== payload.id);
                    return [payload, ...filtered].slice(0, 18);
                });
                if (isHost) {
                    setActiveResult(payload);
                    setDrapeBestColor(payload.seasonProfile?.bestColors?.[0]?.hex || '#FF9E80');
                    setDrapeWorstColor(payload.seasonProfile?.worstColors?.[0]?.hex || '#111827');
                }
                try { playSound('correct'); } catch (e) {}
            } else if (event === 'personal_color:quiz_state' && payload && !isHost) {
                setQuizState(prev => ({
                    ...prev,
                    ...payload,
                    votes: payload.votes || prev.votes
                }));
                if (payload.phase === 'voting') setMyQuizVote(null);
            } else if (event === 'personal_color:quiz_vote' && payload && isHost) {
                const { voter, choice } = payload;
                if (!voter || !choice) return;
                setQuizState(prev => {
                    if (prev.phase !== 'voting') return prev;
                    return { ...prev, votes: { ...prev.votes, [voter]: choice } };
                });
            }
        };
        socket.on('room:message', handleRoomMessage);
        return () => socket.off('room:message', handleRoomMessage);
    }, [socket, isHost]);

    // 사진 업로드/촬영 시 분석 & 브로드캐스트
    const runAnalysisAndBroadcast = async (dataUrl, samplePoint = null) => {
        setErrorMsg(null);
        setIsAnalyzing(true);
        try {
            const analyzed = await analyzePortraitImage(dataUrl, heightCm, bodyType, genderStyle, {
                autoWhiteBalance,
                samplePoint
            });
            const fullPayload = {
                ...analyzed,
                nickname: nickname || (isHost ? '호스트' : '참가자')
            };
            setActiveResult(fullPayload);
            setDrapeBestColor(fullPayload.seasonProfile.bestColors[0].hex);
            setDrapeWorstColor(fullPayload.seasonProfile.worstColors[0].hex);
            setResultsList(prev => [fullPayload, ...prev.filter(r => r.id !== fullPayload.id)].slice(0, 18));
            try { playSound('correct'); } catch (err) {}

            if (socket && pin) {
                socket.emit('room:message', {
                    pin: String(pin).trim(),
                    event: 'personal_color:result',
                    payload: fullPayload
                });
            }
        } catch (err) {
            setErrorMsg('사진 분석 중 오류가 발생했습니다. 얼굴이 잘 보이는 사진으로 다시 시도해 주세요.');
        } finally {
            setIsAnalyzing(false);
        }
    };

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            runAnalysisAndBroadcast(ev.target.result, null);
            if (e.target) e.target.value = '';
        };
        reader.readAsDataURL(file);
    };

    // 🎯 피부 부위 직접 터치 스포이드 핸들러 (사진 클릭 시 그 픽셀로 즉시 재진단!)
    const handleImageEyedropperClick = (e, targetResult) => {
        if (!targetResult?.photoDataUrl) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const xPct = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / Math.max(1, rect.width)));
        const yPct = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / Math.max(1, rect.height)));
        runAnalysisAndBroadcast(targetResult.photoDataUrl, { xPct, yPct });
    };

    // 🗳️ 호스트: 단체 퍼스널컬러 맞히기 퀴즈 시작 / 정답 공개 / 종료
    const startGuessQuiz = () => {
        if (!activeResult) return;
        const payload = {
            phase: 'voting',
            targetId: activeResult.id,
            targetNickname: activeResult.nickname,
            targetPhoto: activeResult.photoDataUrl,
            answerSeasonKey4: activeResult.seasonProfile.seasonKey4,
            votes: {}
        };
        setQuizState(payload);
        if (socket && pin) {
            socket.emit('room:message', { pin: String(pin).trim(), event: 'personal_color:quiz_state', payload });
        }
        try { playSound('step'); } catch (e) {}
    };

    const revealGuessQuiz = () => {
        setQuizState(prev => {
            const next = { ...prev, phase: 'revealed' };
            if (socket && pin) {
                socket.emit('room:message', { pin: String(pin).trim(), event: 'personal_color:quiz_state', payload: next });
            }
            return next;
        });
        try { playSound('correct'); } catch (e) {}
    };

    const closeGuessQuiz = () => {
        const next = { phase: 'off', targetId: null, targetNickname: '', targetPhoto: '', answerSeasonKey4: null, votes: {} };
        setQuizState(next);
        if (socket && pin) {
            socket.emit('room:message', { pin: String(pin).trim(), event: 'personal_color:quiz_state', payload: next });
        }
    };

    const submitParticipantVote = (seasonKey4) => {
        if (quizState.phase !== 'voting') return;
        setMyQuizVote(seasonKey4);
        if (socket && pin) {
            socket.emit('room:message', {
                pin: String(pin).trim(),
                event: 'personal_color:quiz_vote',
                payload: { voter: nickname || '참가자', choice: seasonKey4 }
            });
        }
        try { playSound('step'); } catch (e) {}
    };

    // ==================== 1. 호스트(메인 PC) 대형 스튜디오 ====================
    if (isHost) {
        const res = activeResult;
        const sp = res?.seasonProfile;
        const bestHex = drapeBestColor || sp?.bestColors?.[0]?.hex || '#FF9E80';
        const worstHex = drapeWorstColor || sp?.worstColors?.[0]?.hex || '#111827';
        const isQuizVoting = quizState.phase === 'voting';

        // 퀴즈 투표 집계
        const voteCounts = { spring: 0, summer: 0, autumn: 0, winter: 0 };
        const voteEntries = Object.entries(quizState.votes || {});
        voteEntries.forEach(([, c]) => { if (voteCounts[c] !== undefined) voteCounts[c]++; });
        const quizWinners = voteEntries.filter(([, c]) => c === quizState.answerSeasonKey4).map(([name]) => name);

        return (
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '10px', userSelect: 'none' }}>
                {/* 상단 헤더 & 툴바 */}
                <div style={{
                    background: 'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 50%, #9d174d 100%)',
                    borderRadius: '18px',
                    padding: '11px 16px',
                    color: '#ffffff',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '8px'
                }}>
                    <div>
                        <div style={{ fontSize: '1.12rem', fontWeight: '950' }}>
                            🎨 AI 퍼스널컬러 & 체형 맞춤 패션 스튜디오
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#fbcfe8', fontWeight: '700' }}>
                            QR 사진 전송 · 2분할 드레이핑 비교 · 조명 보정 & 피부 스포이드 · 단체 맞히기 퀴즈
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <label style={{
                            display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer',
                            padding: '6px 10px', borderRadius: '9px', background: 'rgba(255,255,255,0.14)',
                            fontSize: '0.76rem', fontWeight: '900'
                        }}>
                            <input type="checkbox" checked={autoWhiteBalance} onChange={(e) => setAutoWhiteBalance(e.target.checked)} />
                            💡 실내조명 자동보정
                        </label>
                        {res && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setCompareMode(v => !v)}
                                    style={{
                                        padding: '7px 11px', borderRadius: '9px',
                                        border: compareMode ? '2px solid #fde047' : '1px solid rgba(255,255,255,0.35)',
                                        background: compareMode ? 'rgba(250,204,21,0.28)' : 'rgba(255,255,255,0.14)',
                                        color: '#ffffff', fontSize: '0.78rem', fontWeight: '950', cursor: 'pointer'
                                    }}
                                >
                                    {compareMode ? '🎭 2분할 비교 ON' : '🎭 Best vs Worst 비교'}
                                </button>
                                <button
                                    type="button"
                                    onClick={quizState.phase === 'off' ? startGuessQuiz : closeGuessQuiz}
                                    style={{
                                        padding: '7px 11px', borderRadius: '9px', border: 'none',
                                        background: quizState.phase === 'off' ? 'linear-gradient(135deg, #f59e0b, #ea580c)' : '#475569',
                                        color: '#ffffff', fontSize: '0.78rem', fontWeight: '950', cursor: 'pointer'
                                    }}
                                >
                                    {quizState.phase === 'off' ? '🗳️ 맞히기 퀴즈' : '✖ 퀴즈 닫기'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setHostSpecialPanel(p => p === 'couple' ? 'none' : 'couple')}
                                    style={{
                                        padding: '7px 10px', borderRadius: '9px',
                                        border: hostSpecialPanel === 'couple' ? '2px solid #f472b6' : '1px solid rgba(255,255,255,0.3)',
                                        background: hostSpecialPanel === 'couple' ? 'rgba(236,72,153,0.32)' : 'rgba(255,255,255,0.14)',
                                        color: '#ffffff', fontSize: '0.76rem', fontWeight: '950', cursor: 'pointer'
                                    }}
                                >
                                    💑 커플·친구 궁합
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setHostSpecialPanel(p => p === 'stats' ? 'none' : 'stats')}
                                    style={{
                                        padding: '7px 10px', borderRadius: '9px',
                                        border: hostSpecialPanel === 'stats' ? '2px solid #38bdf8' : '1px solid rgba(255,255,255,0.3)',
                                        background: hostSpecialPanel === 'stats' ? 'rgba(14,165,233,0.32)' : 'rgba(255,255,255,0.14)',
                                        color: '#ffffff', fontSize: '0.76rem', fontWeight: '950', cursor: 'pointer'
                                    }}
                                >
                                    📊 모임 분포 차트
                                </button>
                                <button
                                    type="button"
                                    onClick={() => downloadLookbookCardPng(res)}
                                    style={{
                                        padding: '7px 11px', borderRadius: '9px', border: '1px solid #86efac',
                                        background: 'rgba(16,185,129,0.28)', color: '#ecfdf5',
                                        fontSize: '0.78rem', fontWeight: '950', cursor: 'pointer'
                                    }}
                                >
                                    💾 결과 카드 PNG
                                </button>
                            </>
                        )}
                        <input ref={galleryInputRef} type="file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} />
                        <button
                            type="button"
                            onClick={() => galleryInputRef.current?.click()}
                            style={{
                                padding: '7px 11px', borderRadius: '9px', border: '1.5px solid #f9a8d4',
                                background: 'rgba(255,255,255,0.16)', color: '#ffffff',
                                fontSize: '0.78rem', fontWeight: '900', cursor: 'pointer'
                            }}
                        >
                            🖼️ PC 사진 테스트
                        </button>
                    </div>
                </div>

                {/* 💑 커플·친구 퍼스널컬러 궁합 & 시밀러룩 패널 */}
                {hostSpecialPanel === 'couple' && (() => {
                    const p1 = resultsList.find(r => r.id === couplePickIds[0]) || resultsList[0] || null;
                    const p2 = resultsList.find(r => r.id === couplePickIds[1]) || resultsList[1] || resultsList[0] || null;
                    const chem = (p1 && p2) ? computeCoupleChemistry(p1, p2) : null;
                    return (
                        <div style={{
                            background: 'linear-gradient(135deg, #500724 0%, #1e1b4b 100%)',
                            borderRadius: '18px', border: '2.5px solid #f472b6', padding: '14px 18px', color: '#ffffff',
                            display: 'flex', flexDirection: 'column', gap: '10px'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                <div style={{ fontSize: '1.05rem', fontWeight: '950', color: '#fbcfe8' }}>
                                    💑 커플 · 친구 퍼스널컬러 궁합 & 시밀러룩 추천
                                </div>
                                <button type="button" onClick={() => setHostSpecialPanel('none')} style={{ padding: '4px 10px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.3)', background: 'transparent', color: '#fff', fontSize: '0.78rem', fontWeight: '900', cursor: 'pointer' }}>
                                    닫기 ✖
                                </button>
                            </div>
                            {resultsList.length < 1 ? (
                                <div style={{ fontSize: '0.88rem', color: '#cbd5e1', textAlign: 'center', padding: '14px 0' }}>
                                    참가자 사진이 2명 이상 올라오면 두 사람을 골라 궁합과 시밀러룩을 볼 수 있어요!
                                </div>
                            ) : (
                                <>
                                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', fontSize: '0.76rem' }}>
                                        <span style={{ color: '#fde047', fontWeight: '900' }}>👥 2명 선택:</span>
                                        {resultsList.map(item => {
                                            const isP1 = p1?.id === item.id;
                                            const isP2 = p2?.id === item.id && p1?.id !== p2?.id;
                                            return (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    onClick={() => setCouplePickIds(prev => [prev[1] || p1?.id || item.id, item.id])}
                                                    style={{
                                                        padding: '4px 10px', borderRadius: '999px',
                                                        border: (isP1 || isP2) ? '2px solid #fde047' : '1px solid rgba(255,255,255,0.25)',
                                                        background: (isP1 || isP2) ? 'rgba(236,72,153,0.4)' : 'rgba(255,255,255,0.1)',
                                                        color: '#ffffff', fontWeight: '900', cursor: 'pointer'
                                                    }}
                                                >
                                                    {item.nickname} ({item.seasonProfile.emoji})
                                                </button>
                                            );
                                        })}
                                    </div>
                                    {chem && (
                                        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: '14px', alignItems: 'center', background: 'rgba(15,23,42,0.55)', borderRadius: '14px', padding: '12px 16px' }}>
                                            <div style={{ textAlign: 'center' }}>
                                                <img src={p1.photoDataUrl} alt="" style={{ width: '74px', height: '74px', borderRadius: '50%', objectFit: 'cover', border: `3px solid ${p1.seasonProfile.bestColors[0].hex}` }} />
                                                <div style={{ fontSize: '0.82rem', fontWeight: '950', marginTop: '4px' }}>{p1.nickname}</div>
                                                <div style={{ fontSize: '0.72rem', color: '#fbcfe8' }}>{p1.seasonProfile.emoji} {p1.seasonProfile.season}</div>
                                            </div>
                                            <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                <div style={{ fontSize: '1.35rem', fontWeight: '950', color: '#fde047' }}>
                                                    💖 컬러 궁합 {chem.score}점 · {chem.title}
                                                </div>
                                                <div style={{ fontSize: '0.86rem', color: '#f1f5f9', fontWeight: '800' }}>
                                                    👗 <strong>시밀러룩 추천:</strong> {chem.tip}
                                                </div>
                                                <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', marginTop: '2px' }}>
                                                    {chem.palette.map((c, idx) => (
                                                        <span key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '999px', background: 'rgba(255,255,255,0.12)', fontSize: '0.72rem', fontWeight: '850' }}>
                                                            <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: c.hex, display: 'inline-block' }} />
                                                            {c.name}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                            <div style={{ textAlign: 'center' }}>
                                                <img src={p2.photoDataUrl} alt="" style={{ width: '74px', height: '74px', borderRadius: '50%', objectFit: 'cover', border: `3px solid ${p2.seasonProfile.bestColors[0].hex}` }} />
                                                <div style={{ fontSize: '0.82rem', fontWeight: '950', marginTop: '4px' }}>{p2.nickname}</div>
                                                <div style={{ fontSize: '0.72rem', color: '#bae6fd' }}>{p2.seasonProfile.emoji} {p2.seasonProfile.season}</div>
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    );
                })()}

                {/* 📊 우리 반 / 모임 전체 퍼스널컬러 분포 차트 패널 */}
                {hostSpecialPanel === 'stats' && (() => {
                    const total = resultsList.length;
                    const groups = { spring: [], summer: [], autumn: [], winter: [] };
                    resultsList.forEach(r => {
                        const k = r.seasonProfile?.seasonKey4;
                        if (groups[k]) groups[k].push(r.nickname);
                    });
                    return (
                        <div style={{
                            background: 'linear-gradient(135deg, #0f172a 0%, #172554 100%)',
                            borderRadius: '18px', border: '2.5px solid #38bdf8', padding: '14px 18px', color: '#ffffff',
                            display: 'flex', flexDirection: 'column', gap: '10px'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div style={{ fontSize: '1.05rem', fontWeight: '950', color: '#7dd3fc' }}>
                                    📊 우리 반 · 모임 퍼스널컬러 실시간 분포 차트 (총 {total}명 진단)
                                </div>
                                <button type="button" onClick={() => setHostSpecialPanel('none')} style={{ padding: '4px 10px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.3)', background: 'transparent', color: '#fff', fontSize: '0.78rem', fontWeight: '900', cursor: 'pointer' }}>
                                    닫기 ✖
                                </button>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                {SEASON_QUIZ_OPTIONS.map(opt => {
                                    const members = groups[opt.key] || [];
                                    const pct = total > 0 ? Math.round((members.length / total) * 100) : 0;
                                    return (
                                        <div key={opt.key} style={{ display: 'grid', gridTemplateColumns: '115px 1fr 75px', gap: '10px', alignItems: 'center' }}>
                                            <div style={{ fontSize: '0.86rem', fontWeight: '950' }}>{opt.emoji} {opt.label}</div>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                                <div style={{ width: '100%', height: '18px', borderRadius: '999px', background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
                                                    <div style={{ width: `${pct}%`, height: '100%', background: opt.color, transition: 'width 0.35s ease' }} />
                                                </div>
                                                {members.length > 0 && (
                                                    <div style={{ fontSize: '0.72rem', color: '#cbd5e1', fontWeight: '800' }}>
                                                        {members.join(', ')}
                                                    </div>
                                                )}
                                            </div>
                                            <div style={{ textAlign: 'right', fontSize: '0.92rem', fontWeight: '950', color: '#fde047' }}>
                                                {members.length}명 ({pct}%)
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })()}

                {/* 🗳️ 단체 퍼스널컬러 맞히기 퀴즈 패널 (진행 중일 때 최상단 강조) */}
                {quizState.phase !== 'off' && (
                    <div style={{
                        background: 'linear-gradient(135deg, #0f172a 0%, #312e81 100%)',
                        borderRadius: '18px', border: '2.5px solid #fbbf24', padding: '14px 18px', color: '#ffffff',
                        display: 'flex', flexDirection: 'column', gap: '10px'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                            <div style={{ fontSize: '1.08rem', fontWeight: '950', color: '#fde047' }}>
                                {isQuizVoting
                                    ? `🗳️ [단체 퀴즈] "${quizState.targetNickname}" 님의 퍼스널컬러는 무엇일까요? (투표 ${voteEntries.length}명)`
                                    : `🎉 정답 공개! "${quizState.targetNickname}" 님은 ${sp?.emoji} ${sp?.season} (${sp?.subType})!`}
                            </div>
                            {isQuizVoting ? (
                                <button
                                    type="button"
                                    onClick={revealGuessQuiz}
                                    style={{ padding: '7px 16px', borderRadius: '10px', border: 'none', background: '#22c55e', color: '#ffffff', fontWeight: '950', fontSize: '0.88rem', cursor: 'pointer' }}
                                >
                                    🎉 정답 공개하기!
                                </button>
                            ) : (
                                <span style={{ fontSize: '0.86rem', fontWeight: '950', color: '#86efac' }}>
                                    🏆 정답자 ({quizWinners.length}명): {quizWinners.length > 0 ? quizWinners.join(', ') : '아쉽게도 정답자 없음!'}
                                </span>
                            )}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                            {SEASON_QUIZ_OPTIONS.map(opt => {
                                const cnt = voteCounts[opt.key] || 0;
                                const pct = voteEntries.length > 0 ? Math.round((cnt / voteEntries.length) * 100) : 0;
                                const isAnswer = quizState.phase === 'revealed' && quizState.answerSeasonKey4 === opt.key;
                                return (
                                    <div key={opt.key} style={{
                                        background: isAnswer ? 'rgba(34, 197, 94, 0.3)' : 'rgba(255,255,255,0.08)',
                                        border: isAnswer ? '2.5px solid #4ade80' : '1px solid rgba(255,255,255,0.2)',
                                        borderRadius: '12px', padding: '8px 10px', textAlign: 'center'
                                    }}>
                                        <div style={{ fontSize: '0.9rem', fontWeight: '950' }}>{opt.emoji} {opt.label} {isAnswer && '✅'}</div>
                                        <div style={{ fontSize: '1.25rem', fontWeight: '950', color: '#fde047', marginTop: '2px' }}>{cnt}표 ({pct}%)</div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* 메인 콘텐츠: 대기 OR 결과 */}
                {!res ? (
                    <div style={{
                        background: 'linear-gradient(145deg, #fdf2f8 0%, #eff6ff 55%, #fefce8 100%)',
                        borderRadius: '22px', border: '2px dashed #f472b6', padding: '36px 24px',
                        textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px'
                    }}>
                        <div style={{ fontSize: '3.8rem' }}>📸🎨👗</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: '950', color: '#1e293b' }}>스마트폰 QR 사진 전송 대기 중!</div>
                        <div style={{ fontSize: '0.94rem', color: '#475569', fontWeight: '700', lineHeight: 1.65, maxWidth: '600px' }}>
                            1️⃣ 오른쪽 <strong>QR 코드</strong>를 핸드폰 카메라로 스캔해 입장하세요.<br />
                            2️⃣ 키·체형을 고르고 <strong>사진을 촬영·업로드</strong>하면 실내조명 자동 보정으로 피부톤을 분석합니다.<br />
                            3️⃣ <strong>Best vs Worst 2분할 드레이핑 · 닮은꼴 셀럽 · 맞춤 패션 코디 · 단체 맞히기 퀴즈</strong>까지 한 번에 즐겨보세요!
                        </div>
                    </div>
                ) : (
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: compareMode ? 'minmax(320px, 1.05fr) minmax(0, 1.25fr)' : 'minmax(250px, 0.85fr) minmax(0, 1.45fr)',
                        gap: '12px',
                        alignItems: 'stretch'
                    }}>
                        {/* 좌측: 가상 드레이핑 (단일 OR 2분할 Before/After) + 피부 직접 터치 스포이드 */}
                        <div style={{
                            background: '#0f172a', borderRadius: '20px', padding: '13px', color: '#ffffff',
                            display: 'flex', flexDirection: 'column', gap: '9px', border: `3px solid ${bestHex}`
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                                <span style={{ fontSize: '0.9rem', fontWeight: '950', color: '#fde047' }}>👤 {res.nickname} 님</span>
                                <span style={{ fontSize: '0.74rem', fontWeight: '900', background: 'rgba(255,255,255,0.14)', padding: '3px 9px', borderRadius: '999px' }}>
                                    {res.heightCm}cm · {res.bodyLabel}
                                </span>
                            </div>

                            {/* 단일 vs 2분할 비교 */}
                            {compareMode && !isQuizVoting ? (
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                                    <div style={{ background: bestHex, borderRadius: '14px', padding: '10px', textAlign: 'center', transition: 'background 0.25s ease' }}>
                                        <div style={{ fontSize: '0.72rem', fontWeight: '950', background: 'rgba(15,23,42,0.8)', color: '#86efac', padding: '2px 8px', borderRadius: '999px', marginBottom: '6px', display: 'inline-block' }}>
                                            ✅ BEST 컬러
                                        </div>
                                        <img
                                            src={res.photoDataUrl}
                                            alt="Best"
                                            onClick={(e) => handleImageEyedropperClick(e, res)}
                                            style={{ width: '100%', height: '190px', objectFit: 'cover', borderRadius: '10px', border: '3px solid #ffffff', cursor: 'crosshair' }}
                                        />
                                    </div>
                                    <div style={{ background: worstHex, borderRadius: '14px', padding: '10px', textAlign: 'center', transition: 'background 0.25s ease' }}>
                                        <div style={{ fontSize: '0.72rem', fontWeight: '950', background: 'rgba(15,23,42,0.8)', color: '#fca5a5', padding: '2px 8px', borderRadius: '999px', marginBottom: '6px', display: 'inline-block' }}>
                                            ⛔ WORST 컬러
                                        </div>
                                        <img
                                            src={res.photoDataUrl}
                                            alt="Worst"
                                            onClick={(e) => handleImageEyedropperClick(e, res)}
                                            style={{ width: '100%', height: '190px', objectFit: 'cover', borderRadius: '10px', border: '3px solid #ffffff', cursor: 'crosshair' }}
                                        />
                                    </div>
                                </div>
                            ) : (
                                <div style={{
                                    background: isQuizVoting ? '#334155' : bestHex,
                                    borderRadius: '16px', padding: '14px',
                                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '7px',
                                    transition: 'background 0.25s ease', position: 'relative'
                                }}>
                                    <div style={{ position: 'relative', width: '100%' }}>
                                        <img
                                            src={res.photoDataUrl}
                                            alt={res.nickname}
                                            onClick={(e) => !isQuizVoting && handleImageEyedropperClick(e, res)}
                                            title="볼이나 목 피부를 클릭하면 그 부위 피부톤으로 정밀 재진단합니다!"
                                            style={{
                                                width: '100%', maxHeight: '235px', objectFit: 'cover',
                                                borderRadius: '12px', border: '4px solid #ffffff',
                                                cursor: isQuizVoting ? 'default' : 'crosshair', display: 'block'
                                            }}
                                        />
                                        {res.samplePoint && !isQuizVoting && (
                                            <div style={{
                                                position: 'absolute',
                                                left: `${res.samplePoint.xPct * 100}%`,
                                                top: `${res.samplePoint.yPct * 100}%`,
                                                width: '16px', height: '16px', borderRadius: '50%',
                                                border: '2.5px solid #fde047', background: res.skinHex,
                                                transform: 'translate(-50%, -50%)', pointerEvents: 'none',
                                                boxShadow: '0 0 8px rgba(0,0,0,0.6)'
                                            }} />
                                        )}
                                    </div>
                                    <div style={{ background: 'rgba(15, 23, 42, 0.8)', color: '#e2e8f0', padding: '3px 10px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: '850' }}>
                                        {isQuizVoting ? '❓ 투표 진행 중 (정답 숨김)' : '🎯 사진 속 볼/목 피부를 클릭하면 스포이드 정밀 재진단!'}
                                    </div>
                                </div>
                            )}

                            {/* 피부톤 Lab 측정 지표 */}
                            <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: '12px', padding: '9px 11px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: '900' }}>
                                    <span>🔬 피부톤 {res.wbApplied ? '(조명보정 ON)' : ''}</span>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                        <span style={{ width: '15px', height: '15px', borderRadius: '50%', background: res.skinHex, border: '1.5px solid #fff', display: 'inline-block' }} />
                                        <span>{isQuizVoting ? '🔒 투표 중' : res.metrics.toneType}</span>
                                    </span>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', fontSize: '0.73rem', color: '#cbd5e1', fontWeight: '800' }}>
                                    <div>☀️ 명도: <strong style={{ color: '#fff' }}>{res.metrics.brightness}점</strong></div>
                                    <div>⚡ 대비감: <strong style={{ color: '#fff' }}>{res.metrics.contrast}</strong></div>
                                </div>
                            </div>
                        </div>

                        {/* 우측: 진단 리포트 (퀴즈 투표 중에는 블라인드 처리!) */}
                        {isQuizVoting ? (
                            <div style={{
                                background: 'linear-gradient(145deg, #f8fafc 0%, #eff6ff 100%)',
                                borderRadius: '18px', border: '2px dashed #6366f1',
                                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                                padding: '24px', textAlign: 'center', gap: '12px'
                            }}>
                                <div style={{ fontSize: '3.6rem' }}>🗳️✨</div>
                                <div style={{ fontSize: '1.45rem', fontWeight: '950', color: '#1e1b4b' }}>
                                    참가자들이 스마트폰으로 투표 중입니다!
                                </div>
                                <div style={{ fontSize: '0.94rem', color: '#475569', fontWeight: '750', lineHeight: 1.6 }}>
                                    사진 속 피부톤과 분위기를 보고<br />
                                    <strong>🌸 봄 웜 / 🌊 여름 쿨 / 🍁 가을 웜 / ❄️ 겨울 쿨</strong> 중 선택해 보세요!<br />
                                    상단의 <strong>[🎉 정답 공개하기]</strong>를 누르면 상세 진단과 맞춤 패션이 공개됩니다.
                                </div>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                                {/* 퍼스널컬러 결과 + 같은 톤 셀럽 */}
                                <div style={{
                                    background: sp.gradient, borderRadius: '16px', padding: '12px 16px',
                                    border: `2px solid ${sp.accent}`,
                                    color: (sp.id === 'autumn_deep' || sp.id.startsWith('winter')) ? '#ffffff' : '#0f172a'
                                }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                                        <div style={{ fontSize: '1.38rem', fontWeight: '950' }}>{sp.emoji} {sp.subType}</div>
                                        <span style={{ padding: '3px 10px', borderRadius: '999px', background: 'rgba(15,23,42,0.8)', color: '#fde047', fontSize: '0.76rem', fontWeight: '950' }}>
                                            {sp.season}
                                        </span>
                                    </div>
                                    <div style={{ fontSize: '0.84rem', fontWeight: '800', marginTop: '3px', opacity: 0.95 }}>{sp.tagline}</div>
                                    <div style={{
                                        marginTop: '7px', padding: '6px 10px', borderRadius: '10px',
                                        background: 'rgba(15, 23, 42, 0.72)', color: '#ffffff',
                                        fontSize: '0.76rem', fontWeight: '850', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px'
                                    }}>
                                        <span>✨ <strong style={{ color: '#fde047' }}>같은 톤 대표 셀럽:</strong> {sp.celebs}</span>
                                        <span style={{ color: '#fbcfe8' }}>🛍️ 무드: {sp.brands}</span>
                                    </div>
                                </div>

                                {/* 베스트 & 워스트 컬러 팔레트 */}
                                <div style={{ background: '#ffffff', borderRadius: '15px', border: '1.5px solid #e2e8f0', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                                    <div style={{ fontSize: '0.78rem', fontWeight: '950', color: '#0f172a', display: 'flex', justifyContent: 'space-between' }}>
                                        <span>✅ 베스트 컬러 (클릭 시 BEST 드레이핑 변경)</span>
                                        <span style={{ color: '#64748b', fontSize: '0.72rem' }}>💍 {sp.metal}</span>
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '5px' }}>
                                        {sp.bestColors.map(c => (
                                            <button
                                                key={c.name}
                                                type="button"
                                                onClick={() => setDrapeBestColor(c.hex)}
                                                style={{
                                                    padding: '5px 3px', borderRadius: '9px',
                                                    border: bestHex === c.hex ? '2.5px solid #0f172a' : '1px solid #cbd5e1',
                                                    background: '#f8fafc', cursor: 'pointer',
                                                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px'
                                                }}
                                            >
                                                <span style={{ width: '100%', height: '22px', borderRadius: '5px', background: c.hex, border: '1px solid rgba(0,0,0,0.1)' }} />
                                                <span style={{ fontSize: '0.66rem', fontWeight: '900', color: '#334155', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{c.name}</span>
                                            </button>
                                        ))}
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', paddingTop: '4px', borderTop: '1px dashed #e2e8f0' }}>
                                        <span style={{ fontSize: '0.74rem', fontWeight: '950', color: '#dc2626' }}>⛔ 워스트(클릭 비교):</span>
                                        {sp.worstColors.map(c => (
                                            <button
                                                key={c.name}
                                                type="button"
                                                onClick={() => { setDrapeWorstColor(c.hex); if (!compareMode) setCompareMode(true); }}
                                                style={{
                                                    display: 'inline-flex', alignItems: 'center', gap: '4px',
                                                    padding: '3px 7px', borderRadius: '7px',
                                                    border: worstHex === c.hex ? '2px solid #dc2626' : '1px solid #fecaca',
                                                    background: '#fef2f2', fontSize: '0.72rem', fontWeight: '850', color: '#991b1b', cursor: 'pointer'
                                                }}
                                            >
                                                <span style={{ width: '11px', height: '11px', borderRadius: '50%', background: c.hex, display: 'inline-block' }} />
                                                {c.name}
                                            </button>
                                        ))}
                                        <span style={{ fontSize: '0.72rem', color: '#475569', fontWeight: '850', marginLeft: 'auto' }}>💇 {sp.hairColor}</span>
                                    </div>
                                </div>

                                {/* 키 & 체형 맞춤 패션 + 💄 TPO 원클릭 전환 + 👓 얼굴형/안경·헤어 추천 */}
                                <div style={{ background: '#f8fafc', borderRadius: '15px', border: '1.5px solid #cbd5e1', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                                        <div style={{ fontSize: '0.84rem', fontWeight: '950', color: '#1e293b' }}>
                                            👗 키({res.heightCm}cm) · {res.bodyLabel} 맞춤 패션 — <span style={{ color: '#2563eb' }}>{res.fashion.bodyStyleTitle}</span>
                                        </div>
                                        {/* 💄 TPO 상황별 4개 탭 */}
                                        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                            {TPO_TABS.map(t => (
                                                <button
                                                    key={t.id}
                                                    type="button"
                                                    onClick={() => setActiveTpo(t.id)}
                                                    style={{
                                                        padding: '4px 8px', borderRadius: '8px',
                                                        border: activeTpo === t.id ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                                                        background: activeTpo === t.id ? '#2563eb' : '#ffffff',
                                                        color: activeTpo === t.id ? '#ffffff' : '#475569',
                                                        fontSize: '0.7rem', fontWeight: '900', cursor: 'pointer'
                                                    }}
                                                >
                                                    {t.icon} {t.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* 선택된 TPO 코디 카드 */}
                                    {res.fashion.tpoLooks?.[activeTpo] && (
                                        <div style={{ background: 'linear-gradient(135deg, #ecfdf5 0%, #eff6ff 100%)', padding: '8px 10px', borderRadius: '10px', border: '1.5px solid #93c5fd', fontSize: '0.78rem', color: '#0f172a' }}>
                                            <div style={{ fontWeight: '950', color: '#1d4ed8' }}>{res.fashion.tpoLooks[activeTpo].title}</div>
                                            <div style={{ fontWeight: '850', marginTop: '2px' }}>✨ {res.fashion.tpoLooks[activeTpo].outfit}</div>
                                            <div style={{ fontSize: '0.73rem', color: '#065f46', fontWeight: '800', marginTop: '2px' }}>💡 {res.fashion.tpoLooks[activeTpo].tip}</div>
                                        </div>
                                    )}

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px', fontSize: '0.74rem', fontWeight: '800', color: '#1e293b' }}>
                                        <div style={{ background: '#ffffff', padding: '6px 8px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>👕 <strong>상의:</strong> {res.fashion.top}</div>
                                        <div style={{ background: '#ffffff', padding: '6px 8px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>🧥 <strong>아우터:</strong> {res.fashion.outer}</div>
                                        <div style={{ background: '#ffffff', padding: '6px 8px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>👖 <strong>하의:</strong> {res.fashion.bottom}</div>
                                        <div style={{ background: '#fef2f2', padding: '6px 8px', borderRadius: '8px', border: '1px solid #fecaca', color: '#991b1b' }}>⚠️ <strong>피할 핏:</strong> {res.fashion.avoid}</div>
                                    </div>

                                    {/* 👓 얼굴형 분석 & 안경테 · 헤어스타일 추천 */}
                                    {res.faceShape && (
                                        <div style={{ background: '#fffbeb', padding: '7px 10px', borderRadius: '9px', border: '1px solid #fde68a', fontSize: '0.74rem', color: '#78350f', fontWeight: '850', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                            <div>👓 <strong>얼굴형 추정: {res.faceShape.emoji} {res.faceShape.label}</strong> — 안경테: {res.faceShape.glasses}</div>
                                            <div>💇 <strong>추천 헤어 스타일:</strong> {res.faceShape.hair}</div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* 하단 참가자 진단 갤러리 */}
                {resultsList.length > 0 && (
                    <div style={{
                        background: '#ffffff', borderRadius: '14px', border: '1.5px solid #e2e8f0',
                        padding: '7px 12px', display: 'flex', alignItems: 'center', gap: '8px', overflowX: 'auto'
                    }}>
                        <span style={{ fontSize: '0.76rem', fontWeight: '950', color: '#475569', flexShrink: 0 }}>📸 진단 목록 ({resultsList.length}명):</span>
                        {resultsList.map(item => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                    setActiveResult(item);
                                    setDrapeBestColor(item.seasonProfile.bestColors[0].hex);
                                    setDrapeWorstColor(item.seasonProfile.worstColors[0].hex);
                                }}
                                style={{
                                    flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: '6px',
                                    padding: '4px 10px', borderRadius: '10px',
                                    border: activeResult?.id === item.id ? '2px solid #2563eb' : '1px solid #cbd5e1',
                                    background: activeResult?.id === item.id ? '#eff6ff' : '#f8fafc',
                                    cursor: 'pointer', fontSize: '0.76rem', fontWeight: '900', color: '#0f172a'
                                }}
                            >
                                <img src={item.photoDataUrl} alt="" style={{ width: '22px', height: '22px', borderRadius: '50%', objectFit: 'cover' }} />
                                <span>{item.nickname}</span>
                                <span style={{ fontSize: '0.7rem', color: '#64748b' }}>({item.seasonProfile.emoji} {item.seasonProfile.season})</span>
                            </button>
                        ))}
                    </div>
                )}
            </div>
        );
    }

    // ==================== 2. 스마트폰 QR 참가자 화면 ====================
    const sp = activeResult?.seasonProfile;
    const bestHex = drapeBestColor || sp?.bestColors?.[0]?.hex || '#FF9E80';
    const worstHex = drapeWorstColor || sp?.worstColors?.[0]?.hex || '#111827';

    return (
        <div style={{ width: '100%', maxWidth: '460px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '10px', userSelect: 'none' }}>
            {/* 🗳️ 단체 퍼스널컬러 맞히기 퀴즈 투표 카드 (호스트가 퀴즈 열었을 때 최상단 노출) */}
            {quizState.phase === 'voting' && (
                <div style={{
                    background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)',
                    borderRadius: '18px', border: '2.5px solid #fbbf24', padding: '14px', color: '#ffffff',
                    display: 'flex', flexDirection: 'column', gap: '10px', textAlign: 'center'
                }}>
                    <div style={{ fontSize: '0.96rem', fontWeight: '950', color: '#fde047' }}>
                        🗳️ "{quizState.targetNickname}" 님의 퍼스널컬러 맞히기!
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        {SEASON_QUIZ_OPTIONS.map(opt => (
                            <button
                                key={opt.key}
                                type="button"
                                onClick={() => submitParticipantVote(opt.key)}
                                style={{
                                    padding: '12px 8px', borderRadius: '12px',
                                    border: myQuizVote === opt.key ? '3px solid #fde047' : '1.5px solid rgba(255,255,255,0.25)',
                                    background: myQuizVote === opt.key ? opt.color : 'rgba(255,255,255,0.1)',
                                    color: '#ffffff', fontSize: '0.92rem', fontWeight: '950', cursor: 'pointer'
                                }}
                            >
                                {opt.emoji} {opt.label}
                            </button>
                        ))}
                    </div>
                    {myQuizVote && (
                        <div style={{ fontSize: '0.78rem', color: '#86efac', fontWeight: '900' }}>
                            ✅ 투표 완료! 메인 화면 정답 공개를 기다려 주세요!
                        </div>
                    )}
                </div>
            )}

            {/* 상단 입력 카드 */}
            <div style={{ background: '#ffffff', borderRadius: '18px', border: '1.5px solid #e2e8f0', padding: '13px', display: 'flex', flexDirection: 'column', gap: '9px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.92rem', fontWeight: '950', color: '#1e293b' }}>🎨 내 퍼스널컬러 & 패션 진단</span>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem', fontWeight: '900', color: '#475569' }}>
                        <input type="checkbox" checked={autoWhiteBalance} onChange={(e) => setAutoWhiteBalance(e.target.checked)} />
                        💡 조명보정
                    </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '7px' }}>
                    <div style={{ display: 'flex', gap: '4px' }}>
                        {[{ id: 'female', label: '👩 여성룩' }, { id: 'male', label: '👨 남성룩' }].map(g => (
                            <button
                                key={g.id}
                                type="button"
                                onClick={() => setGenderStyle(g.id)}
                                style={{
                                    flex: 1, padding: '7px 4px', borderRadius: '10px',
                                    border: genderStyle === g.id ? '2px solid #db2777' : '1px solid #cbd5e1',
                                    background: genderStyle === g.id ? '#fdf2f8' : '#ffffff',
                                    color: genderStyle === g.id ? '#be185d' : '#475569',
                                    fontSize: '0.78rem', fontWeight: '900', cursor: 'pointer'
                                }}
                            >
                                {g.label}
                            </button>
                        ))}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #cbd5e1', padding: '4px 9px' }}>
                        <span style={{ fontSize: '0.76rem', fontWeight: '900', color: '#475569' }}>📏 키</span>
                        <input
                            type="number" min={130} max={210} value={heightCm}
                            onChange={(e) => setHeightCm(e.target.value)}
                            style={{ width: '54px', border: 'none', background: 'transparent', fontSize: '0.9rem', fontWeight: '950', color: '#0f172a', textAlign: 'right' }}
                        />
                        <span style={{ fontSize: '0.76rem', fontWeight: '850', color: '#64748b' }}>cm</span>
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                    {BODY_TYPES.map(b => (
                        <button
                            key={b.id}
                            type="button"
                            onClick={() => setBodyType(b.id)}
                            style={{
                                padding: '6px 3px', borderRadius: '9px',
                                border: bodyType === b.id ? '2px solid #2563eb' : '1px solid #cbd5e1',
                                background: bodyType === b.id ? '#eff6ff' : '#ffffff',
                                color: bodyType === b.id ? '#1d4ed8' : '#475569',
                                fontSize: '0.7rem', fontWeight: '900', cursor: 'pointer'
                            }}
                        >
                            {b.label}
                        </button>
                    ))}
                </div>

                <input ref={cameraInputRef} type="file" accept="image/*" capture="user" onChange={handleFileChange} style={{ display: 'none' }} />
                <input ref={galleryInputRef} type="file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} />

                <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: '8px' }}>
                    <button
                        type="button" disabled={isAnalyzing}
                        onClick={() => cameraInputRef.current?.click()}
                        style={{
                            padding: '12px 10px', borderRadius: '13px', border: 'none',
                            background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
                            color: '#ffffff', fontSize: '0.94rem', fontWeight: '950', cursor: 'pointer',
                            boxShadow: '0 6px 16px rgba(236, 72, 153, 0.35)'
                        }}
                    >
                        {isAnalyzing ? '🔍 정밀 분석 중...' : '📸 카메라로 촬영하기'}
                    </button>
                    <button
                        type="button" disabled={isAnalyzing}
                        onClick={() => galleryInputRef.current?.click()}
                        style={{
                            padding: '12px 10px', borderRadius: '13px', border: '1.5px solid #cbd5e1',
                            background: '#f8fafc', color: '#334155', fontSize: '0.86rem', fontWeight: '900', cursor: 'pointer'
                        }}
                    >
                        🖼️ 앨범 사진
                    </button>
                </div>

                {errorMsg && <div style={{ fontSize: '0.76rem', color: '#dc2626', fontWeight: '850', textAlign: 'center' }}>{errorMsg}</div>}
            </div>

            {/* 스마트폰 진단 결과 + 2분할 비교 + 스포이드 + PNG 저장 */}
            {activeResult && sp && (
                <div style={{ background: '#ffffff', borderRadius: '18px', border: `2px solid ${sp.accent}`, padding: '13px', display: 'flex', flexDirection: 'column', gap: '9px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '0.98rem', fontWeight: '950', color: '#0f172a' }}>{sp.emoji} {sp.subType}</span>
                        <button
                            type="button"
                            onClick={() => setCompareMode(v => !v)}
                            style={{ padding: '4px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', background: compareMode ? '#0f172a' : '#f1f5f9', color: compareMode ? '#fde047' : '#334155', fontSize: '0.72rem', fontWeight: '900', cursor: 'pointer' }}
                        >
                            {compareMode ? '🎭 2분할 ON' : '🎭 Best vs Worst'}
                        </button>
                    </div>

                    {compareMode ? (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                            <div style={{ background: bestHex, borderRadius: '12px', padding: '8px', textAlign: 'center' }}>
                                <div style={{ fontSize: '0.68rem', fontWeight: '950', color: '#ffffff', background: 'rgba(0,0,0,0.65)', borderRadius: '999px', padding: '2px 6px', marginBottom: '4px', display: 'inline-block' }}>✅ BEST</div>
                                <img src={activeResult.photoDataUrl} alt="Best" onClick={(e) => handleImageEyedropperClick(e, activeResult)} style={{ width: '100%', height: '120px', objectFit: 'cover', borderRadius: '8px', border: '2.5px solid #fff' }} />
                            </div>
                            <div style={{ background: worstHex, borderRadius: '12px', padding: '8px', textAlign: 'center' }}>
                                <div style={{ fontSize: '0.68rem', fontWeight: '950', color: '#fca5a5', background: 'rgba(0,0,0,0.65)', borderRadius: '999px', padding: '2px 6px', marginBottom: '4px', display: 'inline-block' }}>⛔ WORST</div>
                                <img src={activeResult.photoDataUrl} alt="Worst" onClick={(e) => handleImageEyedropperClick(e, activeResult)} style={{ width: '100%', height: '120px', objectFit: 'cover', borderRadius: '8px', border: '2.5px solid #fff' }} />
                            </div>
                        </div>
                    ) : (
                        <div style={{ background: bestHex, borderRadius: '14px', padding: '10px', textAlign: 'center', transition: 'background 0.25s ease' }}>
                            <img
                                src={activeResult.photoDataUrl}
                                alt="내 사진"
                                onClick={(e) => handleImageEyedropperClick(e, activeResult)}
                                style={{ width: '132px', height: '132px', borderRadius: '50%', objectFit: 'cover', border: '4px solid #ffffff', cursor: 'crosshair' }}
                            />
                            <div style={{ marginTop: '4px', fontSize: '0.7rem', fontWeight: '900', color: '#ffffff', textShadow: '0 1px 4px rgba(0,0,0,0.6)' }}>
                                🎯 사진 속 볼/목 피부를 터치하면 정밀 재진단!
                            </div>
                        </div>
                    )}

                    <div style={{ background: '#faf5ff', border: '1px solid #e9d5ff', borderRadius: '10px', padding: '7px 10px', fontSize: '0.76rem', fontWeight: '850', color: '#581c87' }}>
                        ✨ <strong>같은 톤 셀럽:</strong> {sp.celebs}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '4px' }}>
                        {sp.bestColors.map(c => (
                            <button
                                key={c.name}
                                type="button"
                                onClick={() => setDrapeBestColor(c.hex)}
                                style={{ height: '26px', borderRadius: '7px', background: c.hex, border: bestHex === c.hex ? '2.5px solid #0f172a' : '1px solid rgba(0,0,0,0.15)', cursor: 'pointer' }}
                                title={c.name}
                            />
                        ))}
                    </div>

                    {/* 스마트폰 💄 TPO 상황별 탭 */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px' }}>
                        {TPO_TABS.map(t => (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => setActiveTpo(t.id)}
                                style={{
                                    padding: '5px 2px', borderRadius: '8px',
                                    border: activeTpo === t.id ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                                    background: activeTpo === t.id ? '#2563eb' : '#f8fafc',
                                    color: activeTpo === t.id ? '#ffffff' : '#475569',
                                    fontSize: '0.66rem', fontWeight: '900', cursor: 'pointer'
                                }}
                            >
                                {t.icon} {t.label}
                            </button>
                        ))}
                    </div>

                    <div style={{ background: '#f8fafc', borderRadius: '12px', padding: '9px', fontSize: '0.76rem', fontWeight: '800', color: '#1e293b', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        {activeResult.fashion.tpoLooks?.[activeTpo] && (
                            <div style={{ color: '#1d4ed8', fontWeight: '900' }}>
                                {activeResult.fashion.tpoLooks[activeTpo].title}: {activeResult.fashion.tpoLooks[activeTpo].outfit}
                            </div>
                        )}
                        <div>👕 <strong>상의:</strong> {activeResult.fashion.top}</div>
                        <div>👖 <strong>하의:</strong> {activeResult.fashion.bottom}</div>
                        {activeResult.faceShape && (
                            <div style={{ color: '#92400e', background: '#fffbeb', padding: '5px 7px', borderRadius: '7px', marginTop: '2px' }}>
                                👓 <strong>{activeResult.faceShape.emoji} {activeResult.faceShape.label}:</strong> {activeResult.faceShape.glasses}
                            </div>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={() => downloadLookbookCardPng(activeResult)}
                        style={{
                            width: '100%', padding: '11px', borderRadius: '12px', border: 'none',
                            background: 'linear-gradient(135deg, #0f172a 0%, #334155 100%)',
                            color: '#fde047', fontSize: '0.88rem', fontWeight: '950', cursor: 'pointer'
                        }}
                    >
                        💾 내 퍼스널컬러 결과 카드 PNG 저장하기
                    </button>
                </div>
            )}
        </div>
    );
}
