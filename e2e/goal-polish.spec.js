import {test,expect} from '@playwright/test';
import {serveCatalog} from './catalog-fixtures.js';
test('compact catalogue and empty library use one actionable surface',async({page})=>{
 await serveCatalog(page);await page.setViewportSize({width:1280,height:720});await page.goto('http://127.0.0.1:5173');
 await expect(page.locator('#catalog-grid .catalog-card')).toHaveCount(8);
 await expect.poll(()=>page.locator('#catalog-grid .catalog-card').first().evaluate(e=>e.getBoundingClientRect().top)).toBeLessThan(260);
 await page.getByRole('button',{name:'Библиотека',exact:true}).click();
 await expect(page.locator('#hero')).toBeHidden();await expect(page.locator('.shelf-toolbar')).toBeHidden();
 await expect(page.getByRole('heading',{name:'Библиотека пуста'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Открыть каталог',exact:true})).toHaveCount(1);
 await page.getByRole('button',{name:'Открыть каталог',exact:true}).click();await expect(page.locator('#catalog-view')).toBeVisible();
});
test('filter animation cancels cleanly and respects reduced motion',async({page})=>{
 await serveCatalog(page);await page.goto('http://127.0.0.1:5173');
 const toggle=page.locator('#catalog-filter-toggle'),panel=page.locator('#catalog-filters');
 await toggle.click();await expect(toggle).toHaveAttribute('aria-expanded','true');
 expect(await panel.evaluate(e=>e.getAnimations().some(a=>a.effect.getTiming().duration>=250))).toBe(true);
 await toggle.click();await toggle.click();await expect(panel).toBeVisible();await expect(toggle).toHaveAttribute('aria-expanded','true');
 await toggle.click();await expect(panel).toBeHidden();
 await page.emulateMedia({reducedMotion:'reduce'});await toggle.click();await expect(panel).toBeVisible();
 expect(await panel.evaluate(e=>e.getAnimations().length)).toBe(0);
 await toggle.click();await expect(panel).toBeHidden();
});
