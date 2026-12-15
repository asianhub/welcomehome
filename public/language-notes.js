const wordOrder='https://wals.info/chapter/81';
const koreanOrder='한국어처럼 기본 문장에서 동사가 목적어 뒤에 오는 편이에요.';
const englishOrder='영어처럼 기본 문장에서 동사가 목적어보다 먼저 오는 편이에요.';

export const languageNotes={
 vi:{regions:'베트남에서 널리 쓰이고 해외 베트남계 공동체에서도 사용해요.',communities:'베트남의 여러 공동체가 일상 대화와 교육에서 써요.',comparison:englishOrder,learning:'인사와 숫자를 먼저 익히면서 성조가 달라지면 어떻게 들리는지 함께 연습해 보세요.',sources:['https://wals.info/valuesets/81A-vie']},
 zh:{regions:'표준 중국어는 중국 본토, 대만, 싱가포르 등에서 널리 쓰여요.',communities:'여러 지역의 중국어 사용 공동체가 있고, 일상 표현과 쓰는 한자에 지역별 차이가 있어요.',comparison:'표준 중국어는 영어처럼 주어–동사–목적어 순서가 기본이에요.',learning:'먼저 발음과 성조를 듣고, 선생님과 수업에서 사용할 지역 표현과 한자 표기를 정해 보세요.',sources:['https://wals.info/valuesets/81A-mnd','https://ws.mofa.gov.tw/001/Upload/402/relfile/20/422/39da6e63-06c8-4aa6-b9ca-ff58f36aa7ad.pdf']},
 ru:{regions:'러시아와 주변 여러 나라의 러시아어 사용 공동체에서 쓰여요.',comparison:'기본 어순은 영어와 비슷하지만, 문장에서 무엇을 강조하는지에 따라 단어 순서를 바꿀 수 있어요.',learning:'키릴 문자의 자주 나오는 글자와 인사를 먼저 익히고, 단어의 끝이 달라지는 형태는 짧은 문장 속에서 연습해 보세요.',sources:[wordOrder]},
 mn:{regions:'몽골과 중국 내몽골 등에서 다양한 몽골어 형태가 쓰여요.',communities:'몽골계 공동체마다 발음과 문자 사용에 차이가 있어요.',comparison:koreanOrder,learning:'선생님과 수업에서 다룰 지역의 발음과 문자를 먼저 확인하고, 인사와 자기소개부터 연습해 보세요.',sources:[wordOrder]},
 my:{regions:'미얀마에서 널리 쓰이고 해외 미얀마계 공동체에서도 사용해요.',communities:'버마족이 주로 모어로 쓰며, 미얀마의 여러 공동체 사이에서도 사용돼요.',comparison:koreanOrder,learning:'회화를 먼저 배우고 싶다면 인사와 자주 쓰는 짧은 문장을 듣고 따라 해 보세요. 글을 읽을 때는 미얀마 문자를 따로 익히면 좋아요.',sources:[wordOrder]},
 uz:{regions:'우즈베키스탄과 중앙아시아의 우즈베크계 공동체에서 쓰여요.',family:'튀르크어족에 속하며 위구르어와 계통상 가까워요.',comparison:koreanOrder,learning:'인사 표현으로 기본 어순을 익히고, 단어 끝에 붙는 요소가 뜻을 어떻게 바꾸는지 살펴보세요.',sources:[wordOrder]},
 ja:{regions:'일본과 해외 일본어 사용 공동체에서 주로 쓰여요.',comparison:koreanOrder,learning:'인사와 자기소개로 기본 어순을 익히고, 읽기는 히라가나부터 시작해 보세요.',sources:['https://wals.info/valuesets/81A-jpn']},
 id:{regions:'인도네시아의 여러 섬에서 두루 쓰여요.',communities:'여러 지역의 모어가 다른 공동체 사이를 잇는 공통어로도 쓰여요.',family:'오스트로네시아어족에 속하며 말레이어와 가까워요.',comparison:englishOrder,learning:'익숙한 라틴 문자로 인사와 숫자부터 읽어 보고, 단어에 붙는 접사는 자주 쓰는 문장으로 익혀 보세요.',sources:[wordOrder]},
 bn:{regions:'방글라데시와 인도의 서벵골 등에서 널리 쓰여요.',communities:'벵골계 공동체와 해외의 벵골어 사용 공동체가 써요.',speakers:'방글라데시 내 모어 화자 약 1억 5천만 명 · 유네스코 방글라데시 자료(2024)',family:'신할리어처럼 인도아리아어군에 속해요.',comparison:koreanOrder,learning:'일상 인사부터 말해 보고, 읽기를 배우고 싶다면 벵골 문자를 함께 익혀 보세요.',sources:['https://www.unesco.org/en/articles/preserving-linguistic-diversity-international-mother-language-day-2024-celebrates-multilingual?hub=66943',wordOrder]},
 tl:{regions:'필리핀의 여러 지역에서 공통어로 쓰여요.',communities:'필리핀어는 타갈로그어에 기반을 두며 지역별로 여러 모어를 쓰는 공동체가 공통으로 사용해요.',comparison:'타갈로그어에서는 영어와 달리 동사가 문장 앞에 오는 형태가 흔해요.',learning:'인사와 감사 표현을 직접 말해 보면서 자주 쓰는 문장 패턴부터 익혀 보세요.',sources:['https://wals.info/valuesets/81A-tag']},
 th:{regions:'태국에서 널리 쓰여요.',communities:'지역 말이 다른 태국의 여러 공동체 사이에서도 표준 태국어를 사용해요.',comparison:englishOrder,learning:'성조를 들어 구별하는 데 시간을 두고 인사와 주문 표현부터 말해 보세요. 읽기는 태국 문자를 함께 익히면 좋아요.',sources:[wordOrder]},
 ko:{regions:'한반도와 해외 한국어 사용 공동체에서 쓰여요.',comparison:'영어와 달리 기본 어순은 주어–목적어–동사예요.',learning:'한글의 글자 조합을 익힌 뒤, 인사와 자기소개로 상황에 맞는 말투를 연습해 보세요.',sources:[wordOrder]},
};
