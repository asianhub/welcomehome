import './visual-motion.js';
import './origin-lens.js';
import('./store.js').then(S=>S.start()).then(()=>import('./v2-app.js?v=20261204-privacy-improvements')).catch(error=>{console.error('AsianHub startup',error);document.getElementById('main').innerHTML='<div class="wrap narrow"><div class="empty"><h1>서버에 연결하지 못했어요.</h1><p>인터넷 연결을 확인한 뒤 다시 시도해 주세요. 서버에 저장한 예약 내역은 유지됩니다.</p><button class="btn" id="reload-app">다시 시도</button></div></div>';document.getElementById('reload-app').onclick=()=>location.reload();});
