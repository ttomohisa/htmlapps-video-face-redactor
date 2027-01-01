'use strict';

// setInputFiles can bypass the actual file picker while the startup overlay
// still hides it. Match the user entry point and fail with visible app state.
async function describe(page) {
  return page.evaluate(() => {
    const ids = ['fileName', 'meta', 'compat', 'analysisStatus', 'exportStatus',
      'toast', 'capApi', 'capDecoder', 'capEncoder', 'startupTitle',
      'startupDetail'];
    return {
      state: {...document.documentElement.dataset},
      controls: Object.fromEntries(ids.map(id => [id, document.getElementById(id)?.textContent])),
      exportDisabled: document.getElementById('export')?.disabled
    };
  });
}

async function wait(page, predicate, arg, label, timeout) {
  try {
    await page.waitForFunction(predicate, arg, {timeout});
  } catch (error) {
    let state;
    try { state = await describe(page); } catch { state = 'page unavailable'; }
    throw new Error(label + ': ' + JSON.stringify(state), { cause: error });
  }
}

function waitForAppReady(page) {
  return wait(page, () => document.documentElement.dataset.appLoaded === '1', null,
    'Standalone startup did not complete', 60000);
}
function waitForExportReady(page, expected = null, timeout = 120000) {
  return wait(page, name => (!name || document.getElementById('fileName').textContent === name) &&
    !document.getElementById('export').disabled, expected,
    'Video not ready for export' + (expected ? ': ' + expected : ''), timeout);
}
module.exports = {waitForAppReady, waitForExportReady};
