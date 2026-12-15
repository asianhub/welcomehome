export function externalVideoGate({url,title,esc,youtube=true}){
 return `<section class="external-video-gate"><strong>${esc(title)}</strong><p>영상을 불러오면 영상 제공자에게 IP 주소 등 접속 정보가 전달될 수 있어요. 버튼을 누르기 전에는 영상 서버에 연결하지 않습니다.</p><button type="button" class="btn light" data-action="external-video-load" data-video-url="${esc(url)}" data-video-kind="${youtube?'youtube':'video'}" data-video-title="${esc(title)}">외부 영상 불러오기</button><a href="#/privacy" class="text-link">개인정보·권리 안내</a></section>`;
}
export function loadExternalVideo(button){
 const box=button.closest('.external-video-gate'),url=new URL(button.dataset.videoUrl);
 if(!box||url.protocol!=='https:'||url.username||url.password)throw Error('영상 주소를 확인해 주세요.');
 const youtube=button.dataset.videoKind==='youtube';
 if(youtube&&(url.hostname!=='www.youtube-nocookie.com'||!/^\/embed\/[\w-]{11}$/.test(url.pathname)))throw Error('영상 주소를 확인해 주세요.');
 const player=document.createElement(youtube?'iframe':'video');player.title=button.dataset.videoTitle;player.referrerPolicy='no-referrer';
 if(youtube){player.allow='encrypted-media; picture-in-picture; fullscreen';player.allowFullscreen=true;box.className='video-wrap';}
 else{player.controls=true;player.preload='metadata';player.className='teacher-video';}
 player.src=url.href;box.replaceChildren(player);
}
