document.addEventListener('DOMContentLoaded', () => {
  const STORAGE_KEY = 'grid_sheet_minimal_v1';
  const grid = document.getElementById('grid');
  const titleEl = document.getElementById('doc-title');
  const statusEl = document.getElementById('save-status');
  const btnAdd = document.getElementById('btn-add');
  const btnDel = document.getElementById('btn-del');
  const overlay = document.getElementById('overlay');
  const tplMenu = document.getElementById('tpl-menu');
  const tplList = document.getElementById('tpl-list');
  
  // Считываем все <template> из index.html
  const templates = {};
  document.querySelectorAll('template[data-tpl]').forEach(t => {
    const id = t.dataset.tpl;
    templates[id] = { id, name: t.dataset.name || id, el: t };
  });
  
  let currentTpl = Object.keys(templates)[0];
  let activeIndex = null;
  let state = {
    title: 'Новая таблица',
    rows: [
      { tpl: 'header', cols: ['Раздел 1'] },
      { tpl: 'row', cols: ['Пункт 1', 'Описание'] }
    ]
  };
  
  // Загрузка из памяти
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.rows)) state = saved;
  } catch (e) {}
  
  titleEl.textContent = state.title;
  
  // Автосохранение
  let timer;
  
  function save() {
    statusEl.textContent = 'Сохранение...';
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        state.title = titleEl.textContent;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        statusEl.textContent = 'Сохранено';
      } catch (e) {
        statusEl.textContent = 'Не сохранено';
      }
    }, 250);
  }
  
  // Выделение активной строки
  function setActive(index) {
    activeIndex = index;
    grid.querySelectorAll('.row-group').forEach((g, i) => {
      g.classList.toggle('active', i === index);
    });
  }
  
  // Отрисовка таблицы по HTML-шаблонам
  function render() {
    grid.innerHTML = '';
    state.rows.forEach((row, rIdx) => {
      const tpl = templates[row.tpl] || templates[Object.keys(templates)[0]];
      const clone = tpl.el.content.cloneNode(true);
      const group = clone.querySelector('.row-group');
      if (rIdx === activeIndex) group.classList.add('active');
      
      group.querySelectorAll('.cell').forEach((cell, cIdx) => {
        const col = cell.dataset.col !== undefined ? Number(cell.dataset.col) : cIdx;
        if (row.cols[col] !== undefined) cell.textContent = row.cols[col];
        
        cell.addEventListener('pointerdown', () => setActive(rIdx));
        cell.addEventListener('focus', () => setActive(rIdx));
        cell.addEventListener('input', () => {
          state.rows[rIdx].cols[col] = cell.textContent;
          save();
        });
      });
      
      grid.appendChild(clone);
    });
  }
  
  // Добавление 1 строки (под активной или внизу) БЕЗ вызова клавиатуры
  function addRow() {
    if (document.activeElement) document.activeElement.blur();
    const newRow = { tpl: currentTpl, cols: [] };
    
    if (activeIndex !== null && state.rows[activeIndex]) {
      activeIndex += 1;
      state.rows.splice(activeIndex, 0, newRow);
    } else {
      state.rows.push(newRow);
      window.scrollTo(0, document.body.scrollHeight);
    }
    render();
    save();
  }
  
  // Удаление 1 строки (активной или нижней) БЕЗ вызова клавиатуры
  function deleteRow() {
    if (!state.rows.length) return;
    if (document.activeElement) document.activeElement.blur();
    
    if (activeIndex !== null && state.rows[activeIndex]) {
      state.rows.splice(activeIndex, 1);
      if (activeIndex >= state.rows.length) {
        activeIndex = state.rows.length ? state.rows.length - 1 : null;
      }
    } else {
      state.rows.pop();
    }
    render();
    save();
  }
  
  // Меню выбора шаблонов по долгому нажатию на кнопку "+"
  Object.values(templates).forEach(t => {
    const item = document.createElement('div');
    item.className = 'tpl-option';
    item.textContent = t.name;
    item.addEventListener('click', () => {
      currentTpl = t.id;
      btnAdd.textContent = `+ ${t.name}`;
      closeMenu();
    });
    tplList.appendChild(item);
  });
  
  function closeMenu() {
    overlay.style.display = 'none';
    tplMenu.style.display = 'none';
  }
  
  let holdTimer = null;
  let longPressed = false;
  
  btnAdd.addEventListener('pointerdown', () => {
    longPressed = false;
    holdTimer = setTimeout(() => {
      longPressed = true;
      if (navigator.vibrate) navigator.vibrate(35);
      overlay.style.display = 'block';
      tplMenu.style.display = 'block';
    }, 450);
  });
  
  btnAdd.addEventListener('pointerup', () => {
    clearTimeout(holdTimer);
    if (!longPressed) addRow();
  });
  
  btnAdd.addEventListener('pointercancel', () => clearTimeout(holdTimer));
  btnAdd.addEventListener('contextmenu', e => e.preventDefault());
  
  btnDel.addEventListener('click', deleteRow);
  overlay.addEventListener('click', closeMenu);
  titleEl.addEventListener('input', save);
  
  // Клик по шапке или пустому месту снимает выделение активной строки
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('.grid-table') && !e.target.closest('.bottom-bar') && !e.target.closest('.tpl-menu')) {
      setActive(null);
    }
  });
  
  render();
});