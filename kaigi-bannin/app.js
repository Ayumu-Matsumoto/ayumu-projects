const TODAY = new Date();
TODAY.setHours(0, 0, 0, 0);

let DATA = { meetings: [], tasks: [] };
let BRIEFS = [];
const doneOverride = JSON.parse(localStorage.getItem("bannin-done") || "{}");

const $ = (sel) => document.querySelector(sel);

init();

async function init() {
  try {
    DATA = await (await fetch("tasks.json?" + Date.now())).json();
  } catch (e) {
    $("#taskList").innerHTML = '<p class="empty">tasks.json が読み込めませんでした。データ収集がまだの可能性があります。</p>';
    return;
  }
  try {
    BRIEFS = await (await fetch("briefs.json?" + Date.now())).json();
  } catch (e) {
    BRIEFS = [];
  }

  $("#updatedAt").textContent = "データ取得日: " + (DATA.fetched_at || "不明");
  setupTabs();
  setupFilters();
  renderAll();
}

/* ---------- 状態ヘルパー ---------- */
function isDone(task) {
  if (task.id in doneOverride) return doneOverride[task.id];
  return task.status === "done";
}
function dueDate(task) {
  return task.due ? new Date(task.due + "T00:00:00") : null;
}
function isOverdue(task) {
  const d = dueDate(task);
  return !isDone(task) && d && d < TODAY;
}
function isDueSoon(task) {
  const d = dueDate(task);
  if (isDone(task) || !d) return false;
  const diff = (d - TODAY) / 86400000;
  return diff >= 0 && diff <= 7;
}
function fmtDate(str) {
  if (!str) return "期限未設定";
  const d = new Date(str + "T00:00:00");
  const w = ["日", "月", "火", "水", "木", "金", "土"][d.getDay()];
  return `${d.getMonth() + 1}/${d.getDate()}(${w})`;
}

/* ---------- タブ ---------- */
function setupTabs() {
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      $("#panel-" + btn.dataset.tab).classList.add("active");
    });
  });
}

/* ---------- フィルタ ---------- */
function setupFilters() {
  const owners = [...new Set(DATA.tasks.map((t) => t.owner))].sort();
  owners.forEach((o) => $("#filterOwner").insertAdjacentHTML("beforeend", `<option>${esc(o)}</option>`));
  const meetings = [...new Set(DATA.tasks.map((t) => t.meeting_title))];
  meetings.forEach((m) => $("#filterMeeting").insertAdjacentHTML("beforeend", `<option>${esc(m)}</option>`));
  ["filterOwner", "filterMeeting", "filterStatus"].forEach((id) =>
    $("#" + id).addEventListener("change", renderTasks)
  );
}

/* ---------- 描画 ---------- */
function renderAll() {
  renderSummary();
  renderTasks();
  renderBriefs();
  renderReminders();
}

function renderSummary() {
  const open = DATA.tasks.filter((t) => !isDone(t));
  const overdue = DATA.tasks.filter(isOverdue);
  const soon = DATA.tasks.filter(isDueSoon);
  const done = DATA.tasks.filter(isDone);
  const rate = DATA.tasks.length ? Math.round((done.length / DATA.tasks.length) * 100) : 0;
  $("#summaryCards").innerHTML = `
    <div class="card accent"><div class="num">${open.length}</div><div class="label">未完了タスク</div></div>
    <div class="card danger"><div class="num">${overdue.length}</div><div class="label">期限切れ</div></div>
    <div class="card warn"><div class="num">${soon.length}</div><div class="label">7日以内に期限</div></div>
    <div class="card ok"><div class="num">${rate}%</div><div class="label">完了率</div></div>`;
}

function renderTasks() {
  const fo = $("#filterOwner").value;
  const fm = $("#filterMeeting").value;
  const fs = $("#filterStatus").value;

  let tasks = DATA.tasks.filter((t) => {
    if (fo && t.owner !== fo) return false;
    if (fm && t.meeting_title !== fm) return false;
    if (fs === "open" && isDone(t)) return false;
    if (fs === "done" && !isDone(t)) return false;
    if (fs === "overdue" && !isOverdue(t)) return false;
    return true;
  });

  if (!tasks.length) {
    $("#taskList").innerHTML = '<p class="empty">該当するタスクはありません 🎉</p>';
    return;
  }

  // 会議ごとにグループ化(会議日の新しい順)
  const groups = {};
  tasks.forEach((t) => {
    const key = t.meeting_title + "|" + t.meeting_date;
    (groups[key] = groups[key] || []).push(t);
  });
  const sortedKeys = Object.keys(groups).sort((a, b) => b.split("|")[1].localeCompare(a.split("|")[1]));

  $("#taskList").innerHTML = sortedKeys
    .map((key) => {
      const [title, date] = key.split("|");
      const rows = groups[key]
        .sort((a, b) => (isOverdue(b) ? 1 : 0) - (isOverdue(a) ? 1 : 0))
        .map(taskHTML)
        .join("");
      return `<div class="meeting-group">
        <div class="meeting-head"><h3>${esc(title)}</h3><span class="date">${fmtDate(date)}</span></div>
        ${rows}</div>`;
    })
    .join("");

  document.querySelectorAll(".task input[type=checkbox]").forEach((cb) => {
    cb.addEventListener("change", () => {
      doneOverride[cb.dataset.id] = cb.checked;
      localStorage.setItem("bannin-done", JSON.stringify(doneOverride));
      renderAll();
    });
  });
}

function taskHTML(t) {
  const od = isOverdue(t);
  const confClass = t.owner_confidence === "low" ? " low" : "";
  return `<div class="task ${od ? "overdue" : ""} ${isDone(t) ? "done" : ""}">
    <input type="checkbox" data-id="${esc(t.id)}" ${isDone(t) ? "checked" : ""} title="完了にする">
    <div class="task-body">
      <div class="desc">${esc(t.description)}</div>
      <div class="meta">
        <span class="badge owner${confClass}">👤 ${esc(t.owner)}</span>
        <span class="badge due ${od ? "overdue" : ""}">📅 ${fmtDate(t.due)}${od ? " ⚠️ 期限切れ" : ""}</span>
        <span class="badge cat">${esc(t.category || "")}</span>
        ${t.is_repeat ? '<span class="badge repeat">🔁 再放送タスク</span>' : ""}
        ${t.is_external ? '<span class="badge external">🎓 社外</span>' : ""}
      </div>
      ${t.owner_reason ? `<div class="owner-reason">担当判定: ${esc(t.owner_reason)}</div>` : ""}
    </div></div>`;
}

function renderBriefs() {
  if (!BRIEFS.length) {
    $("#briefList").innerHTML = '<p class="empty">ブリーフはまだ生成されていません。</p>';
    return;
  }
  $("#briefList").innerHTML = BRIEFS.map(
    (b, i) => `<div class="msg-card">
      <div class="msg-head"><h3>📝 ${esc(b.meeting_title)}</h3>
      <button class="copy-btn" data-copy="brief-${i}">コピー</button></div>
      <div class="msg-text" id="brief-${i}">${esc(b.text)}</div></div>`
  ).join("");
  bindCopy();
}

function renderReminders() {
  // 担当者ごとに未完了タスクを集める(「全員」タスクは各assigneeに展開)
  const byOwner = {};
  DATA.tasks.filter((t) => !isDone(t)).forEach((t) => {
    if (t.owner === "全員" && Array.isArray(t.assignees) && t.assignees.length) {
      t.assignees.forEach((a) => (byOwner[a] = byOwner[a] || []).push({ ...t, isAll: true }));
    } else {
      (byOwner[t.owner] = byOwner[t.owner] || []).push(t);
    }
  });

  const owners = Object.keys(byOwner).sort(
    (a, b) => byOwner[b].filter(isOverdue).length - byOwner[a].filter(isOverdue).length
  );
  if (!owners.length) {
    $("#reminderList").innerHTML = '<p class="empty">未完了タスクがありません 🎉</p>';
    return;
  }

  $("#reminderList").innerHTML = owners.map((owner, i) => {
    const tasks = byOwner[owner];
    const lines = tasks.map((t) => {
      const due = t.due ? `期限: ${fmtDate(t.due)}${isOverdue(t) ? " ⚠️期限切れ" : ""}` : "期限未設定";
      return `■ ${t.description}${t.isAll ? "(全員タスク)" : ""}\n  └ ${t.meeting_title}(${fmtDate(t.meeting_date)})より / ${due}`;
    }).join("\n");
    const text = `🛡️ 会議タスク番人です!${owner}さん、未完了のタスクが ${tasks.length} 件あります👇\n\n${lines}\n\n完了済みでしたら、このメッセージに ✅ リアクションをお願いします!`;
    return `<div class="msg-card">
      <div class="msg-head"><h3>🔔 ${esc(owner)} さん(${tasks.length}件)</h3>
      <button class="copy-btn" data-copy="rem-${i}">コピー</button></div>
      <div class="msg-text" id="rem-${i}">${esc(text)}</div></div>`;
  }).join("");
  bindCopy();
}

/* ---------- ユーティリティ ---------- */
function bindCopy() {
  document.querySelectorAll(".copy-btn").forEach((btn) => {
    btn.onclick = () => {
      const el = document.getElementById(btn.dataset.copy);
      navigator.clipboard.writeText(el.textContent).then(() => {
        const toast = $("#toast");
        toast.classList.add("show");
        setTimeout(() => toast.classList.remove("show"), 1600);
      });
    };
  });
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}
