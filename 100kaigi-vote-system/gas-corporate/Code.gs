// ============================================
// GC2026 100人会議Day2 企業評価 GAS（両会場兼用）
// payloadのvenueIdで会場を識別
// 同じ (会場, 会社, 対象T) の重複送信は最新を採用
// ============================================

const SPREADSHEET_ID = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
const LOG_SHEET = '企業評価_ログ';
const SUMMARY_SHEET = '企業集計';

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.type !== 'corporate') throw new Error('Invalid type');

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName(LOG_SHEET);
    if (!sheet) throw new Error('Sheet not found: ' + LOG_SHEET);

    const now = new Date();
    const rows = data.scores.map(s => [
      now,                  // 受信時刻
      data.timestamp,       // 送信時刻
      data.venueId,         // 会場
      data.companyId,       // 会社ID
      s.teamId,             // 対象チーム
      s.gc,
      s.feasibility,
      s.roi,
      s.culture,
      s.total,              // 合計 (4-20)
      s.comment || '',
    ]);

    if (rows.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    }

    refreshSummary();

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, count: rows.length }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, service: '100kaigi-corporate' }))
    .setMimeType(ContentService.MimeType.JSON);
}

// ============================================
// 集計
// ============================================
function refreshSummary() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const log = ss.getSheetByName(LOG_SHEET);
  const summary = ss.getSheetByName(SUMMARY_SHEET);
  if (!log || !summary) return;

  const data = log.getDataRange().getValues();
  if (data.length < 2) return;

  // row = [受信, 送信, 会場, 会社ID, 対象T, gc, fe, roi, cu, 合計, コメント]
  // 同じ (会場, 会社, 対象T) は最新のみ採用
  const latest = {};
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const key = `${row[2]}__${row[3]}__${row[4]}`;
    if (!latest[key] || new Date(latest[key][0]) < new Date(row[0])) {
      latest[key] = row;
    }
  }

  const agg = {}; // { teamId: { venue, count, gc, fe, roi, cu, total } }
  Object.values(latest).forEach(row => {
    const tid = String(row[4]);
    const total = Number(row[9]);
    if (!total || isNaN(total)) return;
    if (!agg[tid]) agg[tid] = { venue: row[2], count: 0, gc: 0, fe: 0, roi: 0, cu: 0, total: 0 };
    agg[tid].count++;
    agg[tid].gc += Number(row[5]);
    agg[tid].fe += Number(row[6]);
    agg[tid].roi += Number(row[7]);
    agg[tid].cu += Number(row[8]);
    agg[tid].total += total;
  });

  const header = [
    '対象チーム', '会場', '評価社数',
    'GCらしさ平均', '実現可能性平均', 'インパクト・ROI平均', '寄付文化平均',
    '合計平均(4-20)', '正規化スコア(0-33.3)'
  ];
  const out = [header];

  const allTeamIds = Object.keys(agg).sort((a, b) => Number(a) - Number(b));
  allTeamIds.forEach(tid => {
    const a = agg[tid];
    const c = a.count;
    const totalAvg = c > 0 ? a.total / c : 0;
    const norm = c > 0 ? ((totalAvg - 4) / 16) * 33.33 : 0;
    out.push([
      tid, a.venue, c,
      c > 0 ? (a.gc / c).toFixed(2) : 0,
      c > 0 ? (a.fe / c).toFixed(2) : 0,
      c > 0 ? (a.roi / c).toFixed(2) : 0,
      c > 0 ? (a.cu / c).toFixed(2) : 0,
      totalAvg.toFixed(2),
      norm.toFixed(2)
    ]);
  });

  summary.clear();
  summary.getRange(1, 1, out.length, out[0].length).setValues(out);
}

function manualRefresh() {
  refreshSummary();
}
