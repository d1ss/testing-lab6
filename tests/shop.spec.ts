import {test as base,expect,Page} from '@playwright/test';
const username=process.env.STUDENT_NAME || '',group=process.env.STUDENT_GROUP || '',address='Москва, Авиамоторная, 8';
const prefix='/api/v1', code='STUDENT10';
type Api=(path:string,data?:object,method?:string)=>Promise<any>;
const test=base.extend<{api:Api,bag:any}>({
 api:async({request,page},use,info)=>{
  if(!username || !group) throw Error("Set STUDENT_NAME and STUDENT_GROUP");
  const session=await (await request.post(prefix+'/auth/login',{data:{username,group}})).json();
  const api:Api=async(path,data,method=data?'POST':'GET')=>{
   const r=await request.fetch(prefix+path,{method,data,headers:{Authorization:'Bearer '+session.access_token}});
   expect(r.ok(),path+' '+r.status()).toBeTruthy();
   if(r.status()!==204)return r.json();
  };
  await api('/workspace/reset',{confirm:true});
  const old=await api('/cart');
  async function clear(){
   const cart=await api('/cart');
   if(cart.promo_code)await api('/cart/promo',undefined,'DELETE');
   for(const i of cart.items)await api('/cart/items/'+i.product_id,undefined,'DELETE');
  }
  try{
   await clear();
   expect((await api('/cart')).items).toEqual([]);
   await use(api);
  }finally{
   if(info.status!=='passed'&&!page.isClosed())await info.attach('До восстановления',{body:await page.screenshot({fullPage:true}),contentType:'image/png'});
   await clear();
   for(const {product_id,quantity} of old.items)await api('/cart/items',{product_id,quantity});
   if(old.promo_code)await api('/cart/promo',{code:old.promo_code});
   expect(await api('/cart')).toEqual(old);
   await api('/auth/logout',{});
  }
 },
 bag:async({api},use)=>{
  const b=(await api('/products')).find((x:any)=>x.name==='Рюкзак');
  expect(b.price).toBe(200000);expect(b.stock).toBeGreaterThan(0);await use(b);
 }
});
async function login(p:Page){
 await p.goto('/');await p.getByLabel('ФИО').fill(username);await p.getByLabel('Группа').fill(group);
 await p.getByRole('button',{name:'Войти в магазин'}).click();
 await expect(p.getByRole('link',{name:username+' '+group})).toBeVisible();
}
async function logout(p:Page){
 await p.getByRole('button',{name:'Выйти'}).click();
 await expect(p.getByLabel('ФИО')).toBeVisible();await expect(p.getByLabel('Группа')).toBeVisible();
}
async function add(p:Page){
 await p.getByRole('button',{name:'В корзину: Рюкзак'}).click();
 await expect(p.getByRole('status').filter({hasText:'добавлено'})).toBeVisible();
 await p.getByRole('link',{name:'Корзина'}).click();
}
async function totals(p:Page,promo:boolean){
 await expect(p.locator('.totals dd')).toHaveCount(4);
 await expect(p.locator('.totals dd')).toHaveText(['2 000,00 ₽',promo?'−200,00 ₽':'−0,00 ₽','300,00 ₽',promo?'2 100,00 ₽':'2 300,00 ₽']);
}
async function cart(p:Page,b:any,promo=false){
 await expect(p.locator('.cart-item')).toHaveCount(1);
 const row=p.getByTestId('cart-item-'+b.id);
 await expect(row.getByRole('link')).toHaveText('Рюкзак');
 await expect(row.getByRole('spinbutton')).toHaveValue('1');
 await expect(row.locator('.muted')).toHaveText('2 000,00 ₽ / шт.');
 await expect(row.locator('strong')).toHaveText('2 000,00 ₽');
 await totals(p,promo);
}
async function apply(p:Page){
 await p.getByPlaceholder('Введите промокод').fill(code);
 const response=p.waitForResponse(r=>r.url().endsWith('/cart/promo')&&r.request().method()==='POST');
 await p.getByRole('button',{name:'Применить'}).click();
 await response;
 await expect.soft(p.locator('.applied-promo span')).toHaveText(code);
}
async function fields(p:Page,value=address){
 await p.getByLabel('Имя получателя').fill(username);await p.getByLabel('Адрес доставки').fill(value);
}
async function verify(p:Page,id:string){
 await expect(p).toHaveURL('/orders/'+id);
 const row=p.locator('.order-item');await expect(row).toHaveCount(1);
 await expect(row.locator('strong')).toHaveText(['Рюкзак','2 000,00 ₽']);
 await expect(row.locator('p')).toHaveText('1 шт. × 2 000,00 ₽');
 await expect(p.getByText(address,{exact:true})).toBeVisible();
 await expect(p.locator('main').getByText(username,{exact:true})).toBeVisible();
 await totals(p,true);
}
test('T01 Вход показывает ФИО и группу, выход возвращает форму',async({page,api})=>{
 await login(page);
 await test.step('Заголовок каталога',async()=>{
  await expect(page.getByRole('heading',{level:2})).toHaveText('Учебная ошибка');
 });
 await logout(page);
});
test('T02 Рюкзак в аксессуарах сохраняет цену и остаток',async({page,api,bag})=>{
 const all=await api('/products'),cat=(await api('/categories')).find((x:any)=>x.name==='Аксессуары');
 const ids=(list:any[])=>list.map(x=>'/products/'+x.id).sort();
 const accessories=all.filter((x:any)=>x.category_id===cat.id);
 const links=page.locator('article h3 a');
 const check=async(list:any[])=>expect.poll(async()=> (await links.evaluateAll(a=>a.map(x=>x.getAttribute('href')))).sort()).toEqual(ids(list));
 await login(page);await check(all);
 await page.getByLabel('Категория').selectOption({label:'Аксессуары'});await check(accessories);
 await page.getByLabel('Поиск по названию').fill('рюкзак');await page.getByRole('button',{name:'Найти'}).click();
 await expect(page.locator('article, .empty').first()).toBeVisible();
 await expect(page.locator('article h3 a, .empty h2')).toHaveCount(1);expect.soft(await links.count()).toBe(1);
 await page.getByLabel('Поиск по названию').fill('Рюкзак');await page.getByRole('button',{name:'Найти'}).click();
 await check(accessories.filter((x:any)=>x.name.toLowerCase().includes('рюкзак')));
 const card=page.getByRole('article').filter({has:page.getByRole('link',{name:'Рюкзак'})});
 await expect(card.locator('strong')).toHaveText('2 000,00 ₽');await expect(card.locator('.stock')).toHaveText('В наличии: '+bag.stock);
 await card.getByRole('link').click();await expect(page).toHaveURL('/products/'+bag.id);
 await expect(page.locator('.detail-price')).toHaveText('2 000,00 ₽');await expect(page.locator('.detail .stock')).toHaveText('В наличии: '+bag.stock);
});
test('T03 Промокод снижает итог с 2300 до 2100 рублей и сохраняется',async({page,bag})=>{
 await login(page);await add(page);await cart(page,bag);
 for(const phase of ['До ввода кода','После ввода кода']){
  await test.step(phase,async()=>{
   if(phase.startsWith('После'))await apply(page);
   const amounts=await page.locator('.totals dd').allInnerTexts();
   console.log(phase, 'товары / скидка / доставка / итог', amounts.join(' | '));
  });
 }
 expect.soft((await page.getByTestId('discount').innerText()).replace(/\s/g,' ')).toBe('−200,00 ₽');
 await page.reload();await cart(page,bag,true);
});
test('T04 Адрес из пробелов отклонён без потери корзины и создания заказа',async({page,bag,api})=>{
 const orders=await api('/orders');await login(page);await add(page);await cart(page,bag);
 const before=await api('/cart');await fields(page,'   ');
 page.on('response',r=>{if(r.url().endsWith('/orders'))console.log('orders',r.status())});
 await page.getByRole('button',{name:'Оформить заказ'}).click();
 await expect.soft(page.getByRole('alert')).toBeVisible();
 console.log(await page.getByRole('alert').allTextContents());
 expect(await api('/orders')).toEqual(orders);expect.soft(await api('/cart')).toEqual(before);
 await page.reload();await cart(page,bag);
});
test('T05 Покупка рюкзака с кодом очищает корзину и сохраняет расчёт',async({page,bag,api})=>{
 const history=await api('/orders');await login(page);await add(page);await cart(page,bag);await apply(page);await fields(page);
 const created=page.waitForResponse(r=>r.url().endsWith('/orders')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Оформить заказ'}).click();
 const order=await (await created).json();
 expect(history.some((x:any)=>x.created_at===order.created_at)).toBeFalsy();
 expect(order.address).toBe(address);expect(await api('/orders/'+order.id)).toEqual(order);
 expect.soft(history.map((x:any)=>x.id),'Уникальный номер покупки').not.toContain(order.id);
 await expect(page).toHaveURL('/orders/'+order.id);
 await page.getByRole('link',{name:'Корзина'}).click();await expect(page.getByText('В корзине пока пусто')).toBeVisible();
 await page.getByRole('link',{name:'Мои заказы'}).click();await page.locator('a[href="/orders/'+order.id+'"]').click();await verify(page,order.id);
});
test('T06 Ссылка нового заказа после повторного входа сохраняет скидку и итог',async({page,api,bag})=>{
 const history=await api('/orders');await api('/cart/items',{product_id:bag.id,quantity:1});await api('/cart/promo',{code});
 const order=await api('/orders',{recipient:username,address});
 expect(history.some((x:any)=>x.created_at===order.created_at)).toBeFalsy();
 expect(order.address).toBe(address);expect(await api('/orders/'+order.id)).toEqual(order);
 expect.soft(history.map((x:any)=>x.id),'Уникальный номер покупки').not.toContain(order.id);
 await login(page);await page.goto('/orders/'+order.id);await expect(page.locator('.order-item')).toBeVisible();
 const url=page.url(),before=await page.locator('.totals').innerText();await logout(page);await login(page);await page.goto(url);
 expect(await api('/orders/'+order.id)).toEqual(order);await expect(page.locator('.totals')).toHaveText(before,{useInnerText:true});await verify(page,order.id);
});


