(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {categories,products,statuses,contacts} = window.CampData;
  const byId = new Map(products.map(p=>[p.id,p]));
  const byCat = new Map(categories.map(c=>[c.id,c]));
  const money = n => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
  const escape = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function restore(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
  function save(key,value) { try { localStorage.setItem(key,JSON.stringify(value)); } catch {} }
  const storedCart=restore('autocamp-cart',{}), storedFav=restore('autocamp-favorites',[]);
  const cart=Object.fromEntries(Object.entries(storedCart&&typeof storedCart==='object'?storedCart:{}).filter(([id,n])=>byId.has(id)&&Number.isInteger(n)&&n>0&&n<=99));
  const favorites=new Set(Array.isArray(storedFav)?storedFav.filter(id=>byId.has(id)):[]);
  let status='all', shown=12, toastTimer, leadDraft;

  const drawings={
    tent:'<path d="m32 89 55-61 105 52-89 36z" fill="#cb8b52"/><path d="m32 89 55-61 22 60-6 28z" fill="#f3bf83"/><path d="m52 89 32-41 17 51z" fill="#304941"/><path d="m25 95 78 30 96-38v-8l-96 36-78-29z" fill="#3c5049"/>',
    awning:'<path d="m27 54 98-23 83 52-122 17z" fill="#e4ab73"/><path d="m125 31-39 69 53-10z" fill="#c48452"/><path d="M27 54v60m59-14v34m122-51v37" stroke="#3c5049" stroke-width="5"/>',
    canopy:'<path d="m36 56 97-31 64 28-98 31z" fill="#a0b399"/><path d="m36 56 63 28v49l-63-28z" fill="#54716a"/><path d="m99 84 98-31v48l-98 32z" fill="#34544c"/><path d="m108 90 77-25v24l-77 25zm-62-19 43 19v24l-43-19z" fill="#b2c1ac"/>',
    bumper:'<path d="m24 81 98-26 77 23-98 39z" fill="#5c736a"/><path d="m24 81 77 36v18l-77-36zm77 36 98-39v19l-98 38z" fill="#304940"/><path d="M77 79l11-34 56-15 19 26" fill="none" stroke="#283d35" stroke-width="7"/><path d="m109 107 34-12v12l-34 13z" fill="#e8af74"/>',
    rack:'<path d="m18 63 111-35 75 33-111 42z" fill="#c1d0be" stroke="#3c554b" stroke-width="6"/><path d="m38 57 74 34m-51-43 74 34m-51-42 74 33m-50-40 73 32M29 66v13m64 24v16m111-58v15" stroke="#4b685d" stroke-width="5"/>',
    kitchen:'<path d="m28 69 102-36 69 33-103 39z" fill="#c5cdbb"/><path d="m28 69 68 36v31l-68-32z" fill="#64796d"/><path d="m96 105 103-39v31l-103 39z" fill="#3e574d"/><ellipse cx="126" cy="61" rx="21" ry="11" fill="#354d43"/><ellipse cx="75" cy="76" rx="18" ry="9" fill="#e6be8a"/><path d="m115 112 22-8m17-6 22-8" stroke="#d8e1d0" stroke-width="4"/>',
    water:'<path d="m62 50 54-19 52 24v63l-53 17-53-27z" fill="#6b9b9d"/><path d="m62 50 53 25v60l-53-27z" fill="#7eafb0"/><path d="m115 75 53-20v63l-53 17z" fill="#4d7a80"/><path d="m104 38 19-6 21 10-19 7z" fill="#304941"/><path d="M82 79v17m12-11v17" stroke="#c7e0d9" stroke-width="4"/>',
    toilet:'<path d="m56 72 60-25 53 24v38l-59 23-54-25z" fill="#a4b6a8"/><path d="m56 72 54 25v35l-54-25z" fill="#dce4d6"/><path d="m110 97 59-26v38l-59 23z" fill="#748f7d"/><ellipse cx="111" cy="72" rx="35" ry="15" fill="#f5f3e9" stroke="#71877b" stroke-width="4"/>',
    power:'<path d="m57 63 77-28 48 24v58l-77 27-48-25z" fill="#405e55"/><path d="m57 63 48 24v57l-48-25z" fill="#789184"/><path d="m105 87 77-28v58l-77 27z" fill="#314740"/><path d="m121 97 25-9v13l-25 9z" fill="#a7c6aa"/><path d="m157 87 11-4v11l-11 4zm-2 20 13-5v8l-13 5z" fill="#ecad70"/><path d="m89 52 30-11 19 9-30 11z" fill="#243e35"/>',
    sleep:'<path d="m23 82 109-47 73 36-110 49z" fill="#96aa92"/><path d="m23 82 72 38v13l-72-40zm72 38 110-49v15l-110 47z" fill="#55736a"/><path d="m34 75 31-12 34 17-31 13zm36-15 31-14 35 17-31 13z" fill="#e6d4ad"/>',
    fridge:'<path d="m41 62 92-34 52 27v66l-91 25-53-30z" fill="#7a9485"/><path d="m41 62 53 29v55l-53-30z" fill="#a4b8a6"/><path d="m94 91 91-36v66l-91 25z" fill="#49675c"/><path d="m41 62 92-34 52 27-91 36z" fill="#d7decc"/><path d="m108 101 25-9v9l-25 8z" fill="#293f35"/>',
    gear:'<path d="m50 66 77-32 55 26v55l-76 26-56-30z" fill="#9eaa81"/><path d="m50 66 56 28v47l-56-30z" fill="#7c906c"/><path d="m106 94 76-34v55l-76 26z" fill="#516d54"/><path d="m50 66 77-32 55 26-76 34z" fill="#bec7a0"/><path d="m120 95 14-5v12l-14 6zm39-16 14-6v12l-14 5z" fill="#e8ad73"/>'
  };
  function art(key,tone=0) {return `<span class="gear-art" data-tone="${tone}" aria-hidden="true"><svg viewBox="0 0 226 155" xmlns="http://www.w3.org/2000/svg"><ellipse cx="114" cy="129" rx="91" ry="12" fill="#273f32" opacity=".15"/>${drawings[key]??drawings.gear}</svg></span>`;}
  function notify(message) { clearTimeout(toastTimer);$('toast').textContent=message;toastTimer=setTimeout(()=>$('toast').textContent='',2700); }
  function closeDialogs() { document.querySelectorAll('dialog[open]').forEach(d=>d.close()); }
  function showInfo(content) { closeDialogs();$('info-content').innerHTML=content;$('info-dialog').showModal(); }
  function setMode(mode) {
    const full=mode==='full';$('full-fields').hidden=!full;
    document.querySelectorAll('[data-form-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.formMode===mode)));
    $('form-mode-note').textContent=full?'Для органического трафика: размеры, город, сроки и пожелания.':'Короткая форма для рекламной посадочной: только самое важное.';
  }
  function prepareLead(source,full=true) {
    closeDialogs();setMode(full?'full':'short');$('lead-source').value=source;
    $('lead-task').value=source.slice(0,250);$('lead-status').textContent='';$('lead-download').hidden=true;
    $('request').scrollIntoView({block:'start'});
  }
  function renderCatalog() {
    const q=$('catalog-search').value.trim().toLocaleLowerCase('ru'),category=$('category-filter').value,vehicle=$('vehicle-filter').value,max=Number($('price-filter').value);
    const match=products.filter(p=>(status==='all'||p.status===status)&&(category==='all'||p.category===category)&&(vehicle==='all'||p.vehicle===vehicle||p.vehicle==='universal')&&p.price<=max&&(!$('favorite-only').checked||favorites.has(p.id))&&(!q||`${p.name} ${p.sku} ${byCat.get(p.category).name}`.toLocaleLowerCase('ru').includes(q)));
    const order=$('catalog-sort').value;
    if(order==='asc')match.sort((a,b)=>a.price-b.price);
    else if(order==='desc')match.sort((a,b)=>b.price-a.price);
    else if(order==='name')match.sort((a,b)=>a.name.localeCompare(b.name,'ru'));
    else match.sort((a,b)=>Number(b.featured)-Number(a.featured));
    $('price-label').textContent=`до ${money(max)}`;
    $('catalog-count').textContent=`Найдено: ${match.length} · показано ${Math.min(shown,match.length)}`;
    $('load-more').hidden=match.length<=shown;
    $('product-grid').innerHTML=match.length?match.slice(0,shown).map((p,i)=>`<article class="product-card"><button class="product-media" data-product="${p.id}" aria-label="Подробнее: ${escape(p.name)}">${art(p.art,i%3)}<span class="badge">${statuses[p.status]}</span></button><button class="favorite" data-favorite="${p.id}" aria-pressed="${favorites.has(p.id)}" aria-label="Избранное: ${escape(p.name)}">${favorites.has(p.id)?'♥':'♡'}</button><div class="product-content"><small>${escape(byCat.get(p.category).name)} · ${p.sku}</small><h3><button class="product-title" data-product="${p.id}">${escape(p.name)}</button></h3><p>${escape(p.specs[0])}</p><div class="product-bottom"><strong>${money(p.price)}</strong><button class="button secondary" data-add="${p.id}">В список +</button></div></div></article>`).join(''):'<div class="empty">Под эти условия ничего не нашлось. Уменьшите число фильтров или оставьте запрос на подбор.</div>';
  }
  function resetFilters() {
    status='all';shown=12;$('catalog-search').value='';$('category-filter').value='all';$('vehicle-filter').value='all';
    $('price-filter').value=$('price-filter').max;$('favorite-only').checked=false;$('catalog-sort').value='popular';
    document.querySelectorAll('[data-status]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.status==='all')));
  }
  function applyInitialFilters() {
    const params=new URLSearchParams(location.search),category=params.get('category'),initialStatus=params.get('status');
    if(byCat.has(category))$('category-filter').value=category;
    if(Object.hasOwn(statuses,initialStatus)){status=initialStatus;document.querySelectorAll('[data-status]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.status===status)));}
    if(params.get('source')==='direct')$('lead-source').value='Яндекс Директ';
  }
  function renderCart() {
    const entries=Object.entries(cart),quantity=entries.reduce((s,[,n])=>s+n,0),total=entries.reduce((s,[id,n])=>s+byId.get(id).price*n,0);
    $('cart-count').textContent=quantity;
    $('cart-items').innerHTML=entries.length?entries.map(([id,n])=>{const p=byId.get(id);return `<div class="cart-item"><div><b>${escape(p.name)}</b><br><span>${money(p.price)} × ${n} · ${p.sku}</span></div><div><button data-qty="${id}" data-delta="-1" aria-label="Уменьшить количество">−</button> ${n} <button data-qty="${id}" data-delta="1" aria-label="Увеличить количество">+</button></div><button data-remove="${id}" aria-label="Убрать из списка">×</button></div>`;}).join(''):'<p>Список пока пуст. Добавьте товары, чтобы подготовить запрос.</p>';
    $('cart-summary').innerHTML=entries.length?`<div class="cart-summary"><p><strong>Ориентир по товарам: ${money(total)}</strong></p><p class="hint">Не заказ и не оплата. Доставка и наличие уточняются отдельно.</p><button class="button" id="cart-request">В заявку ↗</button></div>`:'';
    save('autocamp-cart',cart);
  }
  function openProduct(id) {
    const p=byId.get(id);if(!p)return;closeDialogs();
    const cfg={tents:'tent',racks:'rack',awnings:'awning'}[p.category];
    $('product-detail').innerHTML=`<div class="product-detail-grid">${art(p.art,1)}<div><span class="badge">${statuses[p.status]}</span><div class="eyebrow">${p.sku} · Демонстрация</div><h2>${escape(p.name)}</h2><p>${escape(p.description)}</p><ul>${p.specs.map(s=>`<li>${escape(s)}</li>`).join('')}</ul><p><strong>${money(p.price)}</strong></p><div class="detail-actions"><button class="button" data-add="${p.id}">В список +</button><button class="button secondary" data-preset="${escape(p.name)} · ${p.sku}">Запросить</button>${cfg?`<button class="button secondary" data-fit="${cfg}">Открыть в 3D</button>`:''}</div></div></div>`;
    $('product-dialog').showModal();
  }
  const routes={
    auto:{title:'Автомобильный маршрут',duration:'Ориентир: 14–28 дней',stages:['Сбор груза в Гуанчжоу','Маньчжурия → Забайкальск','Автодоставка до Новосибирска'],copy:'Подходит для сборных партий после проверки габаритов и доступности перехода.'},
    rail:{title:'Железнодорожный маршрут',duration:'Ориентир: 20–40 дней',stages:['Консолидация в Иу','Контейнер через Маньчжурию и Забайкальск','Разгрузка или перегрузка в РФ'],copy:'Для тяжёлых и объёмных партий. График уточняется по терминалам и перевозчику.'},
    sea:{title:'Море + железная дорога',duration:'Ориентир: 28–55 дней',stages:['Загрузка из южного Китая','Морской участок до Владивостока','Железная дорога до Новосибирска'],copy:'Для крупногабаритных заказов с запасом времени на порт и перегрузку.'}
  };
  function renderRoute(key) {
    const r=routes[key];if(!r)return;
    document.querySelectorAll('[data-route]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.route===key)));
    document.querySelectorAll('[data-route-path]').forEach(path=>path.classList.toggle('active',path.dataset.routePath===key));
    $('route-info').innerHTML=`<h3>${r.title}</h3><span class="badge">${r.duration}</span><p>${r.copy}</p><ol>${r.stages.map(s=>`<li>${s}</li>`).join('')}</ol>`;
  }
  function privacy() {showInfo('<h2>Конфиденциальность</h2><p>Демонстрационный прототип. Введённые контакты не отправляются и не сохраняются в хранилище браузера. Они остаются в форме и в скачанном вами файле заявки. Список товаров и избранное сохраняются локально на этом устройстве.</p><p>При публикации оператор добавит политику с реквизитами, основаниями обработки, сроками хранения, контактами для отзыва согласия и перечнем подключённых сервисов.</p>');}
  function download(name,value) {
    const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
    const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  $('category-grid').innerHTML=categories.map((c,i)=>`<button class="category-card" data-category="${c.id}">${art(c.art,i%3)}<span><b>${escape(c.name)}</b><small>${escape(c.subtitle)}</small></span><span class="arrow">↗</span></button>`).join('');
  $('category-filter').insertAdjacentHTML('beforeend',categories.map(c=>`<option value="${c.id}">${escape(c.name)}</option>`).join(''));
  $('photo-grid').innerHTML=categories.slice(0,8).map((c,i)=>`<button data-photo="${c.id}">${art(c.art,i%3)}<span>${escape(c.name)} ↗</span></button>`).join('');
  ['catalog-search','price-filter','category-filter','vehicle-filter','favorite-only','catalog-sort'].forEach(id=>$(id).addEventListener('input',()=>{shown=12;renderCatalog();}));
  $('filter-reset').addEventListener('click',()=>{resetFilters();renderCatalog();});
  $('load-more').addEventListener('click',()=>{shown+=12;renderCatalog();});
  $('cart-open').addEventListener('click',()=>{closeDialogs();renderCart();$('cart-dialog').showModal();});
  $('menu-toggle').addEventListener('click',()=>{
    const open=$('navigation').classList.toggle('open');$('menu-toggle').setAttribute('aria-expanded',String(open));$('menu-toggle').setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');
  });
  $('navigation').addEventListener('click',e=>{if(e.target.closest('a')){$('navigation').classList.remove('open');$('menu-toggle').setAttribute('aria-expanded','false');$('menu-toggle').setAttribute('aria-label','Открыть меню');}});
  document.addEventListener('click',e=>{
    const b=e.target.closest('button,a');if(!b)return;
    const d=b.dataset;
    if('close' in d)b.closest('dialog')?.close();
    else if(d.category&&byCat.has(d.category)){closeDialogs();resetFilters();$('category-filter').value=d.category;renderCatalog();$('catalog').scrollIntoView();}
    else if(d.status){status=d.status;shown=12;document.querySelectorAll('[data-status]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderCatalog();}
    else if(d.product)openProduct(d.product);
    else if(d.favorite){const id=d.favorite;if(favorites.has(id))favorites.delete(id);else favorites.add(id);save('autocamp-favorites',[...favorites]);if($('favorite-only').checked&&!favorites.has(id))renderCatalog();else{b.setAttribute('aria-pressed',String(favorites.has(id)));b.textContent=favorites.has(id)?'♥':'♡';}}
    else if(d.add&&byId.has(d.add)){cart[d.add]=Math.min((cart[d.add]??0)+1,99);renderCart();notify('Позиция добавлена в список.');}
    else if(d.qty&&byId.has(d.qty)){cart[d.qty]=Math.min((cart[d.qty]??0)+Number(d.delta),99);if(cart[d.qty]<=0)delete cart[d.qty];renderCart();}
    else if(d.remove){delete cart[d.remove];renderCart();}
    else if(b.id==='cart-request')prepareLead('Список товаров: '+Object.keys(cart).map(id=>`${byId.get(id).name} × ${cart[id]}`).join(', '));
    else if(d.preset)prepareLead(d.preset);
    else if(d.fit){closeDialogs();const equipment=$('cfg-equipment');if(equipment){equipment.value=d.fit;equipment.dispatchEvent(new Event('change',{bubbles:true}));}$('engineering').scrollIntoView();}
    else if(d.route)renderRoute(d.route);
    else if(d.photo){const c=byCat.get(d.photo);showInfo(`<h2>${escape(c.name)}</h2>${art(c.art,1)}<p>Иллюстрация категории. Не фотография товара.</p><button class="button" data-category="${c.id}">Перейти в каталог</button>`);}
    else if(d.contact){const channel=contacts[d.contact];if(channel){location.href=channel;}else showInfo(`<h2>${escape(b.textContent.replace('↗','').trim())}</h2><p>Контакт Евгения не подключён. В прототипе можно подготовить и скачать заявку, не отправляя данные.</p><button class="button" data-preset="Связь с менеджером">К форме заявки ↗</button>`);}
    else if(d.formMode)setMode(d.formMode);
    else if(b.id==='privacy-open'||b.id==='privacy-footer')privacy();
  });
  for(const name of ['camp-estimate','camp-project'])document.addEventListener(name,()=>prepareLead(name==='camp-estimate'?`Расчёт импорта · ${money(window.campingEstimate.total)}`:'3D-эскиз крепления'));
  $('lead-form').addEventListener('input',()=>{leadDraft=null;$('lead-status').textContent='';$('lead-download').hidden=true;});
  $('lead-form').addEventListener('submit',e=>{
    e.preventDefault();const fields=Object.fromEntries(new FormData(e.currentTarget)),file=$('lead-file').files[0];
    if(file&&file.size>10*1024*1024){$('lead-status').textContent='Выберите файл до 10 МБ.';return;}
    leadDraft={...fields,mode:$('full-fields').hidden?'short':'full',items:Object.entries(cart).map(([id,quantity])=>({sku:byId.get(id).sku,name:byId.get(id).name,quantity})),estimate:window.campingEstimate??null,project:window.campingProject??null,attachmentName:file?.name??null,utm:Object.fromEntries([...new URLSearchParams(location.search)].filter(([key])=>key.startsWith('utm_')))};
    $('lead-status').textContent='Заявка подготовлена локально. Данные никому не отправлены.';$('lead-download').hidden=false;
  });
  $('lead-download').addEventListener('click',()=>{if(leadDraft)download('autocamp-request.json',leadDraft);});
  applyInitialFilters();renderCatalog();renderCart();renderRoute('auto');
})();
