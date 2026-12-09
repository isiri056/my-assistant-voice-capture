import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDuration,
  formatReadableDuration,
  generateSrtContent,
  getLanguageLabel,
  SUPPORTED_LANGUAGES,
  UPCOMING_LANGUAGES,
} from './formatters.ts';

test('SUPPORTED_LANGUAGES and UPCOMING_LANGUAGES', () => {
  assert.deepEqual(
    SUPPORTED_LANGUAGES.map((l) => l.code),
    ['auto', 'en', 'kn', 'hi']
  );
  assert.ok(UPCOMING_LANGUAGES.length >= 10);
});

test('getLanguageLabel formats single, combined, and unsupported codes', () => {
  assert.equal(getLanguageLabel('auto'), 'Auto Detect');
  assert.equal(getLanguageLabel('en'), 'English');
  assert.equal(getLanguageLabel('hi'), 'Hindi');
  assert.equal(getLanguageLabel('kn'), 'Kannada');
  assert.equal(getLanguageLabel('hi+en'), 'Hindi + English');
  assert.equal(getLanguageLabel('unsupported'), 'Unsupported / Unclear');
  assert.equal(getLanguageLabel('fr'), 'Unsupported / Unclear');
});

test('formatDuration handles zero, seconds, minutes, and hours', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(-5), '00:00');
  assert.equal(formatDuration(65), '01:05');
  assert.equal(formatDuration(3661), '01:01:01');
});

test('formatReadableDuration handles seconds, minutes, and hours', () => {
  assert.equal(formatReadableDuration(0), '0s');
  assert.equal(formatReadableDuration(45), '45s');
  assert.equal(formatReadableDuration(120), '2m');
  assert.equal(formatReadableDuration(125), '2m 5s');
  assert.equal(formatReadableDuration(3660), '1h 1m');
});

test('generateSrtContent produces valid SRT blocks', () => {
  const srt = generateSrtContent([
    { id: '1', start: 0, end: 2.5, text: 'Hello world', is_final: true },
  ]);
  assert.match(srt, /^1\n00:00:00,000 --> 00:00:02,500\nHello world\n$/);
});
