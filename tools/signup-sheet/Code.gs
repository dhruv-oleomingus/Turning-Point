/**
 * Turning Point — event sign-ups, saved to this Google Sheet.
 *
 * Belongs to a Google Sheet: open the sheet, Extensions > Apps Script, paste this in,
 * then deploy it as a web app. Steps: README.md beside this file.
 * After changing this code: Deploy > Manage deployments > Edit > New version
 * (the web address stays the same).
 */
var TAB = 'Sign-ups';
var HEAD = ['Signed up at', 'Event', 'Event date', 'Name', 'Email', 'Phone'];

/** Run once from the editor: makes the tab, and asks for permission to use this sheet. */
function setup() { sheet_(); }

function doGet() { return reply_({ ok: true, message: 'Turning Point sign-up is running.' }); }

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var p = (e && e.parameter) || {};
    if (p.website) return reply_({ ok: true });   // a hidden field only robots fill in
    var name = clean_(p.name, 120), email = clean_(p.email, 200), phone = clean_(p.phone, 40);
    var event = clean_(p.event, 200), date = clean_(p.date, 20);
    if (!name || (!email && !phone)) return reply_({ ok: false, error: 'A name and an email or phone number are needed.' });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply_({ ok: false, error: 'Email not valid.' });
    if (phone && !/^[+\d\s().-]{7,40}$/.test(phone)) return reply_({ ok: false, error: 'Phone not valid.' });

    lock.waitLock(20000);                          // one at a time, so no two land on the same row
    var sh = sheet_(), last = sh.getLastRow();
    if (last > 1) {                                // the same person, for the same event: keep one row
      var rows = sh.getRange(2, 1, last - 1, HEAD.length).getDisplayValues();
      for (var i = 0; i < rows.length; i++) {
        if (rows[i][1] === event && rows[i][2] === date && rows[i][3].toLowerCase() === name.toLowerCase() &&
            rows[i][4].toLowerCase() === email.toLowerCase() && digits_(rows[i][5]) === digits_(phone)) return reply_({ ok: true });
      }
    }
    // the leading ' keeps each value as plain text (+91…, and nothing typed in can become a formula)
    sh.appendRow([new Date()].concat([event, date, name, email, phone].map(function (v) { return v ? "'" + v : ''; })));
    SpreadsheetApp.flush();
    return reply_({ ok: true });
  } catch (err) {
    console.error(err);
    return reply_({ ok: false, error: 'Could not save.' });
  } finally { lock.releaseLock(); }
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(TAB) || ss.insertSheet(TAB, 0);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEAD);
    sh.getRange(1, 1, 1, HEAD.length).setFontWeight('bold');
    sh.getRange('A2:A').setNumberFormat('d mmm yyyy, h:mm am/pm');
    sh.setFrozenRows(1);
    sh.setColumnWidths(1, HEAD.length, 180);
  }
  return sh;
}
function clean_(v, max) { return String(v || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max); }
function digits_(v) { return String(v || '').replace(/\D/g, ''); }
function reply_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
