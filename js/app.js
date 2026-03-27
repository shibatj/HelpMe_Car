// ========================================
// 1. Supabase Configuration (Safe Init)
// ========================================
var SUPABASE_URL = 'https://lgzgwojotjgiaqihihfu.supabase.co';
var SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxnemd3b2pvdGpnaWFxaWhpaGZ1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ1MTQwMTAsImV4cCI6MjA5MDA5MDAxMH0.at54v7gfPySRo_Zl_io2z1R0Sy7Ay-yKiWJ0iwnMuwY';

if (!window.supabaseClient) {
    window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
}
var supabase = window.supabaseClient;

// ========================================
// 2. Utility Functions
// ========================================
var utils = {
    formatCurrency: function(amount) {
        return new Intl.NumberFormat('th-TH', { style: 'currency', currency: 'THB' }).format(amount);
    },
    formatDate: function(dateString) {
        if (!dateString) return '-';
        const date = new Date(dateString);
        return new Intl.DateTimeFormat('th-TH', {
            year: 'numeric', month: 'long', day: 'numeric'
        }).format(date);
    },
    formatDateTime: function(dateString) {
        if (!dateString) return '-';
        const date = new Date(dateString);
        return new Intl.DateTimeFormat('th-TH', {
            year: 'numeric', month: 'long', day: 'numeric',
            hour: '2-digit', minute: '2-digit'
        }).format(date);
    },
    formatNumber: function(num) {
        return new Intl.NumberFormat('th-TH').format(num);
    },
    generateStars: function(rating, maxStars = 5) {
        let html = '<div class="rating">';
        for (let i = 1; i <= maxStars; i++) {
            if (i <= Math.floor(rating)) {
                html += '<span class="star">★</span>';
            } else if (i - rating < 1 && i - rating > 0) {
                html += '<span class="star">★</span>';
            } else {
                html += '<span class="star empty">★</span>';
            }
        }
        html += `<span class="rating-text">${rating.toFixed(1)}</span></div>`;
        return html;
    },
    showNotification: function(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        notification.style.cssText = `
            position: fixed; top: 80px; right: 20px;
            background: ${type === 'success' ? 'var(--success)' : type === 'error' ? 'var(--danger)' : 'var(--info)'};
            color: white; padding: 1rem 1.5rem;
            border-radius: var(--radius-md); box-shadow: var(--shadow-lg);
            z-index: 9999; animation: slideIn 0.3s ease-out;
        `;
        document.body.appendChild(notification);
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease-in forwards';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }
};

// ========================================
// 3. Navigation (ใช้ navSystem) & Modal
// ========================================
var navSystem = {
    toggleMenu: function() {
        const menu = document.querySelector('.navbar-menu');
        if (menu) menu.classList.toggle('active');
    },
    setActiveLink: function(currentPage) {
        const links = document.querySelectorAll('.navbar-link');
        links.forEach(link => {
            const href = link.getAttribute('href');
            if (href && href.includes(currentPage)) {
                link.classList.add('active');
            } else {
                link.classList.remove('active');
            }
        });
    }
};

var modal = {
    open: function(modalId) {
        const modalEl = document.getElementById(modalId);
        if (modalEl) {
            modalEl.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    },
    close: function(modalId) {
        const modalEl = document.getElementById(modalId);
        if (modalEl) {
            modalEl.classList.remove('active');
            document.body.style.overflow = 'auto';
        }
    },
    setupCloseOnOutsideClick: function(modalId) {
        const modalEl = document.getElementById(modalId);
        if (modalEl) {
            modalEl.addEventListener('click', (e) => {
                if (e.target === modalEl) this.close(modalId);
            });
        }
    }
};

// ========================================
// 4. App State (จัดการสถานะผู้ใช้และรถ)
// ========================================
var appState = {
    isAuthenticated: false,
    currentUser: null,
    currentVehicle: null,
    cart: [],

    async init() {
        const savedCart = localStorage.getItem('helpmecar_cart');
        if (savedCart) {
            this.cart = JSON.parse(savedCart);
        }
        await this.mockLogin();
    },

    async mockLogin() {
        const { data: user, error } = await supabase
            .from('users')
            .select('*')
            .eq('id', 'U001')
            .single();

        if (error || !user) {
            console.error('Login Error:', error);
            return;
        }

        this.currentUser = {
            userId: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: user.role
        };
        this.isAuthenticated = true;
        
        const selectedVid = localStorage.getItem('helpmecar_selected_vehicle');
        if (selectedVid) {
            const { data: v } = await supabase.from('vehicles').select('*').eq('id', selectedVid).single();
            if (v) {
                this.currentVehicle = {
                    id: v.id,
                    make: v.make,
                    model: v.model,
                    year: v.year,
                    license_plate: v.license_plate,
                    current_mileage: v.current_mileage,
                    next_service_due: v.next_service_due
                };
            }
        }
    },

    logout() {
        this.currentUser = null;
        this.isAuthenticated = false;
        this.currentVehicle = null;
        this.cart = [];
        localStorage.removeItem('helpmecar_user');
        localStorage.removeItem('helpmecar_cart');
        localStorage.removeItem('helpmecar_selected_vehicle');
    },

    addToCart(item) {
        this.cart = item;
        localStorage.setItem('helpmecar_cart', JSON.stringify(this.cart));
    },

    removeFromCart(index) {
        this.cart.splice(index, 1);
        localStorage.setItem('helpmecar_cart', JSON.stringify(this.cart));
    },

    clearCart() {
        this.cart = [];
        localStorage.removeItem('helpmecar_cart');
    },

    switchVehicle(vehicleId) {
        localStorage.setItem('helpmecar_selected_vehicle', vehicleId);
        utils.showNotification('เปลี่ยนรถสำเร็จ กำลังรีเฟรช...', 'success');
        setTimeout(() => location.reload(), 500); 
    },

    getUserVehicles() {
        if (!this.currentUser || !this.currentUser.registeredVehicles) return [];
        return mockData.vehicles.filter(v => this.currentUser.registeredVehicles.includes(v.vehicleId));
    },

    renderVehicleSelector() {
        const vehicles = this.getUserVehicles();
        if (vehicles.length <= 1) return ''; 

        let html = '<select id="vehicleSelector" class="form-control" onchange="appState.switchVehicle(this.value)" style="max-width: 400px;">';
        vehicles.forEach(v => {
            const selected = this.currentVehicle && v.vehicleId === this.currentVehicle.id ? 'selected' : '';
            html += `<option value="${v.vehicleId}" ${selected}>${v.make} ${v.model} (${v.year}) - ${v.licensePlate}</option>`;
        });
        html += '</select>';
        return html;
    }
};

// ========================================
// 5. System Initializer & Theme
// ========================================

if (!document.getElementById('notification-styles')) {
    const style = document.createElement('style');
    style.id = 'notification-styles';
    style.textContent = `
    @keyframes slideIn { from { transform: translateX(400px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
    @keyframes slideOut { from { transform: translateX(0); opacity: 1; } to { transform: translateX(400px); opacity: 0; } }
  `;
    document.head.appendChild(style);
}

document.addEventListener('DOMContentLoaded', async () => {
    await appState.init();
    initializeTheme();
});

function initializeTheme() {
    const savedTheme = localStorage.getItem('helpmecar_theme') || 'dark';
    setTheme(savedTheme, false);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    setTheme(newTheme, true);
}

function setTheme(theme, showNotif = false) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('helpmecar_theme', theme);

    const iconElement = document.getElementById('themeIcon');
    if (iconElement) iconElement.textContent = theme === 'dark' ? '☀️' : '🌙';

    if (showNotif) {
        utils.showNotification(theme === 'dark' ? 'เปลี่ยนเป็นโหมดกลางคืนแล้ว 🌙' : 'เปลี่ยนเป็นโหมดกลางวันแล้ว ☀️', 'info');
    }
}

// ========================================
// 6. Mobile Navbar Init
// ========================================
(function () {
    function initNavbar() {
        const menu = document.getElementById('navMenu');
        if (!menu) return;

        const toggle = document.getElementById('navToggle');
        let overlay = document.getElementById('navOverlay');
        
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'navOverlay';
            overlay.className = 'nav-overlay';
            document.body.appendChild(overlay);
        }

        function openMenu() {
            menu.classList.add('active');
            if (toggle) { toggle.classList.add('open'); toggle.setAttribute('aria-expanded', 'true'); }
            overlay.classList.add('active');
        }

        function closeMenu() {
            menu.classList.remove('active');
            if (toggle) { toggle.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); }
            overlay.classList.remove('active');
        }

        function onMenuBtnClick(e) {
            e.preventDefault();
            e.stopPropagation();
            menu.classList.contains('active') ? closeMenu() : openMenu();
        }

        if (toggle) toggle.addEventListener('click', onMenuBtnClick);

        document.querySelectorAll('#mobileMenuBtn, [data-menu-toggle]').forEach(function (btn) {
            btn.removeAttribute('onclick');
            btn.addEventListener('click', onMenuBtnClick);
        });

        overlay.addEventListener('click', closeMenu);
        overlay.addEventListener('touchend', closeMenu);

        menu.querySelectorAll('a').forEach(function (link) {
            link.addEventListener('click', closeMenu);
        });

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && menu.classList.contains('active')) {
                closeMenu();
                if (toggle) toggle.focus();
            }
        });

        window.addEventListener('resize', function () {
            if (window.innerWidth > 768) closeMenu();
        });

        const navbar = document.querySelector('.navbar');
        if (navbar) {
            function updateNavbarShadow() {
                navbar.classList.toggle('scrolled', window.scrollY > 10);
            }
            window.addEventListener('scroll', updateNavbarShadow, { passive: true });
            updateNavbarShadow();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initNavbar);
    } else {
        initNavbar();
    }
})();

// ========================================
// 7. Mock Data (เก็บไว้กันเหนียวระบบเก่า)
// ========================================
var mockData = {
    users: [{
        userId: 'U001',
        name: 'สมชาย ใจดี',
        email: 'somchai@example.com',
        phone: '081-234-5678',
        role: 'owner',
        registeredVehicles: ['V001', 'V002', 'V003', 'V004']
    }],
    towTruckOperators: [],
    jobs: [],
    maintenanceLogs: [],
    partsInventory: []
};

utils.uploadImage = async function(bucketName, file, path) {
    if (!file) return null;
    try {
        const { data, error } = await window.supabaseClient.storage
            .from(bucketName)
            .upload(path, file);
        if (error) throw error;
        // ส่งกลับ URL ของรูปภาพที่อัปโหลด
        return data.path;
    } catch (error) {
        console.error('Upload error:', error);
        throw error;
    }
};