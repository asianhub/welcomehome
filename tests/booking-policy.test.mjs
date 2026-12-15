import test from 'node:test';import assert from 'node:assert/strict';
import {hasBookingNotice,bookingNoticeMs} from '../public/booking-policy.js';
test('three hour notice includes exactly the boundary and rejects stale selections',()=>{const now=Date.parse('2031-05-15T09:00:00+09:00'),start=now+bookingNoticeMs;assert.equal(hasBookingNotice(start-1,now),false);assert.equal(hasBookingNotice(start,now),true);assert.equal(hasBookingNotice(start,now+1),false);assert.equal(hasBookingNotice(start+1800000,now),true);assert.equal(hasBookingNotice('invalid',now),false);});
