(function () {
  'use strict';
  const assetBase = document.currentScript ? document.currentScript.src : location.href;
  const DISCLAIMER = 'Концепция, не производственный чертёж. Нагрузки и крепления проверяет инженер.';
  const vehicles = {
    'chevrolet-niva': ['Chevrolet Niva', 4050, 1800, 1700],
    'niva-travel': ['Lada Niva Travel', 4100, 1800, 1700],
    'niva-legend': ['Lada Niva Legend', 3750, 1680, 1640],
    'uaz-patriot': ['УАЗ Патриот', 4750, 1900, 1910],
    'prado-150': ['Toyota Land Cruiser Prado 150', 4780, 1890, 1850],
    'duster': ['Renault Duster', 4350, 1800, 1690]
  };
  const types = { tent: 'Палатка на крыше', rack: 'Экспедиционный багажник', awning: 'Боковая маркиза' };
  const fields = [
    ['length', 'Длина платформы', 1200, 2400, 50, 2000],
    ['width', 'Ширина платформы', 1000, 1600, 50, 1300],
    ['crossbarSpacing', 'Межосевое расстояние поперечин', 500, 1100, 25, 800],
    ['holeSpacing', 'Межосевое расстояние отверстий пластины', 40, 100, 5, 60],
    ['plateThickness', 'Толщина монтажной пластины', 3, 12, 1, 5]
  ];
  function mount() {
    const root = document.getElementById('configurator-app');
    if (!root || root.dataset.cfgMounted) return;
    root.dataset.cfgMounted = 'true';
    root.innerHTML = `<div class="configurator-grid">
      <div class="config-controls"><span class="badge">Примерка оборудования · концепция</span>
        <label class="field" for="cfg-vehicle"><span>Автомобиль</span><select id="cfg-vehicle"></select></label>
        <label class="field" for="cfg-equipment"><span>Оборудование</span><select id="cfg-equipment"></select></label>
        <div id="cfg-parameters"></div>
        <p class="hint">Все размеры автомобилей и геометрия кузова приблизительные, демонстрационные. Это не подтверждение совместимости. Кузов не масштабируется при настройке оборудования.</p>
        <div id="cfg-dimensions" class="config-output" aria-live="polite"></div>
        <p id="cfg-warning" class="config-note"></p>
        <div class="config-toolbar"><button type="button" class="button" id="cfg-project">Обсудить эту конфигурацию</button>
        <button type="button" class="button secondary" id="cfg-json">Скачать JSON</button>
        <button type="button" class="button secondary" id="cfg-svg">Скачать SVG</button></div>
        <p class="hint" id="cfg-project-status" role="status">Проект не отправляется автоматически ни на завод, ни поставщику.</p>
      </div><div class="config-viewport">
        <div class="config-toolbar" role="group" aria-label="Управление 3D-видом">
          <button type="button" class="button secondary" id="cfg-zoom-in" aria-label="Приблизить">+</button>
          <button type="button" class="button secondary" id="cfg-zoom-out" aria-label="Отдалить">−</button>
          <button type="button" class="button secondary" id="cfg-reset">Сбросить вид</button>
        </div><div class="config-view" id="cfg-canvas-host"></div>
        <p class="hint">Вращение: перетаскивание мышью или пальцем. Масштаб: колёсико, два пальца или + / −. На клавиатуре: стрелки, + / −, Home.</p>
        <p id="cfg-view-status" class="hint" role="status">3D загрузится при появлении конфигуратора на экране. SVG доступен сразу.</p>
        <details id="cfg-drawing" open><summary>Схема сверху и сбоку · размеры в мм</summary><div id="cfg-svg-preview" class="config-output"></div></details>
      </div></div>`;
    const $ = id => root.querySelector('#' + id);
    Object.entries(vehicles).forEach(([id, v]) => $('cfg-vehicle').add(new Option(v[0], id)));
    Object.entries(types).forEach(([id, name]) => $('cfg-equipment').add(new Option(name, id)));
    fields.forEach(([key, name, min, max, step, value]) => {
      const label = document.createElement('label'); label.className = 'field'; label.htmlFor = 'cfg-' + key;
      const span = document.createElement('span'); span.textContent = name + ', мм';
      const input = document.createElement('input'); input.type = 'range'; input.id = 'cfg-' + key;
      Object.assign(input, { min, max, step, value }); input.setAttribute('aria-describedby', 'cfg-value-' + key);
      const output = document.createElement('output'); output.id = 'cfg-value-' + key; output.htmlFor = input.id;
      label.append(span, input, output); $('cfg-parameters').append(label);
    });
    $('cfg-warning').textContent = DISCLAIMER + ' Допустимая нагрузка крыши, динамические нагрузки, рейлинги и крепёж не проверены. Это не омологация и не инструкция по изготовлению.';
    let viewer = null, loading = false, svgText = '';
    function getConfig() {
      const vehicle = $('cfg-vehicle').value, v = vehicles[vehicle], mm = {};
      fields.forEach(([key, , min, max]) => { mm[key] = Math.max(min, Math.min(max, Number($('cfg-' + key).value))); });
      const railTrack = Math.round(v[2] * 0.68), plates = [];
      for (const z of [-mm.crossbarSpacing / 2, mm.crossbarSpacing / 2]) for (const x of [-railTrack / 2, railTrack / 2]) {
        plates.push({ x, z, holes: [-1, 1].map(sign => ({ x: x + sign * mm.holeSpacing / 2, z })) });
      }
      return { schemaVersion: 1, vehicle, vehicleName: v[0], type: $('cfg-equipment').value, units: 'mm', mm,
        estimatedVehicleMM: { length: v[1], width: v[2], roofHeight: v[3] },
        mounting: { axes: 'X: поперёк; Y: вверх; Z: вдоль; начало X/Z в центре платформы', railTrack,
          crossbarWidth: Math.max(mm.width + 100, railTrack + mm.holeSpacing + 60),
          plateWidth: mm.holeSpacing + 40, plateLength: 140, holeDiameter: 12, plates },
        fitmentVerified: false, loadVerified: false, manufacturingSafe: false, homologated: false,
        disclaimer: DISCLAIMER, warning: $('cfg-warning').textContent };
    }
    function makeSVG(c) {
      const { mm: p, mounting: m } = c, ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', '0 0 4000 5800'); svg.setAttribute('width', '100%'); svg.setAttribute('role', 'img');
      svg.setAttribute('aria-labelledby', 'cfg-svg-title cfg-svg-desc');
      function node(tag, attrs, text) {
        const el = document.createElementNS(ns, tag);
        Object.entries(attrs || {}).forEach(([key, value]) => el.setAttribute(key, value));
        if (text !== undefined) el.textContent = text; svg.append(el); return el;
      }
      node('title', { id: 'cfg-svg-title' }, 'Концептуальная схема: ' + c.vehicleName + ', ' + types[c.type]);
      node('desc', { id: 'cfg-svg-desc' }, DISCLAIMER + ' Вид сверху и сбоку. Все размеры в миллиметрах; отверстия диаметром 12 мм.');
      const line = (x1, y1, x2, y2, color = '#263c37') => node('line', { x1, y1, x2, y2, stroke: color, 'stroke-width': 5 });
      const text = (x, y, value, size = 58) => node('text', { x, y, fill: '#18372f', 'font-size': size, 'font-family': 'sans-serif' }, value);
      const rect = (x, y, w, h, fill = 'none', stroke = '#263c37') => node('rect', { x, y, width: w, height: h, fill, stroke, 'stroke-width': 6 });
      function dim(x1, y1, x2, y2, label) {
        line(x1, y1, x2, y2); line(x1 - 18, y1 - 18, x1 + 18, y1 + 18); line(x2 - 18, y2 - 18, x2 + 18, y2 + 18);
        text((x1 + x2) / 2 + 28, (y1 + y2) / 2 - 22, label);
      }
      rect(0, 0, 4000, 5800, '#f6f4eb', 'none');
      text(160, 140, c.vehicleName + ' / ' + types[c.type], 65); text(160, 240, 'Условная схема оборудования. Все размеры в мм.');
      text(160, 380, 'ВИД СВЕРХУ · X поперёк / Z вдоль', 65);
      const cx = 1800, cy = 1850;
      for (const x of [-m.railTrack / 2, m.railTrack / 2]) rect(cx + x - 18, cy - 1300, 36, 2600, '#d4d9d0');
      for (const z of [-p.crossbarSpacing / 2, p.crossbarSpacing / 2]) rect(cx - m.crossbarWidth / 2, cy + z - 22.5, m.crossbarWidth, 45, '#aebdb3');
      rect(cx - p.width / 2, cy - p.length / 2, p.width, p.length);
      m.plates.forEach(plate => {
        rect(cx + plate.x - m.plateWidth / 2, cy + plate.z - 70, m.plateWidth, 140, '#e5b55f');
        plate.holes.forEach(h => node('circle', { cx: cx + h.x, cy: cy + h.z, r: 6, fill: 'white', stroke: '#192e29', 'stroke-width': 3 }));
      });
      if (c.type === 'awning') rect(cx + p.width / 2 + 30, cy - p.length / 2, 900, p.length, '#cbd5bc');
      if (c.type === 'tent') { rect(cx - p.width / 2 + 30, cy - p.length / 2 + 30, p.width - 60, p.length - 60); text(cx - 300, cy - 180, 'Палатка'); }
      dim(cx - p.width / 2, 3350, cx + p.width / 2, 3350, 'W ' + p.width);
      dim(500, cy - p.length / 2, 500, cy + p.length / 2, 'L ' + p.length);
      dim(3550, cy - p.crossbarSpacing / 2, 3550, cy + p.crossbarSpacing / 2, 'B ' + p.crossbarSpacing);
      const first = m.plates[0]; dim(cx + first.holes[0].x, cy + first.z - 115, cx + first.holes[1].x, cy + first.z - 115, 'H ' + p.holeSpacing);
      text(160, 3510, '4 пластины ' + m.plateWidth + ' × 140 × ' + p.plateThickness + '; 8 отверстий Ø12');
      text(160, 3610, 'Центры пластин X: ±' + m.railTrack / 2 + '; Z: ±' + p.crossbarSpacing / 2);
      text(160, 3710, 'Отверстия: X центра пластины ±' + p.holeSpacing / 2 + '; Z центра пластины');
      text(160, 3870, 'ВИД СБОКУ · Z вдоль / Y вверх', 65);
      const sideX = z => 1800 + z, sideY = y => 5050 - y;
      line(400, sideY(0), 3400, sideY(0)); text(160, 5180, 'Условная крыша (габариты автомобиля приблизительные)');
      for (const z of [-p.crossbarSpacing / 2, p.crossbarSpacing / 2]) {
        rect(sideX(z) - 25, sideY(80), 50, 80, '#aebdb3');
        rect(sideX(z) - 22.5, sideY(125), 45, 45, '#788d81');
        rect(sideX(z) - 70, sideY(125 + p.plateThickness), 140, p.plateThickness, '#e5b55f');
      }
      const deck = 125 + p.plateThickness;
      rect(sideX(-p.length / 2), sideY(deck + 35), p.length, 35, '#788d81');
      if (c.type === 'tent') rect(sideX(-p.length / 2 + 30), sideY(deck + 1035), p.length - 60, 1000, '#cbd5bc');
      if (c.type === 'rack') rect(sideX(-p.length / 2), sideY(deck + 195), p.length, 160);
      if (c.type === 'awning') {
        for (const z of [-p.length / 2 + 100, p.length / 2 - 100]) rect(sideX(z) - 15, sideY(deck + 185), 30, 150, '#788d81');
        rect(sideX(-p.length / 2), sideY(deck + 220), p.length, 35, '#cbd5bc');
      }
      text(160, 5340, 'Пластина t=' + p.plateThickness + '; поперечина 45; просвет до пластины 125');
      text(160, 5500, 'Концепция, не производственный чертёж.', 66);
      text(160, 5610, 'Нагрузки и крепления проверяет инженер.', 66);
      text(160, 5710, 'Совместимость, прочность и омологация не подтверждены.');
      return new XMLSerializer().serializeToString(svg);
    }
    function rebuild() {
      const c = getConfig();
      fields.forEach(([key]) => { $('cfg-value-' + key).textContent = c.mm[key] + ' мм'; });
      $('cfg-dimensions').textContent = 'Платформа ' + c.mm.length + ' × ' + c.mm.width + ' мм. Поперечины: ' + c.mm.crossbarSpacing + ' мм. Отверстия: ' + c.mm.holeSpacing + ' мм. Пластина: ' + c.mm.plateThickness + ' мм. Кузов ≈ ' + Object.values(c.estimatedVehicleMM).join(' × ') + ' мм (длина / ширина / высота крыши).';
      svgText = makeSVG(c); $('cfg-svg-preview').innerHTML = svgText;
      if (viewer) viewer.rebuild(c);
    }
    function download(content, mime, extension) {
      const url = URL.createObjectURL(new Blob([content], { type: mime })), link = document.createElement('a');
      link.href = url; link.download = 'camping-concept-' + $('cfg-vehicle').value + '.' + extension;
      root.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
    const exportJSON = () => download(JSON.stringify(getConfig(), null, 2), 'application/json;charset=utf-8', 'json');
    const exportSVG = () => download(svgText, 'image/svg+xml;charset=utf-8', 'svg');
    $('cfg-json').addEventListener('click', exportJSON); $('cfg-svg').addEventListener('click', exportSVG);
    root.querySelectorAll('input,select').forEach(input => input.addEventListener('input', rebuild));
    $('cfg-project').addEventListener('click', () => {
      const c = getConfig(); window.campingProject = c;
      document.dispatchEvent(new CustomEvent('camp-project', { detail: c }));
      const source = document.getElementById('lead-source');
      if (source) { const value = 'Конфигуратор: ' + c.vehicleName + ', ' + types[c.type] + ', ' + c.mm.length + ' × ' + c.mm.width + ' мм';
        if ('value' in source) source.value = value; else source.textContent = value;
        source.dispatchEvent(new Event('input', { bubbles: true })); source.dispatchEvent(new Event('change', { bubbles: true })); }
      $('cfg-project-status').textContent = 'Конфигурация подготовлена для обсуждения. Заявка не отправлена. ' + DISCLAIMER;
      const request = document.getElementById('request'); if (request) request.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    function fallback() { $('cfg-view-status').textContent = '3D недоступен. Используйте рабочую SVG-схему, параметры и экспорт ниже.'; $('cfg-drawing').open = true; }
    async function load3D() {
      if (loading) return; loading = true;
      try {
        if (!window.THREE) await new Promise((resolve, reject) => {
          const script = document.createElement('script'); script.async = true; script.src = new URL('./three.min.js', assetBase).href;
          const timer = setTimeout(() => reject(new Error('3D load timeout')), 15000);
          script.onload = () => { clearTimeout(timer); resolve(); }; script.onerror = () => { clearTimeout(timer); reject(new Error('3D load failed')); }; document.head.append(script);
        });
        viewer = init3D(window.THREE, $('cfg-canvas-host'), getConfig());
        $('cfg-view-status').textContent = 'Процедурный нейтральный SUV, не точная модель выбранного автомобиля. Совместимость не подтверждена.';
      } catch (error) { $('cfg-canvas-host').replaceChildren(); fallback(); }
    }
    $('cfg-zoom-in').addEventListener('click', () => viewer && viewer.zoom(0.85));
    $('cfg-zoom-out').addEventListener('click', () => viewer && viewer.zoom(1.18));
    const resetView = () => { if (viewer) viewer.reset(); };
    $('cfg-reset').addEventListener('click', resetView);
    window.CampingConfigurator = { getConfig, rebuild, exportJSON, exportSVG, resetView };
    rebuild();
    if ('IntersectionObserver' in window) { const observer = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { observer.disconnect(); load3D(); } }, { rootMargin: '160px' }); observer.observe(root); }
    else load3D();
  }
  function init3D(T, host, initial) {
    if (!T) throw new Error('THREE missing');
    const renderer = new T.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const canvas = renderer.domElement; canvas.style.cssText = 'display:block;width:100%;height:420px;touch-action:none;';
    canvas.tabIndex = 0; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Интерактивный 3D-эскиз автомобиля и оборудования. Стрелки вращают, плюс и минус меняют масштаб.'); host.append(canvas);
    const scene = new T.Scene(); scene.background = new T.Color('#e5e8df');
    const camera = new T.PerspectiveCamera(40, 1, 0.1, 60), target = new T.Vector3(0, 1.2, 0);
    scene.add(new T.HemisphereLight(0xffffff, 0x596756, 2.2));
    const sun = new T.DirectionalLight(0xffffff, 2.8); sun.position.set(4, 7, 5); scene.add(sun);
    let body = new T.Group(), gear = new T.Group(), vehicle = '', yaw = 0.75, pitch = 1.12, distance = 8;
    scene.add(body, gear); const pointers = new Map();
    const material = color => new T.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.12 });
    function mesh(group, geometry, color, x, y, z) {
      const item = new T.Mesh(geometry, material(color)); item.position.set(x, y, z); group.add(item); return item;
    }
    const box = (group, w, h, d, color, x, y, z) => mesh(group, new T.BoxGeometry(w, h, d), color, x, y, z);
    function clear(group) {
      group.traverse(item => { if (item.geometry) item.geometry.dispose(); if (item.material) (Array.isArray(item.material) ? item.material : [item.material]).forEach(m => m.dispose()); }); group.clear();
    }
    function render() {
      camera.position.set(distance * Math.sin(pitch) * Math.sin(yaw), target.y + distance * Math.cos(pitch), distance * Math.sin(pitch) * Math.cos(yaw));
      camera.lookAt(target); renderer.render(scene, camera);
    }
    function rebuild(c) {
      const v = c.estimatedVehicleMM, p = c.mm, m = c.mounting, L = v.length / 1000, W = v.width / 1000, H = v.roofHeight / 1000;
      if (vehicle !== c.vehicle) {
        clear(body); vehicle = c.vehicle;
        box(body, W, 0.55, L, '#788b7b', 0, 0.85, 0);
        box(body, W * 0.82, H - 1.1, L * 0.57, '#455b55', 0, (H + 1.1) / 2, -L * 0.04);
        box(body, W * 0.87, 0.08, L * 0.61, '#788b7b', 0, H - 0.04, -L * 0.04);
        box(body, W * 0.8, 0.12, 0.05, '#d4dcbd', 0, 0.92, L / 2 + 0.02);
        for (const x of [-W / 2, W / 2]) for (const z of [-L * 0.31, L * 0.31]) {
          const wheel = mesh(body, new T.CylinderGeometry(0.36, 0.36, 0.24, 24), '#29312d', x, 0.4, z); wheel.rotation.z = Math.PI / 2;
          const hub = mesh(body, new T.CylinderGeometry(0.18, 0.18, 0.25, 18), '#a0aaa1', x, 0.4, z); hub.rotation.z = Math.PI / 2;
        }
        for (const x of [-m.railTrack / 2000, m.railTrack / 2000]) box(body, 0.035, 0.05, 2.6, '#353f39', x, H + 0.025, 0);
      }
      clear(gear); const w = p.width / 1000, l = p.length / 1000, t = p.plateThickness / 1000, deck = H + 0.125 + t;
      for (const z of [-p.crossbarSpacing / 2000, p.crossbarSpacing / 2000]) {
        box(gear, m.crossbarWidth / 1000, 0.045, 0.045, '#444f47', 0, H + 0.1025, z);
        for (const x of [-m.railTrack / 2000, m.railTrack / 2000]) box(gear, 0.05, 0.08, 0.05, '#58675d', x, H + 0.04, z);
      }
      m.plates.forEach(plate => {
        const s = new T.Shape(), hw = m.plateWidth / 2000;
        s.moveTo(-hw, -0.07); s.lineTo(hw, -0.07); s.lineTo(hw, 0.07); s.lineTo(-hw, 0.07); s.closePath();
        for (const sign of [-1, 1]) { const hole = new T.Path(); hole.absarc(sign * p.holeSpacing / 2000, 0, 0.006, 0, Math.PI * 2, true); s.holes.push(hole); }
        const plateMesh = mesh(gear, new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 16 }), '#d6a552', plate.x / 1000, H + 0.125, plate.z / 1000); plateMesh.rotation.x = -Math.PI / 2;
      });
      box(gear, w, 0.035, l, '#536858', 0, deck + 0.0175, 0);
      if (c.type === 'rack') {
        for (const x of [-w / 2 + 0.015, w / 2 - 0.015]) box(gear, 0.03, 0.16, l, '#344e3f', x, deck + 0.115, 0);
        for (const z of [-l / 2 + 0.015, l / 2 - 0.015]) box(gear, w, 0.16, 0.03, '#344e3f', 0, deck + 0.115, z);
      }
      if (c.type === 'tent') {
        box(gear, w - 0.06, 1, l - 0.06, '#bba87a', 0, deck + 0.535, 0);
        box(gear, (w - 0.06) * 0.45, 0.42, 0.012, '#3d554b', 0, deck + 0.65, (l - 0.06) / 2 + 0.008);
      }
      if (c.type === 'awning') {
        box(gear, 0.9, 0.035, l, '#bba87a', w / 2 + 0.48, deck + 0.2025, 0);
        for (const z of [-l / 2 + 0.1, l / 2 - 0.1]) {
          box(gear, 0.03, 0.15, 0.03, '#536858', w / 2 - 0.025, deck + 0.11, z);
          box(gear, 0.11, 0.025, 0.03, '#536858', w / 2 + 0.03, deck + 0.1725, z);
        }
        for (const z of [-l / 2 + 0.025, l / 2 - 0.025]) box(gear, 0.025, deck + 0.185, 0.025, '#536858', w / 2 + 0.915, (deck + 0.185) / 2, z);
      }
      render();
    }
    const zoom = factor => { distance = Math.max(4.5, Math.min(15, distance * factor)); render(); };
    const reset = () => { yaw = 0.75; pitch = 1.12; distance = 8; render(); };
    function resize() { const width = Math.max(host.clientWidth, 1); renderer.setSize(width, 420, false); camera.aspect = width / 420; camera.updateProjectionMatrix(); render(); }
    canvas.addEventListener('pointerdown', e => { pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      if (!pointers.has(e.pointerId)) return;
      const before = Array.from(pointers.values()), old = pointers.get(e.pointerId), next = { x: e.clientX, y: e.clientY };
      pointers.set(e.pointerId, next);
      if (pointers.size === 1) { yaw -= (next.x - old.x) * 0.008; pitch = Math.max(0.25, Math.min(1.5, pitch - (next.y - old.y) * 0.008)); render(); }
      else if (pointers.size === 2) { const after = Array.from(pointers.values()); const a = Math.hypot(before[0].x - before[1].x, before[0].y - before[1].y), b = Math.hypot(after[0].x - after[1].x, after[0].y - after[1].y); if (a > 0 && b > 0) zoom(a / b); }
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(name => canvas.addEventListener(name, e => pointers.delete(e.pointerId)));
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(Math.max(-1, Math.min(1, e.deltaY * 0.002)))); }, { passive: false });
    canvas.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', 'Home'].includes(e.key)) return; e.preventDefault();
      if (e.key === 'Home') reset(); else if (['+', '=', '-'].includes(e.key)) zoom(e.key === '-' ? 1.18 : 0.85);
      else { yaw += e.key === 'ArrowLeft' ? 0.12 : e.key === 'ArrowRight' ? -0.12 : 0; pitch = Math.max(0.25, Math.min(1.5, pitch + (e.key === 'ArrowUp' ? -0.1 : e.key === 'ArrowDown' ? 0.1 : 0))); render(); }
    });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); host.hidden = true; const status = document.getElementById('cfg-view-status'); if (status) status.textContent = 'WebGL потерял контекст. SVG-схема, параметры и экспорт доступны.'; });
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host); else window.addEventListener('resize', resize);
    rebuild(initial); resize(); return { rebuild, zoom, reset };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true }); else mount();
}());
