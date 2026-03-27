// ========================================
// Service History Logic (Supabase 100%)
// ========================================

document.addEventListener('DOMContentLoaded', () => {
    // เปลี่ยนมาใช้ navSystem
    navSystem.setActiveLink('history.html');
    
    const checkLogin = setInterval(() => {
        if (appState && appState.isAuthenticated) {
            clearInterval(checkLogin);
            initHistoryPage();
        }
    }, 100);
});

async function initHistoryPage() {
    await populateVehicleFilter();
    const vehicleSelect = document.getElementById('vehicleFilter');
    if (vehicleSelect && vehicleSelect.value) loadHistory(vehicleSelect.value);
    if (vehicleSelect) vehicleSelect.addEventListener('change', (e) => loadHistory(e.target.value));
}

async function populateVehicleFilter() {
    const select = document.getElementById('vehicleFilter');
    if (!select) return;

    const userId = appState.currentUser ? appState.currentUser.userId : 'U001';
    
    try {
        const { data: vehicles } = await window.supabaseClient
            .from('vehicles')
            .select('*')
            .eq('owner_id', userId);
            
        if (vehicles && vehicles.length > 0) {
            select.innerHTML = vehicles.map(v => `
                <option value="${v.id}" ${appState.currentVehicle && v.id === appState.currentVehicle.id ? 'selected' : ''}>
                    ${v.make} ${v.model} (${v.license_plate})
                </option>
            `).join('');
        }
    } catch (error) {
        console.error('Error fetching vehicles:', error);
    }
}

async function loadHistory(vehicleId) {
    const container = document.getElementById('historyList');
    if (!container) return;
    
    container.innerHTML = '<p class="text-center p-4">กำลังโหลดประวัติ...</p>';

    try {
        const { data: logs, error } = await window.supabaseClient
            .from('maintenance_logs')
            .select('*')
            .eq('vehicle_id', vehicleId)
            .order('service_date', { ascending: false });

        if (error) throw error;

        if (!logs || logs.length === 0) {
            container.innerHTML = '<p class="text-center p-4 text-muted">ไม่พบประวัติการซ่อมของรถคันนี้</p>';
            return;
        }

        container.innerHTML = logs.map(log => `
            <div class="card mb-3">
                <div class="card-body">
                    <div class="flex-between mb-2">
                        <span class="badge badge-secondary">${utils.formatDate(log.service_date)}</span>
                        <strong class="text-primary">${utils.formatCurrency(log.total_cost)}</strong>
                    </div>
                    <h3 class="mb-2">${log.service_type}</h3>
                    <p class="text-muted mb-2">${log.notes || 'ไม่มีบันทึกเพิ่มเติม'}</p>
                    <div class="flex-between pt-2" style="border-top: 1px solid var(--border);">
                        <span class="text-muted" style="font-size: 0.85rem;">📍 เลขไมล์: ${utils.formatNumber(log.mileage_at_service)} กม.</span>
                    </div>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading history:', error);
        container.innerHTML = '<p class="text-danger text-center p-4">ไม่สามารถโหลดข้อมูลได้</p>';
    }
}