// スマホ幅で動作確認しつつ docs/screenshots/ にスクショを保存する。
// 使い方: playwright-core を入れた場所を NODE_PATH に指定して実行
//   NODE_PATH=/tmp/pwtool/node_modules node tools/screenshots.cjs
const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const url = 'file://' + path.join(root, 'index.html');
const out = path.join(root, 'docs', 'screenshots');
fs.mkdirSync(out, { recursive: true });

function assert(cond, msg) {
  if (!cond) throw new Error('確認失敗: ' + msg);
  console.log('OK  ' + msg);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({
    viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ja-JP'
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', (d) => d.accept());
  const shot = async (name) => { await page.evaluate(() => document.getElementById('toast').classList.remove('show')); await page.waitForTimeout(400); await page.screenshot({ path: path.join(out, name) }); console.log('    → ' + name); };

  await page.goto(url + '#/ranking');
  await page.evaluate(() => localStorage.clear());
  await page.goto(url + '#/ranking');
  await page.reload();

  // --- 選手側 ---
  const rows = await page.locator('.rank-row').count();
  assert(rows > 50, 'ランキングに ' + rows + ' 名表示');
  await shot('01-ranking.png');

  await page.fill('#f-q', '');
  await page.selectOption('#f-region', '愛知');
  await page.click('#f-cls [data-cls="A"]');
  const filtered = await page.locator('.rank-row').count();
  assert(filtered > 0 && filtered < rows, '地区・クラスで絞り込み（' + filtered + '名）');
  await shot('02-ranking-filter.png');
  await page.selectOption('#f-region', '');
  await page.click('#f-cls [data-cls=""]');

  await page.locator('.rank-row').first().click();
  await page.waitForSelector('.chart');
  assert(await page.locator('.result-list li').count() > 0, '選手ページに大会成績とグラフ');
  await shot('03-player.png');

  await page.click('.tabbar a[href="#/tournaments"]');
  await page.waitForSelector('.t-list');
  assert(await page.locator('.st-up').count() >= 3, '大会一覧に今後の予定');
  await shot('04-tournaments.png');
  await page.locator('.t-card:has(.st-done)').first().click();
  await page.waitForSelector('.standings');
  assert(await page.locator('.standings tbody tr').count() > 5, '大会ページに順位表');
  await shot('05-tournament-standings.png');

  // --- 管理側：結果入力 → 自動再計算 ---
  // 現在 20 位前後の選手を対象にする
  await page.goto(url + '#/ranking');
  const target = page.locator('.rank-row').nth(19);
  const tName = (await target.locator('.name').textContent()).trim();
  const tRank0 = Number(await target.locator('.rank').textContent());
  const tPts0 = Number((await target.locator('.pts b').textContent()).replace(/[^0-9]/g, ''));
  console.log(`    対象: ${tName}（${tRank0}位 / ${tPts0}pt）`);

  await page.click('#mode-toggle + .track');
  await page.waitForSelector('.admin-list');
  assert(await page.evaluate(() => location.hash) === '#/admin/tournaments', '管理モードに切り替え');
  // 直近に終わって結果が未入力の大会（グレードB）に結果を入力
  const item = page.locator('.admin-item:has(.st-pend)').first();
  await item.locator('a:has-text("結果を入力")').click();
  await page.waitForSelector('#add-q');
  const addPlayer = async (name, label) => {
    await page.fill('#add-q', name.replace(' ', ''));
    await page.locator('#suggest button').first().click();
    if (label) {
      const li = page.locator('.entry-list li', { hasText: name });
      await li.locator('select').selectOption({ label });
    }
  };
  await addPlayer(tName, '優勝');
  const others = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('nakanihon-billiards-ranking-demo-v1'));
    return s.players.filter((p) => p.active).slice(0, 7).map((p) => p.name);
  });
  const labels = ['準優勝', 'ベスト4', 'ベスト4', 'ベスト8', 'ベスト8', 'ベスト8', 'ベスト8'];
  for (let i = 0; i < others.length; i++) {
    if (others[i] === tName) continue;
    await addPlayer(others[i], labels[i]);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.fill('#add-q', '加藤');
  await shot('06-admin-results-input.png');
  await page.fill('#add-q', '');
  await page.locator('#entries').scrollIntoViewIfNeeded();
  await shot('07-admin-results-entries.png');

  await page.click('#save-results');
  await page.waitForSelector('.modal');
  await shot('08-admin-recalc-summary.png');
  assert((await page.locator('.moves li').first().textContent()).includes(tName), '変動一覧の先頭に優勝した対象選手');
  await page.click('.modal a.btn-primary');
  await page.waitForSelector('.rank-row');
  await page.fill('#f-q', tName.replace(' ', ''));
  const after = page.locator('.rank-row').first();
  const tRank1 = Number(await after.locator('.rank').textContent());
  const tPts1 = Number((await after.locator('.pts b').textContent()).replace(/[^0-9]/g, ''));
  console.log(`    結果入力後: ${tName}（${tRank1}位 / ${tPts1}pt）`);
  assert(tPts1 > tPts0 && tRank1 < tRank0, '結果入力でランキングが自動更新（ポイント増・順位上昇）');
  assert((await after.locator('.chg-up').count()) === 1, '前回比が▲で表示');
  await page.fill('#f-q', '');
  await shot('09-ranking-after-result.png');

  // --- 管理側：ポイント設定 ---
  await page.goto(url + '#/admin/rules');
  await page.waitForSelector('.ptable');
  await page.fill('input[name="bestN"]', '3');
  await page.fill('input[data-g="A"][data-i="0"]', '400');
  await shot('10-admin-rules.png');
  await page.click('.sticky-save button');
  await page.waitForSelector('.modal');
  assert(await page.locator('.moves li').count() > 0, 'ポイント設定変更で再計算・変動あり');
  await page.click('.modal button[data-close]');
  await page.goto(url + '#/ranking');
  const sub = await page.locator('.page-head .small').textContent();
  assert(sub.includes('上位3大会'), 'ランキングの説明に新しい設定（上位3大会）が反映');

  // --- 管理側：選手登録・休止 ---
  await page.goto(url + '#/admin/player/new');
  await page.fill('input[name="name"]', '中部 太郎');
  await page.fill('input[name="kana"]', 'ちゅうぶ たろう');
  await page.click('form button[type="submit"]');
  await page.waitForSelector('#ap-q');
  await page.fill('#ap-q', '中部');
  assert(await page.locator('#ap-list li').count() === 1, '選手の新規登録');

  // --- デモについて・リセット ---
  await page.goto(url + '#/admin/about');
  await shot('11-admin-about.png');
  await page.click('#reset');
  await page.goto(url + '#/ranking');
  const sub2 = await page.locator('.page-head .small').textContent();
  assert(sub2.includes('上位6大会'), 'サンプルデータに戻すで初期設定に復帰');
  await page.fill('#f-q', tName.replace(' ', ''));
  const tRank2 = Number(await page.locator('.rank-row .rank').first().textContent());
  assert(tRank2 === tRank0, '対象選手の順位も初期状態に復帰');

  // --- PC 幅 ---
  const pc = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await pc.goto(url + '#/ranking');
  await pc.waitForSelector('.rank-row');
  await pc.screenshot({ path: path.join(out, '12-pc-ranking.png') });
  console.log('    → 12-pc-ranking.png');

  assert(errors.length === 0, 'コンソールエラーなし' + (errors.length ? ': ' + errors.join(' / ') : ''));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
