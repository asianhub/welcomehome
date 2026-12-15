export const halfHourTimes=Array.from({length:48},(_,i)=>`${String(Math.floor(i/2)).padStart(2,'0')}:${i%2?'30':'00'}`);
export const timeMinutes=time=>Number(time.slice(0,2))*60+Number(time.slice(3));
export function timetableRows(slots=[]){return halfHourTimes;}
export function timeCell(slots,date,time,duration){
 const start=timeMinutes(time),day=slots.filter(slot=>slot.date===date);
 const overlaps=(slot,length)=>timeMinutes(slot.time)<start+length&&timeMinutes(slot.time)+slot.duration>start;
 const occupied=length=>day.some(slot=>(slot.booked||slot.ownConflict)&&overlaps(slot,length));
 const exact=day.find(slot=>slot.time===time&&slot.duration===duration&&!slot.booked&&!slot.ownConflict);
 const next=halfHourTimes[halfHourTimes.indexOf(time)+1];
 const following=duration!==50||!exact?.id?.startsWith('availability:')||day.some(slot=>slot.time===next&&slot.duration===25&&!slot.booked&&!slot.ownConflict);
 if(exact&&following&&!occupied(duration))return {slot:exact,label:'선택 가능',kind:'available'};
 if(occupied(30))return {kind:'occupied',label:'예약 또는 일정 겹침'};
 const offered=day.some(slot=>!slot.booked&&!slot.ownConflict&&timeMinutes(slot.time)<=start&&timeMinutes(slot.time)+slot.duration>start);
 if(duration===50&&offered)return {kind:'continuation',label:'공개된 가능 시간 · 50분 수업 시작 불가'};
 return {kind:'unavailable',label:'제공하지 않는 시간'};
}

export function selectedTimeCell(chosen,date,time){
 if(!chosen||chosen.date!==date)return false;
 const start=timeMinutes(chosen.time),cell=timeMinutes(time);
 return cell>=start&&cell<start+Math.ceil(chosen.duration/30)*30;
}
