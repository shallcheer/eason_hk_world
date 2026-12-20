// Optional browser smoke test. Run against the Vite dev server with Playwright on NODE_PATH.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function verify(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(process.argv[2] || 'http://127.0.0.1:5173');
  await page.waitForSelector('canvas');
  await page.evaluate(async () => {
    // Use the module URLs loaded by the page, including Vite's hot-reload timestamps.
    const load = path => import(performance.getEntriesByType('resource').find(r => r.name.includes(path)).name);
    window.game = (await load('/src/store/gameStore.ts')).useGameStore;
    window.spots = (await load('/src/scene/centralWorld.ts')).CENTRAL_CURATED_SPOTS;
    game.setState({screen:'playing', cameraMode:'first', hourOfDay:13, liveTimeSync:false});
  });
  await page.waitForTimeout(1300);
  const position = () => page.evaluate(() => game.getState().playerPosition);
  const jump = async (x,z,yaw) => {
    await page.evaluate(([x,z,yaw]) => game.getState().teleportInDistrict([x,0,z],yaw), [x,z,yaw]);
    await page.waitForTimeout(450);
  };
  const advance = async (x,z) => {
    await page.keyboard.down('w');
    try {
      await page.waitForFunction(([x,z]) => {
        const [px,,pz] = game.getState().playerPosition;
        return Math.hypot(px-x,pz-z) < 1.1 && (z !== -517 || pz < -516);
      }, [x,z], {timeout:24000});
    } finally {
      await page.keyboard.up('w');
    }
    console.log('Reached', await position());
  };
  await page.keyboard.press('h');
  await page.keyboard.down('Shift');
  await jump(83,-405,0);
  await advance(83,-435);
  assert.equal((await position())[1],6);
  await advance(83,-517);
  assert.equal((await position())[1],0);
  await jump(79,-455,-Math.PI/2);
  await advance(88,-455);
  assert.equal((await position())[1],0);
  await jump(-350,100,2.218);
  const startY = (await position())[1];
  await advance(-375,119);
  assert.ok((await position())[1] > startY+3);
  await page.keyboard.up('Shift');
  await page.keyboard.press('h');

  // A click used to insert a selection card, moving the second click to another destination.
  const points = await page.evaluate(() => spots.map(s => ({...s,...s.alternate})));
  for (const spot of points) {
    await page.keyboard.press('m');
    await page.getByText('另一角度',{exact:true}).click();
    await page.getByText(spot.name['zh-HK'],{exact:true}).last().dblclick();
    await page.waitForTimeout(420);
    const [x,,z] = await position();
    assert.ok(Math.hypot(x-spot.x,z-spot.z)<0.5, spot.id);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS', points.length, 'map destinations, bridge, underpass and slope');
}

(async () => {
  const browser = await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try {
    await verify(await browser.newPage({viewport:{width:1280,height:800}}));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode=1; });
