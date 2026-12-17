const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '../src/pages/The WhyDRS Information Packet.lns43.js'), 'utf8');
const introText = 'This document was provided to Chairman Gensler of the SEC in February 2023 by the WhyDRS team.';
const initialHtml = '<h2>' + introText + '</h2>';
const pdf = 'https://6d54ae39-63b7-4a30-8aee-9c47d31bcdfc.usrfiles.com/ugd/822578_fc5f5bda27244efa9adc4f1eae1be04a.pdf';

function bindPage(elements) {
  let ready;
  const $w = type => {
    assert.equal(type, 'Text');
    return elements;
  };
  $w.onReady = fn => ready = fn;
  vm.runInNewContext(source, { $w });
  return ready;
}

test('the fallback appends one native PDF link without changing the existing heading', () => {
  const intro = { text: introText, html: initialHtml };
  const footer = { text: 'Privacy', html: '<p>Privacy</p>' };
  const ready = bindPage([footer, intro]);
  ready();
  ready();
  assert.equal(intro.html,
    initialHtml + '<p><a href="' + pdf + '">Open the WhyDRS information packet (PDF)</a></p>');
  assert.equal(footer.html, '<p>Privacy</p>');
});

test('an absent or ambiguous introduction is left unchanged', () => {
  const one = { text: introText, html: initialHtml };
  const two = { text: introText + ' Alternate', html: initialHtml };
  bindPage([])();
  bindPage([one, two])();
  assert.equal(one.html, initialHtml);
  assert.equal(two.html, initialHtml);
});
