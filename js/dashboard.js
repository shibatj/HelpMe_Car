// ========================================
// Dashboard Functionality (Supabase 100%)
// ========================================

document.addEventListener('DOMContentLoaded', () => {
    // รอให้ appState โหลดข้อมูลผู้ใช้และรถให้เสร็จก่อน
    const checkLogin = setInterval(() => {
        if (appState && appState.isAuthenticated) {
            clearInterval(checkLogin);
            initDashboard();
        }
    }, 100);

    setTimeout(() => { clearInterval(checkLogin); initDashboard(); }, 2000);
});

function initDashboard() {
    populateUserInfo();
    populateVehicleInfo();
    generateReminders();
    populateRecentServices();
}

function populateUserInfo() {
    if (appState.currentUser) {
        const userNameEl = document.getElementById('userName');
        if (userNameEl) userNameEl.textContent = appState.currentUser.name;
    }
}

function populateVehicleInfo() {
    const vehicle = appState.currentVehicle;

    if (!vehicle) {
        document.getElementById('vehicleInfo').innerHTML = `
      <p class="text-muted text-center">ไม่พบข้อมูลรถยนต์</p>
      <div class="text-center mt-2">
        <a href="pages/vehicles.html" class="btn btn-primary">เพิ่มรถยนต์</a>
      </div>`;
        return;
    }

    const selectorContainer = document.getElementById('vehicleSelectorContainer');
    if (selectorContainer) {
        selectorContainer.innerHTML = appState.renderVehicleSelector();
    }

    document.getElementById('vehicleName').textContent = `${vehicle.make} ${vehicle.model} (${vehicle.year})`;
    document.getElementById('vehiclePlate').textContent = `ทะเบียน: ${vehicle.license_plate}`;
    
    const currentMileage = vehicle.current_mileage || 0;
    document.getElementById('vehicleMileage').textContent = `${utils.formatNumber(currentMileage)} กม.`;

    const nextDue = vehicle.next_service_due || (currentMileage + 5000);
    const remaining = nextDue - currentMileage;
    const progress = ((currentMileage / nextDue) * 100).toFixed(1);

    document.getElementById('mileageRemaining').textContent = `${utils.formatNumber(remaining)} กม.`;
    document.getElementById('mileageProgress').style.width = `${Math.min(progress, 100)}%`;

    const progressBar = document.getElementById('mileageProgress');
    if (remaining < 500) progressBar.style.background = 'var(--danger)';
    else if (remaining < 2000) progressBar.style.background = 'var(--warning)';
    else progressBar.style.background = 'var(--steel-blue)';
}

window.loadDashboardData = function () {
    populateVehicleInfo();
    generateReminders();
    populateRecentServices();
};

function generateReminders() {
    const vehicle = appState.currentVehicle;
    const remindersContainer = document.getElementById('reminders');

    if (!vehicle) {
        remindersContainer.innerHTML = '<p class="text-muted">ไม่มีการแจ้งเตือน</p>';
        return;
    }

    const reminders = [];
    const currentMileage = vehicle.current_mileage || 0;
    const nextDue = vehicle.next_service_due || (currentMileage + 5000);
    const mileageRemaining = nextDue - currentMileage;

    if (mileageRemaining < 500) {
        reminders.push({ type: 'urgent', icon: '⚠️', title: 'ใกล้ถึงกำหนดซ่อมบำรุงด่วน!', description: `เหลืออีก ${utils.formatNumber(mileageRemaining)} กม.`, action: 'นัดหมายเลย' });
    } else if (mileageRemaining < 2000) {
        reminders.push({ type: 'warning', icon: '🔔', title: 'เตรียมตัวซ่อมบำรุงเร็วๆ นี้', description: `เหลืออีก ${utils.formatNumber(mileageRemaining)} กม.`, action: 'นัดหมาย' });
    }

    if (reminders.length === 0) {
        reminders.push({ type: 'success', icon: '✅', title: 'รถของคุณอยู่ในสภาพดี', description: 'ไม่มีการแจ้งเตือนในขณะนี้', action: null });
    }

    remindersContainer.innerHTML = reminders.map(r => `
      <div class="card mb-2" style="border-left: 4px solid var(--${r.type === 'urgent' ? 'danger' : r.type === 'warning' ? 'warning' : 'success'});">
        <div class="card-body" style="padding: 1rem;">
          <div class="flex-between">
            <div>
              <span style="font-size: 1.5rem; margin-right: 0.5rem;">${r.icon}</span>
              <strong>${r.title}</strong>
              <p class="text-muted mt-1 mb-0">${r.description}</p>
            </div>
            ${r.action ? `<a href="pages/booking.html" class="btn btn-sm btn-primary">${r.action}</a>` : ''}
          </div>
        </div>
      </div>
    `).join('');
}

async function populateRecentServices() {
    const vehicle = appState.currentVehicle;
    const container = document.getElementById('recentServices');

    if (!vehicle) {
        container.innerHTML = '<p class="text-muted">ไม่มีประวัติการซ่อม</p>';
        return;
    }

    try {
        // ดึงประวัติการซ่อมจากตาราง maintenance_logs
        const { data: logs, error } = await window.supabaseClient
            .from('maintenance_logs')
            .select('*')
            .eq('vehicle_id', vehicle.id)
            .order('service_date', { ascending: false })
            .limit(3);

        if (error) throw error;

        if (!logs || logs.length === 0) {
            container.innerHTML = '<p class="text-muted" style="text-align:center;">ยังไม่มีประวัติการซ่อม</p>';
            return;
        }

        container.innerHTML = logs.map(log => `
          <div class="card mb-2" style="background: var(--bg-light); box-shadow: none;">
            <div class="card-body" style="padding: 1rem;">
              <div class="flex-between mb-2">
                <div>
                  <strong>${log.service_type}</strong>
                </div>
                <div class="text-right">
                  <p class="text-muted mb-0">${utils.formatDate(log.service_date)}</p>
                  <strong class="text-primary">${utils.formatCurrency(log.total_cost || 0)}</strong>
                </div>
              </div>
              <p class="text-muted" style="font-size: 0.875rem; margin: 0;">เลขไมล์: ${utils.formatNumber(log.mileage_at_service || 0)} กม.</p>
            </div>
          </div>
        `).join('');

    } catch (err) {
        console.error('Error fetching logs:', err);
        container.innerHTML = '<p class="text-danger">ดึงข้อมูลล้มเหลว</p>';
    }
}