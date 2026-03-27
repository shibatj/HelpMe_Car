// ========================================
// Store Functionality (รองรับรูปภาพ)
// ========================================

let allParts = [];
let filteredParts = [];

document.addEventListener('DOMContentLoaded', () => {
    navSystem.setActiveLink('store.html');
    modal.setupCloseOnOutsideClick('cartModal');
    
    const checkLogin = setInterval(() => {
        if (appState && appState.isAuthenticated) {
            clearInterval(checkLogin);
            populateMyGarage();
            loadPartsFromDB();
        }
    }, 100);

    updateCartCount();

    const searchInput = document.getElementById('searchInput');
    const categoryFilter = document.getElementById('categoryFilter');
    const sortBy = document.getElementById('sortBy');
    
    if(searchInput) searchInput.addEventListener('input', applyFilters);
    if(categoryFilter) categoryFilter.addEventListener('change', applyFilters);
    if(sortBy) sortBy.addEventListener('change', applyFilters);
});

function populateMyGarage() {
    const vehicle = appState.currentVehicle;
    const myGarageEl = document.getElementById('myGarageVehicle');
  
    if (!vehicle) {
      if(myGarageEl) myGarageEl.textContent = 'ยังไม่ได้เลือกรถยนต์';
      return;
    }
  
    const selectorContainer = document.getElementById('myGarageSelector');
    if (selectorContainer) {
      selectorContainer.innerHTML = appState.renderVehicleSelector().replace('class="form-control"', 'class="form-control" style="background: white; color: black;"');
    }
  
    if(myGarageEl) myGarageEl.textContent = `แสดงอะไหล่สำหรับ: ${vehicle.make} ${vehicle.model}`;
}
  
window.loadStoreData = function () {
    populateMyGarage();
    applyFilters();
};

async function loadPartsFromDB() {
    try {
        const { data: parts, error } = await window.supabaseClient.from('parts').select('*');
        if (error) throw error;
        
        allParts = parts || [];
        applyFilters();
    } catch (err) {
        console.error('Error fetching parts:', err);
        utils.showNotification('ดึงข้อมูลสินค้าล้มเหลว', 'error');
    }
}

function applyFilters() {
    const searchInput = document.getElementById('searchInput');
    const categoryFilter = document.getElementById('categoryFilter');
    const sortBy = document.getElementById('sortBy');

    const searchTerm = searchInput ? searchInput.value.toLowerCase() : '';
    const category = categoryFilter ? categoryFilter.value : '';
    const sortValue = sortBy ? sortBy.value : '';

    filteredParts = allParts.filter(part => {
        const matchesSearch = part.name.toLowerCase().includes(searchTerm) || part.brand.toLowerCase().includes(searchTerm);
        const matchesCategory = !category || part.category === category;
        return matchesSearch && matchesCategory;
    });

    filteredParts.sort((a, b) => {
        if (sortValue === 'name') return a.name.localeCompare(b.name, 'th');
        if (sortValue === 'price-low') return a.price - b.price;
        if (sortValue === 'price-high') return b.price - a.price;
        if (sortValue === 'stock') return b.stock - a.stock;
        return 0;
    });

    renderParts(filteredParts);
}

function renderParts(parts) {
    const grid = document.getElementById('partsGrid');
    const noResults = document.getElementById('noResults');
    const resultsCount = document.getElementById('resultsCount');
    
    if(resultsCount) resultsCount.textContent = parts.length;

    if (!grid) return;

    if (parts.length === 0) {
        grid.classList.add('d-none');
        if(noResults) noResults.classList.remove('d-none');
        return;
    }

    grid.classList.remove('d-none');
    if(noResults) noResults.classList.add('d-none');

    grid.innerHTML = parts.map(part => {
        const inStock = part.stock > 0;
        
        // เช็คว่ามีรูปภาพใน Database ไหม
        const imageHtml = part.image_url
            ? `<div style="position: relative; width: 100%; margin-bottom: 1rem;">
                 <img src="${part.image_url}" alt="${part.name}" style="width: 100%; height: 160px; object-fit: cover; border-radius: var(--radius-md);">
                 ${!inStock ? '<span class="badge badge-danger" style="position: absolute; top: 0.5rem; left: 0.5rem;">สินค้าหมด</span>' : ''}
               </div>`
            : `<div style="width: 100%; height: 160px; background: var(--bg-grey); border-radius: var(--radius-md); display: flex; align-items: center; justify-content: center; margin-bottom: 1rem; position: relative;">
                 <span style="font-size: 3rem;">📦</span>
                 ${!inStock ? '<span class="badge badge-danger" style="position: absolute; top: 0.5rem; left: 0.5rem;">สินค้าหมด</span>' : ''}
               </div>`;

        return `
          <div class="card">
            <div class="card-body">
              ${imageHtml}
              <h4 class="mb-1" style="font-size: 1rem;">${part.name}</h4>
              <p class="text-muted mb-2" style="font-size: 0.875rem;">${part.brand}</p>
              <span class="badge badge-secondary" style="font-size: 0.75rem;">${part.category}</span>
              <p class="text-muted mt-2 mb-2" style="font-size: 0.875rem; height: 40px; overflow: hidden;">${part.description || '-'}</p>
              <p class="text-muted mb-2" style="font-size: 0.875rem;">
                คงเหลือ: <strong class="${inStock ? 'text-success' : 'text-danger'}">${part.stock} ชิ้น</strong>
              </p>
              <div class="flex-between mb-2">
                <strong class="text-primary" style="font-size: 1.25rem;">${utils.formatCurrency(part.price)}</strong>
              </div>
              <button class="btn btn-primary btn-block" onclick="addToCart('${part.sku}')" ${!inStock ? 'disabled' : ''}>
                ${inStock ? '🛒 เพิ่มไปตะกร้า' : 'สินค้าหมด'}
              </button>
            </div>
          </div>
        `;
    }).join('');
}

// ========================================
// Cart Functions (ทำงานคู่กับ LocalStorage)
// ========================================

function addToCart(sku) {
    const part = allParts.find(p => p.sku === sku);
    if (!part || part.stock === 0) return;
  
    if (!Array.isArray(appState.cart)) appState.cart = [];
  
    const existingItem = appState.cart.find(item => item.sku === sku);
    if (existingItem) {
      if (existingItem.quantity < part.stock) {
        existingItem.quantity++;
        appState.addToCart(appState.cart); 
        utils.showNotification(`เพิ่มจำนวน ${part.name} เป็น ${existingItem.quantity} ชิ้น`, 'success');
      } else {
        utils.showNotification('ไม่สามารถเพิ่มได้ เกินสต๊อกที่มี', 'error');
      }
    } else {
      appState.cart.push({ 
          sku: part.sku, 
          name: part.name, 
          brand: part.brand, 
          price: part.price, 
          quantity: 1, 
          maxStock: part.stock 
      });
      appState.addToCart(appState.cart);
      utils.showNotification(`เพิ่ม ${part.name} ลงในตะกร้าแล้ว`, 'success');
    }
    updateCartCount();
}
  
function removeFromCart(index) {
    if (confirm('ต้องการลบสินค้านี้ออกจากตะกร้าหรือไม่?')) {
        if (Array.isArray(appState.cart)) {
            appState.cart.splice(index, 1);
            localStorage.setItem('helpmecar_cart', JSON.stringify(appState.cart));
        }
        updateCartCount();
        renderCartItems();
    }
}
  
function updateQuantity(index, change) {
    if (!Array.isArray(appState.cart) || !appState.cart[index]) return;

    const item = appState.cart[index];
    const newQuantity = item.quantity + change;
  
    if (newQuantity < 1) { 
        removeFromCart(index); 
        return; 
    }
    if (newQuantity > item.maxStock) { 
        utils.showNotification('เกินสต๊อกที่มี', 'error'); 
        return; 
    }
  
    item.quantity = newQuantity;
    localStorage.setItem('helpmecar_cart', JSON.stringify(appState.cart));
    updateCartCount();
    renderCartItems();
}
  
function updateCartCount() {
    const cartCountEl = document.getElementById('cartCount');
    if (!cartCountEl) return;

    if (Array.isArray(appState.cart)) {
        const count = appState.cart.reduce((sum, item) => sum + item.quantity, 0);
        cartCountEl.textContent = count;
    } else {
        cartCountEl.textContent = 0;
    }
}
  
function viewCart() {
    renderCartItems();
    modal.open('cartModal');
}
  
function renderCartItems() {
    const container = document.getElementById('cartItems');
    const totalEl = document.getElementById('cartTotal');
  
    if (!container || !totalEl) return;

    if (!Array.isArray(appState.cart) || appState.cart.length === 0) {
      container.innerHTML = `<div class="text-center" style="padding: 2rem;"><div style="font-size: 4rem;">🛒</div><h3 class="text-muted">ตะกร้าว่างเปล่า</h3></div>`;
      totalEl.textContent = utils.formatCurrency(0);
      return;
    }
  
    let total = 0;
    container.innerHTML = appState.cart.map((item, index) => {
      const itemTotal = item.price * item.quantity;
      total += itemTotal;
      return `
        <div class="card mb-2" style="box-shadow: none; background: var(--bg-light);">
          <div class="card-body" style="padding: 1rem;">
            <div class="flex-between mb-2">
              <div><strong>${item.name}</strong></div>
              <button class="btn btn-sm btn-danger" onclick="removeFromCart(${index})">🗑️</button>
            </div>
            <div class="flex-between">
              <div class="flex-center gap-2">
                <button class="btn btn-sm btn-outline" onclick="updateQuantity(${index}, -1)">−</button>
                <span><strong>${item.quantity}</strong></span>
                <button class="btn btn-sm btn-outline" onclick="updateQuantity(${index}, 1)">+</button>
              </div>
              <div class="text-right">
                <strong class="text-primary">${utils.formatCurrency(itemTotal)}</strong>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');
    totalEl.textContent = utils.formatCurrency(total);
}
  
function checkout() {
    if (!Array.isArray(appState.cart) || appState.cart.length === 0) return;
    
    if (confirm('ยืนยันการสั่งซื้อในระบบทดสอบ?')) {
      utils.showNotification('กำลังดำเนินการ...', 'info');
      setTimeout(() => {
        appState.clearCart();
        updateCartCount();
        modal.close('cartModal');
        utils.showNotification('สั่งซื้อสำเร็จ!', 'success');
      }, 1500);
    }
}