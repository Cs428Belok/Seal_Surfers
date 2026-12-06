const SKINS = [
  { id: 'default',   name: 'Обычный тюлень',   desc: 'Классический полярный бегун', price: 0 },
  { id: 'cap',       name: 'Тюлень в кепке',   desc: 'Красная бейсболка с козырьком', price: 150 },
  { id: 'tourist',   name: 'Тюлень-турист',    desc: 'Жёлтая панамка и гавайский шарф', price: 350 },
  { id: 'cool',      name: 'Крутой тюлень',    desc: 'Тёмные очки и золотая цепь', price: 600 },
  { id: 'pirate',    name: 'Тюлень-пират',     desc: 'Треуголка и повязка на глаз', price: 1000 },
  { id: 'ninja',     name: 'Тюлень-ниндзя',    desc: 'Чёрный костюм и красная повязка', price: 1600 },
  { id: 'monk',      name: 'Тюлень-монах',     desc: 'Коричневая ряса и капюшон', price: 2400 },
  { id: 'astronaut', name: 'Тюлень-космонавт', desc: 'Белый скафандр и шлем', price: 3500 },
  { id: 'king',      name: 'Король Севера',    desc: 'Золотой окрас и царская корона', price: 5000 },
  { id: 'cyber',     name: 'Кибер-тюлень (1%)', desc: 'Эксклюзив из сундука: неоновый панцирь', price: -1 }
];

const ROADS = [
  { id: 'ice',     name: 'Ледяная трасса', desc: 'Классический арктический лёд', price: 0 },
  { id: 'aurora',  name: 'Ночное сияние', desc: 'Полярная ночь и северное сияние', price: 400 },
  { id: 'beach',   name: 'Золотой пляж', desc: 'Тёплый песок и солнечный берег', price: 900 },
  { id: 'volcano', name: 'Огненный вулкан', desc: 'Чёрный обсидиан и горячая лава', price: 1800 },
  { id: 'neon',    name: 'Неоновый киберлёд', desc: 'Тёмный трек будущего с неоном', price: 3000 },
  { id: 'space',   name: 'Космос (5%)', desc: 'Эксклюзив из сундука: звёздная галактика', price: -1 }
];

let totalPoints = Number(localStorage.getItem('sealTotalPoints')) || 0;
let totalKeys = Number(localStorage.getItem('sealTotalKeys')) || 0;
let highScore = Number(localStorage.getItem('sealHighScore')) || 0;
let ownedSkins = JSON.parse(localStorage.getItem('sealOwnedSkins')) || ['default'];
let currentSkin = localStorage.getItem('sealCurrentSkin') || 'default';
let ownedRoads = JSON.parse(localStorage.getItem('sealOwnedRoads')) || ['ice'];
let currentRoad = localStorage.getItem('sealCurrentRoad') || 'ice';

let activeTab = 'skins';
let isPaused = false;
let lastChestReward = '';

function saveProgress() {
  localStorage.setItem('sealTotalPoints', totalPoints);
  localStorage.setItem('sealTotalKeys', totalKeys);
  localStorage.setItem('sealHighScore', highScore);
  localStorage.setItem('sealOwnedSkins', JSON.stringify(ownedSkins));
  localStorage.setItem('sealCurrentSkin', currentSkin);
  localStorage.setItem('sealOwnedRoads', JSON.stringify(ownedRoads));
  localStorage.setItem('sealCurrentRoad', currentRoad);
}

window.switchTab = function(tab) {
  activeTab = tab;
  document.getElementById('tab-skins').classList.toggle('active', tab === 'skins');
  document.getElementById('tab-roads').classList.toggle('active', tab === 'roads');
  document.getElementById('tab-chest').classList.toggle('active', tab === 'chest');
  renderShop();
};

function renderShop() {
  document.getElementById('shop-balance').textContent = totalPoints;
  document.getElementById('shop-keys').textContent = totalKeys;
  const list = document.getElementById('shop-list');
  list.innerHTML = '';

  if (activeTab === 'chest') {
    list.innerHTML = `
      <div class="chest-box">
        <div class="chest-icon">🧰</div>
        <div><b>Сундук Полярной Удачи</b></div>
        <div class="drop-rates">
          <div>🌟 <b>1%</b> — Скин <b>«Кибер-тюлень»</b> (эксклюзив)</div>
          <div>🌌 <b>5%</b> — Трасса <b>«Космос»</b> (эксклюзив)</div>
          <div>🐟 <b>94%</b> — Небольшой запас очков (<b>40–120 🐟</b>)</div>
        </div>
        <div class="drop-result">${lastChestReward}</div>
        <button class="open-chest-btn" ${totalKeys > 0 ? '' : 'disabled'} onclick="openChest()">
          Открыть за 1 🔑 (у тебя: ${totalKeys})
        </button>
      </div>
    `;
    return;
  }

  const items = activeTab === 'skins' ? SKINS : ROADS;
  const ownedList = activeTab === 'skins' ? ownedSkins : ownedRoads;
  const equippedId = activeTab === 'skins' ? currentSkin : currentRoad;

  items.forEach(item => {
    const isOwned = ownedList.includes(item.id);
    const isEquipped = equippedId === item.id;
    const card = document.createElement('div');
    card.className = 'item-card' + (isEquipped ? ' equipped' : '');

    let btn = '';
    if (isEquipped) btn = `<button class="item-action btn-equipped">Выбрано ✓</button>`;
    else if (isOwned) btn = `<button class="item-action btn-select" onclick="selectItem('${item.id}')">Надеть</button>`;
    else if (item.price < 0) btn = `<button class="item-action btn-buy" disabled>Только 🔑</button>`;
    else btn = `<button class="item-action btn-buy" ${totalPoints >= item.price ? '' : 'disabled'} onclick="buyItem('${item.id}')">${item.price} 🐟</button>`;

    card.innerHTML = `<div class="item-info"><h3>${item.name}</h3><p>${item.desc}</p></div>${btn}`;
    list.appendChild(card);
  });
}

window.openChest = function() {
  if (totalKeys <= 0) return;
  totalKeys--;

  const roll = Math.random() * 100;
  if (roll < 1) {
    // 1% шанс — скин Кибер-тюлень
    if (!ownedSkins.includes('cyber')) {
      ownedSkins.push('cyber');
      currentSkin = 'cyber';
      lastChestReward = '🎉 ДЖЕКПОТ (1%)! Выпал скин «Кибер-тюлень»!';
    } else {
      totalPoints += 1500;
      lastChestReward = '🌟 Дубликат Кибер-тюленя! Компенсация +1500 🐟';
    }
  } else if (roll < 6) {
    // 5% шанс (от 1% до 6%) — трасса Космос
    if (!ownedRoads.includes('space')) {
      ownedRoads.push('space');
      currentRoad = 'space';
      lastChestReward = '🌌 РЕДКОСТЬ (5%)! Выпала трасса «Космос»!';
    } else {
      totalPoints += 600;
      lastChestReward = '🌌 Дубликат трассы «Космос»! Компенсация +600 🐟';
    }
  } else {
    // 94% шанс — небольшое количество очков (40..120)
    const bonus = Math.floor(Math.random() * 81) + 40;
    totalPoints += bonus;
    lastChestReward = `🐟 Выпало +${bonus} очков!`;
  }

  saveProgress();
  if (window.updateHUD) updateHUD();
  renderShop();
};

window.buyItem = function(id) {
  const items = activeTab === 'skins' ? SKINS : ROADS;
  const ownedList = activeTab === 'skins' ? ownedSkins : ownedRoads;
  const item = items.find(i => i.id === id);
  if (!item || item.price < 0 || ownedList.includes(id) || totalPoints < item.price) return;

  totalPoints -= item.price;
  ownedList.push(id);
  if (activeTab === 'skins') currentSkin = id;
  else currentRoad = id;
  saveProgress();
  if (window.updateHUD) updateHUD();
  renderShop();
};

window.selectItem = function(id) {
  if (activeTab === 'skins' && ownedSkins.includes(id)) currentSkin = id;
  if (activeTab === 'roads' && ownedRoads.includes(id)) currentRoad = id;
  saveProgress();
  renderShop();
};

document.getElementById('shop-btn').addEventListener('click', () => {
  isPaused = true;
  lastChestReward = '';
  renderShop();
  document.getElementById('shop-modal').style.display = 'flex';
});

document.getElementById('close-shop').addEventListener('click', () => {
  document.getElementById('shop-modal').style.display = 'none';
  isPaused = false;
});
