/**
 * ==========================================================================
 *  NSQF STUDIO — Google Apps Script backend (100% free)
 *  Kerala ITI · Trainee Test Portal · Leaderboard · Gemini proxy
 * ==========================================================================
 *  SETUP (one time, ~5 minutes):
 *   1. Create a new Google Sheet (e.g. "NSQF Studio – Wireman 2025").
 *   2. Extensions → Apps Script → delete everything → paste this whole file.
 *   3. Change ADMIN_KEY below to your own secret (min 6 characters).
 *   4. Select the function "setup" in the toolbar → Run → Allow permissions.
 *   5. Deploy → New deployment → type "Web app"
 *        Execute as : Me
 *        Who has access : Anyone
 *      → Deploy → copy the Web app URL (ends with /exec).
 *   6. In NSQF Studio → Settings, paste the /exec URL + the same ADMIN_KEY.
 *
 *  (Optional) To use Gemini through this script instead of keeping the key
 *  in the browser: Project Settings → Script properties → add
 *  GEMINI_KEY = your key from https://aistudio.google.com/apikey
 *
 *  UPDATING THIS CODE LATER: Deploy → Manage deployments → ✏️ Edit →
 *  Version: "New version" → Deploy.  (Keeps the same /exec URL.)
 * ==========================================================================
 */

const ADMIN_KEY = 'wmtest2026';      // ← CHANGE THIS to your own secret
const GRADES = [[80, 'Distinction'], [60, 'First Class'], [40, 'Passed'], [0, 'Needs Improvement']];
const MAX_CELL = 49000;
const CHUNK = 45000;          // chars per cell for question data (Sheets limit is 50,000)
const IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/;
const SECTIONS = ['Trade Theory', 'Workshop Calculation Science', 'Engineering Drawing', 'Employability Skills'];

const SHEETS = {
  Exams:    ['ExamID', 'Title', 'Trade', 'ITI', 'Instructor', 'Created', 'Status', 'DurationMin', 'MarksPerQ',
             'Shuffle', 'ShowAnswers', 'AllowRetake', 'QCount', 'Questions'],
  Students: ['Roll', 'Name', 'Mobile', 'PinHash', 'Photo', 'Batch', 'Registered', 'LastLogin'],
  ExamQ:    ['ExamID', 'QNo', 'Data'],
  Results:  ['Timestamp', 'ExamID', 'ExamTitle', 'Roll', 'Name', 'Mobile', 'Batch', 'Score', 'MaxScore',
             'Correct', 'Wrong', 'Skipped', 'Percent', 'Grade', 'TimeTakenSec', 'Attempt', 'Answers']
};

/* ------------------------------------------------------------------ setup */
function setup() {
  if (ADMIN_KEY === 'CHANGE-ME' || ADMIN_KEY.length < 6) {
    throw new Error('Please change ADMIN_KEY (top of the file) to your own secret of at least 6 characters, then run setup again.');
  }
  Object.keys(SHEETS).forEach(sh_);
  secret_();
  const def = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Sheet1');
  if (def && def.getLastRow() === 0 && SpreadsheetApp.getActiveSpreadsheet().getSheets().length > 1) {
    SpreadsheetApp.getActiveSpreadsheet().deleteSheet(def);
  }
  return 'Setup complete ✔  Now Deploy → New deployment → Web app.';
}

/* ---------------------------------------------------------------- routing */
function doGet(e) { return route_((e && e.parameter) || {}); }

function doPost(e) {
  let p = {};
  try { p = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { p = {}; }
  return route_(p);
}

function route_(p) {
  try {
    let out;
    switch (p.action) {
      case 'ping':          out = { ok: true, app: 'NSQF Studio', version: 3, configured: ADMIN_KEY !== 'CHANGE-ME' }; break;
      // ---- public / student
      case 'examInfo':      out = examInfo_(p); break;
      case 'register':      out = register_(p); break;
      case 'login':         out = login_(p); break;
      case 'getExam':       out = getExam_(p); break;
      case 'submit':        out = submit_(p); break;
      // ---- instructor (needs ADMIN_KEY)
      case 'verify':        admin_(p); out = { ok: true }; break;
      case 'saveExam':      admin_(p); out = saveExam_(p); break;
      case 'listExams':     admin_(p); out = listExams_(); break;
      case 'setExamStatus': admin_(p); out = setExamStatus_(p); break;
      case 'results':       admin_(p); out = results_(p); break;
      case 'students':      admin_(p); out = students_(); break;
      case 'resetPin':      admin_(p); out = resetPin_(p); break;
      case 'deleteResult':  admin_(p); out = deleteResult_(p); break;
      case 'ai':            admin_(p); out = ai_(p); break;
      default:              out = { ok: false, error: 'Unknown action' };
    }
    return json_(out);
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

/* ---------------------------------------------------------------- helpers */
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function sh_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(name);
  if (!s) {
    s = ss.insertSheet(name);
    s.appendRow(SHEETS[name]);
    s.setFrozenRows(1);
    s.getRange(1, 1, 1, SHEETS[name].length).setFontWeight('bold').setBackground('#0f172a').setFontColor('#ffffff');
  }
  return s;
}

function rows_(name) {
  const s = sh_(name);
  const v = s.getDataRange().getValues();
  const h = v.shift() || [];
  return v.map((r, i) => { const o = { _row: i + 2 }; h.forEach((k, j) => o[k] = r[j]); return o; });
}

function secret_() {
  const p = PropertiesService.getScriptProperties();
  let k = p.getProperty('SECRET');
  if (!k) { k = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('SECRET', k); }
  return k;
}

function hash_(s) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s + '|' + secret_()));
}

function token_(roll) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature('tok:' + roll, secret_())).slice(0, 32);
}

/** Text-safe cell value (blocks spreadsheet formula injection). */
function txt_(s, n) {
  s = String(s == null ? '' : s).slice(0, n || 200);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function normRoll_(r) { return String(r == null ? '' : r).trim().toUpperCase().replace(/\s+/g, ''); }

function admin_(p) {
  if (ADMIN_KEY === 'CHANGE-ME') throw new Error('Server not configured: change ADMIN_KEY in Code.gs and redeploy.');
  if (String(p.key || '') !== ADMIN_KEY) throw new Error('Wrong Admin Key');
}

function auth_(p) {
  const roll = normRoll_(p.roll);
  if (!roll || String(p.token || '') !== token_(roll)) throw new Error('Session expired. Please login again.');
  return roll;
}

function findExam_(id) {
  id = String(id || '').trim().toUpperCase();
  return rows_('Exams').find(r => String(r.ExamID).toUpperCase() === id);
}

function gradeOf_(pct) { for (const [min, g] of GRADES) if (pct >= min) return g; return GRADES[GRADES.length - 1][1]; }

function studentOut_(r) {
  return { roll: normRoll_(r.Roll), name: String(r.Name), mobile: String(r.Mobile), batch: String(r.Batch || ''), photo: String(r.Photo || '') };
}

/* ------------------------------------------------------------- students */
function register_(p) {
  const roll = normRoll_(p.roll);
  const name = String(p.name || '').trim().slice(0, 80);
  const mobile = String(p.mobile || '').replace(/\D/g, '');
  const pin = String(p.pin || '');
  if (!roll || roll.length > 30) throw new Error('Enter a valid Roll No');
  if (name.length < 2) throw new Error('Enter your full name');
  if (!/^[6-9]\d{9}$/.test(mobile)) throw new Error('Enter a valid 10-digit mobile number');
  if (!/^\d{4}$/.test(pin)) throw new Error('PIN must be exactly 4 digits');
  let photo = String(p.photo || '');
  if (photo.length > 45000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photo)) photo = '';

  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (rows_('Students').some(r => normRoll_(r.Roll) === roll)) {
      throw new Error('Roll No ' + roll + ' is already registered. Please use Login (ask your instructor to reset PIN if forgotten).');
    }
    sh_('Students').appendRow([txt_(roll, 30), txt_(name, 80), "'" + mobile, hash_(roll + ':' + pin), photo,
      txt_(p.batch, 40), new Date(), new Date()]);
  } finally { lock.releaseLock(); }
  return { ok: true, token: token_(roll), student: { roll, name, mobile, batch: String(p.batch || ''), photo } };
}

function login_(p) {
  const roll = normRoll_(p.roll);
  const st = rows_('Students').find(r => normRoll_(r.Roll) === roll);
  if (!st) throw new Error('Roll No not registered. Please register first.');
  if (String(st.PinHash) !== hash_(roll + ':' + String(p.pin || ''))) throw new Error('Wrong PIN');
  sh_('Students').getRange(st._row, 8).setValue(new Date());
  return { ok: true, token: token_(roll), student: studentOut_(st) };
}

/* ---------------------------------------------------------------- exams */
function examInfo_(p) {
  const ex = findExam_(p.examId);
  if (!ex || ex.Status === 'Archived') throw new Error('Exam not found. Check the link with your instructor.');
  return { ok: true, exam: {
    id: ex.ExamID, title: ex.Title, trade: ex.Trade, iti: ex.ITI, instructor: ex.Instructor, status: ex.Status,
    duration: Number(ex.DurationMin) || 0, marksPerQ: Number(ex.MarksPerQ) || 1, count: Number(ex.QCount) || 0,
    allowRetake: ex.AllowRetake === true || ex.AllowRetake === 'TRUE'
  } };
}

function getExam_(p) {
  const roll = auth_(p);
  const ex = findExam_(p.examId);
  if (!ex || ex.Status === 'Archived') throw new Error('Exam not found');
  if (ex.Status !== 'Open') throw new Error('This exam is closed by the instructor.');
  const retake = ex.AllowRetake === true || ex.AllowRetake === 'TRUE';
  const mine = rows_('Results').filter(r => String(r.ExamID) === String(ex.ExamID) && normRoll_(r.Roll) === roll);
  if (mine.length && !retake) {
    const last = mine[mine.length - 1];
    return { ok: true, alreadyDone: true, result: resultOut_(last, ex) };
  }
  const qs = loadQs_(ex).map((q, i) => ({ id: i, q: q.q, q_ml: q.q_ml || '', options: q.options, options_ml: q.options_ml || [],
    section: q.section || '', img: q.img || '', optImgs: q.optImgs || [] }));
  return { ok: true, attempts: mine.length, exam: {
    id: ex.ExamID, title: ex.Title, trade: ex.Trade, iti: ex.ITI, duration: Number(ex.DurationMin) || 0,
    marksPerQ: Number(ex.MarksPerQ) || 1, shuffle: ex.Shuffle === true || ex.Shuffle === 'TRUE', questions: qs
  } };
}

function resultOut_(r, ex) {
  const all = rankList_(String(r.ExamID));
  const idx = all.findIndex(x => normRoll_(x.Roll) === normRoll_(r.Roll));
  return {
    score: Number(r.Score), max: Number(r.MaxScore), correct: Number(r.Correct), wrong: Number(r.Wrong),
    skipped: Number(r.Skipped), percent: Number(r.Percent), grade: String(r.Grade), time: Number(r.TimeTakenSec),
    attempt: Number(r.Attempt), rank: idx + 1, candidates: all.length, examTitle: String(r.ExamTitle),
    iti: ex ? String(ex.ITI || '') : '', trade: ex ? String(ex.Trade || '') : ''
  };
}

/** Best attempt per student, sorted by score desc, then time asc. */
function rankList_(examId) {
  const best = {};
  rows_('Results').filter(r => String(r.ExamID) === examId).forEach(r => {
    const k = normRoll_(r.Roll), b = best[k];
    if (!b || Number(r.Score) > Number(b.Score) || (Number(r.Score) === Number(b.Score) && Number(r.TimeTakenSec) < Number(b.TimeTakenSec))) best[k] = r;
  });
  return Object.values(best).sort((a, b) => Number(b.Score) - Number(a.Score) || Number(a.TimeTakenSec) - Number(b.TimeTakenSec));
}

function submit_(p) {
  const roll = auth_(p);
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const ex = findExam_(p.examId);
    if (!ex || ex.Status === 'Archived') throw new Error('Exam not found');
    const st = rows_('Students').find(r => normRoll_(r.Roll) === roll);
    if (!st) throw new Error('Student not found');
    const retake = ex.AllowRetake === true || ex.AllowRetake === 'TRUE';
    const prev = rows_('Results').filter(r => String(r.ExamID) === String(ex.ExamID) && normRoll_(r.Roll) === roll);
    if (prev.length && !retake) return { ok: true, alreadyDone: true, result: resultOut_(prev[prev.length - 1], ex) };

    const qs = loadQs_(ex);
    const ans = p.answers || {};
    const secs = {};
    const mpq = Number(ex.MarksPerQ) || 1;
    let correct = 0, wrong = 0, skipped = 0;
    const review = qs.map((q, i) => {
      const a = ans[i];
      const given = (a === undefined || a === null || a === '') ? null : Number(a);
      const sec = q.section || 'Questions', st = secs[sec] = secs[sec] || { section: sec, correct: 0, total: 0 };
      st.total++;
      if (given === null) skipped++; else if (given === Number(q.answer)) { correct++; st.correct++; } else wrong++;
      return { q: q.q, q_ml: q.q_ml || '', options: q.options, options_ml: q.options_ml || [], answer: Number(q.answer), given,
        explanation: q.explanation || '', explanation_ml: q.explanation_ml || '', hasImg: !!(q.img || (q.optImgs || []).some(Boolean)) };
    });
    const max = qs.length * mpq, score = correct * mpq;
    const pct = max ? Math.round(score * 1000 / max) / 10 : 0;
    const time = Math.max(0, Math.min(Number(p.timeTaken) || 0, 6 * 3600));
    sh_('Results').appendRow([new Date(), ex.ExamID, txt_(ex.Title, 150), txt_(roll, 30), txt_(st.Name, 80), "'" + String(st.Mobile),
      txt_(st.Batch, 40), score, max, correct, wrong, skipped, pct, gradeOf_(pct), time, prev.length + 1,
      JSON.stringify(ans).slice(0, MAX_CELL)]);
    SpreadsheetApp.flush();
    const rows = rows_('Results');
    const out = resultOut_(rows[rows.length - 1], ex);
    const show = ex.ShowAnswers === true || ex.ShowAnswers === 'TRUE';
    out.sections = Object.values(secs);
    return { ok: true, result: out, review: show ? review : null };
  } finally { lock.releaseLock(); }
}

/* ----------------------------------------------------------- instructor */
function str_(s, n) { return String(s == null ? '' : s).slice(0, n); }
function img_(s) { s = String(s || ''); return s.length < 700000 && IMG_RE.test(s) ? s : ''; }

function saveExam_(p) {
  const qs = (p.questions || []).filter(q => q && q.q && Array.isArray(q.options) && q.options.length >= 2).slice(0, 200)
    .map(q => ({
      q: str_(q.q, 1500), q_ml: str_(q.q_ml, 2500),
      options: q.options.slice(0, 6).map(o => str_(o, 500)), options_ml: (q.options_ml || []).slice(0, 6).map(o => str_(o, 800)),
      answer: Math.max(0, Math.min(q.options.length - 1, Number(q.answer) || 0)),
      explanation: str_(q.explanation, 800), explanation_ml: str_(q.explanation_ml, 1200),
      section: SECTIONS.indexOf(q.section) >= 0 ? q.section : 'Trade Theory',
      img: img_(q.img), optImgs: (q.optImgs || []).slice(0, 6).map(img_)
    }));
  if (!qs.length) throw new Error('No valid questions to publish');

  const lock = LockService.getScriptLock(); lock.waitLock(28000);
  try {
    const s = sh_('Exams');
    const ex = p.examId ? findExam_(p.examId) : null;
    const id = ex ? ex.ExamID : 'ITI-' + Utilities.getUuid().replace(/-/g, '').slice(0, 6).toUpperCase();
    saveQs_(id, qs);
    const row = [id, txt_(p.title || 'MCQ Test', 150), txt_(p.trade, 80), txt_(p.iti, 120), txt_(p.instructor, 80),
      ex ? ex.Created : new Date(), 'Open', Math.max(0, Math.min(300, Number(p.duration) || 0)),
      Math.max(1, Math.min(10, Number(p.marksPerQ) || 1)), !!p.shuffle, !!p.showAnswers, !!p.allowRetake, qs.length, ''];
    if (ex) s.getRange(ex._row, 1, 1, row.length).setValues([row]); else s.appendRow(row);
    return { ok: true, examId: id, count: qs.length };
  } finally { lock.releaseLock(); }
}

/* Questions are stored one row per question in the ExamQ sheet. The JSON is split into
   45,000-character cells (each prefixed with "~" so Sheets never treats it as a formula/number). */
function saveQs_(id, qs) {
  const s = sh_('ExamQ');
  deleteQs_(id);
  const rows = qs.map((q, i) => {
    const str = JSON.stringify(q), parts = [];
    for (let k = 0; k < str.length; k += CHUNK) parts.push('~' + str.slice(k, k + CHUNK));
    return [id, i + 1].concat(parts);
  });
  const w = Math.max.apply(null, rows.map(r => r.length));
  rows.forEach(r => { while (r.length < w) r.push(''); });
  if (s.getMaxColumns() < w) s.insertColumnsAfter(s.getMaxColumns(), w - s.getMaxColumns());
  s.getRange(s.getLastRow() + 1, 1, rows.length, w).setValues(rows);
  CacheService.getScriptCache().remove('q_' + id + '_n');
}

function qRows_(id) {
  const s = sh_('ExamQ'), last = s.getLastRow(), out = [];
  if (last < 2) return out;
  s.getRange(2, 1, last - 1, 1).getValues().forEach((r, i) => { if (String(r[0]) === id) out.push(i + 2); });
  return out;
}

function deleteQs_(id) {
  const s = sh_('ExamQ'), rows = qRows_(id);
  if (!rows.length) return;
  if (rows[rows.length - 1] - rows[0] + 1 === rows.length) s.deleteRows(rows[0], rows.length);
  else rows.reverse().forEach(r => s.deleteRow(r));
}

function loadQs_(ex) {
  const id = String(ex.ExamID), cache = CacheService.getScriptCache();
  const n = Number(cache.get('q_' + id + '_n'));
  if (n) {
    const keys = []; for (let i = 0; i < n; i++) keys.push('q_' + id + '_' + i);
    const got = cache.getAll(keys);
    if (keys.every(k => got[k] != null)) { try { return JSON.parse(keys.map(k => got[k]).join('')); } catch (e) { } }
  }
  let qs = [];
  const rows = qRows_(id);
  if (rows.length) {
    const s = sh_('ExamQ'), a = rows[0], b = rows[rows.length - 1];
    qs = s.getRange(a, 1, b - a + 1, s.getLastColumn()).getValues()
      .filter(r => String(r[0]) === id).sort((x, y) => Number(x[1]) - Number(y[1]))
      .map(r => JSON.parse(r.slice(2).map(c => String(c).replace(/^~/, '')).join('')));
  } else if (ex.Questions) qs = JSON.parse(ex.Questions);   // exams published by version 2
  try {
    const str = JSON.stringify(qs), obj = {}; let i = 0;
    for (let k = 0; k < str.length; k += 30000) obj['q_' + id + '_' + (i++)] = str.slice(k, k + 30000);
    if (i <= 500) { cache.putAll(obj, 21600); cache.put('q_' + id + '_n', String(i), 21600); }
  } catch (e) { }
  return qs;
}

function listExams_() {
  const res = rows_('Results');
  const exams = rows_('Exams').filter(e => e.Status !== 'Archived').map(e => ({
    id: e.ExamID, title: e.Title, trade: e.Trade, status: e.Status, created: e.Created, duration: e.DurationMin,
    marksPerQ: e.MarksPerQ, count: e.QCount,
    attempts: res.filter(r => String(r.ExamID) === String(e.ExamID)).length
  }));
  return { ok: true, exams: exams.reverse() };
}

function setExamStatus_(p) {
  const ex = findExam_(p.examId);
  if (!ex) throw new Error('Exam not found');
  const st = ['Open', 'Closed', 'Archived'].indexOf(p.status) >= 0 ? p.status : 'Closed';
  sh_('Exams').getRange(ex._row, SHEETS.Exams.indexOf('Status') + 1).setValue(st);
  return { ok: true, status: st };
}

function results_(p) {
  const examId = String(p.examId || '');
  const photos = {};
  rows_('Students').forEach(s => photos[normRoll_(s.Roll)] = String(s.Photo || ''));
  const ranked = rankList_(examId).map((r, i) => ({
    rank: i + 1, roll: normRoll_(r.Roll), name: String(r.Name), mobile: String(r.Mobile), batch: String(r.Batch || ''),
    score: Number(r.Score), max: Number(r.MaxScore), correct: Number(r.Correct), wrong: Number(r.Wrong),
    skipped: Number(r.Skipped), percent: Number(r.Percent), grade: String(r.Grade), time: Number(r.TimeTakenSec),
    attempt: Number(r.Attempt), at: r.Timestamp, photo: i < 3 ? photos[normRoll_(r.Roll)] || '' : ''
  }));
  const attempts = rows_('Results').filter(r => String(r.ExamID) === examId).length;
  return { ok: true, results: ranked, attempts };
}

function students_() {
  return { ok: true, students: rows_('Students').map(r => ({
    roll: normRoll_(r.Roll), name: String(r.Name), mobile: String(r.Mobile), batch: String(r.Batch || ''),
    registered: r.Registered, lastLogin: r.LastLogin, hasPhoto: !!r.Photo })) };
}

function resetPin_(p) {
  const roll = normRoll_(p.roll), pin = String(p.pin || '');
  if (!/^\d{4}$/.test(pin)) throw new Error('New PIN must be 4 digits');
  const st = rows_('Students').find(r => normRoll_(r.Roll) === roll);
  if (!st) throw new Error('Student not found');
  sh_('Students').getRange(st._row, 4).setValue(hash_(roll + ':' + pin));
  return { ok: true };
}

function deleteResult_(p) {
  const roll = normRoll_(p.roll), examId = String(p.examId || '');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const rows = rows_('Results').filter(r => String(r.ExamID) === examId && normRoll_(r.Roll) === roll);
    const s = sh_('Results');
    rows.reverse().forEach(r => s.deleteRow(r._row));
    return { ok: true, deleted: rows.length };
  } finally { lock.releaseLock(); }
}

/* ------------------------------------------------------------ Gemini proxy */
function ai_(p) {
  const key = PropertiesService.getScriptProperties().getProperty('GEMINI_KEY');
  if (!key) throw new Error('Add GEMINI_KEY in Apps Script → Project Settings → Script properties');
  const model = String(p.model || 'gemini-flash-latest').replace(/[^a-zA-Z0-9.\-_]/g, '');
  const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-goog-api-key': key }, payload: JSON.stringify(p.body || {})
  });
  const code = res.getResponseCode();
  let data; try { data = JSON.parse(res.getContentText()); } catch (e) { data = { raw: res.getContentText() }; }
  return { ok: code < 300, status: code, data, error: code >= 300 ? ((data.error && data.error.message) || ('HTTP ' + code)) : undefined };
}
