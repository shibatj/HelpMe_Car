// ========================================
// My Vehicles - Vehicle Management (รองรับรูปภาพ)
// ========================================

let localVehicles = [];

document.addEventListener('DOMContentLoaded', () => {
    navSystem.setActiveLink('vehicles.html');
    modal.setupCloseOnOutsideClick('vehicleModal');
    
    // รอให้ appState ล็อกอินให้เสร็จก่อน ค่อยดึงข้อมูลรถ
    const checkLogin = setInterval(() => {
        if (appState && appState.isAuthenticated) {
            clearInterval(checkLogin);
            loadVehicles();
        }
    }, 100);

    // กันเหนียว ถ้ารอนานเกิน 2 วินาทีให้บังคับดึงข้อมูลเลย
    setTimeout(() => { clearInterval(checkLogin); loadVehicles(); }, 2000);
});

// ========================================
// Load and Render Vehicles 
// ========================================
async function loadVehicles() {
    const grid = document.getElementById('vehiclesGrid');
    const emptyState = document.getElementById('emptyState');
    const userId = appState.currentUser ? appState.currentUser.userId : 'U001';

    try {
        const { data: vehicles, error } = await window.supabaseClient
            .from('vehicles')
            .select('*')
            .eq('owner_id', userId);

        if (error) throw error;

        localVehicles = vehicles || [];

        if (localVehicles.length === 0) {
            grid.classList.add('d-none');
            emptyState.classList.remove('d-none');
            return;
        }

        grid.classList.remove('d-none');
        emptyState.classList.add('d-none');

        const currentSelectedId = localStorage.getItem('helpmecar_selected_vehicle');

        grid.innerHTML = localVehicles.map(vehicle => {
            const isCurrent = currentSelectedId === vehicle.id;
            const currentMileage = vehicle.current_mileage || 0;
            const nextDue = vehicle.next_service_due || (currentMileage + 5000);
            const mileageRemaining = nextDue - currentMileage;
            const needsService = mileageRemaining < 2000;
            const lastServiceText = vehicle.last_service_date ? utils.formatDate(vehicle.last_service_date) : '-';

            // เช็คว่ามีรูปรถไหม ถ้ามีโชว์รูป ถ้าไม่มีโชว์ไอคอนรถ
            const imageHtml = vehicle.image_url 
                ? `<img src="${vehicle.image_url}" alt="Vehicle" style="width: 100%; height: 160px; object-fit: cover; border-radius: var(--radius-md); margin-bottom: 1rem;">`
                : `<div style="font-size: 3rem; text-align: center; margin-bottom: 0.75rem; background: var(--bg-grey); padding: 2rem; border-radius: var(--radius-md);">🚗</div>`;

            return `
                <div class="card" style="${isCurrent ? 'border: 3px solid var(--primary-blue);' : ''}">
                    <div class="card-body">
                        ${isCurrent ? '<span class="badge badge-primary" style="position: absolute; top: 1rem; right: 1rem; z-index: 2;">✓ รถปัจจุบัน</span>' : ''}
                        
                        ${imageHtml}
                        
                        <h3 class="mb-1" style="text-align: center; font-size: 1.25rem;">${vehicle.make} ${vehicle.model}</h3>
                        <p class="text-muted text-center mb-3" style="font-size: 0.9rem;">${vehicle.year} • ${vehicle.license_plate}</p>
                        
                        <div class="mb-3" style="background: var(--bg-light); padding: 0.875rem; border-radius: var(--radius-md);">
                            <div style="display: flex; justify-content: space-between; margin-bottom: 0.625rem; font-size: 0.9rem;">
                                <span class="text-muted">📍 เลขไมล์:</span>
                                <strong>${utils.formatNumber(currentMileage)} กม.</strong>
                            </div>
                            <div style="display: flex; justify-content: space-between; margin-bottom: 0.625rem; font-size: 0.9rem;">
                                <span class="text-muted">🔧 ซ่อมล่าสุด:</span>
                                <strong>${lastServiceText}</strong>
                            </div>
                            <div style="display: flex; justify-content: space-between; font-size: 0.9rem;">
                                <span class="text-muted">⚙️ ซ่อมครั้งถัดไป:</span>
                                <strong class="${needsService ? 'text-danger' : ''}">${utils.formatNumber(nextDue)} กม.</strong>
                            </div>
                        </div>

                        ${needsService ? `
                            <div class="alert alert-warning" style="padding: 0.625rem; margin-bottom: 1rem; font-size: 0.875rem;">
                                ⚠️ ใกล้ถึงเวลาบำรุงรักษา (เหลือ ${utils.formatNumber(mileageRemaining)} กม.)
                            </div>
                        ` : ''}
                        
                        <div class="vehicle-actions" style="display: flex; flex-direction: column; gap: 0.75rem;">
                            ${!isCurrent ? `
                                <button class="btn btn-outline" onclick="selectVehicle('${vehicle.id}')" style="width: 100%; padding: 0.875rem; font-size: 1rem;">
                                    ✓ เลือกรถนี้
                                </button>
                            ` : ''}
                            <div style="display: flex; gap: 0.75rem;">
                                <button class="btn btn-primary" onclick="openEditVehicleModal('${vehicle.id}')" style="flex: 1; padding: 0.875rem; font-size: 1rem;">
                                    ✏️ แก้ไข
                                </button>
                                <button class="btn" style="background: var(--danger); color: white; padding: 0.875rem 1.25rem; font-size: 1rem;" onclick="deleteVehicle('${vehicle.id}')">
                                    🗑️ ลบ
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        if (!currentSelectedId && localVehicles.length > 0) {
            selectVehicle(localVehicles[0].id, false); 
        }

    } catch (error) {
        console.error('Error loading vehicles:', error);
        utils.showNotification('โหลดข้อมูลรถล้มเหลว', 'error');
    }
}

// ========================================
// Select Vehicle
// ========================================
function selectVehicle(vehicleId, showNoti = true) {
    appState.switchVehicle(vehicleId);
    if (showNoti) utils.showNotification('เปลี่ยนรถสำเร็จ', 'success');
}

// ========================================
// Modals
// ========================================
function openAddVehicleModal() {
    document.getElementById('modalTitle').textContent = 'เพิ่มรถใหม่';
    document.getElementById('vehicleForm').reset();
    document.getElementById('editVehicleId').value = '';
    modal.open('vehicleModal');
}

function openEditVehicleModal(vehicleId) {
    const vehicle = localVehicles.find(v => v.id === vehicleId);
    if (!vehicle) return;

    document.getElementById('modalTitle').textContent = 'แก้ไขข้อมูลรถ';
    document.getElementById('editVehicleId').value = vehicle.id;
    document.getElementById('make').value = vehicle.make;
    document.getElementById('model').value = vehicle.model;
    document.getElementById('year').value = vehicle.year;
    document.getElementById('licensePlate').value = vehicle.license_plate;
    document.getElementById('mileage').value = vehicle.current_mileage || 0;
    document.getElementById('vin').value = vehicle.vin || '';

    modal.open('vehicleModal');
}

// ========================================
// Submit Form & Upload Image
// ========================================
async function submitVehicleForm(event) {
    event.preventDefault();
    const form = event.target;
    const editVehicleId = document.getElementById('editVehicleId').value;
    const userId = appState.currentUser ? appState.currentUser.userId : 'U001';
    
    utils.showNotification('กำลังบันทึกข้อมูล...', 'info');
    
    let finalImageUrl = null;

    // ระบบอัปโหลดรูปภาพ
    const fileInput = document.getElementById('vehicleImage');
    if (fileInput && fileInput.files.length > 0) {
        const file = fileInput.files[0];
        const fileExt = file.name.split('.').pop();
        const fileName = `${userId}_${Date.now()}.${fileExt}`;
        
        try {
            // อัปโหลดขึ้น Storage (ถังชื่อ images)
            const { error: uploadError } = await window.supabaseClient.storage
                .from('images')
                .upload(`vehicles/${fileName}`, file);
                
            if (uploadError) throw uploadError;

            // ดึง Public URL ของรูปที่เพิ่งอัปโหลด
            const { data: publicUrlData } = window.supabaseClient.storage
                .from('images')
                .getPublicUrl(`vehicles/${fileName}`);
                
            finalImageUrl = publicUrlData.publicUrl;
        } catch (err) {
            console.error('Upload Error:', err);
            utils.showNotification('อัปโหลดรูปล้มเหลว บันทึกเฉพาะข้อมูล', 'error');
        }
    } else if (editVehicleId) {
        // ถ้าไม่ได้เลือกรูปใหม่ตอนแก้ไข ให้ใช้รูปเดิม
        const existingVehicle = localVehicles.find(v => v.id === editVehicleId);
        finalImageUrl = existingVehicle ? existingVehicle.image_url : null;
    }

    const dbPayload = {
        owner_id: userId,
        make: form.make.value.trim(),
        model: form.model.value.trim(),
        year: parseInt(form.year.value),
        license_plate: form.licensePlate.value.trim(),
        current_mileage: parseInt(form.mileage.value),
        vin: form.vin.value.trim() || null,
        image_url: finalImageUrl
    };

    try {
        if (editVehicleId) {
            const { error } = await window.supabaseClient.from('vehicles').update(dbPayload).eq('id', editVehicleId);
            if (error) throw error;
            utils.showNotification('แก้ไขข้อมูลรถสำเร็จ', 'success');
        } else {
            dbPayload.id = `V${Date.now()}`;
            dbPayload.next_service_due = dbPayload.current_mileage + 5000;
            const { error } = await window.supabaseClient.from('vehicles').insert([dbPayload]);
            if (error) throw error;
            utils.showNotification('เพิ่มรถใหม่สำเร็จ', 'success');
        }

        modal.close('vehicleModal');
        loadVehicles(); 
    } catch (error) {
        console.error('Error saving vehicle:', error);
        utils.showNotification('บันทึกข้อมูลไม่สำเร็จ', 'error');
    }
}

// ========================================
// Delete Vehicle 
// ========================================
async function deleteVehicle(vehicleId) {
    const vehicle = localVehicles.find(v => v.id === vehicleId);
    if (!vehicle) return;

    if (!confirm(`ต้องการลบรถ ${vehicle.make} ${vehicle.model} หรือไม่?`)) return;

    try {
        const { error } = await window.supabaseClient.from('vehicles').delete().eq('id', vehicleId);
        if (error) throw error;

        utils.showNotification('ลบรถสำเร็จ', 'success');
        
        if (localStorage.getItem('helpmecar_selected_vehicle') === vehicleId) {
            localStorage.removeItem('helpmecar_selected_vehicle');
            appState.currentVehicle = null;
        }

        loadVehicles();
    } catch (error) {
        console.error('Error deleting vehicle:', error);
        utils.showNotification('ลบข้อมูลไม่สำเร็จ', 'error');
    }
}