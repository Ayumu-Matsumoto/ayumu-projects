// ============================================
// GC2026 100人会議Day2 学生投票 GAS（両会場兼用）
// 会場AとBのフォームがどちらもこのGASに送信する
// payloadのvenueIdで会場を識別
// ============================================

const SPREADSHEET_ID = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
const LOG_SHEET = '学生投票_ログ';
const SUMMARY_SHEET = '学生集計';

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.type !== 'student') throw new Error('Invalid type');

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName(LOG_SHEET);
    if (!sheet) throw new Error('Sheet not found: ' + LOG_SHEET);

    const now = new Date();
    const rows = data.scores.map(s => [
      now,                  // 受信時刻
      data.timestamp,       // 送信時刻
      data.venueId,         // 会場 (A or B)
      data.voterTeam,       // 投票者チーム
      data.voterName,       // 投票者名
      s.teamId,             // 対象チーム
      s.score,              // スコア (1-5)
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
    .createTextOutput(JSON.stringify({ ok: true, service: '100kaigi-student' }))
    .setMimeType(ContentService.MimeType.JSON);
}

// ============================================
// 集計（自チーム投票は保険で除外）
// ============================================
function refreshSummary() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const log = ss.getSheetByName(LOG_SHEET);
  const summary = ss.getSheetByName(SUMMARY_SHEET);
  if (!log || !summary) return;

  const data = log.getDataRange().getValues();
  if (data.length < 2) return;

  // row = [受信, 送信, 会場, 投票者T, 投票者名, 対象T, スコア]
  const agg = {}; // { teamId: { venue, count, sum } }
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const venue = String(row[2]);
    const voterTeam = String(row[3]);
    const targetTeam = String(row[5]);
    const score = Number(row[6]);

    if (voterTeam === targetTeam) continue; // 自チーム除外
    if (!score || isNaN(score)) continue;

    if (!agg[targetTeam]) agg[targetTeam] = { venue: venue, count: 0, sum: 0 };
    agg[targetTeam].count++;
    agg[targetTeam].sum += score;
  }

  const header = ['対象チーム', '会場', '評価人数', '合計点', '平均(1-5)', '正規化スコア(0-33.3)'];
  const out = [header];

  const allTeamIds = Object.keys(agg).sort((a, b) => Number(a) - Number(b));
  allTeamIds.forEach(tid => {
    const a = agg[tid];
    const avg = a.count > 0 ? a.sum / a.count : 0;
    const norm = a.count > 0 ? ((avg - 1) / 4) * 33.33 : 0;
    out.push([tid, a.venue, a.count, a.sum, avg.toFixed(2), norm.toFixed(2)]);
  });

  summary.clear();
  summary.getRange(1, 1, out.length, out[0].length).setValues(out);
}

function manualRefresh() {
  refreshSummary();
}
