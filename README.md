# 반경 상가 지도

공공데이터포털 「소상공인시장진흥공단_상가(상권)정보」 API로 반경 내 상가를 지도에 점으로 표시하고 업종별 개수를 보여줍니다.

## 실행
1. Node.js 18 이상 설치
2. `.env.example` 을 `.env` 로 복사하고 인증키(Decoding 키) 입력
3. `node server.js`  →  http://localhost:3000

## 구조
- `server.js`  인증키를 쓰는 유일한 곳. `/api/stores`(상가), `/api/geocode`(주소→좌표) 프록시. 127.0.0.1 에만 바인딩.
- `public/index.html`  화면. 키 없음. 지도는 Leaflet + OpenStreetMap(키 불필요).
