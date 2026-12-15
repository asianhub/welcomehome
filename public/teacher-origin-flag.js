import {countryForOrigin} from './home-map.js';
import {languageFlag} from './language-catalog.js';
export function teacherOriginFlag(origin,esc){const country=countryForOrigin(origin),code=country?.aliases.find(alias=>/^[A-Z]{2}$/.test(alias));return code?`<span class="teacher-origin-flag" title="${esc(country.name)}">${languageFlag({countryCode:code},esc)}</span>`:'';}
