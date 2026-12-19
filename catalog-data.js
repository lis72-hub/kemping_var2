/* Demo content. Replace confirmed names, prices, stock and imagery in the CMS. */
window.CampData = {
  categories: [
    {id:'tents',name:'Автопалатки',subtitle:'Дом на крыше',art:'tent',items:['Alu-Hard 140','Alu-Hard 160','Soft Roof 2','Family Roof 4','Panorama 145','Compact 120','Winter Shell','Lift-Up 150'],base:89000},
    {id:'awnings',name:'Маркизы и шатры',subtitle:'Больше пространства',art:'awning',items:['Веерная 270°','Прямая 250','Веерная 180°','Стены 270°','Шатёр Base 4','Навес Solo','Антимоскитный модуль','Усиленная 270 Pro'],base:34500},
    {id:'canopies',name:'Кунги и модули',subtitle:'Новая жизнь пикапа',art:'canopy',items:['Кунг Hilux','Кунг L200','Кунг Ranger','Кунг Poer','Кунг D-Max','Кемпер Slide-In','Модуль Cargo','Кунг UAZ Pickup'],base:145000},
    {id:'body',name:'Бамперы и обвесы',subtitle:'Оснащение внедорожника',art:'bumper',items:['Передний Niva','Задний Patriot','Силовой Prado','Пороги Duster','Защита Hilux','Лестница Niva','Расширители Poer','Площадка лебёдки'],base:28000},
    {id:'racks',name:'Багажники и крепления',subtitle:'Всё на своих местах',art:'rack',items:['Платформа 150','Платформа 180','Поперечины Aero','Крепление маркизы','Крепление канистры','Лестница телескоп','Крепёж T-slot','Комплект опор'],base:18000},
    {id:'kitchen',name:'Кухни и мангалы',subtitle:'Вкус путешествия',art:'kitchen',items:['Slide Kitchen 90','Kitchen Pro 120','Мангал складной','Гриль Compact','Плита Dual','Стол-кухня','Мойка складная','Органайзер посуды'],base:42000},
    {id:'water',name:'Душ и вода',subtitle:'Комфорт вне города',art:'water',items:['Душ Pump 12V','Бак 40 л','Бак 60 л','Тент душевой','Помпа Portable','Канистра 20 л','Водонагреватель','Фильтр походный'],base:8500},
    {id:'toilets',name:'Санитарные модули',subtitle:'Личное пространство',art:'toilet',items:['Туалет Portable 20','Туалет Compact 10','Кабина Privacy','Модуль Dry','Крепление кассеты','Кассета запасная','Умывальник Fold','Душ-туалет Duo'],base:12500},
    {id:'power',name:'Электрика и свет',subtitle:'Энергия автономности',art:'power',items:['Станция 600 Wh','Станция 1000 Wh','Панель Solar 120','Панель Solar 200','Свет Camp LED','Компрессор 12V','Распределитель Power','Зарядка DC-DC'],base:24000},
    {id:'sleep',name:'Спальные системы',subtitle:'Сон по вашему маршруту',art:'sleep',items:['Платформа Niva','Платформа Prado','Платформа Duster','Матрас Air 130','Матрас Foam 140','Спальник Travel','Модуль Drawer Bed','Термовкладыш Roof'],base:22000},
    {id:'cold',name:'Холодильники',subtitle:'Свежесть в дороге',art:'fridge',items:['CoolBox 25','CoolBox 35','CoolBox 45','Dual Zone 60','Mini 18','Полозья Slide 45','Термочехол 45','Fridge Pro 75'],base:29000},
    {id:'gear',name:'Товары в дорогу',subtitle:'Незаменимые мелочи',art:'gear',items:['Кресло Fold Pro','Стол Roll 120','Трак Sand 2','Стропа Recovery','Лопата Multitool','Ящик Cargo 50','Термос Travel 1L','Тент Ground 3'],base:6500}
  ],
  statuses: {ready:'В наличии',order:'Под заказ',warehouse:'На складе',delivery:'С доставкой',clarify:'Требует уточнений'},
  contacts: {phone:'',telegram:'',whatsapp:'',max:'',email:''}
};
window.CampData.products = window.CampData.categories.flatMap((category,ci)=>category.items.map((title,i)=>({
  id:`${category.id}-${i+1}`, sku:`AC-${String(ci+1).padStart(2,'0')}${String(i+1).padStart(2,'0')}`,
  name:title,category:category.id,art:category.art,
  price:Math.round(category.base*(.8+i*.115)/500)*500,
  status:['ready','order','warehouse','delivery','clarify'][(ci+i)%5],
  vehicle:['canopies','body'].includes(category.id)?['pickup','suv'][i%2]:['suv','crossover','universal','pickup'][i%4],
  specs:['Размеры и комплектация уточняются','Совместимость проверяется до заказа','Иллюстрация не заменяет фото товара'],
  description:`${category.name}: ${title}. Демонстрационная позиция для подбора комплекта. Материалы, габариты, поставщик и способ установки уточняются перед оформлением.`,
  featured:i<2
})));
