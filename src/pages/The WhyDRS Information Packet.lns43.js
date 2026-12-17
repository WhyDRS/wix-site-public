// The same public document embedded in the WhyDRS page's existing viewer.
const packetPdf = 'https://6d54ae39-63b7-4a30-8aee-9c47d31bcdfc.usrfiles.com/ugd/822578_fc5f5bda27244efa9adc4f1eae1be04a.pdf';
const introText = 'This document was provided to Chairman Gensler of the SEC in February 2023';

$w.onReady(function () {
  // The page's Wix layout lives outside this repo. Locate the existing
  // introduction instead of depending on an untracked widget or new element ID.
  const introductions = $w('Text').filter(element =>
    typeof element.text === 'string' && element.text.trim().startsWith(introText));
  if (introductions.length !== 1) return;

  const intro = introductions[0];
  if (typeof intro.html !== 'string' || intro.html.includes(packetPdf)) return;
  // Provide a native keyboard-accessible link even if the embedded viewer fails.
  intro.html += '<p><a href="' + packetPdf + '">Open the WhyDRS information packet (PDF)</a></p>';
});
