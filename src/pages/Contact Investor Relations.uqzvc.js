// Velo API Reference: https://www.wix.com/velo/reference/api-overview/introduction
import wixLocation from 'wix-location';
import wixWindow from 'wix-window';
import { getResults } from 'backend/google-sheets';

const companyRange = 'Full_Database_Backend!A2:AR10000';
const templateRange = 'email_Templates!A1:M700';
const templateParts = ['Subject', 'Greeting', 'Body1', 'Body2', 'Body3', 'Goodbye'];
const emailButtonImage = 'https://static.wixstatic.com/media/cafcd7_e3212f954a434bce814a1475259b43fd~mv2.png';

let companyRequest;
let templateRequest;
let companies = [];
let searchVersion = 0;
let suggestionTimer;

const asText = value => value === null || value === undefined ? '' : String(value).trim();
const asTicker = value => asText(value).toUpperCase();
const readValue = id => asText($w(id).value);

function rowsFrom(range) {
  return Promise.resolve()
    .then(() => getResults(range))
    .then(result => {
      const rows = result && result.data && result.data.values;
      if (!Array.isArray(rows)) throw new Error('The sheet returned no rows.');
      return rows.filter(Array.isArray);
    });
}

function loadCompanies() {
  if (!companyRequest) {
    companyRequest = rowsFrom(companyRange)
      .then(rows => companies = rows.filter(row => asTicker(row[0])))
      .catch(error => {
        companyRequest = undefined;
        throw error;
      });
  }
  return companyRequest;
}

function loadTemplates() {
  if (!templateRequest) {
    templateRequest = rowsFrom(templateRange).catch(error => {
      templateRequest = undefined;
      throw error;
    });
  }
  return templateRequest;
}

function setField(id, value) {
  $w(id).value = value;
  $w(id).expand();
}

function clearDraft() {
  $w('#textIREmailSubject').value = '';
  $w('#textIREmailBody').value = '';
  $w('#linkEmailClient').html = '';
  ['#textIREmailSubject', '#textIREmailBody', '#linkEmailClient', '#imageCopy',
    '#textCopied', '#buttonNewTemplate', '#buttonRefreshTemplate', '#buttonContributeDB']
    .forEach(id => $w(id).collapse());
}

function showRecordHolderFields() {
  const selection = $w('#radioRecordHolder').selectedIndex;
  const showBroker = selection === 0 || selection === 2;
  ['#textIRBroker2', '#textIRBroker'].forEach(id => {
    if (showBroker) $w(id).expand();
    else $w(id).collapse();
  });
  ['#textIRSharesBroker', '#inputIRNbSharesBroker'].forEach(id => {
    if (selection === 2) $w(id).expand();
    else $w(id).collapse();
  });
}

function chooseTemplate(rows, selection, hasTransferAgent) {
  const pools = new Map(templateParts.map(part => [part, []]));
  for (const row of rows) {
    const pool = pools.get(asText(row[2]));
    const content = asText(row[6]);
    if (asText(row[1]).toUpperCase() !== 'IR' || !pool || !content) continue;
    if (row[2] === 'Body1' && (
      asText(row[4]) !== String(selection) ||
      (!hasTransferAgent && asText(row[5]) !== '0')
    )) continue;
    pool.push(content);
  }
  if (templateParts.some(part => pools.get(part).length === 0)) return null;
  const choices = templateParts.map(part => {
    const options = pools.get(part);
    return options[Math.floor(Math.random() * options.length)];
  });
  const [subject, greeting, body1, body2, body3, goodbye] = choices;
  return { subject, body: [greeting + ',', body1, body2, body3, goodbye + '\n**YOUR_NAME**'].join('\n\n') };
}

function fillTemplate(template, company) {
  const positiveShares = id => {
    const value = readValue(id);
    return /^\d+$/.test(value) && Number(value) > 0 ? value : '';
  };
  const selection = $w('#radioRecordHolder').selectedIndex;
  const fields = {
    YOUR_NAME: readValue('#inputYourName'),
    BROKER: selection === 0 || selection === 2 ? readValue('#textIRBroker') : '',
    NB_SHARES: positiveShares('#inputIRNbShares'),
    NB_SHARES_BROKER: selection === 2 ? positiveShares('#inputIRNbSharesBroker') : '',
    COMPANY: asText(company[2]),
    TRANSFERT_AGENT: asText(company[3]),
    TRANSFER_AGENT: asText(company[3]),
  };
  return template.replace(/\*\*([A-Z_]+)\*\*/g, (_match, field) =>
    Object.prototype.hasOwnProperty.call(fields, field) ? fields[field] : '');
}

function mailto(recipient, subject, body) {
  // Accept one mailbox only. Encode every dynamic component before writing
  // the link so sheet or form input cannot add HTML or extra mail recipients.
  if (!/^[a-z0-9._+~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(recipient)) return '';
  const [local, domain] = recipient.split('@');
  const address = encodeURIComponent(local) + '@' + encodeURIComponent(domain);
  const cleanSubject = subject.replace(/[\r\n]+/g, ' ');
  const cleanBody = body.replace(/\r\n|\r|\n/g, '\r\n');
  return 'mailto:' + address + '?subject=' + encodeURIComponent(cleanSubject)
    + '&amp;body=' + encodeURIComponent(cleanBody);
}

async function searchCompany() {
  const version = ++searchVersion;
  const ticker = asTicker(readValue('#inputSearchCompany'));
  const selection = $w('#radioRecordHolder').selectedIndex;
  $w('#listAutocompleteTicker').collapse();
  clearDraft();
  $w('#textIREmail').value = '';
  $w('#textIREmail').collapse();
  if (!ticker) {
    $w('#imageLoading').collapse();
    return;
  }

  $w('#imageLoading').expand();
  try {
    const rows = await loadCompanies();
    if (version !== searchVersion) return;
    const company = rows.find(row => asTicker(row[0]) === ticker);
    if (!company) {
      setField('#textIREmail', 'Company not found. Enter an exact ticker.');
      return;
    }

    const recipient = asText(company[8]);
    const validRecipient = Boolean(mailto(recipient, '', ''));
    setField('#textIREmail', validRecipient ? recipient : 'Email not available');
    if (asText(company[19])) {
      setField('#textIREmailBody', [
        'Outstanding shares: ' + asText(company[13]),
        'Directly registered shares: ' + asText(company[19]),
        'Percentage of outstanding shares registered: ' + asText(company[20]),
      ].join('\n'));
      return;
    }

    if (!validRecipient) $w('#buttonContributeDB').expand();

    let template;
    try {
      template = chooseTemplate(await loadTemplates(), selection, Boolean(asText(company[3])));
    } catch {
      // Leave the address readable even if templates cannot be retrieved.
    }
    if (version !== searchVersion) return;
    $w('#buttonRefreshTemplate').expand();
    if (!template) {
      setField('#textIREmailSubject', 'Email draft unavailable. Use the address above if listed, or try again.');
      return;
    }

    const subject = fillTemplate(template.subject, company);
    const body = fillTemplate(template.body, company);
    if (!subject.trim() || !body.trim()) {
      setField('#textIREmailSubject', 'Email draft unavailable. Try again.');
      return;
    }
    setField('#textIREmailSubject', subject);
    setField('#textIREmailBody', body);
    $w('#buttonNewTemplate').expand();
    $w('#imageCopy').expand();
    const link = mailto(recipient, subject, body);
    if (link) {
      $w('#linkEmailClient').html = '<a href="' + link + '"><img src="' + emailButtonImage
        + '" alt="Open draft in your email client" width="280" height="40"></a>';
      $w('#linkEmailClient').expand();
    }
  } catch {
    if (version === searchVersion) setField('#textIREmail', 'Company data is unavailable. Try your search again.');
  } finally {
    if (version === searchVersion) $w('#imageLoading').collapse();
  }
}

$w.onReady(async function () {
  const queryTicker = asTicker(wixLocation.query.ticker);
  if (queryTicker) $w('#inputSearchCompany').value = queryTicker;
  ['#textIREmail', '#textIREmailSubject', '#textIREmailBody'].forEach(id => $w(id).readOnly = true);
  ['#buttonSearchCompany', '#buttonNewTemplate', '#buttonRefreshTemplate'].forEach(id => {
    $w(id).onClick(searchCompany);
  });
  $w('#radioRecordHolder').onChange(() => {
    showRecordHolderFields();
    return searchCompany();
  });
  $w('#listAutocompleteTicker').onItemReady(($item, item) => {
    $item('#textAutocompleteTicker').text = item.ticker;
    $item('#textAutocompleteTickerCompany').text = item.company;
  });
  $w('#listAutocompleteTicker').collapse();
  showRecordHolderFields();
  clearDraft();
  $w('#buttonSearchCompany').expand();

  if (queryTicker) return searchCompany();
  // Prime autocomplete without preloading or displaying an email template.
  await loadCompanies().catch(() => setField('#textIREmail', 'Company data is unavailable. Try searching again.'));
  $w('#imageLoading').collapse();
});

export function inputSearchCompany_keyPress(event) {
  // An in-flight search must not render a draft after the ticker is edited.
  ++searchVersion;
  clearDraft();
  $w('#textIREmail').value = '';
  $w('#textIREmail').collapse();
  $w('#imageLoading').collapse();
  $w('#listAutocompleteTicker').collapse();
  clearTimeout(suggestionTimer);
  suggestionTimer = setTimeout(() => {
    const ticker = asTicker(readValue('#inputSearchCompany'));
    if (!ticker) return;
    if (event && event.key === 'Enter') {
      searchCompany();
      return;
    }
    const unique = new Map();
    for (const row of companies) {
      const key = asTicker(row[0]);
      const name = asText(row[2]);
      if (!unique.has(key) && (key.includes(ticker) || name.toUpperCase().includes(ticker))) {
        unique.set(key, { ticker: key, company: name });
      }
      if (unique.size >= 4) break;
    }
    const suggestions = Array.from(unique.values(), (item, index) => ({ _id: 'ticker-' + index, ...item }));
    $w('#listAutocompleteTicker').data = suggestions;
    if (suggestions.length) $w('#listAutocompleteTicker').expand();
  }, 10);
}

export function containerAutocompleteTickers_click(_event, $item) {
  $w('#inputSearchCompany').value = $item('#textAutocompleteTicker').text;
  return searchCompany();
}

export async function imageCopy_click() {
  const body = readValue('#textIREmailBody');
  if ($w('#imageCopy').collapsed || !body) return;
  try {
    await wixWindow.copyToClipboard(body);
    $w('#textCopied').expand();
  } catch {
    $w('#textCopied').collapse();
  }
}
