// 배팅온팩트 100개 뉴스별 실제 대표 기업명, 당시 주가(수정주가/당시 시세 기준), 관련주 및 당시 주가 데이터
// (2016~2025년 전 종목 100개 완벽 매핑)

export const BETTING_STOCK_DETAILS = {
    // ==================== 2016년 ====================
    bof_2016_01: {
        stockName: '엔비디아 (NVIDIA)',
        priceAtNews: '$35.60',
        priceAfter: '$43.57',
        relatedStocks: [
            { name: '구글 (알파벳)', price: '$745.00', tag: 'AI 개발 본사' },
            { name: 'SK하이닉스', price: '28,900원', tag: '메모리 반도체' },
            { name: 'AMD', price: '$2.85', tag: 'GPU 경쟁사' }
        ]
    },
    bof_2016_02: {
        stockName: '닌텐도 (Nintendo)',
        priceAtNews: '¥28,220',
        priceAfter: '¥23,220',
        relatedStocks: [
            { name: '한빛소프트', price: '8,450원', tag: '국내 AR 테마' },
            { name: '소니 (Sony)', price: '¥3,210', tag: '콘솔 게임 경쟁' },
            { name: '넷마블', price: '비상장(IPO 준비)', tag: '모바일 게임' }
        ]
    },
    bof_2016_03: {
        stockName: '삼성전자',
        priceAtNews: '1,680,000원 (분할전)',
        priceAfter: '1,545,000원',
        relatedStocks: [
            { name: '삼성SDI', price: '104,500원', tag: '배터리 공급' },
            { name: '애플 (Apple)', price: '$116.30', tag: '스마트폰 경쟁' },
            { name: 'LG전자', price: '49,200원', tag: '모바일 경쟁' }
        ]
    },
    bof_2016_04: {
        stockName: '바클레이즈 (Barclays)',
        priceAtNews: '£1.86',
        priceAfter: '£1.49',
        relatedStocks: [
            { name: 'HSBC 홀딩스', price: '£4.75', tag: '영국 대형 은행' },
            { name: '도이치방크', price: '€14.80', tag: '유럽 투자은행' },
            { name: 'KB금융', price: '33,400원', tag: '국내 금융지주' }
        ]
    },
    bof_2016_05: {
        stockName: '록히드마틴 (Lockheed Martin)',
        priceAtNews: '$239.50',
        priceAfter: '$278.30',
        relatedStocks: [
            { name: '레이시온 (Raytheon)', price: '$136.40', tag: '미사일·방산' },
            { name: '노스럽그루먼', price: '$226.80', tag: '스텔스·항공방산' },
            { name: 'LIG넥스원', price: '76,200원', tag: '국내 유도무기' }
        ]
    },
    bof_2016_06: {
        stockName: '머스크 (A.P. Moller-Maersk)',
        priceAtNews: 'DKK 9,450',
        priceAfter: 'DKK 10,660',
        relatedStocks: [
            { name: '현대상선 (현 HMM)', price: '9,150원', tag: '국내 대체 선사' },
            { name: '팬오션', price: '3,840원', tag: '벌크 해운' },
            { name: '대한해운', price: '19,800원', tag: '해운 물류' }
        ]
    },
    bof_2016_07: {
        stockName: '한미약품',
        priceAtNews: '620,000원',
        priceAfter: '508,000원',
        relatedStocks: [
            { name: '한미사이언스', price: '136,500원', tag: '지주회사' },
            { name: '유한양행', price: '268,000원', tag: '국내 대형 제약' },
            { name: '종근당', price: '112,000원', tag: '국내 제약' }
        ]
    },
    bof_2016_08: {
        stockName: 'CJ제일제당',
        priceAtNews: '362,000원',
        priceAfter: '400,000원',
        relatedStocks: [
            { name: 'BGF리테일 (CU)', price: '198,000원', tag: '편의점 도시락' },
            { name: 'GS리테일', price: '47,800원', tag: '편의점·간편식' },
            { name: '동원F&B', price: '234,000원', tag: '가공식품·간편식' }
        ]
    },
    bof_2016_09: {
        stockName: '아메리칸 항공 (AAL)',
        priceAtNews: '$46.40',
        priceAfter: '$42.78',
        relatedStocks: [
            { name: '대한항공', price: '31,200원', tag: '국내 대표 항공사' },
            { name: '델타 항공 (Delta)', price: '$49.20', tag: '미국 대형 항공' },
            { name: 'SK이노베이션', price: '154,000원', tag: '정유(반대 흐름)' }
        ]
    },
    bof_2016_10: {
        stockName: '아마존 (Amazon)',
        priceAtNews: '$660.00 (분할전)',
        priceAfter: '$758.30',
        relatedStocks: [
            { name: '마이크로소프트', price: '$51.20', tag: '클라우드(Azure)' },
            { name: '구글 (알파벳)', price: '$715.00', tag: '클라우드(GCP)' },
            { name: '월마트 (Walmart)', price: '$68.50', tag: '오프라인 유통' }
        ]
    },

    // ==================== 2017년 ====================
    bof_2017_01: {
        stockName: '아모레퍼시픽',
        priceAtNews: '328,000원',
        priceAfter: '273,900원',
        relatedStocks: [
            { name: 'LG생활건강', price: '845,000원', tag: '화장품·면세' },
            { name: '호텔신라', price: '48,500원', tag: '면세점 대표주' },
            { name: '하나투어', price: '76,400원', tag: '여행·관광' }
        ]
    },
    bof_2017_02: {
        stockName: '월마트 (Walmart)',
        priceAtNews: '$78.90',
        priceAfter: '$73.06',
        relatedStocks: [
            { name: '타겟 (Target)', price: '$54.80', tag: '미국 대형 마트' },
            { name: '코스트코 (Costco)', price: '$178.50', tag: '창고형 마트' },
            { name: '크로거 (Kroger)', price: '$24.60', tag: '미국 식료품 체인' }
        ]
    },
    bof_2017_03: {
        stockName: 'AMD',
        priceAtNews: '$10.28',
        priceAfter: '$12.20',
        relatedStocks: [
            { name: '엔비디아 (NVIDIA)', price: '$193.50', tag: 'GPU 채굴 수혜' },
            { name: '우리기술투자', price: '4,250원', tag: '국내 가상자산 테마' },
            { name: 'TSMC', price: '$39.80', tag: '반도체 위탁생산' }
        ]
    },
    bof_2017_04: {
        stockName: '카카오게임즈 / 넵튠 (배그 관련주)',
        priceAtNews: '14,200원 (넵튠 기준)',
        priceAfter: '18,950원',
        relatedStocks: [
            { name: '아주IB투자', price: '3,120원', tag: '초기 투자 지분' },
            { name: '엔씨소프트', price: '372,000원', tag: '국내 대형 게임사' },
            { name: '펄어비스', price: '108,000원', tag: 'PC 게임 개발사' }
        ]
    },
    bof_2017_05: {
        stockName: '삼성중공업 (유상증자 발표)',
        priceAtNews: '12,600원',
        priceAfter: '9,540원',
        relatedStocks: [
            { name: '현대중공업', price: '146,000원', tag: '국내 대형 조선' },
            { name: '대우조선해양', price: '18,500원', tag: '구조조정 조선사' },
            { name: '현대미포조선', price: '96,400원', tag: '중형 선박 조선' }
        ]
    },
    bof_2017_06: {
        stockName: '애플 (Apple)',
        priceAtNews: '$158.60 (분할전)',
        priceAfter: '$181.10',
        relatedStocks: [
            { name: 'LG이노텍', price: '158,000원', tag: '아이폰 카메라 모듈' },
            { name: '비에이치', price: '24,800원', tag: 'OLED 연성회로기판' },
            { name: '삼성전기', price: '98,500원', tag: '스마트폰 부품' }
        ]
    },
    bof_2017_07: {
        stockName: '셀트리온',
        priceAtNews: '115,000원',
        priceAfter: '164,000원',
        relatedStocks: [
            { name: '셀트리온헬스케어', price: '51,400원', tag: '해외 유통 담당' },
            { name: '삼성바이오로직스', price: '282,000원', tag: '바이오 위탁생산' },
            { name: '알테오젠', price: '22,500원', tag: '바이오시밀러' }
        ]
    },
    bof_2017_08: {
        stockName: 'LG화학 (배터리 사업부)',
        priceAtNews: '389,000원',
        priceAfter: '480,400원',
        relatedStocks: [
            { name: '삼성SDI', price: '198,000원', tag: '전기차 배터리' },
            { name: '포스코케미칼', price: '31,200원', tag: '배터리 음극재' },
            { name: '일진머티리얼즈', price: '36,800원', tag: '배터리 동박' }
        ]
    },
    bof_2017_09: {
        stockName: '하림',
        priceAtNews: '4,280원',
        priceAfter: '3,790원',
        relatedStocks: [
            { name: '마니커', price: '765원', tag: '국내 육계·양계' },
            { name: '이지바이오', price: '6,840원', tag: '사료·양계 계열' },
            { name: 'SPC삼립', price: '158,000원', tag: '제빵·계란 사용' }
        ]
    },
    bof_2017_10: {
        stockName: '스튜디오드래곤',
        priceAtNews: '71,800원',
        priceAfter: '91,400원',
        relatedStocks: [
            { name: '제이콘텐트리', price: '5,420원', tag: '드라마·영화 제작' },
            { name: 'CJ ENM', price: '228,000원', tag: '모회사·방송' },
            { name: '넷플릭스 (Netflix)', price: '$195.00', tag: '글로벌 OTT' }
        ]
    },

    // ==================== 2018년 ====================
    bof_2018_01: {
        stockName: 'JYP Ent.',
        priceAtNews: '21,400원',
        priceAfter: '26,550원',
        relatedStocks: [
            { name: '에스엠 (SM)', price: '39,800원', tag: '국내 대형 엔터' },
            { name: '와이지엔터테인먼트', price: '29,500원', tag: 'K-POP 기획사' },
            { name: '넷마블', price: '146,000원', tag: '빅히트 지분 투자' }
        ]
    },
    bof_2018_02: {
        stockName: '신일전자 (구 신일산업)',
        priceAtNews: '1,980원',
        priceAfter: '2,540원',
        relatedStocks: [
            { name: '파세코', price: '6,250원', tag: '창문형 에어컨' },
            { name: '위니아', price: '3,410원', tag: '에어컨·가전' },
            { name: '빙그레', price: '68,500원', tag: '아이스크림·빙과' }
        ]
    },
    bof_2018_03: {
        stockName: '스타벅스 (Starbucks)',
        priceAtNews: '$53.40',
        priceAfter: '$58.42',
        relatedStocks: [
            { name: '동서 (맥심 커피)', price: '22,800원', tag: '국내 커피 제조' },
            { name: '맥도날드', price: '$161.20', tag: '외식·커피 체인' },
            { name: '던킨 브랜즈', price: '$71.50', tag: '커피 프랜차이즈' }
        ]
    },
    bof_2018_04: {
        stockName: '현대건설',
        priceAtNews: '51,400원',
        priceAfter: '66,350원',
        relatedStocks: [
            { name: '현대로템', price: '24,800원', tag: '남북 철도 연결' },
            { name: '아난티', price: '11,200원', tag: '금강산 리조트' },
            { name: '쌍용양회 (시멘트)', price: '6,150원', tag: '북한 인프라 재건' }
        ]
    },
    bof_2018_05: {
        stockName: '메타 (구 페이스북)',
        priceAtNews: '$185.10',
        priceAfter: '$151.40',
        relatedStocks: [
            { name: '트위터 (Twitter)', price: '$34.20', tag: 'SNS 광고 플랫폼' },
            { name: '스냅 (Snap)', price: '$17.40', tag: '모바일 SNS' },
            { name: '구글 (알파벳)', price: '$1,120.00', tag: '디지털 광고 경쟁' }
        ]
    },
    bof_2018_06: {
        stockName: '두산인프라코어 (현 HD현대인프라코어)',
        priceAtNews: '10,450원',
        priceAfter: '8,840원',
        relatedStocks: [
            { name: 'POSCO (포스코)', price: '328,000원', tag: '철강·대중 수출' },
            { name: '캐터필러 (CAT)', price: '$142.50', tag: '글로벌 건설기계' },
            { name: 'LG전자', price: '76,800원', tag: '대미 가전 수출' }
        ]
    },
    bof_2018_07: {
        stockName: 'SK하이닉스',
        priceAtNews: '74,500원',
        priceAfter: '60,250원',
        relatedStocks: [
            { name: '삼성전자', price: '44,800원 (분할후)', tag: '메모리 1위' },
            { name: '마이크론 (Micron)', price: '$43.20', tag: '미국 메모리 3위' },
            { name: '원익IPS', price: '21,600원', tag: '반도체 장비' }
        ]
    },
    bof_2018_08: {
        stockName: '삼성바이오로직스',
        priceAtNews: '488,000원',
        priceAfter: '378,700원',
        relatedStocks: [
            { name: '삼성물산', price: '132,000원', tag: '최대주주 모회사' },
            { name: '셀트리온', price: '264,000원', tag: '국내 바이오 대형주' },
            { name: '에이치엘비', price: '89,500원', tag: '코스닥 바이오' }
        ]
    },
    bof_2018_09: {
        stockName: 'CJ (올리브영 모회사)',
        priceAtNews: '124,000원',
        priceAfter: '138,600원',
        relatedStocks: [
            { name: '에이블씨엔씨 (미샤)', price: '10,800원', tag: '로드숍 화장품' },
            { name: '클리오', price: '16,400원', tag: 'H&B 입점 색조' },
            { name: 'GS리테일', price: '38,900원', tag: '경쟁 H&B(랄라블라)' }
        ]
    },
    bof_2018_10: {
        stockName: '쎄트렉아이',
        priceAtNews: '23,400원',
        priceAfter: '27,500원',
        relatedStocks: [
            { name: 'AP위성', price: '7,850원', tag: '위성 통신 단말기' },
            { name: '인텔리안테크', price: '21,200원', tag: '위성 안테나' },
            { name: '한국항공우주 (KAI)', price: '42,300원', tag: '위성체·항공기' }
        ]
    },

    // ==================== 2019년 ====================
    bof_2019_01: {
        stockName: '솔브레인',
        priceAtNews: '56,200원',
        priceAfter: '71,260원',
        relatedStocks: [
            { name: '동진쎄미켐', price: '11,800원', tag: '포토레지스트 국산화' },
            { name: '후성', price: '8,450원', tag: '불화수소 소재' },
            { name: 'SK머티리얼즈', price: '168,000원', tag: '반도체 특수가스' }
        ]
    },
    bof_2019_02: {
        stockName: '월트 디즈니 (Disney)',
        priceAtNews: '$136.70',
        priceAfter: '$152.55',
        relatedStocks: [
            { name: '넷플릭스 (Netflix)', price: '$292.00', tag: 'OTT 최대 경쟁사' },
            { name: '컴캐스트', price: '$44.80', tag: '미디어·유니버설' },
            { name: 'NEW (콘텐츠)', price: '4,620원', tag: '국내 영화 배급' }
        ]
    },
    bof_2019_03: {
        stockName: 'SK텔레콤 (5G 상용화 초기)',
        priceAtNews: '254,000원 (분할전)',
        priceAfter: '230,400원',
        relatedStocks: [
            { name: 'KT', price: '27,800원', tag: '국내 이동통신' },
            { name: 'LG유플러스', price: '14,900원', tag: '국내 이동통신' },
            { name: '케이엠더블유 (KMW)', price: '31,500원', tag: '5G 기지국 장비' }
        ]
    },
    bof_2019_04: {
        stockName: '이마트',
        priceAtNews: '138,000원',
        priceAfter: '114,000원',
        relatedStocks: [
            { name: '롯데쇼핑', price: '142,000원', tag: '대형마트·백화점' },
            { name: '신세계', price: '264,000원', tag: '백화점·면세점' },
            { name: '네이버 (NAVER)', price: '139,000원', tag: '온라인 쇼핑 성장' }
        ]
    },
    bof_2019_05: {
        stockName: '보잉 (Boeing)',
        priceAtNews: '$375.00',
        priceAfter: '$297.75',
        relatedStocks: [
            { name: '에어버스 (Airbus)', price: '€124.50', tag: '유럽 항공기 경쟁' },
            { name: '제너럴일렉트릭 (GE)', price: '$9.85', tag: '항공기 엔진 공급' },
            { name: '한국항공우주 (KAI)', price: '36,500원', tag: '보잉 기체 부품' }
        ]
    },
    bof_2019_06: {
        stockName: '하이트진로',
        priceAtNews: '21,200원',
        priceAfter: '27,520원',
        relatedStocks: [
            { name: '롯데칠성', price: '158,000원', tag: '국내 주류 경쟁' },
            { name: '모나미', price: '3,850원', tag: '국산 문구 불매 테마' },
            { name: '신성통상 (탑텐)', price: '1,420원', tag: '유니클로 대체 의류' }
        ]
    },
    bof_2019_07: {
        stockName: '신라젠',
        priceAtNews: '44,550원',
        priceAfter: '31,185원 (하한가)',
        relatedStocks: [
            { name: '헬릭스미스', price: '168,000원', tag: '코스닥 신약 개발' },
            { name: '에이치엘비', price: '34,200원', tag: '항암 신약 바이오' },
            { name: '메지온', price: '118,000원', tag: '임상 3상 바이오' }
        ]
    },
    bof_2019_08: {
        stockName: '우버 (Uber)',
        priceAtNews: '$45.00 (공모가)',
        priceAfter: '$38.43',
        relatedStocks: [
            { name: '리프트 (Lyft)', price: '$56.20', tag: '미국 차량공유 2위' },
            { name: '카카오', price: '125,000원', tag: '카카오모빌리티' },
            { name: '소프트뱅크 그룹', price: '¥5,420', tag: '우버 주요 투자자' }
        ]
    },
    bof_2019_09: {
        stockName: '현대중공업지주 (현 HD현대)',
        priceAtNews: '348,000원 (분할전)',
        priceAfter: '391,150원',
        relatedStocks: [
            { name: '대우조선해양', price: '33,400원', tag: '피인수 대상 조선' },
            { name: '삼성중공업', price: '8,920원', tag: '경쟁 대형 조선사' },
            { name: 'HSD엔진', price: '4,850원', tag: '선박 엔진 제조' }
        ]
    },
    bof_2019_10: {
        stockName: '에릭슨 (Ericsson)',
        priceAtNews: '$9.15',
        priceAfter: '$10.15',
        relatedStocks: [
            { name: '삼성전자', price: '45,500원', tag: '스마트폰·5G 반사이익' },
            { name: '노키아 (Nokia)', price: '$5.05', tag: '유럽 5G 통신장비' },
            { name: '오이솔루션', price: '46,800원', tag: '5G 광트랜시버' }
        ]
    },

    // ==================== 2020년 ====================
    bof_2020_01: {
        stockName: '대한항공',
        priceAtNews: '23,800원',
        priceAfter: '16,800원',
        relatedStocks: [
            { name: '아시아나항공', price: '4,420원', tag: '국내 대형 항공' },
            { name: '제주항공', price: '19,800원', tag: '저비용 항공사' },
            { name: '모두투어', price: '14,500원', tag: '해외여행 패키지' }
        ]
    },
    bof_2020_02: {
        stockName: '줌 비디오 (Zoom)',
        priceAtNews: '$146.50',
        priceAfter: '$217.55',
        relatedStocks: [
            { name: '알서포트', price: '6,850원', tag: '국내 원격근무 SW' },
            { name: '마이크로소프트', price: '$174.00', tag: '팀즈(Teams) 운영' },
            { name: '슬랙 (Slack)', price: '$26.80', tag: '기업용 메신저' }
        ]
    },
    bof_2020_03: {
        stockName: '씨젠',
        priceAtNews: '108,500원',
        priceAfter: '153,200원',
        relatedStocks: [
            { name: '랩지노믹스', price: '26,400원', tag: '코로나 진단키트' },
            { name: '수젠텍', price: '28,900원', tag: '신속 진단키트' },
            { name: '휴마시스', price: '7,450원', tag: '자가진단 키트' }
        ]
    },
    bof_2020_04: {
        stockName: '넷플릭스 (Netflix)',
        priceAtNews: '$514.70',
        priceAfter: '$470.40',
        relatedStocks: [
            { name: '줌 비디오 (Zoom)', price: '$500.10', tag: '비대면 수혜주' },
            { name: '펠로톤 (Peloton)', price: '$125.40', tag: '홈트레이닝 기기' },
            { name: '카니발 (크루즈)', price: '$13.80', tag: '리오프닝(반대 흐름)' }
        ]
    },
    bof_2020_05: {
        stockName: '테슬라 (Tesla)',
        priceAtNews: '$1,485.00 (분할전)',
        priceAfter: '$1,877.00',
        relatedStocks: [
            { name: '애플 (Apple)', price: '$452.00 (분할전)', tag: '4대 1 액면분할' },
            { name: 'LG화학', price: '685,000원', tag: '테슬라 배터리 공급' },
            { name: '명신산업', price: '비상장(IPO 준비)', tag: '테슬라 차체 부품' }
        ]
    },
    bof_2020_06: {
        stockName: '엑슨모빌 (ExxonMobil)',
        priceAtNews: '$43.20',
        priceAfter: '$36.20',
        relatedStocks: [
            { name: '셰브론 (Chevron)', price: '$87.40', tag: '미국 대형 석유사' },
            { name: 'S-Oil', price: '68,500원', tag: '국내 정유사' },
            { name: 'GS', price: '38,400원', tag: 'GS칼텍스 모회사' }
        ]
    },
    bof_2020_07: {
        stockName: '농심',
        priceAtNews: '312,000원',
        priceAfter: '392,500원',
        relatedStocks: [
            { name: '오뚜기', price: '558,000원', tag: '국내 라면·간편식' },
            { name: '삼양식품', price: '114,000원', tag: '불닭볶음면 수출' },
            { name: '풀무원', price: '16,800원', tag: '냉동 간편식' }
        ]
    },
    bof_2020_08: {
        stockName: 'LVMH (루이비통)',
        priceAtNews: '€385.00',
        priceAfter: '€467.40',
        relatedStocks: [
            { name: '에르메스 (Hermes)', price: '€748.00', tag: '초고가 명품' },
            { name: '케링 (구찌)', price: '€485.00', tag: '글로벌 명품 그룹' },
            { name: '신세계', price: '224,000원', tag: '국내 명품 백화점' }
        ]
    },
    bof_2020_09: {
        stockName: '하이브 (구 빅히트)',
        priceAtNews: '351,000원 (상장 고점)',
        priceAfter: '253,400원',
        relatedStocks: [
            { name: '디피씨', price: '18,200원', tag: '스틱인베스트먼트' },
            { name: '초록뱀미디어', price: '3,140원', tag: 'BTS 드라마 관련' },
            { name: 'YG PLUS', price: '6,850원', tag: '음반 유통 협력' }
        ]
    },
    bof_2020_10: {
        stockName: '한국조선해양 (현 HD한국조선해양)',
        priceAtNews: '82,400원',
        priceAfter: '97,650원',
        relatedStocks: [
            { name: '삼성중공업', price: '5,420원', tag: 'LNG선 공동 수주' },
            { name: '대우조선해양', price: '23,800원', tag: 'LNG선 3사' },
            { name: '한국카본', price: '9,850원', tag: 'LNG 보냉재 핵심' }
        ]
    },

    // ==================== 2021년 ====================
    bof_2021_01: {
        stockName: '버킷스튜디오 / 쇼박스 (오징어게임 관련)',
        priceAtNews: '3,480원 (버킷스튜디오)',
        priceAfter: '4,570원',
        relatedStocks: [
            { name: '덱스터', price: '18,400원', tag: 'VFX 특수효과' },
            { name: '위지윅스튜디오', price: '22,600원', tag: '영상 특수효과' },
            { name: '스튜디오드래곤', price: '92,500원', tag: 'K-드라마 대표주' }
        ]
    },
    bof_2021_02: {
        stockName: '테슬라 (Tesla)',
        priceAtNews: '$909.60 (분할전)',
        priceAfter: '$1,108.00',
        relatedStocks: [
            { name: '엘앤에프', price: '214,000원', tag: '테슬라 양극재' },
            { name: '에코프로비엠', price: '445,000원', tag: '2차전지 양극재' },
            { name: '리비안 (Rivian)', price: '비상장(상장 임박)', tag: '전기 픽업트럭' }
        ]
    },
    bof_2021_03: {
        stockName: 'HMM',
        priceAtNews: '38,500원',
        priceAfter: '48,350원',
        relatedStocks: [
            { name: '팬오션', price: '7,450원', tag: '벌크 해운 대표' },
            { name: '대한해운', price: '3,280원', tag: '해운 물류' },
            { name: 'KSS해운', price: '12,600원', tag: '특수 가스 운반선' }
        ]
    },
    bof_2021_04: {
        stockName: '코인베이스 (Coinbase)',
        priceAtNews: '$294.00',
        priceAfter: '$230.80',
        relatedStocks: [
            { name: '마이크로스트래티지', price: '$595.00', tag: '비트코인 대량 보유' },
            { name: '우리기술투자', price: '9,450원', tag: '업비트(두나무) 지분' },
            { name: '비덴트', price: '11,800원', tag: '빗썸 관련주' }
        ]
    },
    bof_2021_05: {
        stockName: '한화에어로스페이스',
        priceAtNews: '47,800원',
        priceAfter: '53,150원',
        relatedStocks: [
            { name: '한국항공우주 (KAI)', price: '31,400원', tag: '누리호 체계 총조립' },
            { name: '비츠로테크', price: '11,200원', tag: '액체로켓 연소기' },
            { name: '쎄트렉아이', price: '51,600원', tag: '인공위성 제조' }
        ]
    },
    bof_2021_06: {
        stockName: '현대차',
        priceAtNews: '218,000원',
        priceAfter: '249,200원',
        relatedStocks: [
            { name: '기아', price: '81,400원', tag: 'SUV·고급차 호황' },
            { name: '현대모비스', price: '296,000원', tag: '핵심 자동차 부품' },
            { name: '토요타 (Toyota)', price: '¥8,420', tag: '글로벌 완성차' }
        ]
    },
    bof_2021_07: {
        stockName: '카카오',
        priceAtNews: '154,000원',
        priceAfter: '118,900원',
        relatedStocks: [
            { name: '카카오뱅크', price: '82,400원', tag: '인터넷 은행 계열' },
            { name: '네이버 (NAVER)', price: '448,000원', tag: '국내 빅테크 플랫폼' },
            { name: '카카오게임즈', price: '76,500원', tag: '게임 자회사' }
        ]
    },
    bof_2021_08: {
        stockName: '알리바바 (Alibaba)',
        priceAtNews: '$212.00',
        priceAfter: '$156.00',
        relatedStocks: [
            { name: '텐센트 (Tencent)', price: 'HK$554.00', tag: '중국 게임·메신저' },
            { name: '징동닷컴 (JD.com)', price: '$74.50', tag: '중국 이커머스' },
            { name: '메이투안', price: 'HK$285.00', tag: '중국 배달 플랫폼' }
        ]
    },
    bof_2021_09: {
        stockName: '모더나 (Moderna)',
        priceAtNews: '$118.40',
        priceAfter: '$170.70',
        relatedStocks: [
            { name: '화이자 (Pfizer)', price: '$36.80', tag: 'mRNA 백신 파트너' },
            { name: '바이오엔테크 (BNTX)', price: '$98.50', tag: '독일 mRNA 개발' },
            { name: '에스티팜', price: '98,400원', tag: '국내 mRNA 원료' }
        ]
    },
    bof_2021_10: {
        stockName: '오뚜기',
        priceAtNews: '478,000원',
        priceAfter: '538,700원',
        relatedStocks: [
            { name: '농심', price: '286,000원', tag: '라면 가격 인상' },
            { name: '삼양식품', price: '86,500원', tag: '라면·스낵 제조' },
            { name: '오리온', price: '118,000원', tag: '글로벌 제과' }
        ]
    },

    // ==================== 2022년 ====================
    bof_2022_01: {
        stockName: 'S-Oil',
        priceAtNews: '88,400원',
        priceAfter: '104,200원',
        relatedStocks: [
            { name: 'SK이노베이션', price: '214,000원', tag: '정유·에너지' },
            { name: 'GS', price: '41,200원', tag: 'GS칼텍스 지주' },
            { name: '흥구석유', price: '8,450원', tag: '유가 급등 테마' }
        ]
    },
    bof_2022_02: {
        stockName: '네이버 (NAVER)',
        priceAtNews: '268,000원',
        priceAfter: '216,500원',
        relatedStocks: [
            { name: '카카오', price: '79,500원', tag: '국내 IT 성장주' },
            { name: '메타 (Meta)', price: '$174.00', tag: '미국 빅테크' },
            { name: '크래프톤', price: '245,000원', tag: '고평가 게임 성장주' }
        ]
    },
    bof_2022_03: {
        stockName: 'KB금융',
        priceAtNews: '49,200원',
        priceAfter: '55,250원',
        relatedStocks: [
            { name: '신한지주', price: '37,800원', tag: '시중 은행 지주' },
            { name: '하나금융지주', price: '41,500원', tag: '고배당 은행주' },
            { name: '우리금융지주', price: '12,800원', tag: '이자 수익 확대' }
        ]
    },
    bof_2022_04: {
        stockName: 'SPC삼립',
        priceAtNews: '82,400원',
        priceAfter: '74,400원',
        relatedStocks: [
            { name: '롯데제과 (현 롯데웰푸드)', price: '124,000원', tag: '제과·빙과 원가 부담' },
            { name: '크라운제과', price: '9,850원', tag: '내수 제과' },
            { name: '대한제분', price: '164,000원', tag: '밀가루 제분(곡물주)' }
        ]
    },
    bof_2022_05: {
        stockName: '현대로템',
        priceAtNews: '22,400원',
        priceAfter: '30,550원',
        relatedStocks: [
            { name: '한화에어로스페이스', price: '58,400원', tag: 'K9 자주포 수출' },
            { name: '한국항공우주 (KAI)', price: '51,200원', tag: 'FA-50 전투기' },
            { name: '풍산', price: '29,800원', tag: '포탄·탄약 공급' }
        ]
    },
    bof_2022_06: {
        stockName: '넷플릭스 (Netflix)',
        priceAtNews: '$348.60',
        priceAfter: '$226.20',
        relatedStocks: [
            { name: '월트 디즈니', price: '$131.50', tag: '디즈니+ 경쟁' },
            { name: '로쿠 (Roku)', price: '$112.40', tag: '스트리밍 기기' },
            { name: '스튜디오드래곤', price: '86,500원', tag: '국내 드라마 제작' }
        ]
    },
    bof_2022_07: {
        stockName: '카카오',
        priceAtNews: '51,400원',
        priceAfter: '46,670원',
        relatedStocks: [
            { name: '카카오페이', price: '38,400원', tag: '결제 서비스 마비' },
            { name: '카카오뱅크', price: '18,200원', tag: '금융 계열사' },
            { name: 'SK C&C (SK㈜)', price: '204,000원', tag: '판교 데이터센터 운영' }
        ]
    },
    bof_2022_08: {
        stockName: 'GS건설',
        priceAtNews: '24,800원',
        priceAfter: '20,630원',
        relatedStocks: [
            { name: '태영건설', price: '4,850원', tag: 'PF 비중 높은 건설' },
            { name: '대우건설', price: '4,520원', tag: '국내 주택 건설' },
            { name: 'HDC현대산업개발', price: '10,400원', tag: '주택 분양 건설' }
        ]
    },
    bof_2022_09: {
        stockName: 'LG에너지솔루션',
        priceAtNews: '442,000원',
        priceAfter: '550,300원',
        relatedStocks: [
            { name: '삼성SDI', price: '584,000원', tag: '북미 합작공장' },
            { name: '포스코퓨처엠', price: '152,000원', tag: '비중국 음극재·양극재' },
            { name: '한화솔루션', price: '44,800원', tag: '미국 태양광 보조금' }
        ]
    },
    bof_2022_10: {
        stockName: '에스디바이오센서',
        priceAtNews: '49,200원',
        priceAfter: '35,230원',
        relatedStocks: [
            { name: '씨젠', price: '44,800원', tag: 'PCR 진단키트' },
            { name: 'SK바이오사이언스', price: '128,000원', tag: '코로나 백신 위탁' },
            { name: '모두투어', price: '21,400원', tag: '해외여행(반대 흐름)' }
        ]
    },

    // ==================== 2023년 ====================
    bof_2023_01: {
        stockName: 'SK하이닉스',
        priceAtNews: '91,200원',
        priceAfter: '118,100원',
        relatedStocks: [
            { name: '한미반도체', price: '16,400원', tag: 'HBM 필수 본더 장비' },
            { name: '이수페타시스', price: '8,250원', tag: 'AI 서버 초다층 기판' },
            { name: '엔비디아 (NVIDIA)', price: '$218.00', tag: 'AI GPU 고객사' }
        ]
    },
    bof_2023_02: {
        stockName: '노보 노디스크 (Novo Nordisk)',
        priceAtNews: '$162.40 (분할전)',
        priceAfter: '$202.50',
        relatedStocks: [
            { name: '일라이 릴리 (Eli Lilly)', price: '$428.00', tag: '마운자로 비만약' },
            { name: '펩트론', price: '14,200원', tag: '국내 장기지속형 비만' },
            { name: '한미약품', price: '312,000원', tag: '국내 비만 신약' }
        ]
    },
    bof_2023_03: {
        stockName: '에코프로',
        priceAtNews: '1,260,000원 (분할전)',
        priceAfter: '969,000원',
        relatedStocks: [
            { name: '에코프로비엠', price: '348,000원', tag: '2차전지 양극재' },
            { name: '포스코퓨처엠', price: '452,000원', tag: '양극재·음극재' },
            { name: '금양', price: '132,000원', tag: '리튬 광산 테마' }
        ]
    },
    bof_2023_04: {
        stockName: '엔씨소프트',
        priceAtNews: '254,000원',
        priceAfter: '217,200원',
        relatedStocks: [
            { name: '넷마블', price: '44,800원', tag: '모바일 MMORPG' },
            { name: '카카오게임즈', price: '26,400원', tag: '신작 게임 퍼블리싱' },
            { name: '위메이드', price: '39,200원', tag: 'MMORPG 개발' }
        ]
    },
    bof_2023_05: {
        stockName: 'G마켓(이마트) / 11번가(SK스퀘어)',
        priceAtNews: '74,200원 (이마트 기준)',
        priceAfter: '63,200원',
        relatedStocks: [
            { name: '롯데쇼핑', price: '76,800원', tag: '롯데온 이커머스' },
            { name: '카페24', price: '14,200원', tag: '쇼핑몰 호스팅' },
            { name: 'CJ대한통운', price: '82,500원', tag: '알리 택배 물량 수혜' }
        ]
    },
    bof_2023_06: {
        stockName: '퍼스트리퍼블릭은행 (FRC) / 미국 지역은행',
        priceAtNews: '$115.00 (사태 직전)',
        priceAfter: '$34.20 (연쇄 급락)',
        relatedStocks: [
            { name: '팩웨스트 뱅코프', price: '$26.40', tag: '미국 지역은행' },
            { name: '웨스턴 얼라이언스', price: '$68.50', tag: '미국 중소 은행' },
            { name: 'JP모건 체이스', price: '$136.00', tag: '미국 초대형 은행' }
        ]
    },
    bof_2023_07: {
        stockName: '신성델타테크 (초전도체 테마)',
        priceAtNews: '58,400원',
        priceAfter: '39,400원',
        relatedStocks: [
            { name: '서남', price: '13,200원', tag: '초전도 선재 제조' },
            { name: '덕성', price: '11,800원', tag: '초전도체 테마주' },
            { name: '파워로직스', price: '15,400원', tag: '지분 보유 테마' }
        ]
    },
    bof_2023_08: {
        stockName: '삼성E&A (구 삼성엔지니어링)',
        priceAtNews: '28,400원',
        priceAfter: '33,030원',
        relatedStocks: [
            { name: '현대건설', price: '38,600원', tag: '사우디 아람코 수주' },
            { name: '한미글로벌', price: '26,800원', tag: '네옴시티 PM 용역' },
            { name: '희림', price: '9,450원', tag: '건축 설계·감리' }
        ]
    },
    bof_2023_09: {
        stockName: '롯데칠성',
        priceAtNews: '136,500원',
        priceAfter: '154,800원',
        relatedStocks: [
            { name: '코카콜라 (Coca-Cola)', price: '$57.40', tag: '글로벌 제로 음료' },
            { name: '하이트진로', price: '21,200원', tag: '소주 경쟁사' },
            { name: '삼양사', price: '48,500원', tag: '대체감미료 알룰로스' }
        ]
    },
    bof_2023_10: {
        stockName: '한국항공우주 (KAI)',
        priceAtNews: '51,200원',
        priceAfter: '59,180원',
        relatedStocks: [
            { name: '한화에어로스페이스', price: '108,500원', tag: 'KF-21 엔진 제작' },
            { name: '한화시스템', price: '14,800원', tag: 'AESA 레이다 개발' },
            { name: 'LIG넥스원', price: '84,200원', tag: '전투기 무장·전자전' }
        ]
    },

    // ==================== 2024년 ====================
    bof_2024_01: {
        stockName: '삼양식품',
        priceAtNews: '342,000원',
        priceAfter: '475,000원',
        relatedStocks: [
            { name: '농심', price: '412,000원', tag: '글로벌 K-라면' },
            { name: 'CJ제일제당', price: '338,000원', tag: '비비고 만두 수출' },
            { name: '빙그레', price: '76,500원', tag: '메로나 미국 수출' }
        ]
    },
    bof_2024_02: {
        stockName: 'HD현대일렉트릭',
        priceAtNews: '268,000원',
        priceAfter: '351,600원',
        relatedStocks: [
            { name: '효성중공업', price: '342,000원', tag: '초고압 변압기' },
            { name: 'LS ELECTRIC', price: '198,000원', tag: '배전반·전력기기' },
            { name: '대한전선', price: '16,400원', tag: '초고압 전력 케이블' }
        ]
    },
    bof_2024_03: {
        stockName: '엔비디아 (NVIDIA)',
        priceAtNews: '$125.60',
        priceAfter: '$117.56',
        relatedStocks: [
            { name: 'TSMC', price: '$171.20', tag: 'AI 칩 파운드리' },
            { name: '브로드컴 (Broadcom)', price: '$162.40', tag: '맞춤형 AI 반도체' },
            { name: 'SK하이닉스', price: '179,000원', tag: 'HBM 공급사' }
        ]
    },
    bof_2024_04: {
        stockName: '허쉬 (Hershey)',
        priceAtNews: '$194.50',
        priceAfter: '$171.55',
        relatedStocks: [
            { name: '몬델리즈 (오레오)', price: '$71.80', tag: '글로벌 제과' },
            { name: '롯데웰푸드', price: '148,000원', tag: '가나초콜릿·빼빼로' },
            { name: '네슬레 (Nestle)', price: 'CHF 86.20', tag: '글로벌 식품' }
        ]
    },
    bof_2024_05: {
        stockName: '뉴몬트 (Newmont)',
        priceAtNews: '$48.50',
        priceAfter: '$55.58',
        relatedStocks: [
            { name: '배릭골드 (Barrick)', price: '$19.80', tag: '글로벌 금광 2위' },
            { name: 'ACE KRX금현물 ETF', price: '16,450원', tag: '국내 금 현물 투자' },
            { name: '고려아연', price: '545,000원', tag: '귀금속·비철금속' }
        ]
    },
    bof_2024_06: {
        stockName: '하이브 (HYBE)',
        priceAtNews: '230,500원',
        priceAfter: '193,400원',
        relatedStocks: [
            { name: 'JYP Ent.', price: '68,200원', tag: '국내 K-POP 경쟁' },
            { name: '에스엠 (SM)', price: '79,400원', tag: '국내 엔터 대형주' },
            { name: '와이지엔터테인먼트', price: '43,800원', tag: 'K-POP 기획사' }
        ]
    },
    bof_2024_07: {
        stockName: '쿠팡 (Coupang)',
        priceAtNews: '$20.80',
        priceAfter: '$23.17',
        relatedStocks: [
            { name: '네이버 (NAVER)', price: '172,000원', tag: '국내 이커머스 1~2위' },
            { name: 'CJ대한통운', price: '96,400원', tag: '이커머스 물류' },
            { name: '다날 / KG이니시스', price: '11,200원', tag: 'PG 결제 대행(피해)' }
        ]
    },
    bof_2024_08: {
        stockName: '유한양행',
        priceAtNews: '94,200원',
        priceAfter: '138,000원',
        relatedStocks: [
            { name: '오스코텍', price: '38,400원', tag: '렉라자 원개발사' },
            { name: '존슨앤드존슨 (J&J)', price: '$161.50', tag: '글로벌 판권 보유' },
            { name: '알테오젠', price: '312,000원', tag: '국내 바이오 대장주' }
        ]
    },
    bof_2024_09: {
        stockName: '현대차',
        priceAtNews: '198,000원',
        priceAfter: '243,100원',
        relatedStocks: [
            { name: '기아', price: '99,500원', tag: '저PBR·자사주 소각' },
            { name: 'KB금융', price: '56,800원', tag: '금융 밸류업 대표' },
            { name: '삼성물산', price: '132,000원', tag: '지주사 밸류업' }
        ]
    },
    bof_2024_10: {
        stockName: '삼성전자',
        priceAtNews: '61,500원',
        priceAfter: '50,200원',
        relatedStocks: [
            { name: 'SK하이닉스', price: '184,000원', tag: 'HBM 선도 경쟁사' },
            { name: 'DB하이텍', price: '38,400원', tag: '국내 파운드리' },
            { name: '리노공업', price: '178,000원', tag: '반도체 테스트 소켓' }
        ]
    },

    // ==================== 2025년 ====================
    bof_2025_01: {
        stockName: '엔비디아 (NVIDIA)',
        priceAtNews: '$142.60',
        priceAfter: '$118.50',
        relatedStocks: [
            { name: '브로드컴 (Broadcom)', price: '$244.00', tag: 'AI 네트워크 칩' },
            { name: 'SK하이닉스', price: '221,000원', tag: 'AI 메모리 공급' },
            { name: '네이버 (NAVER)', price: '204,000원', tag: 'AI SW 수혜(반대 흐름)' }
        ]
    },
    bof_2025_02: {
        stockName: 'HD한국조선해양',
        priceAtNews: '218,000원',
        priceAfter: '260,300원',
        relatedStocks: [
            { name: '한화오션', price: '58,400원', tag: '특수선·LNG선' },
            { name: '삼성중공업', price: '12,600원', tag: 'FLNG 해양플랜트' },
            { name: 'HD현대마린엔진', price: '28,500원', tag: '선박 친환경 엔진' }
        ]
    },
    bof_2025_03: {
        stockName: '코스맥스',
        priceAtNews: '154,000원',
        priceAfter: '188,000원',
        relatedStocks: [
            { name: '한국콜마', price: '64,200원', tag: '화장품 ODM 양강' },
            { name: '실리콘투', price: '31,800원', tag: 'K-뷰티 미국 유통' },
            { name: '에이피알 (APR)', price: '56,400원', tag: '뷰티 디바이스' }
        ]
    },
    bof_2025_04: {
        stockName: '에이비엘바이오 / 국내 신약 바이오주',
        priceAtNews: '42,500원',
        priceAfter: '36,800원',
        relatedStocks: [
            { name: '리가켐바이오', price: '108,000원', tag: 'ADC 항암 신약' },
            { name: '알테오젠', price: '368,000원', tag: 'SC 제형 플랫폼' },
            { name: '오름테라퓨틱', price: '32,400원', tag: '신약 기술수출' }
        ]
    },
    bof_2025_05: {
        stockName: '쿠팡 (Coupang)',
        priceAtNews: '$22.40',
        priceAfter: '$25.94',
        relatedStocks: [
            { name: '네이버 (NAVER)', price: '192,000원', tag: '네이버플러스 멤버십' },
            { name: '신세계 (SSG)', price: '158,000원', tag: '신세계유니버스' },
            { name: 'CJ대한통운', price: '92,000원', tag: '주7일 배송 경쟁' }
        ]
    },
    bof_2025_06: {
        stockName: '한화에어로스페이스',
        priceAtNews: '612,000원',
        priceAfter: '821,300원',
        relatedStocks: [
            { name: '라인메탈 (Rheinmetall)', price: '€1,120', tag: '독일 유럽 방산 1위' },
            { name: '현대로템', price: '84,500원', tag: 'K2 전차 유럽 수출' },
            { name: 'LIG넥스원', price: '286,000원', tag: '방공 미사일 천궁' }
        ]
    },
    bof_2025_07: {
        stockName: '현대차 / 기아 (대미 수출 완성차)',
        priceAtNews: '214,000원 (현대차 기준)',
        priceAfter: '184,500원',
        relatedStocks: [
            { name: '기아', price: '98,400원', tag: '미국 수출 비중 높음' },
            { name: 'HL만도', price: '39,200원', tag: '자동차 부품 수출' },
            { name: 'GM (제너럴모터스)', price: '$48.50', tag: '멕시코 생산 관세' }
        ]
    },
    bof_2025_08: {
        stockName: '에스엠 (SM)',
        priceAtNews: '89,400원',
        priceAfter: '106,100원',
        relatedStocks: [
            { name: '와이지엔터테인먼트', price: '56,200원', tag: '블랙핑크·베이비몬스터' },
            { name: 'JYP Ent.', price: '76,800원', tag: '중국 활동 확대 기대' },
            { name: '디어유', price: '38,400원', tag: '팬 플랫폼 버블' }
        ]
    },
    bof_2025_09: {
        stockName: '두산에너빌리티',
        priceAtNews: '24,800원',
        priceAfter: '31,600원',
        relatedStocks: [
            { name: '뉴스케일파워 (SMR)', price: '$18.40', tag: '미국 SMR 개발사' },
            { name: '오클로 (Oklo)', price: '$26.50', tag: '샘 알트만 투자 SMR' },
            { name: '현대건설', price: '34,200원', tag: '원전 시공 전문' }
        ]
    },
    bof_2025_10: {
        stockName: '구글 (알파벳 Alphabet)',
        priceAtNews: '$178.40',
        priceAfter: '$161.45',
        relatedStocks: [
            { name: '마이크로소프트', price: '$442.00', tag: '오픈AI 최대 파트너' },
            { name: '네이버 (NAVER)', price: '188,000원', tag: '국내 검색 포털' },
            { name: '메타 (Meta)', price: '$618.00', tag: 'AI 광고 플랫폼' }
        ]
    }
};
