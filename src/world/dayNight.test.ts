import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyTimePreset,
  evaluateDayNight,
  formatClockTime,
  TIME_PRESET_HOURS,
} from './dayNight';

test('day/night presets map to expected time categories and light curves', () => {
  const morning = evaluateDayNight(TIME_PRESET_HOURS.morning);
  const afternoon = evaluateDayNight(TIME_PRESET_HOURS.afternoon);
  const sunset = evaluateDayNight(TIME_PRESET_HOURS.sunset);
  const night = evaluateDayNight(TIME_PRESET_HOURS.night);

  assert.equal(morning.preset, 'morning');
  assert.equal(afternoon.preset, 'afternoon');
  assert.equal(sunset.preset, 'sunset');
  assert.equal(night.preset, 'night');

  // Afternoon sun is brightest; night sun/moon is lowest
  assert.ok(afternoon.sunIntensity > morning.sunIntensity);
  assert.ok(morning.sunIntensity > night.sunIntensity);

  // Interior & exterior street lamps turn on at sunset and full at night, off during afternoon
  assert.equal(afternoon.exteriorLampFactor, 0);
  assert.ok(sunset.exteriorLampFactor > 0.5);
  assert.equal(night.exteriorLampFactor, 1);
  assert.equal(night.interiorLightFactor, 1);
  assert.equal(night.starOpacity, 1);
  assert.equal(afternoon.starOpacity, 0);
});

test('clock formatting and wrap-around normalization behave consistently', () => {
  assert.equal(formatClockTime(8.5), '8:30 AM');
  assert.equal(formatClockTime(14.0), '2:00 PM');
  assert.equal(formatClockTime(0), '12:00 AM');
  assert.equal(classifyTimePreset(-2), 'night'); // 22:00
  assert.equal(classifyTimePreset(38), 'afternoon'); // 14:00
});
