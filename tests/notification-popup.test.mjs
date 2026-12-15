import test from 'node:test';
import assert from 'node:assert/strict';
import {renderNotificationPopup,notificationBooking,teacherNotificationTarget} from '../public/notification-popup.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const booking={id:'booking-one',teacher:'one',lang:'vi',type:'free',date:'2026-12-01',time:'10:00',duration:25,status:'confirmed',note:'<script>private</script>'};
const item={id:'notice-one',path:'my',text:'2026-12-01 10:00',title:'예약 알림',createdAt:'2026-11-24T00:00:00Z',read:0};
const defaults={category:'lessons',detailId:item.id,unreadOnly:false,items:[item],bookings:[booking],esc,icon:()=>'',teacher:id=>({name:id==='one'?'첫 강사':'다른 강사'}),language:()=>({name:'베트남어'}),lesson:()=>({name:'Free Talk'}),formatDate:date=>date,endTime:()=> '10:25',statusNames:{confirmed:'예약 확정'},noticeDate:new Intl.DateTimeFormat('ko-KR')};
test('legacy notification details attach only to an unambiguous authorized booking',()=>{
 const html=renderNotificationPopup(defaults);assert.match(html,/첫 강사[\s\S]*Free Talk[\s\S]*예약 확정/);assert.match(html,/&lt;script&gt;private/);assert.doesNotMatch(html,/<script>/);
 const ambiguous=renderNotificationPopup({...defaults,bookings:[booking,{...booking,id:'booking-two',teacher:'two'}]});assert.doesNotMatch(ambiguous,/notice-inline-detail/);
 const linked=renderNotificationPopup({...defaults,items:[{...item,path:'my/booking-one'}],bookings:[booking,{...booking,id:'booking-two',teacher:'two'}]});assert.match(linked,/notice-inline-detail/);assert.doesNotMatch(linked,/다른 강사/);
});
test('announcement content and tabs render inside the same popup without navigation links',()=>{
 const html=renderNotificationPopup({...defaults,category:'notices'});assert.match(html,/role="tabpanel"[\s\S]*notice-announcement[\s\S]*<p>/);assert.match(html,/data-action="notice-tab"/);assert.doesNotMatch(html,/href="#\/(?:my|teacher|admin|notices)/);
});

test('notification categories keep lessons, announcements and all other updates separate',()=>{
 const items=[
  {...item,id:'lesson-alert',title:'수업 예약 신청',text:'BOOKING_ONLY'},
  {...item,id:'benefit-alert',path:'benefits',title:'혜택 소식',text:'BENEFIT_ONLY'},
  {...item,id:'announcement-alert',path:'notices/welcome',title:'서비스 공지',text:'ANNOUNCEMENT_ONLY'},
  {...item,id:'old-request',path:'requests/old',title:'일정 조율 문의',text:'COORDINATION_ONLY'},
 ];
 const lessons=renderNotificationPopup({...defaults,items,detailId:'',category:'lessons'});
 assert.match(lessons,/BOOKING_ONLY/);assert.doesNotMatch(lessons,/BENEFIT_ONLY|ANNOUNCEMENT_ONLY|COORDINATION_ONLY/);
 const announcements=renderNotificationPopup({...defaults,items,detailId:'',category:'notices'});
 assert.match(announcements,/ANNOUNCEMENT_ONLY/);assert.doesNotMatch(announcements,/BOOKING_ONLY|BENEFIT_ONLY|COORDINATION_ONLY/);
 const all=renderNotificationPopup({...defaults,items,detailId:'',category:'all'});
 for(const marker of ['BOOKING_ONLY','BENEFIT_ONLY','ANNOUNCEMENT_ONLY','COORDINATION_ONLY'])assert.ok(all.includes(marker));
});

test('reservation details expose confirmation only when the assigned manager can confirm',()=>{
 const pending={...booking,status:'requested'};
 assert.match(renderNotificationPopup({...defaults,bookings:[pending],canConfirm:b=>b.status==='requested'}),/data-action="confirm-booking" data-id="booking-one"/);
 assert.doesNotMatch(renderNotificationPopup({...defaults,bookings:[pending]}),/data-action="confirm-booking"/);
 assert.doesNotMatch(renderNotificationPopup({...defaults,canConfirm:b=>b.status==='requested'}),/data-action="confirm-booking"/);
});


test('teacher lesson notifications open the exact assigned reservation only',()=>{
 const assigned={...booking,user:'learner'},profile={id:'mentor',role:'teacher',teacherId:'one'};
 const linked={...item,path:'manage/booking-one'};
 assert.equal(teacherNotificationTarget(linked,[assigned],profile),'my/booking-one');
 assert.equal(teacherNotificationTarget({...item,id:'booking-request:booking-one:mentor',text:'예약 신청'},[assigned],profile),'my/booking-one');
 assert.equal(teacherNotificationTarget(item,[assigned],profile),'my/booking-one');
 assert.equal(teacherNotificationTarget(linked,[assigned],{...profile,teacherId:'other'}),'');
 for(const role of ['student','admin'])assert.equal(teacherNotificationTarget(linked,[assigned],{...profile,role}),'');
 assert.equal(teacherNotificationTarget({...linked,path:'manage/missing'},[assigned],profile),'');
 assert.equal(teacherNotificationTarget({...item,path:'notices/welcome'},[assigned],profile),'');
 assert.equal(notificationBooking(item,[assigned,{...assigned,id:'another'}]),null);
});
