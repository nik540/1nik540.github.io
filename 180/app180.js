document.addEventListener('DOMContentLoaded', () => {
  const STORAGE_KEY = 'grid_sheet_minimal_v6';
  const grid = document.getElementById('grid');
  const titleEl = document.getElementById('doc-title');
  const statusEl = document.getElementById('save-status');
  const btnAdd = document.getElementById('btn-add');
  const btnDel = document.getElementById('btn-del');
  const overlay = document.getElementById('overlay');
  const tplMenu = document.getElementById('tpl-menu');
  const tplList = document.getElementById('tpl-list');
  const convertList = document.getElementById('convert-list');
  const convertSection = document.getElementById('convert-section');
  const btnUndo = document.getElementById('btn-undo');
  const btnRedo = document.getElementById('btn-redo');
  
  const templates = {};
  document.querySelectorAll('template[data-tpl]').forEach(t => {
    const id = t.dataset.tpl;
    templates[id] = { id, name: t.dataset.name || id, el: t };
  });
  
  let currentTpl = Object.keys(templates)[0];
  let activeIndex = null;
  let history = [];
  let redoStack = [];
  let textChangedSinceFocus = false;
  
  let state = {
    title: 'Новая таблица',
    rows: [
      { tpl: 'header', cols: ['Раздел 1'] },
      { tpl: 'row', cols: ['Пункт 1', 'Описание'] },
      { tpl: 'darkblock', cols: [{ text: 'Параметр' }, { text: 'Значение' }] }
    ]
  };
  
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.rows)) state = saved;
  } catch (e) {}
  
  titleEl.textContent = state.title;
  
  function getSnapshot() {
    state.title = titleEl.textContent;
    return JSON.stringify({ state, activeIndex });
  }
  
  function applySnapshot(snapshot) {
    const data = JSON.parse(snapshot);
    state = data.state;
    activeIndex = data.activeIndex;
    titleEl.textContent = state.title;
    render();
    save();
    closeMenu();
  }
  
  function pushHistory() {
    history.push(getSnapshot());
    if (history.length > 30) history.shift();
    redoStack = [];
  }
  
  function undo() {
    if (!history.length) return;
    redoStack.push(getSnapshot());
    applySnapshot(history.pop());
  }
  
  function redo() {
    if (!redoStack.length) return;
    history.push(getSnapshot());
    applySnapshot(redoStack.pop());
  }
  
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
  
  function setActive(index) {
    activeIndex = index;
    grid.querySelectorAll('.row-group').forEach((g, i) => {
      g.classList.toggle('active', i === index);
    });
  }
  
  function bindEditable(el, rIdx, onUpdate) {
    el.spellcheck = false;
    el.setAttribute('spellcheck', 'false');
    el.addEventListener('pointerdown', () => setActive(rIdx));
    el.addEventListener('focus', () => {
      setActive(rIdx);
      textChangedSinceFocus = false;
    });
    el.addEventListener('input', () => {
      if (!textChangedSinceFocus) {
        pushHistory();
        textChangedSinceFocus = true;
      }
      onUpdate(el.innerHTML);
      save();
    });
  }
  
  function render() {
    grid.innerHTML = '';
    state.rows.forEach((row, rIdx) => {
      const tpl = templates[row.tpl] || templates[Object.keys(templates)[0]];
      const clone = tpl.el.content.cloneNode(true);
      const group = clone.querySelector('.row-group');
      if (rIdx === activeIndex) group.classList.add('active');
      
      group.querySelectorAll('.cell').forEach((cell, cIdx) => {
        const col = cell.dataset.col !== undefined ? Number(cell.dataset.col) : cIdx;
        const fields = cell.querySelectorAll('[data-field]');
        
        if (fields.length > 0) {
          cell.addEventListener('pointerdown', () => setActive(rIdx));
          cell.addEventListener('click', e => {
            if (e.target === cell && fields[0]) fields[0].focus();
          });
          
          if (typeof row.cols[col] !== 'object' || row.cols[col] === null) {
            const oldText = row.cols[col];
            row.cols[col] = {};
            if (oldText) row.cols[col][fields[0].dataset.field] = oldText;
          }
          
          fields.forEach(fieldEl => {
            const key = fieldEl.dataset.field;
            if (row.cols[col][key] !== undefined) {
              fieldEl.innerHTML = row.cols[col][key];
            } else {
              row.cols[col][key] = fieldEl.innerHTML;
            }
            bindEditable(fieldEl, rIdx, val => {
              state.rows[rIdx].cols[col][key] = val;
            });
          });
        } else {
          if (typeof row.cols[col] === 'object' && row.cols[col] !== null) {
            row.cols[col] = Object.values(row.cols[col]).filter(Boolean).join(' ');
          }
          if (row.cols[col] !== undefined) {
            cell.innerHTML = row.cols[col];
          } else {
            row.cols[col] = cell.innerHTML;
          }
          bindEditable(cell, rIdx, val => {
            state.rows[rIdx].cols[col] = val;
          });
        }
      });
      
      grid.appendChild(clone);
    });
  }
  
  function addRow() {
    if (document.activeElement) document.activeElement.blur();
    pushHistory();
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
  
  function deleteRow() {
    if (!state.rows.length) return;
    if (document.activeElement) document.activeElement.blur();
    pushHistory();
    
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
  
  function changeActiveRowFormat(newTplId) {
    if (activeIndex === null || !state.rows[activeIndex]) return;
    if (state.rows[activeIndex].tpl === newTplId) {
      closeMenu();
      return;
    }
    pushHistory();
    state.rows[activeIndex].tpl = newTplId;
    render();
    save();
    closeMenu();
  }
  
  Object.values(templates).forEach(t => {
    const addOpt = document.createElement('div');
    addOpt.className = 'option';
    addOpt.dataset.tplId = t.id;
    addOpt.textContent = t.name;
    addOpt.addEventListener('click', () => {
      currentTpl = t.id;
      btnAdd.textContent = `+ ${t.name}`;
      closeMenu();
    });
    tplList.appendChild(addOpt);
    
    const convOpt = document.createElement('div');
    convOpt.className = 'option';
    convOpt.dataset.tplId = t.id;
    convOpt.textContent = `→ ${t.name}`;
    convOpt.addEventListener('click', () => changeActiveRowFormat(t.id));
    convertList.appendChild(convOpt);
  });
  
  function openMenu() {
    if (document.activeElement) document.activeElement.blur();
    
    tplList.querySelectorAll('.option').forEach(el => {
      el.classList.toggle('selected', el.dataset.tplId === currentTpl);
    });
    
    const hasActive = activeIndex !== null && Boolean(state.rows[activeIndex]);
    convertSection.style.display = hasActive ? 'block' : 'none';
    if (hasActive) {
      const currentActiveTpl = state.rows[activeIndex].tpl;
      convertList.querySelectorAll('.option').forEach(el => {
        el.classList.toggle('selected', el.dataset.tplId === currentActiveTpl);
      });
    }
    
    btnUndo.classList.toggle('disabled', history.length === 0);
    btnRedo.classList.toggle('disabled', redoStack.length === 0);
    
    overlay.style.display = 'block';
    tplMenu.style.display = 'block';
  }
  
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
      openMenu();
    }, 450);
  });
  
  btnAdd.addEventListener('pointerup', () => {
    clearTimeout(holdTimer);
    if (!longPressed) addRow();
  });
  
  btnAdd.addEventListener('pointercancel', () => clearTimeout(holdTimer));
  btnAdd.addEventListener('contextmenu', e => e.preventDefault());
  
  btnDel.addEventListener('click', deleteRow);
  btnUndo.addEventListener('click', undo);
  btnRedo.addEventListener('click', redo);
  overlay.addEventListener('click', closeMenu);
  
  titleEl.addEventListener('focus', () => { textChangedSinceFocus = false; });
  titleEl.addEventListener('input', () => {
    if (!textChangedSinceFocus) {
      pushHistory();
      textChangedSinceFocus = true;
    }
    save();
  });
  
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('.grid-table') && !e.target.closest('.bottom-bar') && !e.target.closest('.menu')) {
      setActive(null);
    }
  });
  
  render();
});