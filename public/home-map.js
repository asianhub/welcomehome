import {countryDirectory} from './country-directory.js';
import {countryGeometry} from './country-geometry.js';

export const mapRegions = {
  asia: {label:'아시아'},
  africa: {label:'아프리카'},
  america: {label:'아메리카'},
  europe: {label:'유럽'},
  oceania: {label:'오세아니아'},
  antarctica: {label:'남극'},
};

const legacyCountries = [
  {
    "id": "russia",
    "code": "RUS",
    "name": "러시아",
    "point": [
      93,
      63
    ]
  },
  {
    "id": "mongolia",
    "code": "MNG",
    "name": "몽골"
  },
  {
    "id": "china",
    "code": "CHN",
    "name": "중국"
  },
  {
    "id": "uzbekistan",
    "code": "UZB",
    "name": "우즈베키스탄",
    "aliases": [
      "우즈베크"
    ]
  },
  {
    "id": "bangladesh",
    "code": "BGD",
    "name": "방글라데시",
    "aliases": [
      "방글라"
    ]
  },
  {
    "id": "myanmar",
    "code": "MMR",
    "name": "미얀마",
    "aliases": [
      "버마"
    ]
  },
  {
    "id": "thailand",
    "code": "THA",
    "name": "태국"
  },
  {
    "id": "vietnam",
    "code": "VNM",
    "name": "베트남"
  },
  {
    "id": "taiwan",
    "code": "TWN",
    "name": "대만",
    "aliases": [
      "타이완",
      "중화민국"
    ]
  },
  {
    "id": "japan",
    "code": "JPN",
    "name": "일본"
  },
  {
    "id": "philippines",
    "code": "PHL",
    "name": "필리핀"
  },
  {
    "id": "indonesia",
    "code": "IDN",
    "name": "인도네시아"
  },
  {
    "id": "morocco",
    "code": "MAR",
    "name": "모로코"
  },
  {
    "id": "egypt",
    "code": "EGY",
    "name": "이집트"
  },
  {
    "id": "honduras",
    "code": "HND",
    "name": "온두라스"
  }
];

const legacyByCode = new Map(legacyCountries.map(country=>[country.code,country]));
const extraAliases = {KOR:['한국','남한','Republic of Korea'],USA:['미합중국','USA','United States'],GBR:['UK','United Kingdom'],CZE:['체코 공화국'],TUR:['터키'],MMR:['버마'],VNM:['Viet Nam']};
export const mapCountries=countryDirectory.map(country=>{
 const legacy=legacyByCode.get(country.code);
 return {...country,id:legacy?.id||country.code.toLowerCase(),name:legacy?.name||country.name,point:legacy?.point||country.point,
  aliases:[country.name,...country.aliases,...(legacy?.aliases||[]),...(extraAliases[country.code]||[])]};
});
const normalizeOrigin=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/[\s.'’_-]/gu,'');
const countryByAlias=new Map();
for(const country of mapCountries){
 for(const label of [country.name,...country.aliases])if(!countryByAlias.has(normalizeOrigin(label)))countryByAlias.set(normalizeOrigin(label),country);
}
export function countryForOrigin(origin){
 const label=normalizeOrigin(origin);
 return countryByAlias.get(label)||countryByAlias.get(normalizeOrigin(String(origin||'').replace(/\s*\([^)]*\)\s*$|\s*(?:출신|국적)\s*$/gu,'')));
}
export function matchesMapCountry(origin,country){return countryForOrigin(origin)?.id===country.id;}

const esc=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const colors=['#b4c9a3','#a4bd91','#a9bf97','#99b387','#bacba8'];

function projectCountries(countries){
 const showNorthContext=countries.some(country=>country.code==='KOR')&&!countries.some(country=>country.code==='PRK');
 const northContext=showNorthContext?countryGeometry.PRK:[];
 const shapes=countries.map(country=>{
  const [x,y]=country.point;
  const limit=['RUS','USA','CAN'].includes(country.code)?110:40;
  const rings=countryGeometry[country.code];
  const nearby=rings.filter(ring=>ring.some(([lng,lat])=>Math.abs(lng-x)<limit&&Math.abs(lat-y)<35));
  return {country,rings:nearby.length?nearby:rings};
 });
 let west=Infinity,east=-Infinity,south=Infinity,north=-Infinity;
 for(const ring of [...northContext,...shapes.flatMap(({country,rings})=>[[country.point],...rings])]){
  for(const [lng,lat] of ring){
   west=Math.min(west,lng);east=Math.max(east,lng);south=Math.min(south,lat);north=Math.max(north,lat);
  }
 }
 const latitudeFactor=Math.max(.42,Math.cos((north+south)/2*Math.PI/180));
 const scale=Math.min(466/Math.max(2,(east-west)*latitudeFactor),330/Math.max(2,north-south));
 const project=([lng,lat])=>[+(300+(lng-(east+west)/2)*latitudeFactor*scale).toFixed(1),+(215+((north+south)/2-lat)*scale).toFixed(1)];
 const pathFor=rings=>rings.map(ring=>'M'+ring.map(point=>project(point).join(',')).join('L')+'Z').join('');
 return {contextPath:pathFor(northContext),shapes:shapes.map(({country,rings},i)=>({
  country,fill:colors[i%colors.length],pin:project(country.point),path:pathFor(rings),
 }))};
}

function placeLabel(country,[x,y],labels){
 const width=[...country.name].reduce((sum,char)=>sum+(/[\u1100-\uD7FF]/u.test(char)?21:11),0);
 const options=[[16,5,false],[-16,5,true],[16,-17,false],[-16,-17,true],[16,27,false],[-16,27,true]];
 for(const [dx,dy,left] of options){
  const start=x+dx-(left?width:0),end=start+width,top=y+dy-21,bottom=y+dy+5;
  if(start<3||end>597||top<2||bottom>428||labels.some(r=>start<r.end&&end>r.start&&top<r.bottom&&bottom>r.top))continue;
  labels.push({start,end,top,bottom});
  return [x+dx,y+dy,left];
 }
 return null;
}

export function renderHomeMap(regionId, hasPublicTeacher) {
  const active=mapCountries.filter(hasPublicTeacher);
  const regions=Object.entries(mapRegions).filter(([id])=>['asia','africa','america'].includes(id)||active.some(c=>c.region===id));
  const selectedRegion=regions.some(([id])=>id===regionId)?regionId:
   (active.some(c=>c.region==='asia')?'asia':active[0]?.region||'asia');
  const region = mapRegions[selectedRegion];
  const countries = active.filter(country => country.region === selectedRegion);
  const {shapes,contextPath}=countries.length?projectCountries(countries):{shapes:[],contextPath:''};
  const territories = shapes.map(({country}) => `<a class="origin-territory" data-origin-focus="${country.id}" href="#/teachers/origin/${country.id}" tabindex="-1" aria-hidden="true">
    <use href="#origin-shape-${country.id}"/>
  </a>`).join('');
  const labels=shapes.map(({pin:[x,y]})=>({start:x-11,end:x+11,top:y-11,bottom:y+11}));
  const pins = shapes.map(({country,pin:[x,y]}) => {
    const label=placeLabel(country,[x,y],labels);
    const description = esc(country.name) + ' 출신 선생님 보기';
    return `<a class="origin-pin origin-ready" data-origin-focus="${country.id}" data-lens-x="${x}" data-lens-y="${y}" href="#/teachers/origin/${country.id}" aria-label="${description}">
      <title>${description}</title>
      ${label?`<path class="origin-leader" d="M${x} ${y} L${label[0]+(label[2]?5:-5)} ${label[1]-5}"/>`:''}
      <circle class="origin-hit" cx="${x}" cy="${y}" r="17" aria-hidden="true"/>
      <use class="origin-house" href="#origin-house" x="${x - 10}" y="${y - 11}" width="20" height="20"/>
      ${label?`<text x="${label[0]}" y="${label[1]}" text-anchor="${label[2]?'end':'start'}">${esc(country.name)}</text>`:''}
    </a>`;
  }).join('');
  return `<section class="welcome-map origin-map" aria-labelledby="origin-map-title">
    <div class="map-heading"><h2 id="origin-map-title">선생님의 이야기는 어디서 올까요?</h2></div>
    <div class="origin-regions" role="group" aria-label="지도 지역 선택">${regions.map(([id, info]) =>
      `<button type="button" data-action="map-region" data-id="${id}" aria-pressed="${id === selectedRegion}">${info.label}</button>`).join('')}</div>
    <div class="map-stage">
      <svg class="origin-pins" viewBox="0 0 600 430" aria-label="${region.label} 강사 출신 지역">
        <defs>
          <g id="origin-outlines" stroke="#81976b" stroke-width="1.45" stroke-linejoin="round" fill-rule="evenodd">
            ${contextPath?`<path fill="#e4e9d1" stroke="#a2ad8b" d="${contextPath}"/>`:''}
            ${shapes.map(({country,fill,path})=>`<path id="origin-shape-${country.id}" fill="${fill}" d="${path}"/>`).join('')}
          </g>
          <clipPath id="origin-lens-clip"><circle r="55"/></clipPath>
          <radialGradient id="origin-lens-light" cx="33%" cy="22%" r="78%">
            <stop stop-color="#fff" stop-opacity=".28"/><stop offset=".67" stop-color="#fff" stop-opacity="0"/>
            <stop offset="1" stop-color="#8b7034" stop-opacity=".14"/>
          </radialGradient>
          <symbol id="origin-house" viewBox="0 0 24 24">
          <path d="M5 10.5 12 4l7 6.5V21H5Z" fill="#fff9e6" stroke="#9c7942" stroke-width="1.3" stroke-linejoin="round"/>
          <path d="M2.5 11 12 2.7l9.5 8.3" fill="none" stroke="#b58b40" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M10 21v-5a2.8 2.8 0 0 1 5.6 0v5" fill="#ebc76a"/>
          </symbol>
        </defs>
        <use class="origin-land" href="#origin-outlines" aria-hidden="true"/>
        ${territories}
        <g class="origin-lens" aria-hidden="true">
          <g class="origin-lens-glass">
            <g clip-path="url(#origin-lens-clip)">
              <circle r="55" class="origin-lens-background"/>
              <use class="origin-lens-map" href="#origin-outlines"/>
              <circle r="55" fill="url(#origin-lens-light)"/>
            </g>
            <circle r="55" class="origin-lens-rim"/>
            <path class="origin-lens-reflection" d="M-43 -27A51 51 0 0 1-19 -46"/>
          </g>
        </g>
        ${pins}
      </svg>
      ${countries.length?'':'<p class="origin-empty">이 지역에서 공개된 선생님을 준비하고 있어요.</p>'}
    </div>
    ${countries.length?'<p class="map-caption">집을 누르면 해당 국가 출신 선생님을 볼 수 있어요.</p>':''}
  </section>`;
}
