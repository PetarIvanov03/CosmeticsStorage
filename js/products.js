// Product inventory: CRUD, search, category filter. Persists to data/products.json.
const Products = (() => {
  const PATH = 'data/products.json';
  const LOW_STOCK_THRESHOLD = 3;

  let products = [];
  let sha = null;
  let searchTerm = '';
  let categoryFilter = '';

  const listEl = document.getElementById('product-list');
  const emptyEl = document.getElementById('product-empty');
  const searchInput = document.getElementById('product-search');
  const categorySelect = document.getElementById('category-filter');
  const categorySuggestions = document.getElementById('category-suggestions');

  const modalId = 'product-modal';
  const modalTitle = document.getElementById('product-modal-title');
  const form = document.getElementById('product-form');
  const formError = document.getElementById('product-form-error');
  const idField = document.getElementById('product-id');
  const nameField = document.getElementById('product-name');
  const categoryField = document.getElementById('product-category');
  const urlField = document.getElementById('product-url');
  const quantityField = document.getElementById('product-quantity');
  const costField = document.getElementById('product-cost');
  const sellField = document.getElementById('product-sell');

  function money(n) {
    return `€${Number(n || 0).toFixed(2)}`;
  }

  function genId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  async function init() {
    try {
      const result = await GitHubAPI.getFile(PATH);
      products = result.data || [];
      sha = result.sha;
      renderCategoryOptions();
      render();
    } catch (err) {
      if (err.message !== 'Authentication failed') {
        UI.toast(err.message || 'Failed to load products.', 'error');
      }
    }
  }

  function getAll() {
    return products;
  }

  function getById(id) {
    return products.find((p) => p.id === id);
  }

  function renderCategoryOptions() {
    const categories = [...new Set(products.map((p) => p.category).filter(Boolean))].sort();
    const currentValue = categorySelect.value;
    categorySelect.innerHTML = '<option value="">All categories</option>' +
      categories.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    categorySelect.value = categories.includes(currentValue) ? currentValue : '';

    categorySuggestions.innerHTML = categories.map((c) => `<option value="${escapeHtml(c)}">`).join('');
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
  }

  function getFiltered() {
    return products.filter((p) => {
      const matchesSearch = !searchTerm || p.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = !categoryFilter || p.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }

  function render() {
    const filtered = getFiltered();
    emptyEl.classList.toggle('hidden', filtered.length > 0 || products.length > 0);
    if (products.length > 0 && filtered.length === 0) {
      listEl.innerHTML = '<p class="empty-state">No products match your search/filter.</p>';
    } else {
      listEl.innerHTML = filtered.map(renderCard).join('');
    }
    Sales.refreshProductFilterOptions();
  }

  function renderCard(p) {
    const lowStock = Number(p.quantity) <= LOW_STOCK_THRESHOLD;
    return `
      <div class="product-card" data-id="${p.id}">
        <div class="product-card-header">
          <span class="product-name">${escapeHtml(p.name)}</span>
          ${p.category ? `<span class="product-category-tag">${escapeHtml(p.category)}</span>` : ''}
        </div>
        <div class="product-meta">
          <span>Qty: <strong class="${lowStock ? 'qty-low' : ''}">${p.quantity}</strong></span>
          <span>Cost: <strong>${money(p.costPrice)}</strong></span>
          <span>Sell: <strong>${money(p.sellPrice)}</strong></span>
        </div>
        ${p.productUrl ? `<a class="product-link" href="${escapeHtml(p.productUrl)}" target="_blank" rel="noopener">View product ↗</a>` : ''}
        <div class="product-actions">
          <button class="btn btn-primary btn-sm" data-action="sell" data-id="${p.id}">Sell</button>
          <button class="btn btn-ghost btn-sm" data-action="edit" data-id="${p.id}">Edit</button>
          <button class="btn btn-danger btn-sm" data-action="delete" data-id="${p.id}">Delete</button>
        </div>
      </div>
    `;
  }

  function openAddModal() {
    form.reset();
    idField.value = '';
    modalTitle.textContent = 'Add Product';
    formError.classList.add('hidden');
    UI.openModal(modalId);
  }

  function openEditModal(id) {
    const p = getById(id);
    if (!p) return;
    idField.value = p.id;
    nameField.value = p.name;
    categoryField.value = p.category || '';
    urlField.value = p.productUrl || '';
    quantityField.value = p.quantity;
    costField.value = p.costPrice ?? '';
    sellField.value = p.sellPrice;
    modalTitle.textContent = 'Edit Product';
    formError.classList.add('hidden');
    UI.openModal(modalId);
  }

  async function persist(commitMessage) {
    const newSha = await GitHubAPI.saveFile(PATH, products, sha, commitMessage);
    sha = newSha;
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    formError.classList.add('hidden');

    const name = nameField.value.trim();
    const quantity = Number(quantityField.value);
    const sellPrice = Number(sellField.value);

    if (!name || Number.isNaN(quantity) || Number.isNaN(sellPrice)) {
      formError.textContent = 'Name, quantity, and sell price are required.';
      formError.classList.remove('hidden');
      return;
    }

    const id = idField.value;
    const now = new Date().toISOString();

    const productData = {
      name,
      category: categoryField.value.trim(),
      productUrl: urlField.value.trim(),
      quantity,
      costPrice: costField.value ? Number(costField.value) : 0,
      sellPrice,
      updatedAt: now,
    };

    const previousProducts = products;
    try {
      if (id) {
        products = products.map((p) => (p.id === id ? { ...p, ...productData } : p));
      } else {
        products = [...products, { id: genId(), ...productData, createdAt: now }];
      }

      UI.toast('Saving...', 'info', 1500);
      await persist(id ? `Update product: ${name}` : `Add product: ${name}`);
      renderCategoryOptions();
      render();
      UI.closeModal(modalId);
      UI.toast('Saved', 'success');
    } catch (err) {
      products = previousProducts;
      if (err.message !== 'Authentication failed') {
        UI.toast(err.message || 'Failed to save product.', 'error');
      }
    }
  }

  async function deleteProduct(id) {
    const p = getById(id);
    if (!p) return;
    if (!confirm(`Are you sure you want to delete "${p.name}"?`)) return;

    const previousProducts = products;
    try {
      products = products.filter((x) => x.id !== id);
      UI.toast('Saving...', 'info', 1500);
      await persist(`Delete product: ${p.name}`);
      renderCategoryOptions();
      render();
      UI.toast('Saved', 'success');
    } catch (err) {
      products = previousProducts;
      if (err.message !== 'Authentication failed') {
        UI.toast(err.message || 'Failed to delete product.', 'error');
      }
    }
  }

  // Called by Sales after a sale — decrements quantity and persists.
  async function decrementQuantity(id, amount) {
    products = products.map((p) => (p.id === id ? { ...p, quantity: p.quantity - amount, updatedAt: new Date().toISOString() } : p));
    await persist(`Sell ${amount} unit(s) of product ${id}`);
    renderCategoryOptions();
    render();
  }

  function bindEvents() {
    searchInput.addEventListener('input', () => {
      searchTerm = searchInput.value;
      render();
    });

    categorySelect.addEventListener('change', () => {
      categoryFilter = categorySelect.value;
      render();
    });

    document.getElementById('add-product-btn').addEventListener('click', openAddModal);

    form.addEventListener('submit', handleFormSubmit);

    listEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const id = btn.getAttribute('data-id');
      const action = btn.getAttribute('data-action');
      if (action === 'edit') openEditModal(id);
      else if (action === 'delete') deleteProduct(id);
      else if (action === 'sell') Sales.openSellModal(id);
    });
  }

  bindEvents();

  return { init, getAll, getById, decrementQuantity };
})();
