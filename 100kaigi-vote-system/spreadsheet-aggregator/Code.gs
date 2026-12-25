// ============================================
// GC2026 100人会議Day2 スプシ・セットアップ＆集計 GAS
// ============================================
// 【使い方】
// 1. Google Driveで新規スプシ「100人会議Day2_評価管理」を作成
// 2. 「拡張機能 > Apps Script」を開く
// 3. このコードを全部貼り付けて保存
// 4. 上部のメニューで `setupSheets` を選択 → 実行（権限承認）
//    → 必要なシート8個が全部作られる
// 5. スプシをリロード → メニュー「100人会議」が表示される
// 6. 投票データが集まったら「100人会議 > 総合結果を再計算」をクリック
// ============================================

const STUDENT_LOG = '学生投票_ログ';
const STUDENT_SUMMARY = '学生集計';
const CORPORATE_LOG = '企業評価_ログ';
const CORPORATE_SUMMARY = '企業集計';
const ALUMNOTE_LOG = 'Alumnote評価_ログ';
const ALUMNOTE_SUMMARY = 'Alumnote集計';
const TEAM_MAPPING = 'チームマッピング';
const RESULT_SHEET = '総合結果';

// ============================================
// セットアップ：必要な8シートを一括作成
// ============================================
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const configs = [
    {
      name: TEAM_MAPPING,
      header: ['チームID', 'チーム名', '会場', 'テーマ'],
      data: [
        ["1", "チーム A1", "A", "デモテーマ 1"],
        ["2", "チーム A2", "A", "デモテーマ 2"],
        ["3", "チーム A3", "A", "デモテーマ 3"],
        ["4", "チーム A4", "A", "デモテーマ 4"],
        ["5", "チーム B1", "B", "デモテーマ 1"],
        ["6", "チーム B2", "B", "デモテーマ 2"],
        ["7", "チーム B3", "B", "デモテーマ 3"],
        ["8", "チーム B4", "B", "デモテーマ 4"],
      ],
      widths: [80, 200, 60, 120],
    },
    {
      name: STUDENT_LOG,
      header: ['受信時刻', '送信時刻', '会場', '投票者チーム', '投票者名', '対象チーム', 'スコア'],
      widths: [150, 200, 60, 100, 120, 100, 80],
    },
    {
      name: STUDENT_SUMMARY,
      header: ['対象チーム', '会場', '評価人数', '合計点', '平均(1-5)', '正規化スコア(0-33.3)'],
      note: '※ 学生投票が集計されると自動で埋まります',
    },
    {
      name: CORPORATE_LOG,
      header: ['受信時刻', '送信時刻', '会場', '会社ID', '対象チーム', 'GCらしさ', '実現可能性', 'インパクト・ROI', '寄付文化', '合計', 'コメント'],
      widths: [150, 200, 60, 100, 100, 90, 100, 120, 90, 70, 250],
    },
    {
      name: CORPORATE_SUMMARY,
      header: ['対象チーム', '会場', '評価社数', 'GCらしさ平均', '実現可能性平均', 'インパクト・ROI平均', '寄付文化平均', '合計平均(4-20)', '正規化スコア(0-33.3)'],
      note: '※ 企業評価が集計されると自動で埋まります',
    },
    {
      name: ALUMNOTE_LOG,
      header: ['受信時刻', '送信時刻', '会場', '評価者ID', '評価者名', '対象チーム', 'GCらしさ', '実現可能性', 'インパクト・ROI', '寄付文化', '合計', 'コメント'],
      widths: [150, 200, 60, 100, 120, 100, 90, 100, 120, 90, 70, 250],
    },
    {
      name: ALUMNOTE_SUMMARY,
      header: ['対象チーム', '会場', '評価者数', 'GCらしさ平均', '実現可能性平均', 'インパクト・ROI平均', '寄付文化平均', '合計平均(4-20)', '正規化スコア(0-33.3)'],
      note: '※ Alumnote評価が集計されると自動で埋まります',
    },
    {
      name: RESULT_SHEET,
      header: ['全体順位', '会場内順位', '会場', 'テーマ', 'チームID', 'チーム名', '学生(0-33.3)', '企業(0-33.3)', 'Alumnote(0-33.3)', '総合スコア(0-100)'],
      note: '※ メニュー「100人会議 > 総合結果を再計算」で集計します',
    },
  ];

  configs.forEach(c => {
    let sheet = ss.getSheetByName(c.name);
    if (sheet) {
      sheet.clear();
    } else {
      sheet = ss.insertSheet(c.name);
    }

    // ヘッダー
    sheet.getRange(1, 1, 1, c.header.length).setValues([c.header]);
    sheet.getRange(1, 1, 1, c.header.length)
      .setFontWeight('bold')
      .setBackground('#f0f0f0')
      .setHorizontalAlignment('center');
    sheet.setFrozenRows(1);

    // 列幅
    if (c.widths) {
      c.widths.forEach((w, i) => sheet.setColumnWidth(i + 1, w));
    }

    // 初期データ
    if (c.data && c.data.length > 0) {
      sheet.getRange(2, 1, c.data.length, c.data[0].length).setValues(c.data);
    }

    // ノート
    if (c.note) {
      sheet.getRange('A2').setValue(c.note);
      sheet.getRange('A2').setFontColor('#888').setFontStyle('italic');
    }
  });

  // 不要なデフォルトシート（「シート1」等）を削除
  const configNames = configs.map(c => c.name);
  ss.getSheets().forEach(s => {
    const name = s.getName();
    if (!configNames.includes(name) && ss.getSheets().length > 1) {
      try { ss.deleteSheet(s); } catch(e) { /* ignore */ }
    }
  });

  // チームマッピングを最初のタブに移動（よく使うので）
  const mappingSheet = ss.getSheetByName(TEAM_MAPPING);
  if (mappingSheet) {
    ss.setActiveSheet(mappingSheet);
    ss.moveActiveSheet(1);
  }

  SpreadsheetApp.getUi().alert(
    'セットアップ完了！',
    '8つのシートが作成されました。\n\n' +
    '【次のステップ】\n' +
    '1. 「チームマッピング」シートでチーム名を入力\n' +
    '2. 3つの投票用GAS（gas-student / gas-corporate / gas-alumnote）に\n' +
    '   このスプシのIDを設定してデプロイ\n\n' +
    '【スプシID】\n' +
    SpreadsheetApp.getActiveSpreadsheet().getId() + '\n\n' +
    'スプシをリロードすると、メニュー「100人会議」が表示されます。',
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

// ============================================
// 集計：学生投票
// ============================================
function refreshStudentSummary() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const log = ss.getSheetByName(STUDENT_LOG);
  const summary = ss.getSheetByName(STUDENT_SUMMARY);
  if (!log || !summary) return;

  const data = log.getDataRange().getValues();
  if (data.length < 2) return;

  const agg = {};
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const venue = String(row[2]);
    const voterTeam = String(row[3]);
    const targetTeam = String(row[5]);
    const score = Number(row[6]);
    if (voterTeam === targetTeam) continue;
    if (!score || isNaN(score)) continue;
    if (!agg[targetTeam]) agg[targetTeam] = { venue: venue, count: 0, sum: 0 };
    agg[targetTeam].count++;
    agg[targetTeam].sum += score;
  }

  const header = ['対象チーム', '会場', '評価人数', '合計点', '平均(1-5)', '正規化スコア(0-33.3)'];
  const out = [header];
  Object.keys(agg).sort((a, b) => Number(a) - Number(b)).forEach(tid => {
    const a = agg[tid];
    const avg = a.count > 0 ? a.sum / a.count : 0;
    const norm = a.count > 0 ? ((avg - 1) / 4) * 33.33 : 0;
    out.push([tid, a.venue, a.count, a.sum, avg.toFixed(2), norm.toFixed(2)]);
  });

  summary.clear();
  summary.getRange(1, 1, out.length, out[0].length).setValues(out);
  summary.getRange(1, 1, 1, header.length).setFontWeight('bold').setBackground('#f0f0f0');
}

// ============================================
// 集計：企業評価
// 同じ (会場, 会社, 対象T) は最新のみ採用
// ============================================
function refreshCorporateSummary() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const log = ss.getSheetByName(CORPORATE_LOG);
  const summary = ss.getSheetByName(CORPORATE_SUMMARY);
  if (!log || !summary) return;

  const data = log.getDataRange().getValues();
  if (data.length < 2) return;

  const latest = {};
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const key = `${row[2]}__${row[3]}__${row[4]}`;
    if (!latest[key] || new Date(latest[key][0]) < new Date(row[0])) {
      latest[key] = row;
    }
  }

  const agg = {};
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

  const header = ['対象チーム', '会場', '評価社数', 'GCらしさ平均', '実現可能性平均', 'インパクト・ROI平均', '寄付文化平均', '合計平均(4-20)', '正規化スコア(0-33.3)'];
  const out = [header];
  Object.keys(agg).sort((a, b) => Number(a) - Number(b)).forEach(tid => {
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
  summary.getRange(1, 1, 1, header.length).setFontWeight('bold').setBackground('#f0f0f0');
}

// ============================================
// 集計：Alumnote評価
// 同じ (会場, 評価者, 対象T) は最新のみ採用
// ============================================
function refreshAlumnoteSummary() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const log = ss.getSheetByName(ALUMNOTE_LOG);
  const summary = ss.getSheetByName(ALUMNOTE_SUMMARY);
  if (!log || !summary) return;

  const data = log.getDataRange().getValues();
  if (data.length < 2) return;

  const latest = {};
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const key = `${row[2]}__${row[3]}__${row[5]}`;
    if (!latest[key] || new Date(latest[key][0]) < new Date(row[0])) {
      latest[key] = row;
    }
  }

  const agg = {};
  Object.values(latest).forEach(row => {
    const tid = String(row[5]);
    const total = Number(row[10]);
    if (!total || isNaN(total)) return;
    if (!agg[tid]) agg[tid] = { venue: row[2], count: 0, gc: 0, fe: 0, roi: 0, cu: 0, total: 0 };
    agg[tid].count++;
    agg[tid].gc += Number(row[6]);
    agg[tid].fe += Number(row[7]);
    agg[tid].roi += Number(row[8]);
    agg[tid].cu += Number(row[9]);
    agg[tid].total += total;
  });

  const header = ['対象チーム', '会場', '評価者数', 'GCらしさ平均', '実現可能性平均', 'インパクト・ROI平均', '寄付文化平均', '合計平均(4-20)', '正規化スコア(0-33.3)'];
  const out = [header];
  Object.keys(agg).sort((a, b) => Number(a) - Number(b)).forEach(tid => {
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
  summary.getRange(1, 1, 1, header.length).setFontWeight('bold').setBackground('#f0f0f0');
}

// ============================================
// 集計：総合結果
// 学生・企業・Alumnoteのスコアを1/3ずつで合算、会場内・全体で順位付け
// ============================================
function refreshTotal() {
  // 先に各集計を更新
  refreshStudentSummary();
  refreshCorporateSummary();
  refreshAlumnoteSummary();

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const student = readSummary(ss.getSheetByName(STUDENT_SUMMARY));
  const corporate = readSummary(ss.getSheetByName(CORPORATE_SUMMARY));
  const alumnote = readSummary(ss.getSheetByName(ALUMNOTE_SUMMARY));
  const mapping = readMapping(ss.getSheetByName(TEAM_MAPPING));

  const allTeamIds = new Set([
    ...Object.keys(student),
    ...Object.keys(corporate),
    ...Object.keys(alumnote),
    ...Object.keys(mapping),
  ]);

  const results = Array.from(allTeamIds).map(tid => {
    const s = student[tid] || 0;
    const c = corporate[tid] || 0;
    const a = alumnote[tid] || 0;
    const info = mapping[tid] || {};
    return {
      teamId: tid,
      teamName: info.name || '',
      venue: info.venue || '',
      theme: info.theme || '',
      student: s,
      corporate: c,
      alumnote: a,
      total: s + c + a,
    };
  });

  // 会場内順位
  ['A', 'B'].forEach(venue => {
    const inVenue = results.filter(r => r.venue === venue).sort((a, b) => b.total - a.total);
    inVenue.forEach((r, i) => r.rankInVenue = i + 1);
  });
  // 全体順位
  results.sort((a, b) => b.total - a.total);
  results.forEach((r, i) => r.rank = i + 1);

  const resultSheet = ss.getSheetByName(RESULT_SHEET) || ss.insertSheet(RESULT_SHEET);
  resultSheet.clear();

  const header = ['全体順位', '会場内順位', '会場', 'テーマ', 'チームID', 'チーム名', '学生(0-33.3)', '企業(0-33.3)', 'Alumnote(0-33.3)', '総合スコア(0-100)'];
  const rows = [header];
  results.forEach(r => {
    rows.push([
      r.rank, r.rankInVenue || '', r.venue, r.theme, r.teamId, r.teamName,
      Number(r.student).toFixed(2),
      Number(r.corporate).toFixed(2),
      Number(r.alumnote).toFixed(2),
      Number(r.total).toFixed(2),
    ]);
  });
  resultSheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  resultSheet.getRange(1, 1, 1, header.length).setFontWeight('bold').setBackground('#f0f0f0');

  // 各会場の1位をハイライト
  const aWinner = results.find(r => r.venue === 'A' && r.rankInVenue === 1);
  const bWinner = results.find(r => r.venue === 'B' && r.rankInVenue === 1);
  if (aWinner) {
    const idx = results.indexOf(aWinner) + 2;
    resultSheet.getRange(idx, 1, 1, header.length).setBackground('#fef3c7');
  }
  if (bWinner) {
    const idx = results.indexOf(bWinner) + 2;
    resultSheet.getRange(idx, 1, 1, header.length).setBackground('#fed7aa');
  }

  // 結果シートに移動
  ss.setActiveSheet(resultSheet);

  SpreadsheetApp.getActiveSpreadsheet().toast('集計完了！', '100人会議', 3);
}

// ============================================
// ヘルパー
// ============================================
function readSummary(sheet) {
  if (!sheet) return {};
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return {};

  const header = data[0].map(h => String(h));
  const teamIdx = header.findIndex(h => h.includes('対象チーム'));
  let normIdx = header.findIndex(h => h.includes('正規化スコア'));
  if (normIdx < 0) normIdx = header.length - 1;

  const result = {};
  for (let i = 1; i < data.length; i++) {
    const tid = String(data[i][teamIdx]);
    const score = Number(data[i][normIdx]);
    if (tid && !isNaN(score)) result[tid] = score;
  }
  return result;
}

function readMapping(sheet) {
  if (!sheet) return {};
  const data = sheet.getDataRange().getValues();
  const map = {};
  for (let i = 1; i < data.length; i++) {
    if (data[i][0]) {
      map[String(data[i][0])] = {
        name: data[i][1] || '',
        venue: data[i][2] || '',
        theme: data[i][3] || '',
      };
    }
  }
  return map;
}

// ============================================
// メニュー登録
// ============================================
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('100人会議')
    .addItem('🚀 初期セットアップ（最初に1回だけ）', 'setupSheets')
    .addSeparator()
    .addItem('📊 総合結果を再計算', 'refreshTotal')
    .addSeparator()
    .addItem('学生集計のみ更新', 'refreshStudentSummary')
    .addItem('企業集計のみ更新', 'refreshCorporateSummary')
    .addItem('Alumnote集計のみ更新', 'refreshAlumnoteSummary')
    .addToUi();
}
