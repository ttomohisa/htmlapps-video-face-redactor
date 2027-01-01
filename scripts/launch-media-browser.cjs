'use strict';
// The normal developer path uses Playwright's installed browser or a branded
// channel. CI selects a known H.264 decoder/encoder build; no tests are skipped.
module.exports = async function launchMediaBrowser() {
  const { chromium } = require('playwright');
  if (process.env.BROWSER_RUNTIME === 'sparticuz') {
    const bundled = require('@sparticuz/chromium');
    return chromium.launch({executablePath: await bundled.executablePath(), args: bundled.args});
  }
  return chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? {channel: process.env.PLAYWRIGHT_CHANNEL} : {});
};
