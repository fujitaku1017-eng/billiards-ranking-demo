/* サンプルデータ生成（すべて架空） */
(function () {
  'use strict';

  var REGIONS = ['愛知', '岐阜', '三重', '静岡', '長野', '北陸'];
  var CLASSES = ['A', 'B', 'C'];

  // 大会グレード（仮設定）
  var GRADES = [
    { key: 'S', label: 'S', desc: '中日本選手権（協会最上位大会）' },
    { key: 'A', label: 'A', desc: 'オープン大会・中日本全域' },
    { key: 'B', label: 'B', desc: '県・地区大会' },
    { key: 'C', label: 'C', desc: '月例戦・クラブ対抗など' }
  ];

  // 最終順位の区分。place は保存値（同順位の代表値）
  var BANDS = [
    { place: 1, label: '優勝' },
    { place: 2, label: '準優勝' },
    { place: 3, label: 'ベスト4' },
    { place: 5, label: 'ベスト8' },
    { place: 9, label: 'ベスト16' },
    { place: 17, label: 'ベスト32' },
    { place: 33, label: '予選敗退（参加）' }
  ];

  function defaultRules() {
    return {
      months: 12, // 集計期間（直近◯か月）
      bestN: 6, // 上位◯大会の合計
      points: {
        S: [300, 210, 150, 100, 60, 30, 10],
        A: [200, 140, 100, 65, 40, 20, 8],
        B: [120, 85, 60, 40, 25, 12, 5],
        C: [60, 40, 30, 20, 12, 6, 3]
      }
    };
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  // 今日から months か月後（負なら前）の、その月の day 日に近い週末
  function relDate(today, months, day) {
    var d = new Date(today.getFullYear(), today.getMonth() + months, day);
    while (d.getDay() !== 0 && d.getDay() !== 6) d.setDate(d.getDate() + 1);
    return fmt(d);
  }

  var SURNAMES = [
    ['加藤', 'かとう'], ['伊藤', 'いとう'], ['鈴木', 'すずき'], ['山田', 'やまだ'], ['水野', 'みずの'],
    ['杉浦', 'すぎうら'], ['近藤', 'こんどう'], ['服部', 'はっとり'], ['大島', 'おおしま'], ['早川', 'はやかわ'],
    ['丹羽', 'にわ'], ['浅井', 'あさい'], ['堀', 'ほり'], ['柴田', 'しばた'], ['野々村', 'ののむら'],
    ['小池', 'こいけ'], ['桑原', 'くわばら'], ['奥村', 'おくむら'], ['市川', 'いちかわ'], ['宮坂', 'みやさか'],
    ['滝沢', 'たきざわ'], ['望月', 'もちづき'], ['杉山', 'すぎやま'], ['土屋', 'つちや'], ['河合', 'かわい'],
    ['日比野', 'ひびの'], ['古田', 'ふるた'], ['安藤', 'あんどう'], ['熊谷', 'くまがい'], ['片桐', 'かたぎり'],
    ['竹内', 'たけうち'], ['北村', 'きたむら'], ['松井', 'まつい'], ['西尾', 'にしお'], ['梶田', 'かじた'],
    ['吉川', 'よしかわ'], ['中西', 'なかにし'], ['大橋', 'おおはし'], ['三輪', 'みわ'], ['寺田', 'てらだ']
  ];
  var MALE = [
    ['翔太', 'しょうた'], ['大輔', 'だいすけ'], ['健一', 'けんいち'], ['拓海', 'たくみ'], ['悠斗', 'ゆうと'],
    ['誠', 'まこと'], ['和也', 'かずや'], ['隆之', 'たかゆき'], ['直樹', 'なおき'], ['陽介', 'ようすけ'],
    ['修', 'おさむ'], ['浩二', 'こうじ'], ['亮', 'りょう'], ['智也', 'ともや'], ['蓮', 'れん'],
    ['康介', 'こうすけ'], ['俊', 'しゅん'], ['雅人', 'まさと'], ['勝', 'まさる'], ['剛', 'つよし'],
    ['悠真', 'ゆうま'], ['大和', 'やまと'], ['光', 'ひかる'], ['純一', 'じゅんいち'], ['達也', 'たつや']
  ];
  var FEMALE = [
    ['美咲', 'みさき'], ['彩', 'あや'], ['由紀', 'ゆき'], ['真央', 'まお'], ['葵', 'あおい'],
    ['千尋', 'ちひろ'], ['恵', 'めぐみ'], ['優花', 'ゆうか'], ['舞', 'まい'], ['奈々', 'なな']
  ];

  // 架空のクラブ名（地区ごと）
  var CLUBS = {
    '愛知': ['名港キュークラブ', '栄ナインボール会', '尾張ポケット倶楽部', '三河ブレイクス'],
    '岐阜': ['長良川キュークラブ', '岐阜ポケット倶楽部'],
    '三重': ['伊勢湾ビリヤード会', '鈴鹿キューズ'],
    '静岡': ['駿河キューズ', '浜名湖ビリヤード会', '富士見ポケットクラブ'],
    '長野': ['信州ナインボール会', '安曇野キュークラブ'],
    '北陸': ['加賀ブレイク会', '越中ポケット倶楽部']
  };
  var REGION_WEIGHT = { '愛知': 26, '岐阜': 10, '三重': 9, '静岡': 12, '長野': 8, '北陸': 7 };

  // 架空の会場
  var VENUES = {
    '愛知': ['ビリヤードホール・ミナト（名古屋市・架空）', 'キューラウンジ栄（名古屋市・架空）'],
    '岐阜': ['長良ビリヤードセンター（岐阜市・架空）'],
    '三重': ['ベイサイドキュー（四日市市・架空）'],
    '静岡': ['駿府ポケットホール（静岡市・架空）'],
    '長野': ['アルプスキュー（松本市・架空）'],
    '北陸': ['兼六ビリヤードルーム（金沢市・架空）']
  };

  var PAST = [
    { m: -11, d: 14, grade: 'B', region: '愛知', name: '愛知県地区大会 新春' },
    { m: -10, d: 8, grade: 'A', region: '中日本', name: '東海ナインボールオープン' },
    { m: -9, d: 12, grade: 'B', region: '静岡', name: '静岡県地区大会' },
    { m: -8, d: 3, grade: 'C', region: '愛知', name: 'クラス別月例戦（名古屋）' },
    { m: -7, d: 20, grade: 'B', region: '岐阜', name: '岐阜県地区大会' },
    { m: -6, d: 14, grade: 'S', region: '中日本', name: '中日本ナインボール選手権' },
    { m: -5, d: 9, grade: 'B', region: '長野', name: '信州地区大会' },
    { m: -4, d: 18, grade: 'C', region: '愛知', name: 'クラブ対抗戦 夏' },
    { m: -3, d: 5, grade: 'B', region: '三重', name: '三重県地区大会' },
    { m: -2, d: 15, grade: 'B', region: '北陸', name: '北陸地区大会' },
    { m: -1, d: 10, grade: 'A', region: '中日本', name: '中日本テンボールオープン' }
  ];
  // 直近に終わったが結果がまだ入っていない大会（結果入力の体験用）
  var JUST_FINISHED = { days: -4, grade: 'B', region: '愛知', name: '愛知県地区大会 冬' };
  var FUTURE = [
    { m: 1, d: 10, grade: 'B', region: '愛知', name: '愛知県地区大会 新春' },
    { m: 1, d: 24, grade: 'C', region: '静岡', name: 'クラス別月例戦（静岡）' },
    { m: 2, d: 14, grade: 'A', region: '中日本', name: '東海ナインボールオープン' },
    { m: 3, d: 20, grade: 'B', region: '岐阜', name: '岐阜県地区大会 春' }
  ];

  // 今日から days 日前の直近の週末
  function recentWeekend(today, days) {
    var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
    while (d.getDay() !== 0 && d.getDay() !== 6) d.setDate(d.getDate() - 1);
    return fmt(d);
  }

  function pick(rand, arr) { return arr[Math.floor(rand() * arr.length)]; }

  function placeForIndex(i) {
    if (i === 0) return 1;
    if (i === 1) return 2;
    if (i < 4) return 3;
    if (i < 8) return 5;
    if (i < 16) return 9;
    if (i < 32) return 17;
    return 33;
  }

  function createSampleData(today) {
    today = today || new Date();
    var rand = mulberry32(20261217);

    // 選手
    var players = [];
    var used = {};
    var regionPool = [];
    REGIONS.forEach(function (r) { for (var i = 0; i < REGION_WEIGHT[r]; i++) regionPool.push(r); });
    var N = 72;
    for (var i = 0; i < N; i++) {
      var sur, given, female, key;
      do {
        sur = pick(rand, SURNAMES);
        female = rand() < 0.16;
        given = pick(rand, female ? FEMALE : MALE);
        key = sur[0] + given[0];
      } while (used[key]);
      used[key] = true;
      var region = regionPool[i % regionPool.length];
      var skill = rand();
      players.push({
        id: 'p' + (i + 1),
        name: sur[0] + ' ' + given[0],
        kana: sur[1] + ' ' + given[1],
        region: region,
        club: pick(rand, CLUBS[region]),
        cls: skill > 0.78 ? 'A' : skill > 0.42 ? 'B' : 'C',
        since: 2008 + Math.floor(rand() * 18),
        active: true,
        _skill: skill
      });
    }
    // 2名を休止にしておく
    players[13].active = false;
    players[47].active = false;

    // 大会
    var tournaments = [];
    var results = {};
    var tid = 1;
      PAST.concat([JUST_FINISHED], FUTURE).forEach(function (def) {
      var venueRegion = def.region === '中日本' ? '愛知' : def.region;
      var t = {
        id: 't' + tid++,
        name: def.name,
        date: def.days ? recentWeekend(today, def.days) : relDate(today, def.m, def.d),
        venue: VENUES[venueRegion][def.grade === 'S' ? 0 : Math.floor(rand() * VENUES[venueRegion].length)],
        region: def.region,
        grade: def.grade
      };
      tournaments.push(t);
      if (!(def.m < 0)) return;

      // 出場者の抽選
      var size = def.grade === 'S' ? 56 : def.grade === 'A' ? 30 + Math.floor(rand() * 14) : def.grade === 'B' ? 16 + Math.floor(rand() * 10) : 12 + Math.floor(rand() * 8);
      var pool = players.filter(function (p) { return p.active || rand() < 0.5; }).map(function (p) {
        var w = rand();
        if (def.region !== '中日本') w += p.region === def.region ? 1.2 : -0.2;
        if (def.grade === 'S' || def.grade === 'A') w += p._skill * 0.8;
        return { p: p, w: w };
      });
      pool.sort(function (a, b) { return b.w - a.w; });
      var entrants = pool.slice(0, Math.min(size, pool.length)).map(function (x) { return x.p; });
      // 成績 = 実力 + 運
      var perf = entrants.map(function (p) { return { p: p, v: p._skill * 1.6 + rand() }; });
      perf.sort(function (a, b) { return b.v - a.v; });
      results[t.id] = perf.map(function (x, i) { return { playerId: x.p.id, place: placeForIndex(i) }; });
    });

    players.forEach(function (p) { delete p._skill; });

    return {
      version: 1,
      createdAt: fmt(today),
      players: players,
      tournaments: tournaments,
      results: results,
      rules: defaultRules()
    };
  }

  window.BRA = window.BRA || {};
  window.BRA.REGIONS = REGIONS;
  window.BRA.CLASSES = CLASSES;
  window.BRA.GRADES = GRADES;
  window.BRA.BANDS = BANDS;
  window.BRA.defaultRules = defaultRules;
  window.BRA.createSampleData = createSampleData;
  window.BRA.fmtDate = fmt;
})();
