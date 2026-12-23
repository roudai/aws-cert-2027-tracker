// AWS 2027 Study Manager App (LocalStorage backed, works on file:// and http://)

(function () {
  const STORAGE_KEY = "aws_2027_cert_tracker_v1";
  const SYNC_STORAGE_KEY = "aws_2027_gist_sync_v1";
  const GIST_FILENAME = "aws-cert-2027-tracker-data.json";
  const GIST_DESCRIPTION = "AWS 2027 Certification Tracker Sync Data (Private)";
  const STATUS_OPTIONS = [
    { value: "not_started", label: "未着手" },
    { value: "studying", label: "学習中" },
    { value: "scheduled", label: "受験予約済" },
    { value: "passed", label: "合格済 🎉" }
  ];

  function createDefaultState() {
    const examStates = {};
    window.AWS_DATA.targetExams.forEach((exam, idx) => {
      const checked = {};
      exam.domains.forEach((d) => {
        d.tasks.forEach((_, ti) => {
          checked[`${d.id}__${ti}`] = false;
        });
      });
      examStates[exam.id] = {
        status: idx === 0 ? "studying" : "not_started",
        startDate: exam.startDate,
        targetDate: exam.targetDate,
        targetHours: exam.targetHours,
        checkedTasks: checked,
        customTasks: {}, // domainId -> [{ id, text, done }]
        memo: "",
        cloudtech: {
          totalQuestions: (exam.cloudtechDefault && exam.cloudtechDefault.totalQuestions) || 200,
          answered: 0,
          mastered: 0,
          almost: 0,
          vague: 0,
          weak: 0,
          url: (exam.cloudtechDefault && exam.cloudtechDefault.url) || ""
        }
      };
    });

    return {
      theme: "dark",
      cloudtechUrl: window.AWS_DATA.cloudtech.defaultUrl,
      activeExamId: window.AWS_DATA.targetExams[0].id,
      updatedAt: null,
      exams: examStates,
      studyLogs: [],
      mockExams: []
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const def = createDefaultState();
      // Merge safely in case schema evolves
      const merged = { ...def, ...parsed, exams: { ...def.exams, ...(parsed.exams || {}) } };
      window.AWS_DATA.targetExams.forEach((exam) => {
        const mergedExam = { ...def.exams[exam.id], ...(merged.exams[exam.id] || {}) };
        mergedExam.cloudtech = { ...def.exams[exam.id].cloudtech, ...(mergedExam.cloudtech || {}) };
        if (!mergedExam.cloudtech.url && exam.cloudtechDefault && exam.cloudtechDefault.url) {
          mergedExam.cloudtech.url = exam.cloudtechDefault.url;
        }
        if (exam.id === "aip-c01" && mergedExam.startDate === "2027-01-04") {
          mergedExam.startDate = "2026-12-23";
        }
        merged.exams[exam.id] = mergedExam;
      });
      return merged;
    } catch {
      return createDefaultState();
    }
  }

  let state = loadState();

  // ==================== GITHUB GIST SYNC ====================
  let syncConfig = loadSyncConfig();
  let syncDebounceTimer = null;
  let lastSyncTime = null;

  function loadSyncConfig() {
    try {
      const raw = localStorage.getItem(SYNC_STORAGE_KEY);
      return raw ? JSON.parse(raw) : { token: "", gistId: "" };
    } catch {
      return { token: "", gistId: "" };
    }
  }

  function saveSyncConfig() {
    localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(syncConfig));
  }

  function setSyncUI(status, message) {
    const dot = document.getElementById("syncStatusDot");
    const text = document.getElementById("syncStatusText");
    const detail = document.getElementById("syncDetailStatus");
    const pullBtn = document.getElementById("syncPullBtn");
    const pushBtn = document.getElementById("syncPushBtn");
    const connected = !!(syncConfig.token && syncConfig.gistId);

    if (dot) {
      dot.className = "sync-dot" + (status === "synced" ? " synced" : status === "syncing" ? " syncing" : status === "error" ? " error" : "");
    }
    if (text) {
      text.textContent =
        status === "syncing" ? "同期中..." :
        status === "synced" ? "同期済" :
        status === "error" ? "同期エラー" : "Gist同期";
    }
    if (detail) detail.textContent = message;
    if (pullBtn) pullBtn.disabled = !connected;
    if (pushBtn) pushBtn.disabled = !connected;
  }

  function nowTimeStr() {
    return new Date().toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" });
  }

  async function gistFetch(path, options = {}) {
    const res = await fetch(`https://api.github.com${path}`, {
      ...options,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${syncConfig.token}`,
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`GitHub API ${res.status}: ${errText.slice(0, 120)}`);
    }
    return res.json();
  }

  async function findExistingTrackerGist() {
    const gists = await gistFetch("/gists?per_page=100");
    return gists.find((g) => g.files && g.files[GIST_FILENAME]);
  }

  async function pushToGist(silent = false) {
    if (!syncConfig.token || !syncConfig.gistId) return;
    setSyncUI("syncing", "GitHub Gist へ保存中...");
    try {
      await gistFetch(`/gists/${syncConfig.gistId}`, {
        method: "PATCH",
        body: JSON.stringify({
          description: GIST_DESCRIPTION,
          files: {
            [GIST_FILENAME]: {
              content: JSON.stringify(state, null, 2)
            }
          }
        })
      });
      lastSyncTime = nowTimeStr();
      setSyncUI("synced", `✓ 接続中 (Gist: ${syncConfig.gistId.slice(0, 8)}…) 最終同期: ${lastSyncTime}`);
      if (!silent) showToast("☁ GitHub Gist に保存しました");
    } catch (err) {
      setSyncUI("error", `エラー: ${err.message}`);
      if (!silent) showToast("Gist保存に失敗しました（トークンを確認してください）");
    }
  }

  async function pullFromGist(forceApply = false, silent = false) {
    if (!syncConfig.token || !syncConfig.gistId) return;
    setSyncUI("syncing", "GitHub Gist から読み込み中...");
    try {
      const gist = await gistFetch(`/gists/${syncConfig.gistId}`);
      const file = gist.files && gist.files[GIST_FILENAME];
      if (!file || !file.content) {
        await pushToGist(true);
        return;
      }
      const remote = JSON.parse(file.content);
      const localTs = state.updatedAt ? Date.parse(state.updatedAt) : 0;
      const remoteTs = remote.updatedAt ? Date.parse(remote.updatedAt) : 0;

      if (forceApply || remoteTs > localTs) {
        const def = createDefaultState();
        const merged = { ...def, ...remote, exams: { ...def.exams, ...(remote.exams || {}) } };
        window.AWS_DATA.targetExams.forEach((exam) => {
          const me = { ...def.exams[exam.id], ...(merged.exams[exam.id] || {}) };
          me.cloudtech = { ...def.exams[exam.id].cloudtech, ...(me.cloudtech || {}) };
          if (!me.cloudtech.url && exam.cloudtechDefault && exam.cloudtechDefault.url) {
            me.cloudtech.url = exam.cloudtechDefault.url;
          }
          merged.exams[exam.id] = me;
        });
        state = merged;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        applyTheme();
        const ctLink = document.getElementById("cloudtechQuickLink");
        if (ctLink) ctLink.href = state.cloudtechUrl || window.AWS_DATA.cloudtech.defaultUrl;
        renderAll();
        lastSyncTime = nowTimeStr();
        setSyncUI("synced", `✓ 接続中 (Gist: ${syncConfig.gistId.slice(0, 8)}…) 最新データを取得 (${lastSyncTime})`);
        if (!silent) showToast("☁ Gistから最新データを読み込みました");
      } else if (localTs > remoteTs) {
        await pushToGist(true);
        if (!silent) showToast("☁ この端末の最新データをGistに反映しました");
      } else {
        lastSyncTime = nowTimeStr();
        setSyncUI("synced", `✓ 接続中 (Gist: ${syncConfig.gistId.slice(0, 8)}…) 同期済 (${lastSyncTime})`);
        if (!silent) showToast("☁ データはすでに最新です");
      }
    } catch (err) {
      setSyncUI("error", `エラー: ${err.message}`);
      if (!silent) showToast("Gist読み込みに失敗しました");
    }
  }

  async function connectAndSyncGist(token, manualGistId) {
    syncConfig.token = token.trim();
    syncConfig.gistId = manualGistId.trim();
    if (!syncConfig.token) {
      showToast("GitHubトークンを入力してください");
      return;
    }
    setSyncUI("syncing", "GitHubに接続中...");
    try {
      if (!syncConfig.gistId) {
        const existing = await findExistingTrackerGist();
        if (existing) {
          syncConfig.gistId = existing.id;
          saveSyncConfig();
          document.getElementById("gistIdInput").value = existing.id;
          await pullFromGist(false, false);
          return;
        } else {
          // Create new Secret Gist
          if (!state.updatedAt) state.updatedAt = new Date().toISOString();
          const created = await gistFetch("/gists", {
            method: "POST",
            body: JSON.stringify({
              description: GIST_DESCRIPTION,
              public: false,
              files: {
                [GIST_FILENAME]: {
                  content: JSON.stringify(state, null, 2)
                }
              }
            })
          });
          syncConfig.gistId = created.id;
          saveSyncConfig();
          document.getElementById("gistIdInput").value = created.id;
          lastSyncTime = nowTimeStr();
          setSyncUI("synced", `✓ 非公開Gistを新規作成しました (${created.id.slice(0, 8)}…)`);
          showToast("🎉 非公開Gistを作成して同期を開始しました！");
          return;
        }
      } else {
        saveSyncConfig();
        await pullFromGist(false, false);
      }
    } catch (err) {
      setSyncUI("error", `接続失敗: ${err.message}`);
      showToast("接続に失敗しました。トークンの gist 権限を確認してください");
    }
  }

  function scheduleGistPush() {
    if (!syncConfig.token || !syncConfig.gistId) return;
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = setTimeout(() => {
      pushToGist(true);
    }, 1500);
  }

  function saveState() {
    state.updatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    scheduleGistPush();
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("show"), 2400);
  }

  function todayISO() {
    const d = new Date();
    const tzOffset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10);
  }

  function daysBetween(isoA, isoB) {
    const a = new Date(isoA + "T00:00:00");
    const b = new Date(isoB + "T00:00:00");
    return Math.round((b - a) / 86400000);
  }

  function formatHours(minutes) {
    const h = (minutes / 60).toFixed(1);
    return `${h}h`;
  }

  function getExamStudyMinutes(examId) {
    return state.studyLogs
      .filter((l) => l.examId === examId)
      .reduce((acc, l) => acc + Number(l.minutes || 0), 0);
  }

  function getExamReadiness(exam) {
    const es = state.exams[exam.id];
    let weighted = 0;
    exam.domains.forEach((d) => {
      const baseTotal = d.tasks.length;
      const customList = es.customTasks[d.id] || [];
      const total = baseTotal + customList.length;
      if (total === 0) return;
      let done = 0;
      d.tasks.forEach((_, ti) => {
        if (es.checkedTasks[`${d.id}__${ti}`]) done++;
      });
      customList.forEach((ct) => {
        if (ct.done) done++;
      });
      weighted += (done / total) * d.weight;
    });
    return Math.round(weighted);
  }

  function getDomainProgress(examId, domain) {
    const es = state.exams[examId];
    const customList = es.customTasks[domain.id] || [];
    const total = domain.tasks.length + customList.length;
    let done = 0;
    domain.tasks.forEach((_, ti) => {
      if (es.checkedTasks[`${domain.id}__${ti}`]) done++;
    });
    customList.forEach((ct) => {
      if (ct.done) done++;
    });
    return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
  }

  // Theme
  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const btn = document.getElementById("themeToggle");
    if (btn) btn.textContent = state.theme === "dark" ? "☀️ ライトモード" : "🌙 ダークモード";
  }

  // ==================== RENDER: ROADMAP TAB ====================
  function renderRoadmap() {
    const today = todayISO();
    const exams = window.AWS_DATA.targetExams;
    const passedCount = exams.filter((e) => state.exams[e.id].status === "passed").length;
    const totalMinutes = state.studyLogs.reduce((a, l) => a + Number(l.minutes || 0), 0);
    const totalTargetHours = exams.reduce((a, e) => a + Number(state.exams[e.id].targetHours || e.targetHours), 0);
    const daysToSaaExpiry = daysBetween(today, window.AWS_DATA.saaExpiryDate);

    // Next upcoming unpassed exam
    const nextExam = exams.find((e) => state.exams[e.id].status !== "passed");
    const daysToNext = nextExam ? daysBetween(today, state.exams[nextExam.id].targetDate) : null;

    // KPI Cards
    const kpiGrid = document.getElementById("kpiGrid");
    kpiGrid.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">2027年 目標資格 達成状況</div>
        <div class="kpi-value">${passedCount} <span style="font-size:16px;color:var(--muted)">/ ${exams.length} 資格</span></div>
        <div class="kpi-sub">Pro×3 + Security + SAA再取得</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">次のターゲット試験</div>
        <div class="kpi-value" style="font-size:21px;color:${nextExam ? nextExam.color : "var(--success)"}">
          ${nextExam ? nextExam.code : "全冠達成！🎉"}
        </div>
        <div class="kpi-sub">${nextExam ? `目標日 ${state.exams[nextExam.id].targetDate} (あと ${daysToNext} 日)` : "お疲れさまでした！"}</div>
      </div>
      <div class="kpi-card alert">
        <div class="kpi-label">SAA有効期限切れ (2027/09/14)</div>
        <div class="kpi-value" style="color:#ef4444">${daysToSaaExpiry >= 0 ? `あと ${daysToSaaExpiry} 日` : "期限切れ済"}</div>
        <div class="kpi-sub">期限切れ直後に SAA → SAP 連続受験</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">累計学習時間</div>
        <div class="kpi-value">${formatHours(totalMinutes)}</div>
        <div class="kpi-sub">年間目安 ${totalTargetHours}h (進捗 ${Math.min(100, Math.round((totalMinutes / 60 / totalTargetHours) * 100))}%)</div>
      </div>
    `;

    // Gantt Chart (Dec 23 2026 - Dec 31 2027)
    const yearStart = new Date("2026-12-23T00:00:00").getTime();
    const yearEnd = new Date("2027-12-31T23:59:59").getTime();
    const yearSpan = yearEnd - yearStart;

    const toPct = (iso) => {
      const t = new Date(iso + "T00:00:00").getTime();
      return Math.max(0, Math.min(100, ((t - yearStart) / yearSpan) * 100));
    };

    const saaMilestonePct = toPct(window.AWS_DATA.saaExpiryDate);
    const monthsHeader = ["試験", "1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"]
      .map((m) => `<div>${m}</div>`)
      .join("");

    const rowsHtml = exams
      .map((exam) => {
        const es = state.exams[exam.id];
        const left = toPct(es.startDate);
        const right = toPct(es.targetDate);
        const width = Math.max(4, right - left);
        const isPassed = es.status === "passed";
        return `
          <div class="gantt-row">
            <div class="gantt-label">
              <span class="legend-dot" style="background:${isPassed ? "#10b981" : exam.color}"></span>
              <span>${exam.code} <span class="muted" style="font-weight:500">${exam.shortName}</span></span>
            </div>
            <div class="gantt-track">
              <div class="gantt-bar ${isPassed ? "passed" : ""}" style="left:${left}%;width:${width}%;background:${exam.color}" title="${exam.name}: ${es.startDate} 〜 ${es.targetDate}">
                ${es.startDate.slice(5)} → ${es.targetDate.slice(5)} ${isPassed ? "✓" : ""}
              </div>
              <div class="gantt-milestone-line" style="left:${saaMilestonePct}%"></div>
            </div>
          </div>
        `;
      })
      .join("");

    document.getElementById("ganttChart").innerHTML = `
      <div class="gantt-grid">
        <div class="gantt-months">${monthsHeader}</div>
        <div class="gantt-rows">
          <div class="gantt-milestone-anchor" style="--ms-pct:${saaMilestonePct / 100}">
            <div class="gantt-milestone-tag">9/14 SAA期限切れ</div>
          </div>
          ${rowsHtml}
        </div>
      </div>
    `;

    // Roadmap Cards
    const roadmapList = document.getElementById("roadmapList");
    roadmapList.innerHTML = exams
      .map((exam) => {
        const es = state.exams[exam.id];
        const readiness = getExamReadiness(exam);
        const mins = getExamStudyMinutes(exam.id);
        const ct = es.cloudtech;
        const ctDenom = ct.totalQuestions || 1;
        const masteredPct = Math.round(((ct.mastered || 0) / ctDenom) * 100);
        const almostPct = Math.round(((ct.almost || 0) / ctDenom) * 100);
        const statusOpts = STATUS_OPTIONS.map(
          (o) => `<option value="${o.value}" ${es.status === o.value ? "selected" : ""}>${o.label}</option>`
        ).join("");
        const afterSaaWarning =
          exam.id === "saa-c03" && es.targetDate <= window.AWS_DATA.saaExpiryDate
            ? `<div style="color:#ef4444;font-size:12px;font-weight:700;margin-top:4px">⚠ SAA期限切れ(2027-09-14)より前の日付になっています</div>`
            : "";

        return `
          <div class="roadmap-item">
            <div class="step-num" style="background:${es.status === "passed" ? "#10b981" : exam.color}">
              ${es.status === "passed" ? "✓" : exam.order}
            </div>
            <div>
              <div class="roadmap-title-row">
                <span class="code-pill" style="background:${exam.color}">${exam.code}</span>
                <strong>${exam.name}</strong>
                <span class="tier-pill">${exam.tier}</span>
                <span class="tier-pill">合格点 ${exam.passingScore}/1000・${exam.questions}問/${exam.timeMinutes}分</span>
                <a href="${ct.url || state.cloudtechUrl || window.AWS_DATA.cloudtech.defaultUrl}" target="_blank" rel="noopener" class="ct-badge" style="text-decoration:none" title="${exam.code}のCloudTechページを開く">☁ 回答 ${ct.answered || 0}/${ct.totalQuestions}問・定着 ${masteredPct}% (ほぼ定着 ${almostPct}%) ↗</a>
              </div>
              <p class="synergy-text">${exam.synergy}</p>
              <div class="mini-progress-row">
                <span>ドメイン準備度: <strong>${readiness}%</strong></span>
                <div class="progress-bar-bg">
                  <div class="progress-bar-fill" style="width:${readiness}%;background:${exam.color}"></div>
                </div>
                <span>学習時間: <strong>${formatHours(mins)}</strong> / ${es.targetHours}h</span>
                <button class="btn btn-ghost" style="padding:4px 10px;font-size:12px" data-open-exam="${exam.id}">カリキュラムを開く →</button>
              </div>
              ${afterSaaWarning}
            </div>
            <div class="roadmap-controls">
              <select class="input roadmap-status-select" data-status-exam="${exam.id}">${statusOpts}</select>
              <div class="roadmap-dates-row">
                <label class="date-field-label">
                  開始日
                  <input type="date" class="input" data-start-exam="${exam.id}" value="${es.startDate}" />
                </label>
                <label class="date-field-label">
                  目標受験日
                  <input type="date" class="input" data-target-exam="${exam.id}" value="${es.targetDate}" />
                </label>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    // Bind roadmap events
    roadmapList.querySelectorAll("[data-status-exam]").forEach((sel) => {
      sel.addEventListener("change", (e) => {
        const id = e.target.dataset.statusExam;
        state.exams[id].status = e.target.value;
        saveState();
        renderAll();
        showToast(`${id.toUpperCase()} のステータスを更新しました`);
      });
    });

    roadmapList.querySelectorAll("[data-start-exam]").forEach((inp) => {
      inp.addEventListener("change", (e) => {
        const id = e.target.dataset.startExam;
        state.exams[id].startDate = e.target.value;
        saveState();
        renderRoadmap();
      });
    });

    roadmapList.querySelectorAll("[data-target-exam]").forEach((inp) => {
      inp.addEventListener("change", (e) => {
        const id = e.target.dataset.targetExam;
        state.exams[id].targetDate = e.target.value;
        saveState();
        renderRoadmap();
      });
    });

    roadmapList.querySelectorAll("[data-open-exam]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        state.activeExamId = e.target.dataset.openExam;
        saveState();
        switchTab("curriculum");
      });
    });
  }

  // ==================== RENDER: CURRICULUM TAB ====================
  function renderCurriculum() {
    const exams = window.AWS_DATA.targetExams;
    const pills = document.getElementById("curriculumExamPills");
    pills.innerHTML = exams
      .map((e) => {
        const readiness = getExamReadiness(e);
        const active = e.id === state.activeExamId ? "active" : "";
        return `
          <button class="exam-pill ${active}" data-select-exam="${e.id}">
            <span class="legend-dot" style="background:${e.color}"></span>
            <span>${e.code} (${readiness}%)</span>
          </button>
        `;
      })
      .join("");

    pills.querySelectorAll("[data-select-exam]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeExamId = btn.dataset.selectExam;
        saveState();
        renderCurriculum();
      });
    });

    const exam = exams.find((e) => e.id === state.activeExamId) || exams[0];
    const es = state.exams[exam.id];
    const readiness = getExamReadiness(exam);

    const domainsHtml = exam.domains
      .map((d) => {
        const prog = getDomainProgress(exam.id, d);
        const baseItems = d.tasks
          .map((t, ti) => {
            const key = `${d.id}__${ti}`;
            const checked = !!es.checkedTasks[key];
            return `
              <li class="task-item ${checked ? "done" : ""}">
                <input type="checkbox" data-base-task="${key}" ${checked ? "checked" : ""} />
                <span>${t}</span>
              </li>
            `;
          })
          .join("");

        const customList = es.customTasks[d.id] || [];
        const customItems = customList
          .map(
            (ct) => `
              <li class="task-item ${ct.done ? "done" : ""}">
                <input type="checkbox" data-custom-toggle="${d.id}::${ct.id}" ${ct.done ? "checked" : ""} />
                <span>${ct.text}</span>
                <button class="task-del-btn" data-custom-del="${d.id}::${ct.id}" title="削除">✕</button>
              </li>
            `
          )
          .join("");

        return `
          <div class="domain-card">
            <div class="domain-header">
              <div class="domain-title">${d.name}</div>
              <div style="display:flex;align-items:center;gap:8px">
                <span class="muted">${prog.done}/${prog.total} (${prog.pct}%)</span>
                <span class="weight-badge">配点 ${d.weight}%</span>
              </div>
            </div>
            <div class="progress-bar-bg">
              <div class="progress-bar-fill" style="width:${prog.pct}%;background:${exam.color}"></div>
            </div>
            <ul class="task-list">${baseItems}${customItems}</ul>
          </div>
        `;
      })
      .join("");

    const container = document.getElementById("curriculumContent");
    const ct = es.cloudtech;
    const examCtUrl = ct.url || state.cloudtechUrl || window.AWS_DATA.cloudtech.defaultUrl;
    const totalQ = Math.max(1, ct.totalQuestions || 1);
    const answered = ct.answered || 0;
    const mastered = ct.mastered || 0;
    const almost = ct.almost || 0;
    const vague = ct.vague || 0;
    const weak = ct.weak || 0;
    const pctOf = (n) => Math.round((n / totalQ) * 100);
    const unclassifiedAnswered = Math.max(0, answered - (mastered + almost + vague + weak));
    const ctTip = (exam.cloudtechDefault && exam.cloudtechDefault.tip) || "";

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="roadmap-title-row">
              <span class="code-pill" style="background:${exam.color}">${exam.code}</span>
              <h2>${exam.name}</h2>
            </div>
            <p class="muted" style="margin-top:4px">
              目標期間: ${es.startDate} 〜 ${es.targetDate} ｜ 合格ライン: ${exam.passingScore}/1000 ｜ ${exam.questions}問 / ${exam.timeMinutes}分
            </p>
          </div>
          <div style="text-align:right">
            <div style="font-size:24px;font-weight:900;color:${exam.color}">${readiness}%</div>
            <div class="muted">配点加重・準備度</div>
          </div>
        </div>

        <!-- CloudTech 学習履歴トラッカー -->
        <div class="ct-card">
          <div class="ct-header">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <span class="ct-badge">☁ CloudTech 学習履歴</span>
              <strong>${answered} / ${ct.totalQuestions}問 回答済み (${pctOf(answered)}%)</strong>
              <span class="muted">定着+ほぼ定着: ${pctOf(mastered + almost)}%</span>
            </div>
            <a id="ctExamOpenLink" href="${examCtUrl}" target="_blank" rel="noopener" class="btn btn-cloudtech" style="padding:5px 10px;font-size:12px">${exam.code}をCloudTechで開く ↗</a>
          </div>
          <div class="ct-stacked-bar" title="定着:${mastered} / ほぼ定着:${almost} / うろ覚え:${vague} / 苦手:${weak} / その他回答済:${unclassifiedAnswered}">
            <div class="ct-seg-mastered" style="width:${Math.min(100, (mastered / totalQ) * 100)}%"></div>
            <div class="ct-seg-almost" style="width:${Math.min(100, (almost / totalQ) * 100)}%"></div>
            <div class="ct-seg-vague" style="width:${Math.min(100, (vague / totalQ) * 100)}%"></div>
            <div class="ct-seg-weak" style="width:${Math.min(100, (weak / totalQ) * 100)}%"></div>
            <div class="ct-seg-answered" style="width:${Math.min(100, (unclassifiedAnswered / totalQ) * 100)}%"></div>
          </div>
          <div class="ct-grid">
            <div class="ct-stat">
              <label><span>総問題数</span></label>
              <input type="number" id="ctTotal" class="input" min="1" max="2000" value="${ct.totalQuestions}" />
            </div>
            <div class="ct-stat">
              <label><span>回答済み</span><strong>${pctOf(answered)}%</strong></label>
              <input type="number" id="ctAnswered" class="input" min="0" max="2000" value="${answered}" />
            </div>
            <div class="ct-stat ct-mastered">
              <label><span>定着</span><strong>${pctOf(mastered)}%</strong></label>
              <input type="number" id="ctMastered" class="input" min="0" max="2000" value="${mastered}" />
            </div>
            <div class="ct-stat ct-almost">
              <label><span>ほぼ定着</span><strong>${pctOf(almost)}%</strong></label>
              <input type="number" id="ctAlmost" class="input" min="0" max="2000" value="${almost}" />
            </div>
            <div class="ct-stat ct-vague">
              <label><span>うろ覚え</span><strong>${pctOf(vague)}%</strong></label>
              <input type="number" id="ctVague" class="input" min="0" max="2000" value="${vague}" />
            </div>
            <div class="ct-stat ct-weak">
              <label><span>苦手</span><strong>${pctOf(weak)}%</strong></label>
              <input type="number" id="ctWeak" class="input" min="0" max="2000" value="${weak}" />
            </div>
          </div>
          <div class="ct-actions">
            <div class="ct-url-row" style="margin-left:0;width:100%">
              <span class="muted" style="font-size:11px;white-space:nowrap">${exam.code} 専用URL:</span>
              <input type="url" id="ctUrlInput" class="input input-sm ct-url-input" style="flex:1;width:100%" value="${ct.url || ""}" placeholder="https://kws-cloud-tech.com/lessons/... (${exam.code})" />
            </div>
          </div>
          ${ctTip ? `<div class="ct-tip">💡 <strong>${exam.code} CloudTech攻略ポイント:</strong> ${ctTip}</div>` : ""}
        </div>

        ${domainsHtml}
        <div style="margin-top:16px">
          <label style="font-size:13px;font-weight:700;display:block;margin-bottom:6px">
            📝 ${exam.code} 学習メモ・CloudTech解説ポイント
          </label>
          <textarea id="examMemoArea" class="input" placeholder="例: CloudTechでよく間違える問題番号・サービス比較メモ...">${es.memo || ""}</textarea>
        </div>
      </div>
    `;

    // Bind CloudTech Tracker events
    const syncCt = () => {
      ct.totalQuestions = Math.max(1, Number(document.getElementById("ctTotal").value) || 1);
      ct.answered = Math.max(0, Number(document.getElementById("ctAnswered").value) || 0);
      ct.mastered = Math.max(0, Number(document.getElementById("ctMastered").value) || 0);
      ct.almost = Math.max(0, Number(document.getElementById("ctAlmost").value) || 0);
      ct.vague = Math.max(0, Number(document.getElementById("ctVague").value) || 0);
      ct.weak = Math.max(0, Number(document.getElementById("ctWeak").value) || 0);
      saveState();
      renderRoadmap();
      renderCurriculum();
    };
    ["ctTotal", "ctAnswered", "ctMastered", "ctAlmost", "ctVague", "ctWeak"].forEach((id) => {
      document.getElementById(id).addEventListener("change", syncCt);
    });
    document.getElementById("ctUrlInput").addEventListener("change", (e) => {
      ct.url = e.target.value.trim();
      const openLink = document.getElementById("ctExamOpenLink");
      if (openLink) openLink.href = ct.url || state.cloudtechUrl || window.AWS_DATA.cloudtech.defaultUrl;
      saveState();
      renderRoadmap();
      showToast(`${exam.code} 専用のCloudTech URLを保存しました`);
    });

    // Bind checkboxes
    container.querySelectorAll("[data-base-task]").forEach((cb) => {
      cb.addEventListener("change", (e) => {
        es.checkedTasks[e.target.dataset.baseTask] = e.target.checked;
        saveState();
        renderCurriculum();
        renderRoadmap();
      });
    });

    container.querySelectorAll("[data-custom-toggle]").forEach((cb) => {
      cb.addEventListener("change", (e) => {
        const [domainId, taskId] = e.target.dataset.customToggle.split("::");
        const item = (es.customTasks[domainId] || []).find((x) => x.id === taskId);
        if (item) item.done = e.target.checked;
        saveState();
        renderCurriculum();
        renderRoadmap();
      });
    });

    container.querySelectorAll("[data-custom-del]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const [domainId, taskId] = e.target.dataset.customDel.split("::");
        es.customTasks[domainId] = (es.customTasks[domainId] || []).filter((x) => x.id !== taskId);
        saveState();
        renderCurriculum();
        renderRoadmap();
      });
    });

    container.querySelectorAll("[data-add-task-domain]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const domainId = form.dataset.addTaskDomain;
        const input = form.querySelector("input");
        const text = input.value.trim();
        if (!text) return;
        if (!es.customTasks[domainId]) es.customTasks[domainId] = [];
        es.customTasks[domainId].push({ id: "ct_" + Date.now(), text, done: false });
        saveState();
        renderCurriculum();
        renderRoadmap();
        showToast("カスタムタスクを追加しました");
      });
    });

    const memoEl = document.getElementById("examMemoArea");
    memoEl.addEventListener("input", () => {
      es.memo = memoEl.value;
      saveState();
    });
  }

  // ==================== STUDY LOG & TIMER ====================
  let timerInterval = null;
  let timerMode = "stopwatch"; // stopwatch | pomodoro | deep
  let elapsedSec = 0;
  let targetSec = 0;

  function formatSec(sec) {
    const s = Math.max(0, Math.floor(sec));
    const hh = String(Math.floor(s / 3600)).padStart(2, "0");
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${hh}:${mm}:${ss}`;
  }

  function updateTimerDisplay() {
    const disp = document.getElementById("timerDisplay");
    if (timerMode === "stopwatch") {
      disp.textContent = formatSec(elapsedSec);
    } else {
      const rem = Math.max(0, targetSec - elapsedSec);
      disp.textContent = formatSec(rem);
    }
    document.getElementById("timerSaveBtn").disabled = elapsedSec < 60;
  }

  function populateDomainSelect(examSelectId, domainSelectId) {
    const examId = document.getElementById(examSelectId).value;
    const exam = window.AWS_DATA.targetExams.find((e) => e.id === examId) || window.AWS_DATA.targetExams[0];
    const sel = document.getElementById(domainSelectId);
    sel.innerHTML =
      `<option value="全般">試験全般・模試</option>` +
      exam.domains.map((d) => `<option value="${d.name}">${d.name}</option>`).join("");
  }

  function initStudyLogControls() {
    const examOpts = window.AWS_DATA.targetExams
      .map((e) => `<option value="${e.id}">${e.code} - ${e.shortName}</option>`)
      .join("");
    document.getElementById("timerExamSelect").innerHTML = examOpts;
    document.getElementById("logExamSelect").innerHTML = examOpts;
    document.getElementById("mockExamSelect").innerHTML = examOpts;
    document.getElementById("mockChartExamSelect").innerHTML = examOpts;
    document.getElementById("logFilterExam").innerHTML = `<option value="all">すべての試験</option>` + examOpts;

    document.getElementById("logDate").value = todayISO();
    document.getElementById("mockDate").value = todayISO();

    populateDomainSelect("timerExamSelect", "timerDomainSelect");
    populateDomainSelect("logExamSelect", "logDomainSelect");

    document.getElementById("timerExamSelect").addEventListener("change", () =>
      populateDomainSelect("timerExamSelect", "timerDomainSelect")
    );
    document.getElementById("logExamSelect").addEventListener("change", () =>
      populateDomainSelect("logExamSelect", "logDomainSelect")
    );
    document.getElementById("logFilterExam").addEventListener("change", renderStudyLogs);
    document.getElementById("mockChartExamSelect").addEventListener("change", renderMocks);

    // CloudTech quick link in header
    const ctHeaderLink = document.getElementById("cloudtechQuickLink");
    if (ctHeaderLink) ctHeaderLink.href = state.cloudtechUrl || window.AWS_DATA.cloudtech.defaultUrl;

    // One-click preset chips for Study Log & Mock Exam
    const studyChips = document.getElementById("studyPresetChips");
    if (studyChips) {
      studyChips.innerHTML = window.AWS_DATA.cloudtech.studyPresets
        .map((p) => `<button type="button" class="chip" data-study-preset="${p}">${p}</button>`)
        .join("");
      studyChips.querySelectorAll("[data-study-preset]").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.getElementById("logNote").value = btn.dataset.studyPreset;
          document.getElementById("logNote").focus();
        });
      });
    }

    const mockChips = document.getElementById("mockPresetChips");
    if (mockChips) {
      mockChips.innerHTML = window.AWS_DATA.cloudtech.mockPresets
        .map((p) => `<button type="button" class="chip" data-mock-preset="${p}">${p}</button>`)
        .join("");
      mockChips.querySelectorAll("[data-mock-preset]").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.getElementById("mockSource").value = btn.dataset.mockPreset;
          document.getElementById("mockSource").focus();
        });
      });
    }

    // Timer mode chips
    document.querySelectorAll("[data-timer-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (timerInterval) return showToast("タイマー停止後にモードを変更してください");
        document.querySelectorAll("[data-timer-mode]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        timerMode = btn.dataset.timerMode;
        elapsedSec = 0;
        targetSec = timerMode === "pomodoro" ? 25 * 60 : timerMode === "deep" ? 50 * 60 : 0;
        updateTimerDisplay();
      });
    });

    document.getElementById("timerStartBtn").addEventListener("click", () => {
      if (timerInterval) return;
      document.getElementById("timerStartBtn").disabled = true;
      document.getElementById("timerPauseBtn").disabled = false;
      timerInterval = setInterval(() => {
        elapsedSec++;
        updateTimerDisplay();
        if (timerMode !== "stopwatch" && elapsedSec >= targetSec) {
          clearInterval(timerInterval);
          timerInterval = null;
          document.getElementById("timerStartBtn").disabled = false;
          document.getElementById("timerPauseBtn").disabled = true;
          showToast("🎉 タイマー完了！「ログに記録」で保存できます");
        }
      }, 1000);
    });

    document.getElementById("timerPauseBtn").addEventListener("click", () => {
      clearInterval(timerInterval);
      timerInterval = null;
      document.getElementById("timerStartBtn").disabled = false;
      document.getElementById("timerPauseBtn").disabled = true;
    });

    document.getElementById("timerResetBtn").addEventListener("click", () => {
      clearInterval(timerInterval);
      timerInterval = null;
      elapsedSec = 0;
      document.getElementById("timerStartBtn").disabled = false;
      document.getElementById("timerPauseBtn").disabled = true;
      updateTimerDisplay();
    });

    document.getElementById("timerSaveBtn").addEventListener("click", () => {
      const mins = Math.max(1, Math.round(elapsedSec / 60));
      state.studyLogs.unshift({
        id: "log_" + Date.now(),
        date: todayISO(),
        examId: document.getElementById("timerExamSelect").value,
        domain: document.getElementById("timerDomainSelect").value,
        minutes: mins,
        note: `CloudTech演習・タイマー (${timerMode === "stopwatch" ? "ストップウォッチ" : timerMode === "pomodoro" ? "ポモドーロ" : "集中50分"})`
      });
      clearInterval(timerInterval);
      timerInterval = null;
      elapsedSec = 0;
      document.getElementById("timerStartBtn").disabled = false;
      document.getElementById("timerPauseBtn").disabled = true;
      updateTimerDisplay();
      saveState();
      renderAll();
      showToast(`${mins}分の学習ログを保存しました`);
    });

    // Manual Study Log form
    document.getElementById("studyLogForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const minutes = Number(document.getElementById("logMinutes").value);
      state.studyLogs.unshift({
        id: "log_" + Date.now(),
        date: document.getElementById("logDate").value,
        examId: document.getElementById("logExamSelect").value,
        domain: document.getElementById("logDomainSelect").value,
        minutes,
        note: document.getElementById("logNote").value.trim() || "自主学習"
      });
      document.getElementById("logNote").value = "";
      saveState();
      renderAll();
      showToast(`${minutes}分の学習ログを追加しました`);
    });

    // Mock Exam form
    document.getElementById("mockForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const examId = document.getElementById("mockExamSelect").value;
      state.mockExams.unshift({
        id: "mock_" + Date.now(),
        date: document.getElementById("mockDate").value,
        examId,
        score: Number(document.getElementById("mockScore").value),
        percent: document.getElementById("mockPercent").value ? Number(document.getElementById("mockPercent").value) : null,
        source: document.getElementById("mockSource").value.trim()
      });
      document.getElementById("mockSource").value = "";
      document.getElementById("mockPercent").value = "";
      document.getElementById("mockChartExamSelect").value = examId;
      saveState();
      renderMocks();
      showToast("模試スコアを記録しました");
    });
  }

  function renderStudyLogs() {
    const exams = window.AWS_DATA.targetExams;
    const totalMins = state.studyLogs.reduce((a, l) => a + Number(l.minutes || 0), 0);
    document.getElementById("totalHoursLabel").textContent = `合計: ${formatHours(totalMins)} (${state.studyLogs.length}件)`;

    document.getElementById("examHoursBars").innerHTML = exams
      .map((e) => {
        const mins = getExamStudyMinutes(e.id);
        const target = state.exams[e.id].targetHours || e.targetHours;
        const pct = Math.min(100, Math.round((mins / 60 / target) * 100));
        return `
          <div class="hours-bar-item">
            <div><strong>${e.code}</strong> <span class="muted">${e.shortName}</span></div>
            <div class="progress-bar-bg">
              <div class="progress-bar-fill" style="width:${pct}%;background:${e.color}"></div>
            </div>
            <div style="text-align:right;font-weight:700">${formatHours(mins)} / ${target}h</div>
          </div>
        `;
      })
      .join("");

    const filter = document.getElementById("logFilterExam").value;
    const filtered = filter === "all" ? state.studyLogs : state.studyLogs.filter((l) => l.examId === filter);
    const tbody = document.getElementById("studyLogTableBody");

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="muted" style="text-align:center;padding:20px">まだ学習ログがありません。タイマーまたはフォームから記録しましょう！</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((l) => {
        const exam = exams.find((e) => e.id === l.examId);
        return `
          <tr>
            <td>${l.date}</td>
            <td><span class="code-pill" style="background:${exam ? exam.color : "#64748b"}">${exam ? exam.code : l.examId}</span></td>
            <td>${l.domain}</td>
            <td><strong>${l.minutes}分</strong></td>
            <td>${l.note}</td>
            <td><button class="task-del-btn" data-del-log="${l.id}">✕</button></td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("[data-del-log]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.studyLogs = state.studyLogs.filter((x) => x.id !== btn.dataset.delLog);
        saveState();
        renderAll();
      });
    });
  }

  // ==================== RENDER: MOCK EXAMS ====================
  function renderMocks() {
    const exams = window.AWS_DATA.targetExams;
    const tbody = document.getElementById("mockTableBody");

    if (state.mockExams.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="muted" style="text-align:center;padding:20px">模試スコアはまだ記録されていません。</td></tr>`;
    } else {
      tbody.innerHTML = state.mockExams
        .map((m) => {
          const exam = exams.find((e) => e.id === m.examId);
          const passLine = exam ? exam.passingScore : 750;
          const passed = m.score >= passLine;
          return `
            <tr>
              <td>${m.date}</td>
              <td><span class="code-pill" style="background:${exam ? exam.color : "#64748b"}">${exam ? exam.code : m.examId}</span></td>
              <td><strong>${m.score}</strong> / 1000 ${m.percent != null ? `<span class="muted">(${m.percent}%)</span>` : ""}</td>
              <td><span class="${passed ? "pass-tag" : "fail-tag"}">${passed ? "合格圏 ✓" : `あと ${passLine - m.score}点`}</span></td>
              <td>${m.source}</td>
              <td><button class="task-del-btn" data-del-mock="${m.id}">✕</button></td>
            </tr>
          `;
        })
        .join("");

      tbody.querySelectorAll("[data-del-mock]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.mockExams = state.mockExams.filter((x) => x.id !== btn.dataset.delMock);
          saveState();
          renderMocks();
        });
      });
    }

    // SVG Chart for selected exam
    const selectedExamId = document.getElementById("mockChartExamSelect").value || exams[0].id;
    const exam = exams.find((e) => e.id === selectedExamId) || exams[0];
    const series = state.mockExams
      .filter((m) => m.examId === selectedExamId)
      .slice()
      .reverse();

    const chartEl = document.getElementById("mockChartContainer");
    if (series.length === 0) {
      chartEl.innerHTML = `<div class="muted">${exam.code} の模試データがまだありません</div>`;
      return;
    }

    const W = 440, H = 200, padL = 42, padR = 20, padT = 18, padB = 28;
    const minY = 300, maxY = 1000;
    const yPos = (v) => padT + ((maxY - v) / (maxY - minY)) * (H - padT - padB);
    const xPos = (i) =>
      series.length === 1
        ? (padL + W - padR) / 2
        : padL + (i / (series.length - 1)) * (W - padL - padR);

    const passY = yPos(exam.passingScore);
    const points = series.map((m, i) => `${xPos(i)},${yPos(m.score)}`).join(" ");
    const dots = series
      .map(
        (m, i) => `
          <circle cx="${xPos(i)}" cy="${yPos(m.score)}" r="5" fill="${m.score >= exam.passingScore ? "#10b981" : exam.color}" stroke="#0b1120" stroke-width="2" />
          <text x="${xPos(i)}" y="${yPos(m.score) - 10}" text-anchor="middle" fill="var(--text)" font-size="11" font-weight="700">${m.score}</text>
          <text x="${xPos(i)}" y="${H - 8}" text-anchor="middle" fill="var(--muted)" font-size="10">${m.date.slice(5)}</text>
        `
      )
      .join("");

    chartEl.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:520px;height:auto">
        <line x1="${padL}" y1="${passY}" x2="${W - padR}" y2="${passY}" stroke="#10b981" stroke-dasharray="5,4" stroke-width="1.5" />
        <text x="${W - padR}" y="${passY - 5}" text-anchor="end" fill="#10b981" font-size="10" font-weight="700">合格ライン ${exam.passingScore}</text>
        <text x="${padL - 6}" y="${yPos(1000) + 4}" text-anchor="end" fill="var(--muted)" font-size="10">1000</text>
        <text x="${padL - 6}" y="${yPos(700) + 4}" text-anchor="end" fill="var(--muted)" font-size="10">700</text>
        <text x="${padL - 6}" y="${yPos(400) + 4}" text-anchor="end" fill="var(--muted)" font-size="10">400</text>
        ${series.length > 1 ? `<polyline fill="none" stroke="${exam.color}" stroke-width="2.5" points="${points}" />` : ""}
        ${dots}
      </svg>
    `;
  }

  // ==================== RENDER: HELD CERTS (CREDLY) ====================
  let credlyData = null;

  async function loadCredlyBadges() {
    try {
      const res = await fetch("./credly-badges.json", { cache: "no-cache" });
      if (!res.ok) throw new Error("not found");
      credlyData = await res.json();
      renderHeld();
    } catch {
      // Fallback to data.js when opened via file://
      renderHeld();
    }
  }

  function renderHeld() {
    const today = todayISO();
    const grid = document.getElementById("heldGrid");
    const metaEl = document.getElementById("heldMetaText");
    const countEl = document.getElementById("heldCountBadge");
    const list = (credlyData && credlyData.badges && credlyData.badges.length > 0)
      ? credlyData.badges
      : window.AWS_DATA.heldCertifications;

    if (countEl) {
      countEl.textContent = `保有バッジ ${list.length}個 🏅`;
    }
    if (metaEl) {
      if (credlyData && credlyData.syncedAt) {
        const syncedDate = new Date(credlyData.syncedAt).toLocaleString("ja-JP", {
          year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"
        });
        metaEl.innerHTML = `Credly連携済（最終取得: ${syncedDate}）｜ <a href="${credlyData.profileUrl}" target="_blank" rel="noopener" style="color:#38bdf8">Credlyプロフィール ↗</a>`;
      } else {
        metaEl.textContent = "ローカルキャッシュ表示中（GitHub Pages上でCredly連携データが表示されます）";
      }
    }

    const TIER_ORDER = [
      { key: "Professional", label: "Professional", color: "#38bdf8" },
      { key: "Specialty", label: "Specialty", color: "#a855f7" },
      { key: "Associate", label: "Associate", color: "#3b82f6" },
      { key: "Foundational", label: "Foundational", color: "#64748b" },
      { key: "Business", label: "Business", color: "#ec4899" },
      { key: "Early Adopter", label: "Early Adopter", color: "#f59e0b" }
    ];

    const grouped = new Map();
    list.forEach((c) => {
      const k = c.tier || "その他";
      if (!grouped.has(k)) grouped.set(k, []);
      grouped.get(k).push(c);
    });

    const orderedKeys = [
      ...TIER_ORDER.filter((t) => grouped.has(t.key)),
      ...[...grouped.keys()]
        .filter((k) => !TIER_ORDER.some((t) => t.key === k))
        .map((k) => ({ key: k, label: k, color: "#94a3b8" }))
    ];

    const renderBadgeCard = (c) => {
      const hasExpiry = !!c.expiry;
      const rem = hasExpiry ? daysBetween(today, c.expiry) : null;
      const statusLabel = !hasExpiry
        ? "無期限"
        : rem >= 0
          ? `残り ${rem} 日`
          : "期限切れ";
      const statusColor = !hasExpiry
        ? "var(--muted)"
        : c.highlight || rem <= 300
          ? "#ef4444"
          : "#10b981";
      const tagOpen = c.publicUrl
        ? `<a href="${c.publicUrl}" target="_blank" rel="noopener" class="held-card ${c.highlight ? "highlight" : ""}">`
        : `<div class="held-card ${c.highlight ? "highlight" : ""}">`;
      const tagClose = c.publicUrl ? `</a>` : `</div>`;
      const noteText = c.highlight
        ? "2027/9/14 期限切れ → 期限切れ直後に再取得＆SAP連続受験"
        : (c.note || "");

      return `
        ${tagOpen}
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="tier-pill">${c.tier}</span>
            <span style="font-size:12px;font-weight:800;color:${statusColor}">${statusLabel}</span>
          </div>
          <div class="held-card-body">
            ${c.imageUrl ? `<img src="${c.imageUrl}" alt="${c.name}" class="held-badge-img" loading="lazy" />` : ""}
            <div style="min-width:0">
              <div class="held-name">${c.name}</div>
              <div class="held-expiry">${hasExpiry ? `有効期限: ${c.expiry}` : `発行日: ${c.issued || "-"}`}</div>
            </div>
          </div>
          ${noteText ? `<div class="held-note">${noteText}</div>` : ""}
        ${tagClose}
      `;
    };

    grid.innerHTML = orderedKeys
      .map((tier) => {
        const items = grouped.get(tier.key) || [];
        return `
          <div class="held-group">
            <div class="held-group-header">
              <span class="legend-dot" style="background:${tier.color}"></span>
              <span>${tier.label}</span>
              <span class="held-group-count">(${items.length})</span>
            </div>
            <div class="held-grid">
              ${items.map(renderBadgeCard).join("")}
            </div>
          </div>
        `;
      })
      .join("");
  }

  // ==================== TABS & GLOBAL ACTIONS ====================
  function switchTab(tabName) {
    document.querySelectorAll(".nav-tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `tab-${tabName}`);
    });
  }

  function renderAll() {
    renderRoadmap();
    renderCurriculum();
    renderStudyLogs();
    renderMocks();
    renderHeld();
  }

  // Event wiring
  document.querySelectorAll(".nav-tab").forEach((tab) => {
    tab.addEventListener("click", () => switchTab(tab.dataset.tab));
  });

  document.getElementById("themeToggle").addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    saveState();
    applyTheme();
  });

  document.getElementById("exportBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aws-2027-study-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("バックアップJSONをダウンロードしました");
  });

  document.getElementById("importInput").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed.exams) throw new Error("Invalid format");
        state = { ...createDefaultState(), ...parsed };
        saveState();
        applyTheme();
        renderAll();
        showToast("バックアップを復元しました");
      } catch {
        showToast("JSONファイルの形式が正しくありません");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  document.getElementById("applyRecommendedScheduleBtn").addEventListener("click", () => {
    if (!confirm("CloudTech問題数（計2,585問）ベースの新推奨スケジュール（開始日・目標受験日・目安時間）を反映しますか？\n※学習ログやチェック済み項目は消えません。")) return;
    window.AWS_DATA.targetExams.forEach((exam) => {
      const es = state.exams[exam.id];
      es.startDate = exam.startDate;
      es.targetDate = exam.targetDate;
      es.targetHours = exam.targetHours;
    });
    saveState();
    renderAll();
    showToast("📅 問題数ベースの推奨スケジュールを反映しました！");
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    if (!confirm("すべての進捗・学習ログ・模試記録を初期状態に戻しますか？")) return;
    state = createDefaultState();
    saveState();
    applyTheme();
    renderAll();
    showToast("初期状態にリセットしました");
  });

  // ==================== CLOUDTECH BOOKMARKLET IMPORT ====================
  const APP_PUBLIC_URL = "https://roudai.github.io/aws-cert-2027-tracker/";
  const EXAM_PREFIX_MAP = {
    AIP: "aip-c01",
    DOP: "dop-c02",
    SCS: "scs-c03",
    SAA: "saa-c03",
    SAP: "sap-c03"
  };

  function getBookmarkletCode() {
    const fn = `(function(){var t=document.body.innerText||"";var mEx=t.match(/([A-Z]{3})\\s*のログを削除/);var ex=mEx?mEx[1]:"";if(!ex||!/^(AIP|DOP|SCS|SAA|SAP)$/.test(ex)){ex=(prompt("同期する試験コードを入力 (AIP / DOP / SCS / SAA / SAP)",ex||"AIP")||"").trim().toUpperCase();}if(!/^(AIP|DOP|SCS|SAA|SAP)$/.test(ex)){alert("対応試験コード(AIP/DOP/SCS/SAA/SAP)を指定してください");return;}var blk=t.match(/(?:(\\d+)\\s*\\/\\s*)?(\\d+)\\s*問\\s*回答済み\\s+(\\d+)\\s*定着\\s*\\([^)]*\\)\\s+(\\d+)\\s*ほぼ定着\\s*\\([^)]*\\)\\s+(\\d+)\\s*うろ覚え\\s*\\([^)]*\\)\\s+(\\d+)\\s*苦手\\s*\\([^)]*\\)/);var ans,mas,alm,vag,wk;if(blk){ans=blk[1]||blk[2];mas=blk[3];alm=blk[4];vag=blk[5];wk=blk[6];}else{var g=function(r){var m=t.match(r);return m?m[1]:"0";};ans=g(/(?:(\\d+)\\s*\\/\\s*\\d+|(\\d+))\\s*問\\s*回答済み/);mas=g(/(\\d+)\\s*定着\\s*\\(/);alm=g(/(\\d+)\\s*ほぼ定着\\s*\\(/);vag=g(/(\\d+)\\s*うろ覚え\\s*\\(/);wk=g(/(\\d+)\\s*苦手\\s*\\(/);}var q="exam="+ex+"&answered="+ans+"&mastered="+mas+"&almost="+alm+"&vague="+vag+"&weak="+wk;window.open("${APP_PUBLIC_URL}#ct-import="+q,"_blank");})();`;
    return "javascript:" + fn;
  }

  function parseCloudTechImportHash() {
    const h = window.location.hash || "";
    if (!h.startsWith("#ct-import=")) return null;
    const params = new URLSearchParams(h.slice("#ct-import=".length));
    const examKey = (params.get("exam") || "").toUpperCase();
    const examId = EXAM_PREFIX_MAP[examKey];
    if (!examId || !state.exams[examId]) return null;
    return {
      examKey,
      examId,
      answered: Math.max(0, Number(params.get("answered")) || 0),
      mastered: Math.max(0, Number(params.get("mastered")) || 0),
      almost: Math.max(0, Number(params.get("almost")) || 0),
      vague: Math.max(0, Number(params.get("vague")) || 0),
      weak: Math.max(0, Number(params.get("weak")) || 0)
    };
  }

  function applyCloudTechImport(payload) {
    const ct = state.exams[payload.examId].cloudtech;
    ct.answered = payload.answered;
    ct.mastered = payload.mastered;
    ct.almost = payload.almost;
    ct.vague = payload.vague;
    ct.weak = payload.weak;
    state.activeExamId = payload.examId;
    saveState();
    switchTab("curriculum");
    renderAll();
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    showToast(`☁ ${payload.examKey} を取り込みました（回答:${payload.answered} / 定着:${payload.mastered} / ほぼ:${payload.almost} / うろ:${payload.vague} / 苦手:${payload.weak}）`);
  }

  // Sync & Settings Modal wiring
  const syncModal = document.getElementById("syncModal");
  const bmCode = getBookmarkletCode();
  const bmDrag = document.getElementById("bookmarkletDragLink");
  if (bmDrag) bmDrag.setAttribute("href", bmCode);
  const bmCopy = document.getElementById("copyBookmarkletBtn");
  if (bmCopy) {
    bmCopy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(bmCode);
        showToast("📋 ブックマークレットをコピーしました！");
      } catch {
        window.prompt("以下をコピーしてブックマークURLに貼り付けてください", bmCode);
      }
    });
  }

  const openSettingsModal = () => {
    document.getElementById("gistTokenInput").value = syncConfig.token || "";
    document.getElementById("gistIdInput").value = syncConfig.gistId || "";
    syncModal.hidden = false;
  };
  document.getElementById("syncModalBtn").addEventListener("click", openSettingsModal);
  document.getElementById("settingsModalBtn").addEventListener("click", openSettingsModal);
  document.getElementById("syncModalClose").addEventListener("click", () => {
    syncModal.hidden = true;
  });
  syncModal.addEventListener("click", (e) => {
    if (e.target === syncModal) syncModal.hidden = true;
  });
  document.getElementById("syncConfigForm").addEventListener("submit", (e) => {
    e.preventDefault();
    connectAndSyncGist(
      document.getElementById("gistTokenInput").value,
      document.getElementById("gistIdInput").value
    );
  });
  document.getElementById("syncPullBtn").addEventListener("click", () => pullFromGist(true, false));
  document.getElementById("syncPushBtn").addEventListener("click", () => pushToGist(false));
  document.getElementById("syncDisconnectBtn").addEventListener("click", () => {
    syncConfig = { token: "", gistId: "" };
    saveSyncConfig();
    document.getElementById("gistTokenInput").value = "";
    document.getElementById("gistIdInput").value = "";
    setSyncUI("idle", "未接続（ローカル保存のみ）");
    showToast("Gist同期を解除しました");
  });

  // Boot
  applyTheme();
  initStudyLogControls();
  renderAll();
  loadCredlyBadges();
  const pendingImport = parseCloudTechImportHash();
  if (syncConfig.token && syncConfig.gistId) {
    pullFromGist(false, true).then(() => {
      if (pendingImport) {
        applyCloudTechImport(pendingImport);
        pushToGist(true);
      }
    });
  } else {
    setSyncUI("idle", "未接続（ローカル保存のみ）");
    if (pendingImport) {
      applyCloudTechImport(pendingImport);
    }
  }
})();
