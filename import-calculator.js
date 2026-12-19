(function () {
  'use strict';

  var SOURCE = 'https://www.alta.ru/tamdoc/24ps1637/';
  var LIMIT = 1000000000000;
  var ROUTES = {
    auto: { label: 'Авто', kg: 180, m3: 24000 },
    rail: { label: 'Железная дорога', kg: 120, m3: 18000 },
    sea: { label: 'Море', kg: 80, m3: 12000 }
  };
  var BRACKETS = [[200000, 1231], [450000, 2462], [1200000, 4924],
    [2700000, 13541], [4200000, 18465], [5500000, 21344], [10000000, 49240]];
  var money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' });
  function round(value) { return Math.round((value + Number.EPSILON) * 100) / 100; }
  function number(value, max, integer) {
    if ((typeof value !== 'number' && typeof value !== 'string') || String(value).trim() === '') return null;
    var n = Number(value);
    return Number.isFinite(n) && n >= 0 && n <= max && (!integer || Number.isInteger(n)) ? n : null;
  }

  // 2027 never falls back to the verified 2026 table. Amounts are RUB per declaration.
  function clearanceFee(customsValue, year, electronics, manualFee, confirmed) {
    var value = number(customsValue, LIMIT);
    if (value === null) return null;
    year = year === undefined ? 2026 : Number(year);
    if (year === 2027) {
      var manual = number(manualFee, LIMIT);
      return confirmed === true && manual !== null ? round(manual) : null;
    }
    if (year !== 2026) return null;
    if (electronics === true) return 73860;
    value = round(value);
    for (var i = 0; i < BRACKETS.length; i++) if (value <= BRACKETS[i][0]) return BRACKETS[i][1];
    return 73860;
  }

  // Public API: input keys match the import-* field suffixes below; no DOM dependency.
  // Omit preborderFreight to use max(total kg * route rate, total m3 * route rate).
  function calculate(input) {
    input = input || {};
    var errors = {}, data = {};
    var specs = { priceCny: [LIMIT], quantity: [1000000, true], exchangeRate: [10000],
      weightKg: [10000000], volumeM3: [10000000], insurance: [LIMIT],
      dutyPercent: [100], vatPercent: [100], excise: [LIMIT], brokerage: [LIMIT], domesticDelivery: [LIMIT] };
    Object.keys(specs).forEach(function (key) {
      data[key] = number(input[key], specs[key][0], specs[key][1]);
      if (data[key] === null) errors[key] = 'Введите конечное неотрицательное число в пределах поля.';
    });
    if (data.quantity === 0) errors.quantity = 'Количество должно быть целым числом от 1.';
    if (data.exchangeRate === 0) errors.exchangeRate = 'Курс должен быть больше нуля.';
    data.route = input.route;
    data.year = Number(input.year);
    data.electronics = input.electronics === true;
    data.feeConfirmed = input.feeConfirmed === true;
    data.manualFee = number(input.manualFee, LIMIT);
    if (!Object.prototype.hasOwnProperty.call(ROUTES, data.route)) errors.route = 'Выберите маршрут.';
    if (data.year !== 2026 && data.year !== 2027) errors.year = 'Выберите 2026 или 2027 год.';
    if (data.year === 2027 && input.manualFee !== '' && input.manualFee !== undefined && data.manualFee === null) {
      errors.manualFee = 'Проверьте сумму сбора: от 0 до ' + LIMIT + ' руб.';
    }
    var autoFreight = input.preborderFreight === undefined;
    data.preborderFreight = autoFreight && !errors.route ? round(Math.max(
      data.weightKg * ROUTES[data.route].kg, data.volumeM3 * ROUTES[data.route].m3
    )) : number(input.preborderFreight, LIMIT);
    data.freightMode = autoFreight ? 'demo' : 'manual';
    if (data.preborderFreight === null || data.preborderFreight > LIMIT) errors.preborderFreight = 'Проверьте доставку до границы.';
    if (Object.keys(errors).length) return { valid: false, complete: false, errors: errors, total: null, knownSubtotal: null };
    var goodsRub = round(data.priceCny * data.quantity * data.exchangeRate);
    var customsValue = round(goodsRub + data.preborderFreight + data.insurance);
    var duty = round(customsValue * data.dutyPercent / 100);
    var vat = round((customsValue + duty + data.excise) * data.vatPercent / 100);
    var fee = clearanceFee(customsValue, data.year, data.electronics, data.manualFee, data.feeConfirmed);
    // Customs value is a tax base, NOT an additional expense line.
    var knownSubtotal = round(goodsRub + data.preborderFreight + data.insurance + duty + vat +
      data.excise + data.brokerage + data.domesticDelivery);
    var total = fee === null ? null : round(knownSubtotal + fee);
    if ([goodsRub, customsValue, duty, vat, knownSubtotal, total].some(function (n) {
      return n !== null && (!Number.isFinite(n) || n > LIMIT);
    })) return { valid: false, complete: false, errors: { calculation: 'Сумма превышает безопасный предел расчёта.' }, total: null, knownSubtotal: null };
    return { valid: true, complete: fee !== null, errors: {}, inputs: data, goodsRub: goodsRub,
      customsValue: customsValue, duty: duty, vat: vat, clearanceFee: fee, knownSubtotal: knownSubtotal,
      total: total, currency: 'RUB', scope: 'commercial-general-merchandise', source: SOURCE,
      feeBasis: data.year === 2026 ? 'Таблица 2026: ПП РФ № 1637, ред. № 1638 от 23.10.2025' : 'Ручная ставка 2027, подтверждённая пользователем',
      disclaimer: 'Демонстрационная оценка коммерческого импорта, не официальная котировка. Уточните состав таможенной стоимости, код ТН ВЭД и платежи у брокера.' };
  }
  window.CampImport = { calculate: calculate, clearanceFee: clearanceFee };

  function mount() {
    var app = document.getElementById('import-app');
    if (!app || app.getAttribute('data-calculator-mounted') === 'true') return;
    app.setAttribute('data-calculator-mounted', 'true');
    function field(key, label, value, max, step, min) {
      return '<label class="field" for="import-' + key + '"><span>' + label + '</span>' +
        '<input id="import-' + key + '" name="' + key + '" type="number" required min="' + (min || 0) +
        '" max="' + max + '" step="' + step + '" value="' + value + '" aria-describedby="import-help import-status"></label>';
    }
    app.innerHTML = '<p class="badge">Коммерческий импорт · демо-оценка</p>' +
      '<p id="import-help" class="hint">Обычные товары, одна декларация. Не для личного ввоза или автомобилей. Вес и объём всей партии. Денежные поля, кроме цены товара, в рублях. Все поля обязательны; отсутствие расхода обозначьте нулём.</p>' +
      '<form id="import-form" novalidate><div class="calc-grid">' +
      field('priceCny', 'Цена единицы товара, CNY', 1000, LIMIT, '0.01') +
      field('quantity', 'Количество, шт.', 10, 1000000, 1, 1) +
      field('exchangeRate', 'Ручной демо-курс, RUB за 1 CNY', 13, 10000, '0.0001', '0.0001') +
      field('weightKg', 'Вес всей партии, кг', 100, 10000000, '0.001') +
      field('volumeM3', 'Объём всей партии, м³', 1, 10000000, '0.001') +
      '<label class="field" for="import-route"><span>Маршрут до границы</span><select id="import-route" name="route"><option value="auto">Авто</option><option value="rail">Железная дорога</option><option value="sea">Море</option></select></label>' +
      '<label class="field" for="import-autoFreight"><span><input id="import-autoFreight" type="checkbox" checked> Демо-доставка по маршруту (снимите для ручной суммы)</span></label>' +
      field('preborderFreight', 'Доставка ДО границы, руб.', 24000, LIMIT, '0.01') +
      field('insurance', 'Страхование до границы, руб.', 0, LIMIT, '0.01') +
      field('domesticDelivery', 'Доставка ПОСЛЕ границы, руб.', 15000, LIMIT, '0.01') +
      field('dutyPercent', 'Пошлина, % (вручную, не определяет код ТН ВЭД)', 10, 100, '0.01') +
      field('vatPercent', 'НДС, % (демо 22; проверьте юрисдикцию и ставку на 2026/2027 год)', 22, 100, '0.01') +
      field('excise', 'Акциз, руб. (если применим)', 0, LIMIT, '0.01') +
      field('brokerage', 'Услуги брокера, руб. (фиксированная демо-сумма)', 20000, LIMIT, '0.01') +
      '<label class="field" for="import-year"><span>Год таможенного оформления</span><select id="import-year" name="year"><option value="2026">2026: проверенная таблица</option><option value="2027">2027: только ручная проверенная ставка</option></select></label>' +
      '<label class="field" for="import-electronics"><span><input id="import-electronics" type="checkbox"> Код ТН ВЭД сверен с перечнем радиоэлектроники приложения № 1: сбор 73 860 руб. в 2026 году</span></label>' +
      '<div id="import-manualSection" hidden>' + field('manualFee', 'Проверенный сбор на 2027 год, руб.', '', LIMIT, '0.01') +
      '<label class="field" for="import-feeConfirmed"><span><input id="import-feeConfirmed" type="checkbox"> Ставка на 2027 год сверена по действующему акту</span></label></div></div>' +
      '<p id="import-routeNote" class="hint"></p>' +
      '<p class="calc-note">Учебные тарифы до границы, не предложение перевозчика: авто max(180 руб./кг, 24 000 руб./м³), ЖД max(120 руб./кг, 18 000 руб./м³), море max(80 руб./кг, 12 000 руб./м³). Берётся большая из двух сумм для всей партии. Курс не загружается. Цена товара должна исключать отдельно указанные доставку и страхование.</p>' +
      '<p class="calc-note">Таможенная стоимость = товар в рублях + доставка до границы + страхование. Пошлина = таможенная стоимость × ставка. НДС = (таможенная стоимость + пошлина + акциз) × ставка. Сбор, брокер и внутренняя доставка учитываются отдельно. Таможенная стоимость повторно к расходам не прибавляется.</p>' +
      '<p class="calc-warning">Не официальная котировка. Код ТН ВЭД, ставки, разрешения, дополнительные расходы и состав таможенной стоимости проверяет брокер. Не вся электроника входит в специальный перечень. Ставка НДС 22% здесь задана вручную как демо, не подтверждена этим источником.</p>' +
      '<p class="hint"><a href="' + SOURCE + '" target="_blank" rel="noopener noreferrer">Источник сборов: ПП РФ № 1637, редакция № 1638 от 23.10.2025</a>. Таблица проверена для 2026 года, действует с 01.01.2026. Сборы 2027 года не проверены: нужен действующий акт и брокер, автоматической ставки нет.</p>' +
      '<section class="calc-result" aria-label="Результат расчёта"><p id="import-status" role="status" aria-live="polite"></p><div id="import-breakdown" class="calc-lines"></div><p id="import-total" class="calc-total" aria-live="polite"></p></section>' +
      '<div class="input-row"><button id="import-transfer" class="button secondary" type="button" disabled>Перенести расчёт в заявку</button></div>' +
      '<p id="import-transferStatus" class="hint" role="status"></p></form>';

    function el(key) { return document.getElementById('import-' + key); }
    var keys = ['priceCny', 'quantity', 'exchangeRate', 'weightKg', 'volumeM3', 'route', 'preborderFreight',
      'insurance', 'domesticDelivery', 'dutyPercent', 'vatPercent', 'excise', 'brokerage', 'year', 'manualFee'];
    var latest;
    function render() {
      var input = {};
      keys.forEach(function (key) { input[key] = el(key).value; });
      input.electronics = el('electronics').checked;
      input.feeConfirmed = el('feeConfirmed').checked;
      var is2027 = input.year === '2027';
      el('manualSection').hidden = !is2027;
      el('manualFee').disabled = !is2027;
      el('feeConfirmed').disabled = !is2027;
      el('electronics').disabled = is2027;
      el('preborderFreight').readOnly = el('autoFreight').checked;
      if (el('autoFreight').checked) delete input.preborderFreight;
      latest = calculate(input);
      if (latest.valid && el('autoFreight').checked) el('preborderFreight').value = latest.inputs.preborderFreight;
      keys.forEach(function (key) { el(key).setAttribute('aria-invalid', String(Boolean(latest.errors[key]))); });
      var route = ROUTES[input.route];
      el('routeNote').textContent = route ? route.label + ': демо ' + route.kg + ' руб./кг или ' + route.m3 +
        ' руб./м³, большая сумма. Сейчас ' + (el('autoFreight').checked ? 'автоматическая демо-оценка.' : 'ручная доставка до границы.') : '';
      el('transfer').disabled = !latest.complete;
      el('transferStatus').textContent = '';
      if (!latest.valid) {
        el('status').textContent = 'Исправьте отмеченные поля. ' + Object.values(latest.errors).join(' ');
        el('breakdown').textContent = '';
        el('total').textContent = 'Итог недоступен';
        return;
      }
      el('status').textContent = latest.complete ? 'Предварительная оценка. Не является официальной котировкой.' :
        '2027: итог недоступен. Введите проверенный сбор и подтвердите сверку с действующим актом у брокера.';
      var lines = [['Товар: цена × количество × курс', latest.goodsRub], ['Доставка до границы', latest.inputs.preborderFreight],
        ['Страхование до границы', latest.inputs.insurance], ['Таможенная стоимость (база, не дополнительный расход)', latest.customsValue],
        ['Пошлина', latest.duty], ['Акциз', latest.inputs.excise], ['НДС', latest.vat], ['Таможенный сбор', latest.clearanceFee],
        ['Брокер', latest.inputs.brokerage], ['Доставка после границы', latest.inputs.domesticDelivery],
        ['Известная сумма без таможенного сбора', latest.knownSubtotal]];
      el('breakdown').innerHTML = lines.map(function (line) {
        return '<div class="calc-row"><span>' + line[0] + '</span><strong>' +
          (line[1] === null ? 'Нужна проверенная ставка' : money.format(line[1])) + '</strong></div>';
      }).join('');
      el('total').textContent = latest.complete ? 'Итого: ' + money.format(latest.total) : 'Итог не рассчитан: не подтверждён сбор 2027 года';
    }
    el('form').addEventListener('input', render);
    el('form').addEventListener('change', render);
    el('form').addEventListener('submit', function (event) { event.preventDefault(); });
    el('transfer').addEventListener('click', function () {
      render();
      if (!latest.complete) return;
      var estimate = JSON.parse(JSON.stringify(latest));
      window.campingEstimate = estimate;
      var leadSource = document.getElementById('lead-source');
      if (leadSource) {
        leadSource.value = 'Калькулятор коммерческого импорта ' + estimate.inputs.year + ': ' + money.format(estimate.total) +
          '; ' + ROUTES[estimate.inputs.route].label + '; ' + estimate.inputs.quantity + ' шт. Предварительная оценка.';
        leadSource.dispatchEvent(new Event('input', { bubbles: true }));
        leadSource.dispatchEvent(new Event('change', { bubbles: true }));
      }
      document.dispatchEvent(new CustomEvent('camp-estimate', { detail: estimate }));
      var request = document.getElementById('request');
      if (request && typeof request.scrollIntoView === 'function') request.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el('transferStatus').textContent = leadSource ? 'Расчёт перенесён в форму. Заявка ещё не отправлена.' :
        'Данные расчёта подготовлены. Отправка заявки не выполнялась.';
    });
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
}());
