import {languageNotes} from './language-notes.js';

export const languages = [
  {id:'vi', name:'베트남어', english:'Vietnamese', hello:'Xin chào!', flag:'🇻🇳', country:'베트남'},
  {id:'zh', name:'중국어', english:'Chinese', hello:'你好!', flag:'🇨🇳', country:'중국'},
  {id:'ru', name:'러시아어', english:'Russian', hello:'Привет!', flag:'🇷🇺', country:'러시아'},
  {id:'mn', name:'몽골어', english:'Mongolian', hello:'Сайн байна уу!', flag:'🇲🇳', country:'몽골'},
  {id:'my',name:'미얀마어',english:'Burmese',hello:'မင်္ဂလာပါ',flag:'🇲🇲',country:'미얀마'},
  {id:'es',name:'스페인어',english:'Spanish',hello:'¡Hola!',flag:'🌐',country:'스페인어권',guide:{
    regions:'스페인, 온두라스, 멕시코 등 라틴아메리카 여러 나라와 적도 기니에서 공용어로 쓰여요.',
    communities:'스페인어권의 여러 공동체가 모어로 쓰며, 미국에도 큰 스페인어 사용 공동체가 있어요.',
    speakers:'모어 화자 약 5억 2천만 명 · 세르반테스 연구소 2025년 추정',
    family:'인도유럽어족의 로망스어군에 속해 포르투갈어·이탈리아어와 가까워요.',
    comparison:'영어와 같은 라틴 문자를 쓰고, 주어가 드러나는 기본 문장은 영어처럼 주어–동사–목적어 순서를 자주 써요.',
    learning:'인사와 자기소개를 먼저 익히고, 말하는 사람과 시점에 따라 달라지는 동사 형태를 짧은 문장으로 연습해 보세요.',
    sources:['https://observatoriodelespanol.cervantes.org/documentos/2025_el-espanol-lengua-para-el-mundo-2025_es_web-1-3.pdf','https://wals.info/valuesets/81A-spa'],
  }},
  {id:'uz',name:'우즈베크어',english:'Uzbek',hello:'Salom!',flag:'🇺🇿',country:'우즈베키스탄'},
  {id:'ar',name:'아랍어',english:'Arabic',hello:'مرحبًا',flag:'🌐',country:'아랍어권',guide:{
    regions:'중동과 북아프리카 여러 나라에서 공용어로 쓰이며, 유엔의 공용어 중 하나예요.',
    communities:'아랍어권의 여러 공동체에서 사용하며, 일상 대화의 표현은 지역마다 달라요.',
    speakers:'일상 사용자 4억 명 이상 · 유엔 아랍어의 날 자료 기준',
    family:'아프리카아시아어족의 셈어군에 속해 히브리어와 같은 계통이에요.',
    comparison:'영어나 한국어 교재에서 흔히 보는 가로쓰기와 달리 아랍 문자는 오른쪽에서 왼쪽으로 읽어요.',
    learning:'뉴스와 글에 쓰이는 현대 표준 아랍어와 관심 지역의 일상 말투 중 무엇부터 배울지 정해 보세요.',
    sources:['https://www.un.org/en/node/139271','https://languages.un.org/en/six-official-un-languages'],
  }},
  {id:'ja',name:'일본어',english:'Japanese',hello:'こんにちは',flag:'🇯🇵',country:'일본'},
  {id:'id',name:'인도네시아어',english:'Indonesian',hello:'Halo!',flag:'🇮🇩',country:'인도네시아'},
  {id:'bn',name:'벵골어',english:'Bengali',hello:'নমস্কার',flag:'🇧🇩',country:'방글라데시'},
  {id:'tl',name:'필리핀어',english:'Filipino',hello:'Kumusta!',flag:'🇵🇭',country:'필리핀'},
  {id:'th',name:'태국어',english:'Thai',hello:'สวัสดี',flag:'🇹🇭',country:'태국'},
  {id:'en',name:'영어',english:'English',hello:'Hello!',flag:'🌐',country:'영어권',guide:{
    regions:'영국, 캐나다, 호주, 인도 등 여러 나라에서 공용어나 공공기관의 주요 언어로 쓰여요.',
    communities:'여러 지역에서 모어로 쓰이며, 서로 다른 모어를 가진 사람들 사이의 공통어로도 널리 쓰여요.',
    speakers:'전 세계 사용 인구 약 23억 명 · 영국문화원 『Future of English』 추정',
    family:'인도유럽어족의 게르만어군에 속해 네덜란드어·독일어와 같은 계통이에요.',
    comparison:'한국어는 기본적으로 동사가 문장 끝에 오지만, 영어는 기본 평서문에서 동사가 목적어보다 앞에 와요.',
    learning:'자기소개, 질문하기처럼 실제로 쓸 문장으로 시작하고 철자와 발음을 함께 익혀 보세요.',
    sources:['https://www.britishcouncil.org/future-of-english','https://wals.info/valuesets/81A-eng'],
  }},
  {id:'ko',name:'한국어',english:'Korean',hello:'안녕하세요!',flag:'🇰🇷',country:'한국'},
  {id:'si',name:'신할리어',english:'Sinhala',hello:'ආයුබෝවන්!',flag:'🇱🇰',country:'스리랑카',guide:{
    regions:'스리랑카에서 널리 쓰이는 공용어예요. 해외 스리랑카계 공동체에서도 사용해요.',
    communities:'신할라족이 주로 모어로 쓰며, 스리랑카의 다른 공동체에서도 제2언어로 쓰여요.',
    speakers:'모어 화자 약 1,600만 명 · University of Moratuwa 연구 자료의 추정치',
    family:'인도아리아어군에 속하며 몰디브의 디베히어와 계통상 가까워요.',
    comparison:'기본 어순이 주어–목적어–동사로, 한국어처럼 동사가 문장 끝에 오는 점이 익숙할 수 있어요.',
    learning:'신할리어 문자를 새로 익혀야 하고, 일상 말투와 글에 쓰는 표현에 차이가 있어요. 회화가 목표라면 인사와 자기소개를 듣고 따라 말하는 것부터 시작해 보세요.',
    sources:['https://openreview.net/pdf/d845f80aea637003f32c46dccfc3e3fe3ba43098.pdf','https://www.parliament.lk/files/pdf/constitution.pdf','https://asjp.clld.org/languages/SINHALA','https://wals.info/valuesets/81A-snh','https://asianstudies.cornell.edu/research/sinhala'],
  }},
].map(language=>languageNotes[language.id]?{...language,guide:languageNotes[language.id]}:language);
export const lessonTypes = [
  {id:'free',name:'Free Talk',ko:'마음이 통하는 자유로운 대화',desc:'일상, 음식, 취미. 관심 있는 이야기로 말문을 열고, 선생님의 생활 속 문화를 만나요.',icon:'chat',color:'mint',topics:['일상','음식','문화'],prep:'나누고 싶은 이야기 하나와 편안한 마음',flow:'인사와 근황 나누기 → 관심 주제로 대화하기 → 오늘의 표현 정리'},
  {id:'purpose',name:'Purpose Course',ko:'떠나기 전, 나에게 꼭 필요한 배움',desc:'여행, 유학, 출장. 실제 상황에서 쓰는 표현과 현지의 생활 예절을 함께 익혀요.',icon:'compass',color:'peach',topics:['여행','유학','출장'],prep:'여행·유학·출장 중 나의 목적을 선택해 주세요',flow:'목적과 상황 확인 → 역할 대화와 표현 연습 → 현지 문화 팁'},
  {id:'book',name:'Book Talk',ko:'한 권의 이야기로 만나는 새로운 세계',desc:'동화책을 함께 읽으며 표현을 익히고, 책 속 문화와 선생님의 경험을 나눠요.',icon:'book',color:'butter',topics:['동화책','문화','가족'],prep:'함께 읽을 동화책 선택 · 별도 책 구매는 필요하지 않아요',flow:'읽기 전 이야기 → 함께 읽고 표현 익히기 → 문화 질문 나누기'},
];
export const books = [
  {id:'table',title:'함께 먹는 밥',subtitle:'다른 식탁, 같은 마음',lang:'vi',topic:'음식',level:'입문',scene:'table',color:'butter',summary:'새로 이사 온 이웃과 밥 한 그릇을 나누며 서로의 이야기를 듣는 하루. 익숙한 식탁에서 다른 문화를 만나요.',words:['cơm · 밥','cùng · 함께','hàng xóm · 이웃'],pages:[
    {ko:'새로운 이웃이 우리 집에 왔어요.',other:'Hàng xóm mới đến nhà chúng tôi.',scene:'🏡 🌿',q:'새로운 이웃을 만나면 어떤 인사를 하나요?'},
    {ko:'따뜻한 밥을 함께 나누었어요.',other:'Chúng tôi cùng ăn cơm.',scene:'🍚 🥢',q:'함께 먹고 싶은 음식은 무엇인가요?'},
    {ko:'서로의 이야기를 들려주었어요.',other:'Chúng tôi kể chuyện cho nhau nghe.',scene:'🫖 💬',q:'식탁에서 어떤 이야기를 나누나요?'},
    {ko:'다른 식탁에서도, 마음은 이어져요.',other:'Những bữa ăn kết nối chúng ta.',scene:'🏡 💛',q:'소개하고 싶은 우리 집 식사 문화가 있나요?'},
  ]},
  {id:'lantern',title:'우리 동네 작은 등불',subtitle:'인사 한마디가 켜지는 밤',lang:'zh',topic:'문화',level:'초급',scene:'lantern',color:'peach',summary:'작은 등불을 들고 동네를 걷는 아이가 새로운 친구를 만나요. 인사와 감사의 표현을 함께 읽는 창작 샘플이에요.',words:['你好 · 안녕하세요','朋友 · 친구','谢谢 · 고마워요'],pages:[
    {ko:'작은 등불을 켰어요.',other:'点亮一盏小灯。',scene:'🏮 🌙',q:'우리 동네의 밤은 어떤 모습인가요?'},
    {ko:'새로운 친구에게 인사했어요.',other:'向新朋友问好。',scene:'🏮 👋',q:'처음 만난 친구에게 어떤 말을 건네나요?'},
    {ko:'함께 걸으니 길이 더 환해졌어요.',other:'一起走，路更亮了。',scene:'🏮 🏡',q:'함께하고 싶은 사람이 있나요?'},
  ]},
  {id:'seasons',title:'계절이 보낸 편지',subtitle:'멀리 있어도 같은 하늘',lang:'ru',topic:'일상',level:'초급',scene:'seasons',color:'lilac',summary:'서로 다른 곳에 사는 친구들이 계절의 풍경을 편지로 보내요. 날씨와 하루를 표현하며 서로를 알아가는 이야기예요.',words:['привет · 안녕','снег · 눈','друг · 친구'],pages:[
    {ko:'친구에게 편지를 썼어요.',other:'Я написал письмо другу.',scene:'✉️ 🌷',q:'친구에게 어떤 풍경을 보여주고 싶나요?'},
    {ko:'우리 동네에는 눈이 왔어요.',other:'У нас выпал снег.',scene:'❄️ 🏡',q:'좋아하는 계절은 언제인가요?'},
    {ko:'같은 하늘 아래에서 다시 만나요.',other:'До встречи под одним небом.',scene:'🌤️ 💌',q:'다음 편지에는 무슨 이야기를 담을까요?'},
  ]},
  {id:'wind',title:'바람이 데려온 인사',subtitle:'초원에서 만난 새로운 친구',lang:'mn',topic:'여행',level:'입문',scene:'wind',color:'sky',summary:'초원을 걷던 아이가 바람을 따라 이웃을 만나요. 인사와 자연의 단어를 통해 몽골의 풍경을 상상해 보세요.',words:['Сайн уу · 안녕','салхи · 바람','гэр · 집'],pages:[
    {ko:'바람이 살랑 불어왔어요.',other:'Салхи зөөлөн үлээв.',scene:'🌾 ☁️',q:'바람이 불면 어떤 소리가 들리나요?'},
    {ko:'이웃에게 반갑게 인사했어요.',other:'Хөрштэйгөө мэндэллээ.',scene:'🏡 👋',q:'여행에서 먼저 건네고 싶은 인사는 무엇인가요?'},
    {ko:'함께 있으니 집처럼 편안했어요.',other:'Хамтдаа байхад гэртээ байгаа мэт байв.',scene:'🌾 💛',q:'어떤 곳에서 집처럼 편안한가요?'},
  ]},
];
export const notices = [
  {id:'welcome',tag:'서비스 안내',title:'반가워요! 새로운 아시안허브를 둘러보세요.',date:'2026.10.28',body:'이 공간은 언어와 문화의 경험을 연결하는 시제품입니다. 회원가입 없이 동화책과 강사, 수업을 살펴볼 수 있어요. 수업 신청은 로그인 후 체험할 수 있습니다. 모든 강사와 일정, 책은 예시이며 실제 수업을 운영하지 않습니다.'},
  {id:'referral',tag:'혜택 안내',title:'추천인 혜택은 운영 정책 확정 후 시작됩니다.',date:'2026.10.28',body:'추천인 코드를 등록하는 흐름을 준비했어요. 운영 정책이 확정되기 전에는 무료 수업을 자동 지급하지 않습니다. 마이페이지에서 적용 대기 상태를 확인할 수 있어요. 현재 실제 진행 중인 프로모션은 없습니다.'},
  {id:'content',tag:'콘텐츠 안내',title:'지금 만나는 동화책은 자체 창작 샘플이에요.',date:'2026.10.28',body:'공식 동화책 원본과 사용 권한을 확인하기 전까지 자체 창작한 짧은 이중언어 샘플을 제공합니다. 외국어 문장은 실제 교육에 활용하기 전 강사 검토가 필요합니다. 공식 강사 수업 영상도 승인된 원본을 받은 뒤 게시합니다.'},
];
