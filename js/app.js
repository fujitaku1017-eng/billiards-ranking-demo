/* 画面 */
(function () {
  'use strict';
  var BRA = window.BRA;
  var R = BRA.rank;
  var STORAGE_KEY = 'nakanihon-billiards-ranking-demo-v1';
  var app = document.getElementById('app');

  // ---------- データ ----------
  var state = load();

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* 壊れていたら作り直す */ }
    var s = BRA.createSampleData(new Date());
    persist(s);
    return s;
  }
  function persist(s) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s || state)); } catch (e) { /* 保存できない環境 */ }
  }
  function resetSample() {
    state = BRA.createSampleData(new Date());
    persist();
  }

  function playerById(id) { return state.players.filter(function (p) { return p.id === id; })[0]; }
  function tournamentById(id) { return state.tournaments.filter(function (t) { return t.id === id; })[0]; }
  function nextId(prefix, list) {
    var max = 0;
    list.forEach(function (x) { var n = parseInt(x.id.slice(1), 10); if (n > max) max = n; });
    return prefix + (max + 1);
  }

  // ---------- ユーティリティ ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var WEEK = ['日', '月', '火', '水', '木', '金', '土'];
  function jpDate(s, withYear) {
    var p = s.split('-').map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    return (withYear === false ? '' : p[0] + '年') + p[1] + '月' + p[2] + '日（' + WEEK[d.getDay()] + '）';
  }
  function shortDate(s) { var p = s.split('-').map(Number); return p[1] + '/' + p[2]; }
  function num(n) { return Number(n).toLocaleString('ja-JP'); }
  function gradeDesc(g) { return (BRA.GRADES.filter(function (x) { return x.key === g; })[0] || {}).desc || ''; }
  function gradeBadge(g) { return '<span class="grade grade-' + esc(g) + '">' + esc(g) + '</span>'; }
  function classBadge(c) { return '<span class="cls cls-' + esc(c) + '">' + esc(c) + 'クラス</span>'; }
  function tStatus(t) {
    if (state.results[t.id] && state.results[t.id].length) return 'done';
    return t.date >= R.todayStr() ? 'upcoming' : 'pending';
  }
  function statusBadge(t) {
    var s = tStatus(t);
    if (s === 'done') return '<span class="status st-done">結果確定</span>';
    if (s === 'upcoming') return '<span class="status st-up">開催予定</span>';
    return '<span class="status st-pend">結果未入力</span>';
  }
  function changeBadge(r) {
    if (r.change === null) return '<span class="chg chg-new">NEW</span>';
    if (r.change > 0) return '<span class="chg chg-up">▲' + r.change + '</span>';
    if (r.change < 0) return '<span class="chg chg-down">▼' + (-r.change) + '</span>';
    return '<span class="chg chg-same">－</span>';
  }

  var toastTimer;
  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  function showModal(html) {
    var m = document.getElementById('modal');
    m.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>';
    m.hidden = false;
    m.onclick = function (e) {
      if (e.target === m || e.target.closest('button[data-close]')) closeModal();
    };
  }
  function closeModal() {
    var m = document.getElementById('modal');
    m.hidden = true;
    m.innerHTML = '';
  }

  // ランキング変更の前後比較をモーダルで見せる
  function showRecalcSummary(before, title) {
    var after = R.currentRanking(state);
    var prev = {};
    before.forEach(function (r) { prev[r.player.id] = r; });
    var moves = after.map(function (r) {
      var b = prev[r.player.id];
      return { r: r, from: b ? b.rank : null, diff: b ? b.rank - r.rank : null, ptsDiff: r.points - (b ? b.points : 0) };
    }).filter(function (m) { return m.diff !== 0 || m.ptsDiff !== 0; });
    // 上がった選手を先に、次に下がった選手
    moves.sort(function (a, b) { return b.ptsDiff - a.ptsDiff || (b.diff || 0) - (a.diff || 0); });
    var list = moves.slice(0, 8).map(function (m) {
      var mv = m.from === null ? '<span class="chg chg-new">NEW</span>' :
        m.diff > 0 ? '<span class="chg chg-up">▲' + m.diff + '</span>' :
        m.diff < 0 ? '<span class="chg chg-down">▼' + (-m.diff) + '</span>' : '<span class="chg chg-same">－</span>';
      return '<li><span class="mv-name">' + esc(m.r.player.name) + '</span>' +
        '<span class="mv-rank">' + (m.from === null ? '圏外' : m.from + '位') + ' → <b>' + m.r.rank + '位</b></span>' + mv +
        '<span class="mv-pts">' + (m.ptsDiff >= 0 ? '+' : '') + num(m.ptsDiff) + 'pt</span></li>';
    }).join('');
    showModal(
      '<h3>' + esc(title) + '</h3>' +
      '<p class="muted">ランキングを自動で再計算しました。選手側の画面にもすぐ反映されています。</p>' +
      (moves.length ? '<p class="small"><b>' + moves.length + '名</b>の順位・ポイントが変わりました（主な変動）</p><ul class="moves">' + list + '</ul>'
        : '<p>順位・ポイントの変動はありませんでした。</p>') +
      '<div class="btn-row"><button class="btn" data-close>閉じる</button>' +
      '<a class="btn btn-primary" href="#/ranking" data-close>選手側のランキングを見る</a></div>'
    );
  }

  // ---------- ルーティング ----------
  var afterRoute = null;
  function navigate(hash, after) {
    afterRoute = after || null;
    if (location.hash === hash) route(); else location.hash = hash;
  }
  function route() {
    var hash = location.hash.replace(/^#\/?/, '') || 'ranking';
    var parts = hash.split('/');
    var admin = parts[0] === 'admin';
    document.body.classList.toggle('is-admin', admin);
    document.getElementById('mode-toggle').checked = admin;
    document.getElementById('brand-main').textContent = admin ? '管理画面' : '選手ランキング';
    document.getElementById('brand').setAttribute('href', admin ? '#/admin/tournaments' : '#/ranking');
    closeModal();

    var view, tab;
    if (!admin) {
      switch (parts[0]) {
        case 'player': view = viewPlayer(parts[1]); tab = 'ranking'; break;
        case 'tournaments': view = viewTournaments(); tab = 'tournaments'; break;
        case 'tournament': view = viewTournament(parts[1]); tab = 'tournaments'; break;
        case 'rules': view = viewRulesPublic(); tab = 'rules'; break;
        default: view = viewRanking(); tab = 'ranking';
      }
    } else {
      switch (parts[1]) {
        case 'players': view = viewAdminPlayers(); tab = 'players'; break;
        case 'player': view = viewAdminPlayerEdit(parts[2]); tab = 'players'; break;
        case 'tournament': view = viewAdminTournamentEdit(parts[2]); tab = 'tournaments'; break;
        case 'results': view = viewAdminResults(parts[2]); tab = 'tournaments'; break;
        case 'rules': view = viewAdminRules(); tab = 'rules'; break;
        case 'about': view = viewAbout(); tab = 'about'; break;
        default: view = viewAdminTournaments(); tab = 'tournaments';
      }
    }
    renderTabs(admin, tab);
    app.innerHTML = view.html;
    if (view.mount) view.mount();
    window.scrollTo(0, 0);
    if (afterRoute) { var fn = afterRoute; afterRoute = null; fn(); }
  }

  var ICONS = {
    ranking: '<svg viewBox="0 0 24 24"><path d="M4 20V11h4v9H4zm6 0V4h4v16h-4zm6 0v-6h4v6h-4z"/></svg>',
    tournaments: '<svg viewBox="0 0 24 24"><path d="M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2H7zm-2 8h14v10H5V10z"/></svg>',
    rules: '<svg viewBox="0 0 24 24"><path d="M6 2h9l5 5v15H6V2zm8 1.5V8h4.5L14 3.5zM8 12h8v1.6H8V12zm0 3.4h8V17H8v-1.6z"/></svg>',
    players: '<svg viewBox="0 0 24 24"><path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2c-4 0-8 2-8 5v2h16v-2c0-3-4-5-8-5z"/></svg>',
    about: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>'
  };
  function renderTabs(admin, active) {
    var tabs = admin ? [
      ['tournaments', '#/admin/tournaments', '大会・結果'],
      ['players', '#/admin/players', '選手'],
      ['rules', '#/admin/rules', 'ポイント設定'],
      ['about', '#/admin/about', 'デモについて']
    ] : [
      ['ranking', '#/ranking', 'ランキング'],
      ['tournaments', '#/tournaments', '大会'],
      ['rules', '#/rules', 'ポイント規定']
    ];
    document.getElementById('tabbar').innerHTML = tabs.map(function (t) {
      var icon = ICONS[t[0]];
      return '<a href="' + t[1] + '" class="' + (t[0] === active ? 'active' : '') + '">' + icon + '<span>' + t[2] + '</span></a>';
    }).join('');
  }

  // ---------- 選手側：ランキング ----------
  var filters = { q: '', region: '', cls: '' };

  function viewRanking() {
    var asOf = R.currentAsOf(state);
    var html =
      '<section class="page-head"><h1>ランキング</h1>' +
      '<p class="muted small">' + jpDate(asOf) + '時点 ／ 直近' + state.rules.months + 'か月・上位' + state.rules.bestN + '大会の合計</p></section>' +
      '<div class="filters">' +
      '<input type="search" id="f-q" placeholder="名前・ふりがな・クラブで検索" value="' + esc(filters.q) + '" autocomplete="off">' +
      '<div class="filter-row">' +
      '<select id="f-region" aria-label="地区"><option value="">全地区</option>' +
      BRA.REGIONS.map(function (r) { return '<option' + (filters.region === r ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select>' +
      '<div class="chips" id="f-cls">' + ['', 'A', 'B', 'C'].map(function (c) {
        return '<button type="button" data-cls="' + c + '" class="chip' + (filters.cls === c ? ' on' : '') + '">' + (c || '全クラス') + '</button>';
      }).join('') + '</div></div></div>' +
      '<div id="rank-list"></div>';
    return {
      html: html,
      mount: function () {
        var all = R.currentRanking(state);
        function draw() {
          var q = filters.q.trim().replace(/\s+/g, '');
          var rows = all.filter(function (r) {
            var p = r.player;
            if (filters.region && p.region !== filters.region) return false;
            if (filters.cls && p.cls !== filters.cls) return false;
            if (q && (p.name + p.kana + p.club).replace(/\s+/g, '').indexOf(q) < 0) return false;
            return true;
          });
          document.getElementById('rank-list').innerHTML =
            '<p class="count small muted">' + rows.length + '名' + (rows.length !== all.length ? '（全' + all.length + '名中）' : '') + '</p>' +
            (rows.length ? '<ol class="rank-list">' + rows.map(rankRow).join('') + '</ol>' : '<p class="empty">該当する選手がいません</p>');
        }
        draw();
        document.getElementById('f-q').addEventListener('input', function (e) { filters.q = e.target.value; draw(); });
        document.getElementById('f-region').addEventListener('change', function (e) { filters.region = e.target.value; draw(); });
        document.getElementById('f-cls').addEventListener('click', function (e) {
          var b = e.target.closest('[data-cls]');
          if (!b) return;
          filters.cls = b.getAttribute('data-cls');
          Array.prototype.forEach.call(this.children, function (c) { c.classList.toggle('on', c === b); });
          draw();
        });
      }
    };
  }

  function rankRow(r) {
    var p = r.player;
    var medal = r.rank <= 3 ? ' top' + r.rank : '';
    return '<li><a class="rank-row" href="#/player/' + p.id + '">' +
      '<span class="rank' + medal + '">' + r.rank + '</span>' +
      '<span class="who"><span class="name">' + esc(p.name) + '</span>' +
      '<span class="meta">' + esc(p.region) + ' ・ ' + classBadge(p.cls) + ' <span class="club">' + esc(p.club) + '</span></span></span>' +
      '<span class="pts"><b>' + num(r.points) + '<small>pt</small></b>' + changeBadge(r) + '</span></a></li>';
  }

  // ---------- 選手側：選手ページ ----------
  function viewPlayer(id) {
    var p = playerById(id);
    if (!p) return { html: '<p class="empty">選手が見つかりません。</p><p><a href="#/ranking">ランキングへ戻る</a></p>' };
    var asOf = R.currentAsOf(state);
    var ranking = R.currentRanking(state);
    var me = ranking.filter(function (r) { return r.player.id === id; })[0];
    var recs = R.playerRecords(state, id, asOf);
    var hist = R.playerHistory(state, id);
    var html =
      '<a class="back" href="#/ranking">‹ ランキング</a>' +
      '<section class="card profile">' +
      '<div class="avatar">' + esc(p.name.charAt(0)) + '</div>' +
      '<div><h1>' + esc(p.name) + '</h1><p class="muted small">' + esc(p.kana) + '</p>' +
      '<p class="meta">' + esc(p.region) + ' ・ ' + classBadge(p.cls) + (p.active ? '' : ' <span class="status st-pend">休止中</span>') + '</p>' +
      '<p class="small">' + esc(p.club) + ' ／ 登録 ' + esc(p.since) + '年</p></div></section>' +
      '<section class="stats">' +
      '<div class="stat"><span class="label">現在の順位</span><span class="value">' + (me ? me.rank + '<small>位</small>' : '－') + '</span>' +
      (me ? changeBadge(me) : '<span class="small muted">' + (p.active ? 'ランク外' : '休止中') + '</span>') + '</div>' +
      '<div class="stat"><span class="label">ポイント</span><span class="value">' + num(me ? me.points : 0) + '<small>pt</small></span><span class="small muted">' + ranking.length + '名中</span></div>' +
      '<div class="stat"><span class="label">対象大会</span><span class="value">' + recs.filter(function (r) { return r.inWindow; }).length + '<small>大会</small></span><span class="small muted">うち上位' + state.rules.bestN + 'を採用</span></div>' +
      '</section>' +
      '<section class="card"><h2>ポイントの推移</h2>' + chartSvg(hist) +
      '<p class="small muted">各大会の終了時点でのランキングポイント（直近' + state.rules.months + 'か月）。白丸は出場した大会。</p></section>' +
      '<section class="card"><h2>大会成績</h2>' +
      (recs.length ? '<ul class="result-list">' + recs.map(function (r) {
        return '<li><a href="#/tournament/' + r.t.id + '">' +
          '<span class="rl-date">' + shortDate(r.t.date) + '</span>' +
          '<span class="rl-name">' + gradeBadge(r.t.grade) + ' ' + esc(r.t.name) + '</span>' +
          '<span class="rl-place">' + esc(R.bandLabel(r.place)) + '</span>' +
          '<span class="rl-pts' + (r.counted ? ' counted' : '') + '">' + num(r.pts) + 'pt' + (r.counted ? '' : r.inWindow ? '<small>対象外</small>' : '<small>期間外</small>') + '</span></a></li>';
      }).join('') + '</ul><p class="small muted">緑色のポイントがランキングに採用されている成績です。</p>' : '<p class="empty">まだ大会成績がありません。</p>') +
      '</section>';
    return { html: html };
  }

  function chartSvg(hist) {
    if (!hist.length) return '<p class="empty">データがありません。</p>';
    var W = 340, H = 180, padL = 40, padR = 12, padT = 16, padB = 30;
    var max = Math.max.apply(null, hist.map(function (h) { return h.points; }).concat([10]));
    var step = Math.pow(10, Math.floor(Math.log10(max)));
    var top = Math.ceil(max / step) * step;
    if (top / step < 3) { step = step / 2; top = Math.ceil(max / step) * step; }
    var n = hist.length;
    function x(i) { return padL + (n === 1 ? (W - padL - padR) / 2 : i * (W - padL - padR) / (n - 1)); }
    function y(v) { return padT + (H - padT - padB) * (1 - v / top); }
    var grid = '';
    for (var v = 0; v <= top + 0.001; v += step) {
      grid += '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="grid"/>' +
        '<text x="' + (padL - 6) + '" y="' + (y(v) + 4) + '" class="ylab">' + Math.round(v) + '</text>';
    }
    var path = hist.map(function (h, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(h.points).toFixed(1); }).join(' ');
    var area = path + ' L' + x(n - 1).toFixed(1) + ' ' + y(0) + ' L' + x(0).toFixed(1) + ' ' + y(0) + ' Z';
    var labelEvery = n > 8 ? 2 : 1;
    var dots = hist.map(function (h, i) {
      var lab = (i % labelEvery === 0 || i === n - 1) ? '<text x="' + x(i) + '" y="' + (H - 10) + '" class="xlab">' + shortDate(h.t.date) + '</text>' : '';
      return '<circle cx="' + x(i) + '" cy="' + y(h.points) + '" r="' + (h.played ? 4 : 2.5) + '" class="' + (h.played ? 'dot' : 'dot off') + '"><title>' +
        esc(h.t.name) + '：' + h.points + 'pt</title></circle>' + lab;
    }).join('');
    var last = hist[n - 1];
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="ポイントの推移">' + grid +
      '<path d="' + area + '" class="area"/><path d="' + path + '" class="line"/>' + dots +
      '<text x="' + Math.min(x(n - 1), W - padR - 2) + '" y="' + (y(last.points) - 9) + '" class="lastlab">' + num(last.points) + '</text></svg>';
  }

  // ---------- 選手側：大会 ----------
  function viewTournaments() {
    var today = R.todayStr();
    var upcoming = state.tournaments.filter(function (t) { return tStatus(t) === 'upcoming'; })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var past = state.tournaments.filter(function (t) { return tStatus(t) !== 'upcoming'; })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    function card(t) {
      var res = state.results[t.id] || [];
      var winner = res.filter(function (r) { return r.place === 1; })[0];
      var wp = winner && playerById(winner.playerId);
      return '<li><a class="t-card" href="#/tournament/' + t.id + '">' +
        '<span class="t-date"><b>' + shortDate(t.date) + '</b><small>' + WEEK[new Date(t.date.replace(/-/g, '/')).getDay()] + '</small></span>' +
        '<span class="t-body"><span class="t-name">' + gradeBadge(t.grade) + ' ' + esc(t.name) + '</span>' +
        '<span class="small muted">' + esc(t.region) + ' ・ ' + esc(t.venue) + '</span>' +
        (wp ? '<span class="small">優勝：' + esc(wp.name) + '（' + res.length + '名参加）</span>' : '') +
        '</span>' + statusBadge(t) + '</a></li>';
    }
    return {
      html: '<section class="page-head"><h1>大会</h1><p class="muted small">今日：' + jpDate(today) + '</p></section>' +
        '<h2 class="sec">今後の予定</h2>' +
        (upcoming.length ? '<ul class="t-list">' + upcoming.map(card).join('') + '</ul>' : '<p class="empty">予定されている大会はありません。</p>') +
        '<h2 class="sec">過去の大会・結果</h2>' +
        (past.length ? '<ul class="t-list">' + past.map(card).join('') + '</ul>' : '<p class="empty">まだ大会はありません。</p>')
    };
  }

  function viewTournament(id) {
    var t = tournamentById(id);
    if (!t) return { html: '<p class="empty">大会が見つかりません。</p>' };
    var res = (state.results[t.id] || []).slice().sort(function (a, b) {
      var pa = playerById(a.playerId), pb = playerById(b.playerId);
      return a.place - b.place || (pa && pb ? pa.kana.localeCompare(pb.kana, 'ja') : 0);
    });
    var table = res.length ? '<table class="standings"><thead><tr><th>順位</th><th>選手</th><th class="num">獲得</th></tr></thead><tbody>' +
      res.map(function (r) {
        var p = playerById(r.playerId);
        if (!p) return '';
        return '<tr class="pl-' + R.bandIndex(r.place) + '"><td class="pl">' + esc(R.bandLabel(r.place)) + '</td>' +
          '<td><a href="#/player/' + p.id + '">' + esc(p.name) + '</a><span class="small muted"> ' + esc(p.region) + '・' + esc(p.cls) + '</span></td>' +
          '<td class="num">' + num(R.pointsFor(state.rules, t.grade, r.place)) + '</td></tr>';
      }).join('') + '</tbody></table>' :
      '<p class="empty">' + (tStatus(t) === 'upcoming' ? '開催前です。結果は大会後に掲載されます。' : '結果はまだ入力されていません。') + '</p>';
    return {
      html: '<a class="back" href="#/tournaments">‹ 大会一覧</a>' +
        '<section class="card"><div class="t-head">' + gradeBadge(t.grade) + statusBadge(t) + '</div>' +
        '<h1>' + esc(t.name) + '</h1>' +
        '<dl class="kv"><dt>日程</dt><dd>' + jpDate(t.date) + '</dd><dt>会場</dt><dd>' + esc(t.venue) + '</dd>' +
        '<dt>地区</dt><dd>' + esc(t.region) + '</dd><dt>グレード</dt><dd>' + esc(t.grade) + '（' + esc(gradeDesc(t.grade)) + '）</dd>' +
        (res.length ? '<dt>参加</dt><dd>' + res.length + '名</dd>' : '') + '</dl></section>' +
        '<section class="card"><h2>順位表</h2>' + table + '</section>'
    };
  }

  function pointsTable(editable) {
    var head = '<tr><th>順位</th>' + BRA.GRADES.map(function (g) { return '<th>' + gradeBadge(g.key) + '</th>'; }).join('') + '</tr>';
    var body = BRA.BANDS.map(function (b, i) {
      return '<tr><th>' + esc(b.label) + '</th>' + BRA.GRADES.map(function (g) {
        var v = state.rules.points[g.key][i];
        return '<td>' + (editable ? '<input type="number" inputmode="numeric" min="0" max="9999" data-g="' + g.key + '" data-i="' + i + '" value="' + esc(v) + '" aria-label="' + g.key + ' ' + esc(b.label) + '">' : num(v)) + '</td>';
      }).join('') + '</tr>';
    }).join('');
    return '<div class="table-wrap"><table class="ptable"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
  }

  function viewRulesPublic() {
    return {
      html: '<section class="page-head"><h1>ポイント規定</h1></section>' +
        '<section class="card"><h2>ランキングの決め方</h2><ul class="bullets">' +
        '<li>直近 <b>' + state.rules.months + 'か月</b> に行われた大会が対象です。</li>' +
        '<li>その中で獲得ポイントの高い <b>上位' + state.rules.bestN + '大会</b> の合計で順位を決めます。</li>' +
        '<li>同じポイントの場合は同順位です。</li>' +
        '<li>「前回比」は、最新の大会が行われる前の順位との比較です。</li></ul></section>' +
        '<section class="card"><h2>グレード</h2><ul class="bullets">' +
        BRA.GRADES.map(function (g) { return '<li>' + gradeBadge(g.key) + ' ' + esc(g.desc) + '</li>'; }).join('') + '</ul></section>' +
        '<section class="card"><h2>順位別ポイント</h2>' + pointsTable(false) + '</section>'
    };
  }

  // ---------- 管理：大会 ----------
  function viewAdminTournaments() {
    var list = state.tournaments.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    return {
      html: '<section class="page-head row"><h1>大会・結果</h1><a class="btn btn-primary" href="#/admin/tournament/new">＋ 大会を作成</a></section>' +
        '<p class="small muted">結果を入力して保存すると、ランキングが自動で再計算されます。</p>' +
        '<ul class="admin-list">' + list.map(function (t) {
          var st = tStatus(t);
          var n = (state.results[t.id] || []).length;
          return '<li class="admin-item"><div class="ai-main"><div class="ai-title">' + gradeBadge(t.grade) + ' ' + esc(t.name) + '</div>' +
            '<div class="small muted">' + jpDate(t.date) + ' ・ ' + esc(t.region) + '</div>' +
            '<div class="ai-status">' + statusBadge(t) + (n ? ' <span class="small muted">' + n + '名</span>' : '') + '</div></div>' +
            '<div class="ai-actions"><a class="btn btn-sm' + (st === 'pending' || st === 'upcoming' ? ' btn-primary' : '') + '" href="#/admin/results/' + t.id + '">' + (n ? '結果を修正' : '結果を入力') + '</a>' +
            '<a class="btn btn-sm btn-ghost" href="#/admin/tournament/' + t.id + '">編集</a></div></li>';
        }).join('') + '</ul>'
    };
  }

  function viewAdminTournamentEdit(id) {
    var isNew = id === 'new';
    var t = isNew ? { name: '', date: R.todayStr(), venue: '', region: '中日本', grade: 'B' } : tournamentById(id);
    if (!t) return { html: '<p class="empty">大会が見つかりません。</p>' };
    var regions = ['中日本'].concat(BRA.REGIONS);
    return {
      html: '<a class="back" href="#/admin/tournaments">‹ 大会一覧</a>' +
        '<section class="card"><h1>' + (isNew ? '大会を作成' : '大会を編集') + '</h1>' +
        '<form id="t-form" class="form">' +
        '<label>大会名<input name="name" required value="' + esc(t.name) + '" placeholder="例：愛知県地区大会 春"></label>' +
        '<label>開催日<input name="date" type="date" required value="' + esc(t.date) + '"></label>' +
        '<label>会場<input name="venue" required value="' + esc(t.venue) + '" placeholder="例：〇〇ビリヤード（名古屋市）"></label>' +
        '<label>地区<select name="region">' + regions.map(function (r) { return '<option' + (t.region === r ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select></label>' +
        '<label>グレード<select name="grade">' + BRA.GRADES.map(function (g) {
          return '<option value="' + g.key + '"' + (t.grade === g.key ? ' selected' : '') + '>' + g.key + '：' + esc(g.desc) + '</option>';
        }).join('') + '</select></label>' +
        '<div class="btn-row"><button class="btn btn-primary" type="submit">保存</button>' +
        (isNew ? '' : '<a class="btn" href="#/admin/results/' + t.id + '">結果を入力</a>') + '</div>' +
        (isNew ? '' : '<button type="button" class="btn btn-danger btn-block" id="t-del">この大会を削除</button>') +
        '</form></section>',
      mount: function () {
        document.getElementById('t-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var f = e.target;
          var before = R.currentRanking(state);
          var data = { name: f.name.value.trim(), date: f.date.value, venue: f.venue.value.trim(), region: f.region.value, grade: f.grade.value };
          if (!data.name || !data.date || !data.venue) { toast('未入力の項目があります'); return; }
          if (isNew) {
            data.id = nextId('t', state.tournaments);
            state.tournaments.push(data);
            persist();
            navigate('#/admin/tournaments', function () { toast('大会を作成しました'); });
          } else {
            var changedRank = (t.grade !== data.grade || t.date !== data.date) && state.results[t.id];
            Object.assign(t, data);
            persist();
            navigate('#/admin/tournaments', function () {
              if (changedRank) showRecalcSummary(before, '大会情報を更新しました');
              else toast('大会情報を保存しました');
            });
          }
        });
        var del = document.getElementById('t-del');
        if (del) del.addEventListener('click', function () {
          if (!confirm('「' + t.name + '」を削除します。入力済みの結果も消え、ランキングが再計算されます。よろしいですか？')) return;
          var before = R.currentRanking(state);
          var had = !!state.results[t.id];
          state.tournaments = state.tournaments.filter(function (x) { return x.id !== t.id; });
          delete state.results[t.id];
          persist();
          navigate('#/admin/tournaments', function () {
            if (had) showRecalcSummary(before, '大会を削除しました'); else toast('大会を削除しました');
          });
        });
      }
    };
  }

  // ---------- 管理：結果入力 ----------
  function viewAdminResults(id) {
    var t = tournamentById(id);
    if (!t) return { html: '<p class="empty">大会が見つかりません。</p>' };
    var rows = (state.results[t.id] || []).map(function (r) { return { playerId: r.playerId, place: r.place }; });
    var html =
      '<a class="back" href="#/admin/tournaments">‹ 大会一覧</a>' +
      '<section class="card"><div class="t-head">' + gradeBadge(t.grade) + statusBadge(t) + '</div>' +
      '<h1>結果入力</h1><p><b>' + esc(t.name) + '</b></p><p class="small muted">' + jpDate(t.date) + ' ・ ' + esc(t.venue) + '</p>' +
      (t.date > R.todayStr() ? '<p class="warn">この大会は開催日前です。結果を保存すると集計の基準日が ' + jpDate(t.date, false) + ' に進み、' + state.rules.months + 'か月より前の成績が期間外になる選手がいます。</p>' : '') +
      '</section>' +
      '<section class="card"><h2>出場選手を追加</h2>' +
      '<input type="search" id="add-q" placeholder="名前・ふりがなで検索して追加" autocomplete="off">' +
      '<ul class="suggest" id="suggest"></ul>' +
      '<button type="button" class="btn btn-sm btn-ghost" id="demo-fill">デモ用：出場選手と順位を自動で入れる</button></section>' +
      '<section class="card"><h2>最終順位 <span class="small muted" id="entry-count"></span></h2>' +
      '<div id="warn"></div><ul class="entry-list" id="entries"></ul></section>' +
      '<div class="sticky-save"><button class="btn btn-primary btn-block" id="save-results">保存してランキングに反映</button></div>';

    return {
      html: html,
      mount: function () {
        var q = document.getElementById('add-q');
        function inList(pid) { return rows.some(function (r) { return r.playerId === pid; }); }
        function drawSuggest() {
          var s = q.value.trim().replace(/\s+/g, '');
          var el = document.getElementById('suggest');
          if (!s) { el.innerHTML = ''; return; }
          var hits = state.players.filter(function (p) {
            return p.active && !inList(p.id) && (p.name + p.kana).replace(/\s+/g, '').indexOf(s) >= 0;
          }).slice(0, 8);
          el.innerHTML = hits.length ? hits.map(function (p) {
            return '<li><button type="button" data-add="' + p.id + '"><span class="s-text"><b>' + esc(p.name) + '</b> <span class="small muted">' + esc(p.region) + '・' + p.cls + 'クラス・' + esc(p.club) + '</span></span><span class="plus">＋</span></button></li>';
          }).join('') : '<li class="small muted">該当する選手がいません（登録中の選手のみ）</li>';
        }
        function drawEntries() {
          rows.sort(function (a, b) {
            var pa = playerById(a.playerId), pb = playerById(b.playerId);
            return a.place - b.place || pa.kana.localeCompare(pb.kana, 'ja');
          });
          document.getElementById('entry-count').textContent = '（' + rows.length + '名）';
          document.getElementById('entries').innerHTML = rows.length ? rows.map(function (r, i) {
            var p = playerById(r.playerId);
            return '<li><span class="e-name"><b>' + esc(p.name) + '</b><span class="small muted">' + esc(p.region) + '・' + p.cls + '</span></span>' +
              '<select data-idx="' + i + '" aria-label="' + esc(p.name) + 'の最終順位">' + BRA.BANDS.map(function (b) {
                return '<option value="' + b.place + '"' + (R.bandIndex(r.place) === R.bandIndex(b.place) ? ' selected' : '') + '>' + esc(b.label) + '</option>';
              }).join('') + '</select>' +
              '<span class="e-pts">' + R.pointsFor(state.rules, t.grade, r.place) + 'pt</span>' +
              '<button type="button" class="icon-btn" data-del="' + i + '" aria-label="削除">×</button></li>';
          }).join('') : '<li class="empty">上の検索欄から出場選手を追加してください。</li>';
          // 人数チェック
          var cnt = {};
          rows.forEach(function (r) { var k = R.bandIndex(r.place); cnt[k] = (cnt[k] || 0) + 1; });
          var warns = [];
          if (rows.length && (cnt[0] || 0) !== 1) warns.push('優勝が' + (cnt[0] || 0) + '名になっています');
          if ((cnt[1] || 0) > 1) warns.push('準優勝が' + cnt[1] + '名います');
          if ((cnt[2] || 0) > 2) warns.push('ベスト4が' + cnt[2] + '名います（通常2名）');
          document.getElementById('warn').innerHTML = warns.length ? '<p class="warn">⚠ ' + warns.join('／') + '（保存はできます）</p>' : '';
        }
        q.addEventListener('input', drawSuggest);
        document.getElementById('suggest').addEventListener('click', function (e) {
          var b = e.target.closest('[data-add]');
          if (!b) return;
          rows.push({ playerId: b.getAttribute('data-add'), place: 33 });
          q.value = '';
          drawSuggest();
          drawEntries();
          toast('追加しました（順位を選んでください）');
        });
        var entries = document.getElementById('entries');
        entries.addEventListener('change', function (e) {
          var s = e.target.closest('select[data-idx]');
          if (!s) return;
          rows[+s.getAttribute('data-idx')].place = +s.value;
          drawEntries();
        });
        entries.addEventListener('click', function (e) {
          var b = e.target.closest('[data-del]');
          if (!b) return;
          rows.splice(+b.getAttribute('data-del'), 1);
          drawEntries();
        });
        document.getElementById('demo-fill').addEventListener('click', function () {
          if (rows.length && !confirm('入力中の内容を置き換えます。よろしいですか？')) return;
          var pool = state.players.filter(function (p) { return p.active; });
          pool = pool.map(function (p) {
            var w = Math.random();
            if (t.region !== '中日本' && p.region === t.region) w += 0.8;
            return { p: p, w: w };
          }).sort(function (a, b) { return b.w - a.w; });
          var size = { S: 48, A: 32, B: 20, C: 14 }[t.grade] || 16;
          var picked = pool.slice(0, size).map(function (x) { return x.p; });
          picked.sort(function () { return Math.random() - 0.5; });
          var order = [1, 2, 3, 3, 5, 5, 5, 5];
          rows = picked.map(function (p, i) { return { playerId: p.id, place: order[i] || (i < 16 ? 9 : i < 32 ? 17 : 33) }; });
          drawEntries();
          toast(rows.length + '名分の結果を仮に入れました');
        });
        document.getElementById('save-results').addEventListener('click', function () {
          if (!rows.length) {
            if (!state.results[t.id]) { toast('出場選手を追加してください'); return; }
            if (!confirm('結果をすべて削除します。よろしいですか？')) return;
          }
          var before = R.currentRanking(state);
          if (rows.length) state.results[t.id] = rows.map(function (r) { return { playerId: r.playerId, place: r.place }; });
          else delete state.results[t.id];
          persist();
          navigate('#/admin/tournaments', function () {
            showRecalcSummary(before, '「' + t.name + '」の結果を保存しました');
          });
        });
        drawEntries();
      }
    };
  }

  // ---------- 管理：選手 ----------
  var adminQ = '';
  function viewAdminPlayers() {
    return {
      html: '<section class="page-head row"><h1>選手</h1><a class="btn btn-primary" href="#/admin/player/new">＋ 選手を登録</a></section>' +
        '<input type="search" id="ap-q" placeholder="名前・クラブで検索" value="' + esc(adminQ) + '" autocomplete="off">' +
        '<p class="small muted" id="ap-count"></p><ul class="admin-list" id="ap-list"></ul>',
      mount: function () {
        function draw() {
          var s = adminQ.trim().replace(/\s+/g, '');
          var list = state.players.filter(function (p) {
            return !s || (p.name + p.kana + p.club).replace(/\s+/g, '').indexOf(s) >= 0;
          }).sort(function (a, b) { return (b.active - a.active) || a.kana.localeCompare(b.kana, 'ja'); });
          var active = state.players.filter(function (p) { return p.active; }).length;
          document.getElementById('ap-count').textContent = '登録中 ' + active + '名 ／ 休止 ' + (state.players.length - active) + '名';
          document.getElementById('ap-list').innerHTML = list.map(function (p) {
            return '<li><a class="admin-item link" href="#/admin/player/' + p.id + '"><div class="ai-main"><div class="ai-title">' + esc(p.name) +
              (p.active ? '' : ' <span class="status st-pend">休止中</span>') + '</div>' +
              '<div class="small muted">' + esc(p.region) + ' ・ ' + p.cls + 'クラス ・ ' + esc(p.club) + '</div></div><span class="chev">›</span></a></li>';
          }).join('');
        }
        document.getElementById('ap-q').addEventListener('input', function (e) { adminQ = e.target.value; draw(); });
        draw();
      }
    };
  }

  function viewAdminPlayerEdit(id) {
    var isNew = id === 'new';
    var p = isNew ? { name: '', kana: '', region: '愛知', club: '', cls: 'C', since: new Date().getFullYear(), active: true } : playerById(id);
    if (!p) return { html: '<p class="empty">選手が見つかりません。</p>' };
    var resultCount = isNew ? 0 : Object.keys(state.results).filter(function (k) {
      return state.results[k].some(function (r) { return r.playerId === p.id; });
    }).length;
    return {
      html: '<a class="back" href="#/admin/players">‹ 選手一覧</a>' +
        '<section class="card"><h1>' + (isNew ? '選手を登録' : '選手を編集') + '</h1>' +
        '<form id="p-form" class="form">' +
        '<label>氏名<input name="name" required value="' + esc(p.name) + '" placeholder="例：中部 太郎"></label>' +
        '<label>ふりがな<input name="kana" required value="' + esc(p.kana) + '" placeholder="例：ちゅうぶ たろう"></label>' +
        '<label>地区<select name="region">' + BRA.REGIONS.map(function (r) { return '<option' + (p.region === r ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select></label>' +
        '<label>所属クラブ<input name="club" value="' + esc(p.club) + '"></label>' +
        '<label>クラス<select name="cls">' + BRA.CLASSES.map(function (c) { return '<option value="' + c + '"' + (p.cls === c ? ' selected' : '') + '>' + c + 'クラス</option>'; }).join('') + '</select></label>' +
        '<label>登録年<input name="since" type="number" inputmode="numeric" min="1950" max="2100" value="' + esc(p.since) + '"></label>' +
        '<label class="check"><input type="checkbox" name="active"' + (p.active ? ' checked' : '') + '> 登録中（外すと「休止」になり、ランキングに表示されません）</label>' +
        '<div class="btn-row"><button class="btn btn-primary" type="submit">保存</button>' +
        (isNew ? '' : '<a class="btn" href="#/player/' + p.id + '">選手ページを見る</a>') + '</div>' +
        (isNew ? '' : '<button type="button" class="btn btn-danger btn-block" id="p-del">この選手を削除</button>' +
          '<p class="small muted">' + (resultCount ? 'この選手には ' + resultCount + ' 大会の成績があります。削除すると成績も消えるため、通常は「休止」をおすすめします。' : '') + '</p>') +
        '</form></section>',
      mount: function () {
        document.getElementById('p-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var f = e.target;
          var data = {
            name: f.name.value.trim(), kana: f.kana.value.trim(), region: f.region.value, club: f.club.value.trim(),
            cls: f.cls.value, since: parseInt(f.since.value, 10) || '', active: f.active.checked
          };
          if (!data.name || !data.kana) { toast('氏名とふりがなを入力してください'); return; }
          var before = R.currentRanking(state);
          if (isNew) {
            data.id = nextId('p', state.players);
            state.players.push(data);
          } else {
            var activeChanged = p.active !== data.active;
            Object.assign(p, data);
          }
          persist();
          navigate('#/admin/players', function () {
            if (!isNew && activeChanged && resultCount) showRecalcSummary(before, data.active ? '選手を登録中に戻しました' : '選手を休止にしました');
            else toast(isNew ? '選手を登録しました' : '保存しました');
          });
        });
        var del = document.getElementById('p-del');
        if (del) del.addEventListener('click', function () {
          if (!confirm('「' + p.name + '」を削除します。' + (resultCount ? '大会成績も削除されます。' : '') + 'よろしいですか？')) return;
          var before = R.currentRanking(state);
          state.players = state.players.filter(function (x) { return x.id !== p.id; });
          Object.keys(state.results).forEach(function (k) {
            state.results[k] = state.results[k].filter(function (r) { return r.playerId !== p.id; });
            if (!state.results[k].length) delete state.results[k];
          });
          persist();
          navigate('#/admin/players', function () {
            if (resultCount) showRecalcSummary(before, '選手を削除しました'); else toast('選手を削除しました');
          });
        });
      }
    };
  }

  // ---------- 管理：ポイント設定 ----------
  function viewAdminRules() {
    return {
      html: '<section class="page-head"><h1>ポイント設定</h1><p class="small muted">変更して保存すると、全選手のランキングが再計算されます。</p></section>' +
        '<form id="rules-form">' +
        '<section class="card"><h2>集計方法</h2><div class="form inline">' +
        '<label>集計期間<span class="with-unit">直近 <input name="months" type="number" inputmode="numeric" min="1" max="36" value="' + state.rules.months + '"> か月</span></label>' +
        '<label>採用する大会数<span class="with-unit">上位 <input name="bestN" type="number" inputmode="numeric" min="1" max="50" value="' + state.rules.bestN + '"> 大会の合計</span></label>' +
        '</div></section>' +
        '<section class="card"><h2>グレード別・順位別ポイント</h2>' + pointsTable(true) +
        '<ul class="bullets small">' + BRA.GRADES.map(function (g) { return '<li>' + gradeBadge(g.key) + ' ' + esc(g.desc) + '</li>'; }).join('') + '</ul>' +
        '<button type="button" class="btn btn-sm btn-ghost" id="rules-default">初期値に戻す</button></section>' +
        '<div class="sticky-save"><button class="btn btn-primary btn-block" type="submit">保存してランキングを再計算</button></div>' +
        '</form>',
      mount: function () {
        var form = document.getElementById('rules-form');
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var months = parseInt(form.months.value, 10), bestN = parseInt(form.bestN.value, 10);
          if (!(months >= 1) || !(bestN >= 1)) { toast('期間と大会数は1以上で入力してください'); return; }
          var before = R.currentRanking(state);
          var pts = {};
          BRA.GRADES.forEach(function (g) { pts[g.key] = []; });
          Array.prototype.forEach.call(form.querySelectorAll('input[data-g]'), function (inp) {
            pts[inp.getAttribute('data-g')][+inp.getAttribute('data-i')] = Math.max(0, parseInt(inp.value, 10) || 0);
          });
          state.rules = { months: months, bestN: bestN, points: pts };
          persist();
          showRecalcSummary(before, 'ポイント設定を保存しました');
        });
        document.getElementById('rules-default').addEventListener('click', function () {
          var d = BRA.defaultRules();
          form.months.value = d.months;
          form.bestN.value = d.bestN;
          Array.prototype.forEach.call(form.querySelectorAll('input[data-g]'), function (inp) {
            inp.value = d.points[inp.getAttribute('data-g')][+inp.getAttribute('data-i')];
          });
          toast('初期値を入れました（保存で確定）');
        });
      }
    };
  }

  // ---------- 管理：デモについて ----------
  var ASSUMPTIONS = [
    ['ランキングの計算', '直近12か月の大会のうち、獲得ポイント上位6大会の合計。同点は同順位。（期間・大会数は「ポイント設定」で変更可）'],
    ['ポイント表', 'S：優勝300〜参加10、A：200〜8、B：120〜5、C：60〜3（順位区分ごと）。'],
    ['順位の区分', '優勝／準優勝／ベスト4／ベスト8／ベスト16／ベスト32／予選敗退（参加）。3位決定戦なし（ベスト4は同順位）。'],
    ['大会グレード', 'S＝中日本選手権、A＝中日本全域のオープン大会、B＝県・地区大会、C＝月例戦・クラブ対抗など。'],
    ['地区区分', '愛知・岐阜・三重・静岡・長野・北陸（石川・富山・福井をまとめて「北陸」）の6地区。'],
    ['クラス区分', 'A／B／Cの3クラス。ランキングはクラスをまたいだ総合で、クラスは絞り込みにのみ使用。クラス別ランキングの要否は要確認。'],
    ['前回比の基準', '最新の大会（結果入力済み）の前日時点の順位と比べる。'],
    ['休止選手', 'ランキングには表示しない（成績データは残る）。復帰すると再び表示。'],
    ['選手・大会の規模', '選手72名（うち休止2名）、過去約1年の大会11件（結果入力済み）、直近の結果未入力1件、今後の予定4件。大会日は「サンプルデータに戻す」を押した日を基準に作り直す。'],
    ['大会名・会場', '大会名は一般的な名称の仮置き。会場はすべて架空。実際の年間大会日程に差し替えが必要。'],
    ['集計の基準日', '今日（結果入力済みの大会がそれより後なら、その大会日）。'],
    ['男女・年齢区分', 'なし（総合のみ）。女子・シニア部門が必要か要確認。'],
    ['データの保存', 'この端末のブラウザ内（localStorage）。他の端末・他の人とは共有されない。']
  ];
  function viewAbout() {
    return {
      html: '<section class="page-head"><h1>デモについて</h1></section>' +
        '<section class="card"><h2>このデモの位置づけ</h2><ul class="bullets">' +
        '<li>サーバー・ログイン不要の試作版です。データはこの端末のブラウザ内にだけ保存されます。</li>' +
        '<li>選手名・クラブ名・会場名はすべて<b>架空</b>です。実在の人物・団体とは関係ありません。</li>' +
        '<li>右上の「管理モード」で、選手側／管理側を切り替えられます（本番ではログインで分ける想定）。</li></ul></section>' +
        '<section class="card"><h2>仮に決めていること（要確認）</h2><ol class="assume">' +
        ASSUMPTIONS.map(function (a) { return '<li><b>' + esc(a[0]) + '</b><span>' + esc(a[1]) + '</span></li>'; }).join('') +
        '</ol></section>' +
        '<section class="card"><h2>サンプルデータに戻す</h2>' +
        '<p class="small">入力した結果・選手・ポイント設定をすべて消して、最初の状態に戻します。何度でも試せます。</p>' +
        '<button type="button" class="btn btn-danger btn-block" id="reset">サンプルデータに戻す</button></section>',
      mount: function () {
        document.getElementById('reset').addEventListener('click', function () {
          if (!confirm('すべてのデータを初期状態に戻します。よろしいですか？')) return;
          resetSample();
          filters = { q: '', region: '', cls: '' };
          adminQ = '';
          toast('サンプルデータに戻しました');
          route();
        });
      }
    };
  }

  // ---------- 起動 ----------
  document.getElementById('mode-toggle').addEventListener('change', function (e) {
    location.hash = e.target.checked ? '#/admin/tournaments' : '#/ranking';
  });
  window.addEventListener('hashchange', route);
  route();
})();
