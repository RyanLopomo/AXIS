import { test, expect } from '@playwright/test';
for(const width of [320,375,390,768,1024,1366,1920,2560])test(`public routes, login and recovery fit ${width}px`,async({page,browser},testInfo)=>{
  testInfo.annotations.push({type:'runtime',description:browser.version()+'; Windows host; viewport emulation'});
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
    await page.setViewportSize({width,height:900});
    for(const path of ['/admin','/recuperar','/produtos/produto-sintetico','/astock','/axisclipes','/termos','/privacidade']){
      await page.goto(path);await expect(page.getByRole('heading',{level:1}).first()).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth),`${path} ${width}`).toBeLessThanOrEqual(width);
    }
  await page.goto('/admin');await page.getByLabel('E-mail',{exact:true}).focus();await page.keyboard.press('Tab');await expect(page.getByLabel('Senha',{exact:true})).toBeFocused();
  expect(errors).toEqual([]);
});
