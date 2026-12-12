(() => {
  'use strict';
  const STORAGE_KEY = 'spendwise.expenses.v1';
  const categories = [
    { name: 'Food', icon: '☕' }, { name: 'Transport', icon: '↗' }, { name: 'Shopping', icon: '◇' },
    { name: 'Bills', icon: '▤' }, { name: 'Health', icon: '＋' }, { name: 'Other', icon: '✳' }
  ];
  const $ = (selector) => document.querySelector(selector);
  const form = $('#expense-form');
  const list = $('#transaction-list');
  const monthFilter = $('#month-filter');
  const categoryFilters = $('#category-filters');
  const message = $('#form-message');
  let expenses = loadExpenses();
  let selectedCategory = 'all';

  function loadExpenses() {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(value) ? value.filter(isValidExpense) : [];
    } catch { return []; }
  }
  function isValidExpense(item) {
    return item && typeof item.id === 'string' && typeof item.title === 'string' && Number.isFinite(Number(item.amount)) && Number(item.amount) > 0 && /^\d{4}-\d{2}-\d{2}$/.test(item.date) && categories.some(c => c.name === item.category);
  }
  function persist() { localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses)); }
  function todayISO() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  }
  function monthKey(date) { return date.slice(0,7); }
  function formatMoney(value) {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);
  }
  function formatDate(value) {
    return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00`));
  }
  function escapeHTML(value) {
    return value.replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  }
  function setupForm() {
    $('#expense-date').value = todayISO();
    $('#today-label').textContent = new Intl.DateTimeFormat('en-IN',{weekday:'short',day:'numeric',month:'short'}).format(new Date());
    $('#month-label').textContent = new Intl.DateTimeFormat('en-IN',{month:'long'}).format(new Date()) + ' spending';
    const picker = $('#category-picker');
    categories.forEach((category, index) => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = `pick-category${index===0?' selected':''}`;
      button.dataset.category = category.name; button.innerHTML = `<span>${category.icon}</span>${category.name}`;
      button.addEventListener('click', () => {
        picker.querySelectorAll('.pick-category').forEach(el => el.classList.toggle('selected', el === button));
        $('#expense-category').value = category.name;
      });
      picker.append(button);
    });
    categoryFilters.innerHTML = `<button type="button" class="category-chip selected" data-category="all">All categories</button>` + categories.map(c => `<button type="button" class="category-chip" data-category="${c.name}">${c.name}</button>`).join('');
    categoryFilters.addEventListener('click', event => {
      const button = event.target.closest('[data-category]'); if (!button) return;
      selectedCategory = button.dataset.category;
      categoryFilters.querySelectorAll('.category-chip').forEach(el => el.classList.toggle('selected', el === button));
      render();
    });
    monthFilter.addEventListener('change', render);
    $('#clear-filter').addEventListener('click', () => { monthFilter.value='all'; selectedCategory='all'; categoryFilters.querySelectorAll('.category-chip').forEach(el => el.classList.toggle('selected',el.dataset.category==='all')); render(); });
    form.addEventListener('submit', addExpense);
    list.addEventListener('click', event => {
      const button = event.target.closest('[data-delete]'); if (!button) return;
      expenses = expenses.filter(expense => expense.id !== button.dataset.delete); persist(); render();
    });
  }
  function addExpense(event) {
    event.preventDefault(); message.textContent = ''; message.classList.remove('success');
    const title = $('#expense-title').value.trim();
    const amount = Number($('#expense-amount').value);
    const date = $('#expense-date').value;
    const category = $('#expense-category').value;
    if (!title) { message.textContent='Add a short description for this expense.'; $('#expense-title').focus(); return; }
    if (!Number.isFinite(amount) || amount <= 0) { message.textContent='Enter an amount greater than zero.'; $('#expense-amount').focus(); return; }
    if (!date || date > todayISO()) { message.textContent='Choose a valid date today or earlier.'; $('#expense-date').focus(); return; }
    expenses.push({ id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`, title, amount, date, category });
    persist(); form.reset(); $('#expense-date').value=todayISO(); $('#expense-category').value='Food';
    $('#category-picker').querySelectorAll('.pick-category').forEach(el => el.classList.toggle('selected',el.dataset.category==='Food'));
    message.textContent='Expense added successfully.'; message.classList.add('success');
    monthFilter.value='all'; selectedCategory='all'; categoryFilters.querySelectorAll('.category-chip').forEach(el=>el.classList.toggle('selected',el.dataset.category==='all'));
    render(); $('#expense-title').focus();
  }
  function render() {
    const currentMonth = todayISO().slice(0,7);
    const monthExpenses = expenses.filter(expense => monthKey(expense.date) === currentMonth);
    const total = expenses.reduce((sum,expense)=>sum+Number(expense.amount),0);
    const monthTotal = monthExpenses.reduce((sum,expense)=>sum+Number(expense.amount),0);
    $('#total-spending').textContent = formatMoney(total);
    $('#month-spending').textContent = formatMoney(monthTotal);
    $('#expense-count').textContent = String(expenses.length);
    $('#month-count').textContent = `${monthExpenses.length} expense${monthExpenses.length===1?'':'s'} this month`;
    $('#month-progress-fill').style.width = `${monthTotal ? Math.min(100, monthTotal/(monthTotal+5000)*100) : 0}%`;
    updateInsight(monthExpenses, monthTotal);
    updateMonths();
    const selectedMonth = monthFilter.value;
    const filtered = expenses.filter(expense => (selectedMonth==='all' || monthKey(expense.date)===selectedMonth) && (selectedCategory==='all' || expense.category===selectedCategory)).sort((a,b)=>b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    $('#result-count').textContent = `${filtered.length} transaction${filtered.length===1?'':'s'}`;
    if (!filtered.length) {
      const hasExpenses = expenses.length > 0;
      list.innerHTML = `<div class="empty-state"><span class="empty-graphic">${hasExpenses?'⌕':'＋'}</span><strong>${hasExpenses?'No matching expenses':'Nothing here yet'}</strong><p>${hasExpenses?'Try changing your filters.':'Add your first expense to get started.'}</p></div>`;
      return;
    }
    list.innerHTML = filtered.map(expense => {
      const category = categories.find(item=>item.name===expense.category);
      return `<div class="transaction-row"><div class="transaction-main"><span class="category-icon" data-category="${expense.category}">${category.icon}</span><div class="transaction-copy"><div class="transaction-title">${escapeHTML(expense.title)}</div><div class="transaction-meta"><span>${formatDate(expense.date)}</span><span>·</span><span class="meta-category">${expense.category}</span></div></div></div><span class="transaction-amount">−${formatMoney(Number(expense.amount))}</span><button type="button" class="delete-button" data-delete="${expense.id}" aria-label="Delete ${escapeHTML(expense.title)}">×</button></div>`;
    }).join('');
  }
  function updateMonths() {
    const current = monthFilter.value;
    const keys = [...new Set(expenses.map(expense=>monthKey(expense.date)))].sort().reverse();
    monthFilter.innerHTML = '<option value="all">All time</option>' + keys.map(key => {
      const date = new Date(`${key}-01T00:00:00`);
      return `<option value="${key}">${new Intl.DateTimeFormat('en-IN',{month:'short',year:'numeric'}).format(date)}</option>`;
    }).join('');
    monthFilter.value = keys.includes(current) ? current : 'all';
  }
  function updateInsight(monthExpenses, monthTotal) {
    const insight = $('#insight-text');
    if (!monthExpenses.length) { insight.textContent='Every expense tells a story. Start tracking to see yours.'; return; }
    const buckets = monthExpenses.reduce((result, expense) => { result[expense.category]=(result[expense.category]||0)+Number(expense.amount); return result; },{});
    const top = Object.entries(buckets).sort((a,b)=>b[1]-a[1])[0];
    insight.textContent = `${top[0]} is your biggest category this month at ${formatMoney(top[1])}. You’ve logged ${monthExpenses.length} expense${monthExpenses.length===1?'':'s'} so far.`;
  }
  setupForm(); render();
})();
