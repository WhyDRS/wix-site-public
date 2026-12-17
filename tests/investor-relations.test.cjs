const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const page = fs.readFileSync(path.join(__dirname, '../src/pages/Contact Investor Relations.uqzvc.js'), 'utf8');
const companiesRange = 'Full_Database_Backend!A2:AR10000';
const templatesRange = 'email_Templates!A1:M700';
const validTemplates = [
  ['', 'IR', 'Subject', '0', '', '', 'Question for **COMPANY**'],
  ['', 'IR', 'Greeting', '1', '', '', 'Hello'],
  ['', 'IR', 'Body1', '2', '1', '0', 'I hold **NB_SHARES** shares.'],
  ['', 'IR', 'Body2', '3', '', '', 'Transfer agent: **TRANSFER_AGENT**'],
  ['', 'IR', 'Body3', '4', '', '', 'Please direct me to your public filings.'],
  ['', 'IR', 'Goodbye', '5', '', '', 'Thank you'],
];

function company(ticker, mail, reported = '') {
  const result = [];
  Object.assign(result, { 0: ticker, 2: 'Example ' + ticker, 3: 'Hypothetical Agent', 8: mail, 13: '100', 19: reported, 20: '42%' });
  return result;
}

function harness(ticker, getResults) {
  const elements = new Map();
  let ready;
  function $w(id) {
    if (!elements.has(id)) {
      elements.set(id, {
        value: '', html: '', collapsed: false, selectedIndex: 1, data: [],
        collapse() { this.collapsed = true; }, expand() { this.collapsed = false; },
        onClick(callback) { this.click = callback; },
        onChange(callback) { this.change = callback; },
        onItemReady(callback) { this.itemReady = callback; },
      });
    }
    return elements.get(id);
  }
  $w.onReady = callback => ready = callback;
  const copied = [];
  const context = vm.createContext({
    $w, getResults, wixLocation: { query: ticker ? { ticker } : {} },
    wixWindow: { copyToClipboard: text => copied.push(text) },
    setTimeout, clearTimeout,
  });
  vm.runInContext(page.replace(/^import .+;\n/gm, '').replace(/^export /gm, ''), context);
  return { $w, run: () => ready(), copied, context };
}

const result = values => ({ data: { values } });

test('exact ticker preload generates but does not send an encoded local email draft', async () => {
  const { $w, run } = harness(' fake ', range => {
    if (range === companiesRange) return result([company('FAKE', 'ir+lead@example.test')]);
    assert.equal(range, templatesRange);
    return result(validTemplates);
  });
  $w('#inputYourName').value = 'A $& B';
  $w('#inputIRNbShares').value = '2';
  await run();
  assert.equal($w('#textIREmail').value, 'ir+lead@example.test');
  assert.equal($w('#textIREmailSubject').value, 'Question for Example FAKE');
  assert.match($w('#textIREmailBody').value, /A \$& B/);
  assert.match($w('#linkEmailClient').html, /mailto:ir%2Blead@example\.test\?subject=Question%20for%20Example%20FAKE&amp;body=/);
  assert.equal($w('#imageLoading').collapsed, true);
});

test('changing an existing search to an unknown ticker clears the old draft and actions', async () => {
  const { $w, run } = harness('FAKE', range => result(range === companiesRange
    ? [company('FAKE', 'ir@example.test')] : validTemplates));
  await run();
  $w('#inputSearchCompany').value = 'MISSING';
  await $w('#buttonSearchCompany').click();
  assert.match($w('#textIREmail').value, /not found/);
  assert.equal($w('#linkEmailClient').html, '');
  assert.equal($w('#imageCopy').collapsed, true);
});

test('already reported counts render without fetching templates or exposing email actions', async () => {
  const { $w, run } = harness('FAKE', range => {
    assert.equal(range, companiesRange);
    return result([company('FAKE', 'ir@example.test', '42')]);
  });
  await run();
  assert.match($w('#textIREmailBody').value, /Directly registered shares: 42/);
  assert.equal($w('#linkEmailClient').html, '');
  assert.equal($w('#imageCopy').collapsed, true);
});

test('missing template sections and invalid recipients cannot generate links', async () => {
  const { $w, run } = harness('FAKE', range => result(range === companiesRange
    ? [company('FAKE', 'a@example.test,b@example.test')] : validTemplates.slice(1)));
  await run();
  assert.equal($w('#textIREmail').value, 'Email not available');
  assert.match($w('#textIREmailSubject').value, /unavailable/);
  assert.equal($w('#linkEmailClient').html, '');
  assert.equal($w('#buttonContributeDB').collapsed, false);
});

test('a rejected Sheets call displays an error and a second search retries', async () => {
  let attempts = 0;
  const { $w, run } = harness('FAKE', range => {
    if (range !== companiesRange) return result(validTemplates);
    if (++attempts === 1) throw Error('synthetic provider failure');
    return result([company('FAKE', 'ir@example.test')]);
  });
  await run();
  assert.match($w('#textIREmail').value, /Company data is unavailable/);
  assert.equal($w('#imageLoading').collapsed, true);
  await $w('#buttonSearchCompany').click();
  assert.match($w('#linkEmailClient').html, /mailto:ir@example.test/);
});
