/**
 * OverWall 前端 —— 轮询 + 设置覆盖层 + 主题
 */
(function () {
  "use strict";
  var $ = function(s){return document.querySelector(s);};
  var $$ = function(s){return document.querySelectorAll(s);};
  var esc = function(str){var d=document.createElement("div");d.textContent=str;return d.innerHTML;};

  var domStatusDot = $("#statusDot");
  var domStatusText = $("#statusText");
  var domScoreCurrent = $("#scoreCurrent");
  var domScoreTarget = $("#scoreTarget");
  var domRingProgress = $("#ringProgress");
  var domLogContainer = $("#logContainer");
  var domFooterStatus = $("#footerStatus");
  var domBtnLogin = $("#btnLogin");
  var domBtnLogout = $("#btnLogout");
  var domLoginStatus = $("#loginStatus");
  var domAutoBar = $("#autoBar");
  var domModuleBar = $("#moduleBar");
  var domBtnStart = $("#btnStart");
  var domBtnPause = $("#btnPause");
  var domBtnStop = $("#btnStop");

  var lastLogTime = "", engineRunning = false, logCount = 0;
  var seenKeys = new Set();

  // ===== 轮询 =====
  function fetchStatus() {
    fetch("/api/status?since=" + encodeURIComponent(lastLogTime))
      .then(function(r){return r.json();})
      .then(function(resp){
        if (!resp || resp.code !== 200) return;
        var d = resp.data; if (!d) return;
        if (d.status) updateDashboard(d.status);
        if (d.logs) d.logs.forEach(function(e){
          var k = e.time + "|" + e.message;
          if (!seenKeys.has(k)) { seenKeys.add(k); addLog(e.time, e.level, e.message); }
        });
        if (d.logs && d.logs.length) lastLogTime = d.logs[d.logs.length-1].time;
      }).catch(function(){});
  }
  setInterval(fetchStatus, 1500);
  fetchStatus();

  function addLog(time, level, msg) {
    if (logCount === 0) { var p = domLogContainer.querySelector(".log-placeholder"); if (p) p.remove(); }
    var el = document.createElement("div"); el.className = "log-line";
    el.innerHTML = '<span class="log-time">'+esc(time)+'</span><span class="log-level '+esc(level)+'">'+esc(level.toUpperCase())+'</span><span class="log-msg">'+esc(msg)+'</span>';
    domLogContainer.appendChild(el); domLogContainer.scrollTop = domLogContainer.scrollHeight; logCount++;
    while (logCount > 200) { if (domLogContainer.firstChild) { domLogContainer.firstChild.remove(); logCount--; } }
  }

  function updateDashboard(data) {
    if (data.weekly_points !== undefined) domScoreCurrent.textContent = data.weekly_points;
    if (data.weekly_target !== undefined) domScoreTarget.textContent = data.weekly_target;
    if (data.weekly_points !== undefined && data.weekly_target > 0) {
      var c = 2 * Math.PI * 52, pct = Math.min(data.weekly_points/data.weekly_target, 1);
      domRingProgress.setAttribute("stroke-dasharray", c+" "+c);
      domRingProgress.setAttribute("stroke-dashoffset", c*(1-pct));
    }
    if (data.session_points !== undefined) $("#statSession").textContent = data.session_points;
    if (data.session_articles !== undefined) $("#statArticles").textContent = data.session_articles;
    if (data.session_videos !== undefined) $("#statVideos").textContent = data.session_videos;
    if (data.session_exercise_correct !== undefined) $("#statCorrect").textContent = data.session_exercise_correct;
    if (data.question_bank_total !== undefined) { $("#statBank").textContent = data.question_bank_total; $("#bankCount").textContent = data.question_bank_total; }
    // 更新右栏状态卡片
    if (data.weekly_points !== undefined && data.weekly_target !== undefined) {
      $("#statusWeekly").textContent = data.weekly_points + " / " + data.weekly_target;
    }
    if (data.logged_in) {
      $("#statusAccount").textContent = data.username || "已登录";
    } else {
      $("#statusAccount").textContent = "未登录";
    }
    updateUI(data.logged_in || data.running, data.running, data.paused);
  }

  function updateUI(loggedIn, running, paused) {
    engineRunning = running;
    $$(".btn-module").forEach(function(b){b.disabled=running;b.style.opacity=running?"0.5":"1";});
    domStatusDot.className = "status-dot";
    if (loggedIn) {
      domBtnLogin.classList.add("hidden"); domBtnLogout.classList.remove("hidden");
      domLoginStatus.textContent = "已登录"; domLoginStatus.className = "login-status-text logged-in";
      domAutoBar.style.display = "flex"; domModuleBar.style.display = "flex";
    } else {
      domBtnLogin.classList.remove("hidden"); domBtnLogout.classList.add("hidden");
      domLoginStatus.textContent = "未登录"; domLoginStatus.className = "login-status-text logged-out";
      domAutoBar.style.display = "none"; domModuleBar.style.display = "none";
    }
    if (running && !paused) {
      domStatusDot.classList.add("running"); domStatusText.textContent = "运行中";
      domBtnStart.classList.add("hidden"); domBtnPause.classList.remove("hidden"); domBtnStop.classList.remove("hidden");
      domBtnPause.textContent = "⏸ 暂停"; domFooterStatus.textContent = "引擎运行中";
      $("#statusEngine").textContent = "运行中";
    } else if (running && paused) {
      domStatusDot.classList.add("paused"); domStatusText.textContent = "已暂停";
      domBtnPause.textContent = "▶ 继续"; domFooterStatus.textContent = "引擎已暂停";
      $("#statusEngine").textContent = "已暂停";
    } else {
      domStatusDot.classList.add("stopped"); domStatusText.textContent = "待机中";
      domBtnStart.classList.remove("hidden"); domBtnPause.classList.add("hidden"); domBtnStop.classList.add("hidden");
      domFooterStatus.textContent = loggedIn ? "就绪" : "请先登录";
      $("#statusEngine").textContent = "待机中";
    }
  }

  // ===== 按钮 =====
  domBtnLogin.addEventListener("click", function(){
    fetch("/api/login",{method:"POST"}).then(function(r){return r.json();}).then(function(resp){
      if (resp.code !== 200) addLog("--:--:--","warn",resp.msg||"登录失败");
    });
    lastLogTime="";seenKeys.clear();
  });
  domBtnLogout.addEventListener("click", function(){fetch("/api/stop",{method:"POST"});fetch("/api/logout",{method:"POST"});});
  domBtnStart.addEventListener("click", function(){fetch("/api/start",{method:"POST"});lastLogTime="";seenKeys.clear();});
  domBtnPause.addEventListener("click", function(){fetch("/api/pause",{method:"POST"});});
  domBtnStop.addEventListener("click", function(){fetch("/api/stop",{method:"POST"});});
  $("#clearLogBtn").addEventListener("click", function(){domLogContainer.innerHTML='<div class="log-placeholder">日志已清空...</div>';logCount=0;seenKeys.clear();});

  // ===== 模块按钮 =====
  $$(".btn-module").forEach(function(btn){
    btn.addEventListener("click", function(){
      if (engineRunning) { addLog("--:--:--","warn","任务执行中"); return; }
      runModule(btn.dataset.module);
    });
  });

  // 重置每日练习计数
  var resetBtn = $("#resetDailyExercise");
  if (resetBtn) {
    resetBtn.addEventListener("click", function(){
      if (!confirm("确定重置每日练习计数？")) return;
      fetch("/api/reset_daily_exercise", {method:"POST"})
        .then(function(r){return r.json();})
        .then(function(resp){addLog("--:--:--","info",resp.msg||"已重置");});
    });
  }

  function runModule(mod) {
    engineRunning = true;
    $$(".btn-module").forEach(function(b){b.disabled=true;b.style.opacity="0.5";});
    fetch("/api/run/"+mod,{method:"POST"}).then(function(r){return r.json();}).then(function(resp){
      if (resp.code !== 200) addLog("--:--:--","warn",resp.msg);
    });
  }

  // ===== 设置覆盖层 =====
  var settingsBaseline = null;

  // 当前设置表单快照（用于判断是否有未保存的修改）
  function getSettingsSnapshot() {
    return JSON.stringify({
      base_url:$("#cfgBaseUrl").value, username:$("#cfgUsername").value, password:$("#cfgPassword").value,
      ai_provider:$("#cfgProvider").value, ai_key:$("#cfgApiKey").value, ai_base_url:$("#cfgApiBase").value,
      ai_model:$("#cfgModel").value, weekly_target:$("#cfgTarget").value,
      headless:$("#cfgHeadless").checked,
      fast_study_course:$("#cfgFastCourse").checked, fast_study_recommend:$("#cfgFastRecommend").checked,
      fast_timer_ms:$("#cfgFastTimerMs").value, study_concurrency:$("#cfgStudyConcurrency").value,
      strategy_order:getStrategyOrder(),
      theme:[$("#colorAccent").value,$("#colorBg").value,$("#colorText").value,$("#colorSurface").value]
    });
  }
  function isSettingsDirty() {
    return settingsBaseline !== null && getSettingsSnapshot() !== settingsBaseline;
  }
  function updateDirtyState() {
    var hint=$("#settingsDirtyHint"); if(!hint)return;
    hint.classList.toggle("hidden", !isSettingsDirty());
  }

  $("#btnSettings").addEventListener("click", function(){$("#settingsOverlay").classList.remove("hidden");loadSettings();});
  $("#closeSettings").addEventListener("click", function(){
    if (isSettingsDirty() && !confirm("有未保存的修改，确定放弃修改并关闭？")) return;
    $("#settingsOverlay").classList.add("hidden");
  });
  $("#saveSettingsBtn").addEventListener("click", function(){
    saveSettings();
    settingsBaseline = getSettingsSnapshot();
    updateDirtyState();
    $("#settingsOverlay").classList.add("hidden");
  });
  $("#settingsOverlay").addEventListener("input", updateDirtyState);
  $("#settingsOverlay").addEventListener("change", updateDirtyState);
  $("#btnAbout").addEventListener("click", function(e){e.stopPropagation();$("#aboutOverlay").classList.remove("hidden");});
  $("#closeAbout").addEventListener("click", function(){$("#aboutOverlay").classList.add("hidden");});
  $("#aboutOverlay").addEventListener("click", function(e){if(e.target===this)$("#aboutOverlay").classList.add("hidden");});
  $("#resetSettingsBtn").addEventListener("click", function(){
    if (!confirm("确定恢复默认？")) return;
    fetch("/api/config",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({strategy_order:["article","video","exercise"],weekly_target:30,headless:false,fast_study_course:true,fast_study_recommend:true,fast_timer_ms:20,study_concurrency:2,theme:themePresets.porcelain})}).then(function(){loadSettings();applyTheme(themePresets.porcelain);});
  });

  // 推荐页倒计时加速倍速提示（倍率 = 1000 ÷ 间隔毫秒）
  function updateFastSpeedHint() {
    var h=$("#fastSpeedHint"); if(!h)return;
    var ms=Math.min(500,Math.max(5,parseInt($("#cfgFastTimerMs").value)||20));
    h.textContent="当前约 "+Math.round(1000/ms)+" 倍速（1000 ÷ 间隔，可调 2-200 倍）；时钟跳跃只改页面内时间，不影响电脑系统时间。";
  }
  $("#cfgFastTimerMs").addEventListener("input", updateFastSpeedHint);

  // AI 服务商预设表缓存（首次从 /api/config 拉取）
  var PROVIDERS = null;

  function loadSettings() {
    fetch("/api/config").then(function(r){return r.json();}).then(function(resp){
      var c=resp.data;if(!c)return;
      // 首次加载服务商下拉并绑定切换事件（只绑一次，避免每次打开设置重复绑）
      if (resp.providers && !PROVIDERS) {
        PROVIDERS = resp.providers;
        var psel = $("#cfgProvider");
        psel.innerHTML = "";
        Object.keys(PROVIDERS).forEach(function(k){
          var op=document.createElement("option");
          op.value=k;op.textContent=PROVIDERS[k].label;
          psel.appendChild(op);
        });
        psel.addEventListener("change", function(){
          var p=PROVIDERS[this.value];if(!p)return;
          $("#cfgApiBase").value=p.base_url||"";
          $("#cfgModel").placeholder=p.model_hint||"";
          $("#modelDetectList").innerHTML="";
          $("#modelDetectMsg").textContent="";
        });
      }
      $("#cfgBaseUrl").value=c.base_url||"";$("#cfgUsername").value=c.username||"";$("#cfgPassword").value=c.password||"";
      var prov=(PROVIDERS&&PROVIDERS[c.ai_provider])?c.ai_provider:"deepseek";
      $("#cfgProvider").value=prov;
      $("#cfgApiKey").value=c.ai_key||c.deepseek_api_key||"";
      $("#cfgApiBase").value=c.ai_base_url||c.deepseek_base_url||"https://api.deepseek.com";
      $("#cfgModel").value=c.ai_model||c.deepseek_model||"";
      $("#cfgModel").placeholder=((PROVIDERS&&PROVIDERS[prov])?PROVIDERS[prov].model_hint:"")||"";
      syncModelChipActive();
      $("#cfgTarget").value=c.weekly_target||30;
      $("#cfgHeadless").checked=c.headless||false;
      $("#cfgFastCourse").checked=c.fast_study_course!==false;
      $("#cfgFastRecommend").checked=c.fast_study_recommend!==false;
      $("#cfgFastTimerMs").value=c.fast_timer_ms||20;
      $("#cfgStudyConcurrency").value=c.study_concurrency||2;
      updateFastSpeedHint();
      // 按配置的策略顺序重排 UI
      var order=c.strategy_order||["article","video","exercise"];
      var ct=$("#strategyOrder");if(ct){
        var items=ct.querySelectorAll(".strategy-item");
        order.reverse().forEach(function(t){var el=ct.querySelector('[data-type="'+t+'"]');if(el)ct.insertBefore(el,ct.firstChild);});
      }
      var t=c.theme||{};if(t.accent)$("#colorAccent").value=t.accent;if(t.bg)$("#colorBg").value=t.bg;
      if(t.text)$("#colorText").value=t.text;if(t.surface)$("#colorSurface").value=t.surface;applyTheme(t);
      settingsBaseline = getSettingsSnapshot();
      updateDirtyState();
    });
  }

  function saveSettings() {
    var prov=$("#cfgProvider").value||"deepseek";
    fetch("/api/config",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
      base_url:$("#cfgBaseUrl").value.trim(),username:$("#cfgUsername").value.trim(),password:$("#cfgPassword").value,
      ai_provider:prov,ai_key:$("#cfgApiKey").value.trim(),
      ai_base_url:$("#cfgApiBase").value.trim()||((PROVIDERS&&PROVIDERS[prov])?PROVIDERS[prov].base_url:""),
      ai_model:$("#cfgModel").value.trim(),weekly_target:parseInt($("#cfgTarget").value)||30,
      headless:$("#cfgHeadless").checked,
      fast_study_course:$("#cfgFastCourse").checked,
      fast_study_recommend:$("#cfgFastRecommend").checked,
      fast_timer_ms:Math.min(500,Math.max(5,parseInt($("#cfgFastTimerMs").value)||20)),
      study_concurrency:Math.min(5,Math.max(1,parseInt($("#cfgStudyConcurrency").value)||2)),
      strategy_order:getStrategyOrder(),
      theme:{accent:$("#colorAccent").value,bg:$("#colorBg").value,text:$("#colorText").value,surface:$("#colorSurface").value}
    })}).then(function(){applyTheme({accent:$("#colorAccent").value,bg:$("#colorBg").value,text:$("#colorText").value,surface:$("#colorSurface").value});});
  }

  // ===== AI 模型自动检测 =====
  // 检测到的模型渲染成可点击标签（不依赖 datalist 的输入过滤，避免输入框有文字时只显示一个）
  function syncModelChipActive() {
    var v=($("#cfgModel").value||"").trim();
    $$("#modelDetectList .model-chip").forEach(function(b){b.classList.toggle("active", b.dataset.model===v);});
  }
  function renderModelOptions(models) {
    var box=$("#modelDetectList"); if(!box)return;
    box.innerHTML="";
    models.forEach(function(m){
      var btn=document.createElement("button");
      btn.type="button"; btn.className="theme-chip model-chip"; btn.textContent=m; btn.dataset.model=m;
      btn.addEventListener("click", function(){
        $("#cfgModel").value=m;
        syncModelChipActive();
        updateDirtyState();
      });
      box.appendChild(btn);
    });
    syncModelChipActive();
  }
  $("#cfgModel").addEventListener("input", syncModelChipActive);

  $("#btnDetectModels").addEventListener("click", function(){
    var prov=PROVIDERS&&PROVIDERS[$("#cfgProvider").value];
    var base=$("#cfgApiBase").value.trim()||(prov?prov.base_url:"");
    var key=$("#cfgApiKey").value.trim();
    var btn=this,msg=$("#modelDetectMsg");
    btn.disabled=true;btn.textContent="检测中...";msg.textContent="";
    fetch("/api/models",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({base_url:base,api_key:key})})
      .then(function(r){return r.json();})
      .then(function(resp){
        btn.disabled=false;btn.textContent="检测模型";
        if(resp.code===200&&resp.data&&resp.data.models&&resp.data.models.length){
          renderModelOptions(resp.data.models);
          msg.textContent="检测到 "+resp.data.models.length+" 个模型，点击下方选择";
          if(!$("#cfgModel").value)$("#cfgModel").value=resp.data.models[0];
          syncModelChipActive();
          updateDirtyState();
        }else{
          msg.textContent=resp.msg||"检测失败";
        }
      })
      .catch(function(){
        btn.disabled=false;btn.textContent="检测模型";
        msg.textContent="网络错误，请重试";
      });
  });

  // ===== 策略拖拽 =====
  function initDrag(){
    var ct=$("#strategyOrder");if(!ct)return;var dr=null;
    ct.addEventListener("dragstart",function(e){dr=e.target.closest(".strategy-item");if(dr)dr.style.opacity="0.5";});
    ct.addEventListener("dragend",function(){if(dr)dr.style.opacity="1";dr=null;updateDirtyState();});
    ct.addEventListener("dragover",function(e){e.preventDefault();var it=e.target.closest(".strategy-item");if(!it||it===dr)return;ct.insertBefore(dr,e.clientY<it.getBoundingClientRect().top+it.offsetHeight/2?it:it.nextSibling);});
  }
  function getStrategyOrder(){return Array.from($$("#strategyOrder .strategy-item")).map(function(el){return el.dataset.type;});}
  initDrag();

  // ===== 主题 =====
  var themePresets = {
    porcelain:{accent:"#2563eb",bg:"#f6f7f9",text:"#1c1f26",surface:"#ffffff",border:"#e5e7eb"},
    graphite:{accent:"#b7ead4",bg:"#303438",text:"#eef5fb",surface:"#1a1d22",border:"#3a3d42"},
    ocean:{accent:"#0ea5e9",bg:"#f0f9ff",text:"#0c4a6e",surface:"#ffffff",border:"#bae6fd"},
    forest:{accent:"#059669",bg:"#f0fdf4",text:"#14532d",surface:"#ffffff",border:"#bbf7d0"}
  };
  $$(".theme-chip").forEach(function(ch){ch.addEventListener("click",function(){var t=themePresets[this.dataset.theme];if(!t)return;$$(".theme-chip").forEach(function(c){c.classList.remove("active");});this.classList.add("active");$("#colorAccent").value=t.accent;$("#colorBg").value=t.bg;$("#colorText").value=t.text;$("#colorSurface").value=t.surface;applyTheme(t);updateDirtyState();});});
  ["#colorAccent","#colorBg","#colorText","#colorSurface"].forEach(function(s){$(s).addEventListener("input",function(){$$(".theme-chip").forEach(function(c){c.classList.remove("active");});applyTheme({accent:$("#colorAccent").value,bg:$("#colorBg").value,text:$("#colorText").value,surface:$("#colorSurface").value});});});

  function applyTheme(t){
    if(!t)return;var r=document.documentElement.style;
    if(t.accent){r.setProperty("--accent",t.accent);r.setProperty("--accent-soft",t.accent+"20");}
    if(t.bg){r.setProperty("--bg",t.bg);document.body.style.background=t.bg;}
    if(t.text)r.setProperty("--text",t.text);
    if(t.surface)r.setProperty("--surface",t.surface);
    if(t.border)r.setProperty("--border",t.border);
    var d=t.bg?(parseInt(t.bg.slice(1,3),16)*0.299+parseInt(t.bg.slice(3,5),16)*0.587+parseInt(t.bg.slice(5,7),16)*0.114)/255<0.5:false;
    r.setProperty("color-scheme",d?"dark":"light");
    r.setProperty("--border-light",d?"rgba(255,255,255,0.08)":"#f0f1f3");
  }

  // ===== 题库 =====
  $("#exportBankBtn").addEventListener("click",function(){
    fetch("/api/bank/export").then(function(r){return r.json();}).then(function(resp){
      var b=new Blob([JSON.stringify(resp.data,null,2)],{type:"application/json"});
      var a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="bank_"+new Date().toISOString().slice(0,10)+".json";a.click();URL.revokeObjectURL(a.href);
    });
  });
  $("#importBankBtn").addEventListener("click",function(){$("#importBankFile").click();});
  $("#importBankFile").addEventListener("change",function(){
    var f=this.files[0];if(!f)return;var r=new FileReader();
    r.onload=function(e){try{fetch("/api/bank/import",{method:"POST",headers:{"Content-Type":"application/json"},body:e.target.result});}catch(e2){}};r.readAsText(f);this.value="";
  });
  $("#clearBankBtn").addEventListener("click",function(){
    if(!confirm("确定清空题库？建议先导出备份。"))return;
    fetch("/api/bank/clear",{method:"POST"}).then(function(){$("#bankCount").textContent="0";$("#statBank").textContent="0";});
  });
  $("#viewBankBtn").addEventListener("click",function(){
    var v=$("#bankViewer");
    if(v.classList.contains("hidden")){
      fetch("/api/bank/export").then(function(r){return r.json();}).then(function(resp){
        var qs=resp.data?.questions||{};var es=Object.entries(qs);
        $("#bankCount").textContent=es.length;$("#statBank").textContent=es.length;
        v.innerHTML=es.length===0?'<div style="color:var(--muted);padding:8px;">题库为空</div>':es.slice(-30).reverse().map(function(e){
          var q=e[1];return'<div style="margin:4px 0;padding:6px 8px;border:1px solid var(--border-light);border-radius:4px;"><div style="color:var(--text);font-weight:500;">'+esc(q.question||'').substring(0,80)+'</div><div style="color:var(--muted);font-size:11px;">'+(q.options||[]).join(' | ')+'</div><div style="margin-top:2px;"><span style="color:var(--accent);font-weight:700;">答案: '+esc(q.answer||'待定')+'</span><span style="color:var(--muted);font-size:10px;margin-left:8px;">['+esc(q.source||'?')+'] '+esc(q.created_at||'')+'</span></div></div>';
        }).join('');
        v.classList.remove("hidden");
      });
    }else v.classList.add("hidden");
  });

  // ===== 初始化 =====
  applyTheme(themePresets.porcelain);
  loadSettings();
})();
