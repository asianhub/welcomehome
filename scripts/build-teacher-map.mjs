// Run with Natural Earth v5.1.2 Admin 0 GeoJSON at 1:110m and 1:10m.
// https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/
import {readFileSync,writeFileSync} from 'node:fs';

const [coarseSource,detailSource]=process.argv.slice(2);
if(!coarseSource||!detailSource)throw Error('Pass the 110m and 10m countries GeoJSON paths.');
const read=path=>JSON.parse(readFileSync(path,'utf8')).features;
const coarse=new Map(read(coarseSource).map(a=>[a.properties.ADM0_A3,a]));
const geometry={};
const regions={'Asia':'asia','North America':'america','South America':'america','Africa':'africa','Europe':'europe','Oceania':'oceania','Antarctica':'antarctica','Seven seas (open ocean)':'oceania'};
const displayNames=new Intl.DisplayNames(['ko'],{type:'region',fallback:'none'});
const countries=read(detailSource).map(feature=>{
 const p=feature.properties,code=p.ADM0_A3,a2=[p.ISO_A2,p.ISO_A2_EH].find(value=>/^[A-Z]{2}$/.test(value));
 const name=code==='PRK'?'북한':(a2&&displayNames.of(a2))||(p.NAME_KO&&p.NAME_KO!=='-99'?p.NAME_KO:p.NAME);
 const region=code==='RUS'?'asia':regions[p.CONTINENT];
 const lng=region==='oceania'&&p.LABEL_X<0?p.LABEL_X+360:p.LABEL_X;
 const selected=(coarse.get(code)||feature).geometry;
 const polygons=selected.type==='Polygon'?[selected.coordinates]:selected.coordinates;
 const near=(lon)=>lon+360*Math.round((lng-lon)/360);
 const rings=polygons.flatMap(polygon=>polygon.filter(ring=>ring.length>=4).map(ring=>{
  const simplified=ring.filter(([lon,lat],i)=>i===0||Math.abs(lon-ring[i-1][0])+Math.abs(lat-ring[i-1][1])>=.025);
  return (simplified.length>=4?simplified:ring).map(([lon,lat])=>[+near(lon).toFixed(2),+lat.toFixed(2)]);
 }));
 geometry[code]=rings;
 return {code,name,region,point:[+lng.toFixed(2),+p.LABEL_Y.toFixed(2)],aliases:[...new Set([a2,code,p.NAME,p.ADMIN,p.NAME_EN,p.NAME_KO].filter(v=>v&&v!==name&&v!=='-99'))]};
}).filter(c=>c.region&&c.name);
const write=(filename,text)=>writeFileSync(new URL('../public/'+filename,import.meta.url),text);
write('country-directory.js','// Generated from Natural Earth Admin 0. See scripts/build-teacher-map.mjs.\nexport const countryDirectory = '+JSON.stringify(countries)+';\n');
write('country-geometry.js','// Generated from Natural Earth Admin 0. See scripts/build-teacher-map.mjs.\nexport const countryGeometry = '+JSON.stringify(geometry)+';\n');
