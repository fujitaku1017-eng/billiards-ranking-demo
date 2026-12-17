/* ランキング計算 */
(function () {
  'use strict';
  var BRA = window.BRA;

  function bandIndex(place) {
    for (var i = 0; i < BRA.BANDS.length; i++) {
      if (place <= BRA.BANDS[i].place) return i;
    }
    return BRA.BANDS.length - 1;
  }

  function bandLabel(place) { return BRA.BANDS[bandIndex(place)].label; }

  function pointsFor(rules, grade, place) {
    var row = rules.points[grade];
    return row ? Number(row[bandIndex(place)]) || 0 : 0;
  }

  // 'YYYY-MM-DD' から months か月前の日付
  function minusMonths(dateStr, months) {
    var p = dateStr.split('-').map(Number);
    return BRA.fmtDate(new Date(p[0], p[1] - 1 - months, p[2]));
  }
  function dayBefore(dateStr) {
    var p = dateStr.split('-').map(Number);
    return BRA.fmtDate(new Date(p[0], p[1] - 1, p[2] - 1));
  }
  function todayStr() { return BRA.fmtDate(new Date()); }

  function completedTournaments(state) {
    return state.tournaments
      .filter(function (t) { return state.results[t.id] && state.results[t.id].length; })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }

  // 集計の基準日：今日か、最後に結果が入った大会日の遅い方
  function currentAsOf(state) {
    var done = completedTournaments(state);
    var last = done.length ? done[done.length - 1].date : '';
    var today = todayStr();
    return last > today ? last : today;
  }

  // 前回ランキングの基準日：最新の結果入力大会の前日
  function previousAsOf(state) {
    var done = completedTournaments(state);
    if (!done.length) return null;
    return dayBefore(done[done.length - 1].date);
  }

  // ある選手の大会成績（新しい順）。counted は asOf 時点のベストN採用か
  function playerRecords(state, playerId, asOf) {
    var rules = state.rules;
    var start = minusMonths(asOf, rules.months);
    var recs = [];
    completedTournaments(state).forEach(function (t) {
      var r = state.results[t.id].filter(function (x) { return x.playerId === playerId; })[0];
      if (!r) return;
      var inWindow = t.date > start && t.date <= asOf;
      recs.push({ t: t, place: r.place, pts: pointsFor(rules, t.grade, r.place), inWindow: inWindow, counted: false });
    });
    var win = recs.filter(function (r) { return r.inWindow; })
      .sort(function (a, b) { return b.pts - a.pts || (a.t.date < b.t.date ? 1 : -1); });
    win.slice(0, rules.bestN).forEach(function (r) { r.counted = true; });
    return recs.reverse();
  }

  function playerTotal(state, playerId, asOf) {
    var recs = playerRecords(state, playerId, asOf);
    var total = 0, events = 0;
    recs.forEach(function (r) {
      if (r.inWindow) events++;
      if (r.counted) total += r.pts;
    });
    return { total: total, events: events };
  }

  // asOf 時点のランキング（登録中の選手のみ。ポイント0は対象外）
  function rankingAt(state, asOf) {
    var rows = state.players.filter(function (p) { return p.active; }).map(function (p) {
      var s = playerTotal(state, p.id, asOf);
      return { player: p, points: s.total, events: s.events };
    }).filter(function (r) { return r.points > 0; });
    rows.sort(function (a, b) {
      return b.points - a.points || a.player.kana.localeCompare(b.player.kana, 'ja');
    });
    var rank = 0;
    rows.forEach(function (r, i) {
      if (i === 0 || r.points !== rows[i - 1].points) rank = i + 1;
      r.rank = rank;
    });
    return rows;
  }

  // 現在のランキング + 前回比
  function currentRanking(state) {
    var now = rankingAt(state, currentAsOf(state));
    var prevAsOf = previousAsOf(state);
    var prevMap = {};
    if (prevAsOf) rankingAt(state, prevAsOf).forEach(function (r) { prevMap[r.player.id] = r.rank; });
    now.forEach(function (r) {
      r.prevRank = prevMap[r.player.id] || null;
      r.change = r.prevRank ? r.prevRank - r.rank : null;
    });
    return now;
  }

  // 選手のポイント推移（結果のある各大会日時点のランキングポイント）
  function playerHistory(state, playerId) {
    var asOf = currentAsOf(state);
    var start = minusMonths(asOf, state.rules.months);
    return completedTournaments(state)
      .filter(function (t) { return t.date > start && t.date <= asOf; })
      .map(function (t) {
        var played = state.results[t.id].some(function (x) { return x.playerId === playerId; });
        return { t: t, points: playerTotal(state, playerId, t.date).total, played: played };
      });
  }

  BRA.rank = {
    bandIndex: bandIndex,
    bandLabel: bandLabel,
    pointsFor: pointsFor,
    minusMonths: minusMonths,
    todayStr: todayStr,
    completedTournaments: completedTournaments,
    currentAsOf: currentAsOf,
    previousAsOf: previousAsOf,
    playerRecords: playerRecords,
    rankingAt: rankingAt,
    currentRanking: currentRanking,
    playerHistory: playerHistory
  };
})();
