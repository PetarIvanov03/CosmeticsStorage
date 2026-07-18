// Sales recording and sales history. Persists to data/sales.json and decrements
// stock in data/products.json (via Products.decrementQuantity) on each sale.
const Sales = (() => {
  const PATH = 'data/sales.json';

  let sales = [];
  let sha = null;
  let productFilter = '';
  let dateFrom = '';
  let dateTo = '';

  const tableBody = document.getElementById('sales-table-body');
  const emptyEl = document.getElementById('sales-empty');
  const productFilterSelect = document.getElementById('sales-product-filter');
  const dateFromInput = document.getElementById('sales-date-from');
  const dateToInput = document.getElementById('sales-date-to');
  const summaryUnits = document.getElementById('summary-units');
  const summaryRevenue = document.getElementById('summary-revenue');

  const modalId = 'sell-modal';
  const sellForm = document.getElementById('sell-form');
  const sellFormError = document.getElementById('sell-form-error');
  const sellProductId = document.getElementById('sell-product-id');
  const sellProductName = document.getElementById('sell-product-name');
  const sellStockNote = document.getElementById('sell-stock-note');
  const sellQuantity = document.getElementById('sell-quantity');

  function money(n) {
    return `€${Number(n || 0).toFixed(2)}`;
  }

  function genId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
  }

  async function init() {
    try {
      const result = await GitHubAPI.getFile(PATH);
      sales = result.data || [];
      sha = result.sha;
      render();
    } catch (err) {
      if (err.message !== 'Authentication failed') {
        UI.toast(err.message || 'Failed to load sales.', 'error');
      }
    }
  }

  // Called by Products whenever the product list changes, to keep the filter dropdown in sync.
  function refreshProductFilterOptions() {
    const products = Products.getAll();
    const currentValue = productFilterSelect.value;
    productFilterSelect.innerHTML = '<option value="">All products</option>' +
      products.map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join('');
    productFilterSelect.value = products.some((p) => p.id === currentValue) ? currentValue : '';
  }

  function getFiltered() {
    return sales
      .filter((s) => {
        const matchesProduct = !productFilter || s.productId === productFilter;
        const matchesFrom = !dateFrom || s.date.slice(0, 10) >= dateFrom;
        const matchesTo = !dateTo || s.date.slice(0, 10) <= dateTo;
        return matchesProduct && matchesFrom && matchesTo;
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  function render() {
    const filtered = getFiltered();

    emptyEl.classList.toggle('hidden', filtered.length > 0);
    tableBody.innerHTML = filtered.map((s) => `
      <tr>
        <td>${new Date(s.date).toLocaleString()}</td>
        <td>${escapeHtml(s.productName)}</td>
        <td>${s.quantitySold}</td>
        <td>${money(s.sellPriceAtSale)}</td>
        <td>${money(s.totalAmount)}</td>
      </tr>
    `).join('');

    const totalUnits = filtered.reduce((sum, s) => sum + Number(s.quantitySold), 0);
    const totalRevenue = filtered.reduce((sum, s) => sum + Number(s.totalAmount), 0);
    summaryUnits.textContent = totalUnits;
    summaryRevenue.textContent = money(totalRevenue);
  }

  function openSellModal(productId) {
    const product = Products.getById(productId);
    if (!product) return;
    sellForm.reset();
    sellFormError.classList.add('hidden');
    sellProductId.value = productId;
    sellProductName.textContent = product.name;
    sellStockNote.textContent = `In stock: ${product.quantity}`;
    sellQuantity.max = product.quantity;
    sellQuantity.value = product.quantity > 0 ? 1 : 0;
    UI.openModal(modalId);
  }

  async function persist(commitMessage) {
    const newSha = await GitHubAPI.saveFile(PATH, sales, sha, commitMessage);
    sha = newSha;
  }

  async function handleSellSubmit(e) {
    e.preventDefault();
    sellFormError.classList.add('hidden');

    const productId = sellProductId.value;
    const product = Products.getById(productId);
    const quantitySold = Number(sellQuantity.value);

    if (!product) {
      sellFormError.textContent = 'Product not found.';
      sellFormError.classList.remove('hidden');
      return;
    }
    if (!quantitySold || quantitySold < 1) {
      sellFormError.textContent = 'Quantity must be at least 1.';
      sellFormError.classList.remove('hidden');
      return;
    }
    if (quantitySold > product.quantity) {
      sellFormError.textContent = `Only ${product.quantity} in stock.`;
      sellFormError.classList.remove('hidden');
      return;
    }
    if (!confirm(`Confirm sale of ${quantitySold} × "${product.name}"?`)) return;

    const totalAmount = quantitySold * product.sellPrice;
    const previousSales = sales;

    try {
      UI.toast('Saving...', 'info', 1500);

      // 1. Decrease stock and persist products.json.
      await Products.decrementQuantity(productId, quantitySold);

      // 2. Append the sale and persist sales.json.
      sales = [...sales, {
        id: genId(),
        productId,
        productName: product.name,
        quantitySold,
        sellPriceAtSale: product.sellPrice,
        totalAmount,
        date: new Date().toISOString(),
      }];
      await persist(`Sell ${quantitySold} × ${product.name}`);

      render();
      UI.closeModal(modalId);
      UI.toast('Saved', 'success');
    } catch (err) {
      sales = previousSales;
      if (err.message !== 'Authentication failed') {
        UI.toast(err.message || 'Failed to record sale.', 'error');
      }
    }
  }

  function bindEvents() {
    sellForm.addEventListener('submit', handleSellSubmit);

    productFilterSelect.addEventListener('change', () => {
      productFilter = productFilterSelect.value;
      render();
    });
    dateFromInput.addEventListener('change', () => {
      dateFrom = dateFromInput.value;
      render();
    });
    dateToInput.addEventListener('change', () => {
      dateTo = dateToInput.value;
      render();
    });
  }

  bindEvents();

  return { init, openSellModal, refreshProductFilterOptions };
})();
