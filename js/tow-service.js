// ========================================
// Tow Service Logic (Supabase 100%)
// ========================================

let towRequest = {
    vehicleId: null, problem: '', pickupLocation: '', destination: '', notes: '',
    estimatedDistance: 0, estimatedPrice: 0
};
let selectedOperator = null;

document.addEventListener('DOMContentLoaded', () => {
    navigation.setActiveLink('tow-service.html');
    modal.setupCloseOnOutsideClick('confirmModal');

    const checkLogin = setInterval(() => {
        if (appState && appState.isAuthenticated) {
            clearInterval(checkLogin);
            populateVehicleDropdown();
        }
    }, 100);

    const form = document.getElementById('towRequestForm');
    if (form) form.addEventListener('submit', handleFormSubmit);
});

async function populateVehicleDropdown() {
    const select = document.getElementById('vehicleSelect');
    const userId = appState.currentUser ? appState.currentUser.userId : 'U001';
    
    try {
        const { data: vehicles } = await window.supabaseClient.from('vehicles').select('*').eq('owner_id', userId);
        if (vehicles) {
            vehicles.forEach(v => {
                const option = document.createElement('option');
                option.value = v.id;
                option.textContent = `${v.make} ${v.model} (${v.license_plate})`;
                select.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Error fetching vehicles:', error);
    }
}

function handleFormSubmit(e) {
    e.preventDefault();
    towRequest.vehicleId = document.getElementById('vehicleSelect').value;
    towRequest.problem = document.getElementById('problemSelect').value;
    towRequest.pickupLocation = document.getElementById('pickupLocation').value;
    towRequest.destination = document.getElementById('destination').value;
    towRequest.notes = document.getElementById('notes').value;
    
    towRequest.estimatedDistance = Math.floor(Math.random() * 25) + 5; // จำลองระยะทาง
    showAvailableTowTrucks();
    
    document.getElementById('emptyState').style.display = 'none';
    utils.showNotification('ค้นหารถลากเรียบร้อย!', 'success');
}

async function showAvailableTowTrucks() {
    const section = document.getElementById('towTrucksSection');
    const list = document.getElementById('towTrucksList');
    const countEl = document.getElementById('availableCount');

    // ดึงรถลากที่พร้อมรับงาน (is_available = true)
    const { data: operators, error } = await window.supabaseClient
        .from('tow_operators')
        .select('*')
        .eq('is_available', true);

    if (error || !operators) {
        utils.showNotification('ไม่สามารถดึงข้อมูลรถลากได้', 'error');
        return;
    }

    countEl.textContent = `พบ ${operators.length} คัน`;

    list.innerHTML = operators.map(op => {
        const totalPrice = Math.max(towRequest.estimatedDistance * op.price_per_km, op.minimum_charge);

        return `
            <div class="card">
                <div class="card-body">
                    <div class="flex-between mb-3">
                        <div>
                            <h3 class="mb-1">${op.name}</h3>
                            <p class="text-muted mb-1">🚛 ${op.truck_type}</p>
                            <p class="text-muted mb-0">🔖 ทะเบียน: ${op.truck_plate}</p>
                        </div>
                        <div class="text-right">
                            <span style="color: #F59E0B; font-size: 1.2rem;">⭐ ${op.rating}</span>
                        </div>
                    </div>
                    <div class="flex-between mb-3" style="padding: 0.75rem; background: var(--bg-light); border-radius: var(--radius-md);">
                        <div>
                            <p class="text-muted mb-0" style="font-size: 0.9rem;">ราคารวม (${towRequest.estimatedDistance} กม.)</p>
                            <p class="text-muted mb-0" style="font-size: 0.8rem;">฿${op.price_per_km}/กม. | ขั้นต่ำ ฿${op.minimum_charge}</p>
                        </div>
                        <h2 class="text-primary mb-0">${utils.formatCurrency(totalPrice)}</h2>
                    </div>
                    <button class="btn btn-primary btn-block" onclick="requestTowTruck('${op.id}', ${totalPrice})">
                        เรียกรถลากคันนี้
                    </button>
                </div>
            </div>
        `;
    }).join('');

    section.classList.remove('d-none');
}

function useCurrentLocation() {
    document.getElementById('pickupLocation').value = 'ถนนสุขุมวิท แขวงคลองเตย เขตคลองเตย กรุงเทพมหานคร';
}

async function requestTowTruck(operatorId, totalPrice) {
    const { data: op } = await window.supabaseClient.from('tow_operators').select('*').eq('id', operatorId).single();
    if (!op) return;
    
    selectedOperator = op;
    towRequest.estimatedPrice = totalPrice;

    document.getElementById('confirmDetails').innerHTML = `
        <div style="padding: 1rem 0;">
            <h4 class="mb-3">รายละเอียดการลาก</h4>
            <p><strong>จุดรับ:</strong> ${towRequest.pickupLocation}</p>
            <p><strong>จุดหมาย:</strong> ${towRequest.destination}</p>
            <p><strong>ระยะทาง:</strong> ${towRequest.estimatedDistance} กม.</p>
            <hr>
            <h4 class="mb-3">รถลาก: ${op.name}</h4>
            <p><strong>ทะเบียน:</strong> ${op.truck_plate}</p>
            <p><strong>เบอร์ติดต่อ:</strong> ${op.phone}</p>
            <h3 class="text-primary mt-3">ราคาสุทธิ: ${utils.formatCurrency(totalPrice)}</h3>
        </div>
    `;
    modal.open('confirmModal');
}

async function confirmTowRequest() {
    if (!selectedOperator) return;
    const userId = appState.currentUser ? appState.currentUser.userId : 'U001';

    // Insert ลง DB
    const { error } = await window.supabaseClient.from('tow_requests').insert([{
        customer_id: userId,
        vehicle_id: towRequest.vehicleId,
        operator_id: selectedOperator.id,
        pickup_location: towRequest.pickupLocation,
        destination: towRequest.destination,
        estimated_distance: towRequest.estimatedDistance,
        total_price: towRequest.estimatedPrice,
        status: 'pending'
    }]);

    if (error) {
        utils.showNotification('เกิดข้อผิดพลาดในการเรียกรถลาก', 'error');
        return;
    }

    modal.close('confirmModal');
    utils.showNotification(`เรียกรถลากเรียบร้อย! ${selectedOperator.name} กำลังมาหาคุณ`, 'success');

    setTimeout(() => {
        document.getElementById('towRequestForm').reset();
        document.getElementById('towTrucksSection').classList.add('d-none');
        document.getElementById('emptyState').style.display = 'block';
    }, 2000);
}