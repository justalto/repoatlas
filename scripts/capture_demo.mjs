import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const OUT_DIR = join(process.cwd(), 'docs/assets/screenshots');
mkdirSync(OUT_DIR, { recursive: true });

const URL = 'http://127.0.0.1:4173/';

async function main() {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const errors = [];
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();

  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });

  console.log('1. Opening Dashboard...');
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Open Architecture', { timeout: 15000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(OUT_DIR, '01-dashboard.png') });

  console.log('2. Architecture Explorer...');
  await page.getByRole('button', { name: 'Architecture Explorer' }).click();
  await page.waitForSelector('.react-flow__node', { timeout: 15000 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: join(OUT_DIR, '02-architecture.png') });

  console.log('3. Architecture Node Details Drawer...');
  const node = page.locator('.react-flow__node').filter({ hasText: 'workflowService.ts' }).first();
  if ((await node.count()) > 0) {
    await node.click();
    await page.waitForTimeout(600);
  }
  await page.screenshot({ path: join(OUT_DIR, '03-architecture-inspector.png') });

  console.log('4. Dependency Graph (cycles view)...');
  await page.getByRole('button', { name: 'Dependency Graph' }).click();
  await page.waitForSelector('.react-flow__node', { timeout: 15000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(OUT_DIR, '04-dependencies.png') });

  console.log('5. File Explorer...');
  await page.getByRole('button', { name: 'File Explorer' }).click();
  await page.waitForSelector('text=View in Graph', { timeout: 10000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(OUT_DIR, '05-file-explorer.png') });

  console.log('6. API Explorer...');
  await page.getByRole('button', { name: 'API Explorer' }).click();
  await page.waitForSelector('text="/api/v1/workflows"', { timeout: 10000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(OUT_DIR, '06-api-explorer.png') });

  console.log('7. API Explorer visual map...');
  await page.getByRole('button', { name: 'Visual API Map' }).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(OUT_DIR, '07-api-map.png') });

  console.log('8. Code Insights...');
  await page.getByRole('button', { name: 'Code Insights' }).click();
  await page.waitForSelector('text=Largest Files', { timeout: 10000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(OUT_DIR, '08-insights.png') });

  console.log('9. Export Center (SVG + Mermaid)...');
  await page.getByRole('button', { name: 'Export Center' }).click();
  await page.waitForSelector('text=Live Preview', { timeout: 10000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(OUT_DIR, '09-export-center.png') });

  console.log('10. Saved Projects...');
  await page.getByRole('button', { name: 'Saved Projects' }).click();
  await page.waitForSelector('text=Privacy guarantee', { timeout: 10000 });
  await page.waitForTimeout(400);

  console.log('11. Settings...');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.waitForSelector('text=Explicit Data Consent', { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(400);

  console.log('12. Global Search modal...');
  await page.locator('#global-search-trigger').click();
  await page.waitForSelector('input[placeholder*="Search files"]', { timeout: 5000 });
  await page.keyboard.type('workflow');
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(OUT_DIR, '10-global-search.png') });
  await page.keyboard.press('Escape');

  console.log('13. Light mode toggle check...');
  await page.getByRole('button', { name: 'Dashboard' }).click();
  await page.getByRole('button', { name: 'Toggle color theme' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(OUT_DIR, '11-dashboard-light.png') });

  console.log('14. Mobile responsive check...');
  await page.getByRole('button', { name: 'Toggle color theme' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(OUT_DIR, '12-mobile-dashboard.png') });

  console.log('DONE. Console/Page errors:', errors.length);
  for (const e of errors) console.error('  -', e);

  await browser.close();
  if (errors.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
