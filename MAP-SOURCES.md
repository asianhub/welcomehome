# 지도와 글꼴

최신 지도는 러시아·몽골·중국·베트남 네 나라의 전체 다각형만 표시합니다. 범위는 경도 10~195도(음수 경도는 360도를 더해 연속 처리), 위도 2~85도입니다. 모든 경로점이 표시 범위 안에 있는지 검사해 사각 화면 경계에 잘리지 않도록 했습니다. 배경·사각형·클리핑·격자·마스크 없이 영토 경로 네 개만 있는 SVG입니다. 최신 글꼴은 기존 Noto Sans KR이며 Welcome home 로고는 800 굵기를 사용합니다. 아래 글꼴 실험 이력은 현재 로드하지 않습니다.

지도: Natural Earth 1:110m Admin 0 Countries, public domain. 원본: https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_admin_0_countries.geojson

`public/asia-map.svg`는 원본 좌표를 단순 등거리 원통 도법으로 투영해 만든 아시아 일부의 안내 지도입니다. 경계는 데이터셋의 표현을 따르며 정밀 항법용이 아닙니다. `public/map-positions.json`에 표시 좌표와 범위를 기록했습니다.

집 위치는 해당 국가 안에 있는 대표 지점입니다. 실제 강사의 거주지나 개인정보를 표시하지 않습니다. 러시아(105,61), 몽골(103,46), 중국(104,35), 베트남(105.85,21.03). 생성 시 각 지점이 해당 국가 다각형 안에 있는지 검사했습니다. 집은 각 언어 선택 페이지로 연결됩니다.

글꼴: Google Fonts의 Gaegu(개구, 400/700)와 Gowun Dodum(고운돋움, 400). 제목·강조·버튼은 실제 700 굵기의 개구를, 본문은 고운돋움을 사용합니다. https://fonts.google.com/specimen/Gaegu / https://fonts.google.com/specimen/Gowun+Dodum . 폰트 서버에 접근할 수 없는 환경에서는 시스템 글꼴로 대체됩니다.
