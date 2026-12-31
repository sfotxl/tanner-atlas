window.mountPacking = (() => {
  const key = 'tanner-atlas.packing.v1';
  const climates = {
    Hot: ['Lightweight shirts', 'Shorts', 'Swimsuit', 'Sandals', 'Insect repellent', 'Light evening layer'],
    Cold: ['Thermal base layers', 'Sweater or fleece', 'Warm pants', 'Insulated coat', 'Gloves', 'Scarf', 'Waterproof boots']
  };
  let state = {}, available = true;
  try { state = JSON.parse(localStorage.getItem(key)) || {}; }
  catch { available = false; }

  return function mount(root) {
    const climate = state.active === 'Cold' ? 'Cold' : 'Hot';
    const trip = state[climate] ||= { days: 1, packed: {} };
    const groups = {
      'Travel essentials': ['Phone', 'Wallet', 'Passport', '$100 cash', 'Medicine', 'House keys'],
      'Electronics & comfort': ['Phone charger', 'Garmin charger', 'Headphones', 'Book', 'Eye mask for sleeping', 'Snacks', 'Reusable water bottle'],
      'Everyday clothing': ['Underwear', 'Socks', 'Sunglasses', climate === 'Hot' ? 'Sun hat' : 'Warm hat', 'Sleepwear', 'Walking shoes'],
      'Toiletries': ['Toothbrush', 'Toothpaste', 'Deodorant', 'Sunscreen', 'Lip balm'],
      [climate + ' weather']: climates[climate]
    };
    root.innerHTML = `
      <a class="back" href="#/">← All departures</a>
      <div class="fishhero"><div class="eyebrow">Trip planning</div><h1>Packing list</h1></div>
      <div class="pack-controls">
        ${Object.keys(climates).map(c => `<button data-climate="${c}" aria-pressed="${c === climate}">${c}</button>`).join('')}
        <label>Trip days <input type="number" min="1" max="999" required value="1"></label>
      </div>
      <p class="fishnote">One pair of socks per day and one pair of underwear per day plus two extra.</p>
      <div class="pack-heading"><strong aria-live="polite"></strong><button data-reset>Reset ${climate.toLowerCase()} list</button></div>
      <progress aria-label="Packing progress"></progress>
      <div class="pack-grid"></div><p class="fishnote" data-storage></p>`;
    const find = selector => root.querySelector(selector);
    const days = find('input');
    days.value = trip.days;
    const items = Object.values(groups).flat();
    function update() {
      const count = items.filter(item => trip.packed[item]).length;
      find('strong').textContent = count + ' of ' + items.length + ' packed';
      find('progress').max = items.length;
      find('progress').value = count;
      find('[data-storage]').textContent = available ? 'Each list is saved separately in this browser.' : 'Browser storage unavailable. Changes may be lost on reload.';
    }
    function save() {
      try { localStorage.setItem(key, JSON.stringify(state)); }
      catch { available = false; }
      update();
    }
    const quantities = {};
    function refreshPairs() {
      quantities.Underwear.textContent = 'Underwear × ' + (trip.days + 2);
      quantities.Socks.textContent = 'Socks × ' + trip.days;
    }
    for (const [title, list] of Object.entries(groups)) {
      const section = document.createElement('div');
      section.className = 'pack-group';
      section.innerHTML = `<h2 class="eyebrow">${title}</h2>`;
      for (const item of list) {
        const label = document.createElement('label');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = !!trip.packed[item];
        box.onchange = () => { trip.packed[item] = box.checked; save(); };
        const name = document.createElement('span');
        name.textContent = item;
        quantities[item] = name;
        label.append(box, name);
        section.append(label);
      }
      find('.pack-grid').append(section);
    }
    days.oninput = () => {
      if (!days.validity.valid) return;
      trip.days = days.valueAsNumber;
      refreshPairs();
      save();
    };
    days.onblur = () => { days.value = trip.days; };
    for (const button of root.querySelectorAll('[data-climate]')) {
      button.onclick = () => {
        state.active = button.dataset.climate;
        save();
        mount(root);
        find('[aria-pressed=true]').focus({preventScroll:true});
      };
    }
    find('[data-reset]').onclick = () => {
      if (!confirm('Clear all checkmarks on the ' + climate.toLowerCase() + ' list?')) return;
      trip.packed = {};
      save();
      mount(root);
    };
    refreshPairs();
    update();
  };
})();
