export const bookingNoticeMs=3*60*60*1000;
export const hasBookingNotice=(start,now=Date.now())=>Number.isFinite(+new Date(start))&&+new Date(start)>=now+bookingNoticeMs;
