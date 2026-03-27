// ========================================
// Booking Logic (Supabase 100%)
// ========================================

document.addEventListener('DOMContentLoaded', () => {
    // เปลี่ยนมาใช้ navSystem
    navSystem.setActiveLink('booking.html');
    
    // รอระบบ Login เสร็จค่อยดึงรถ
    const checkLogin = setInterval(() => {
        if (appState && appState.isAuthenticated) {
            clearInterval(checkLogin);
            populateVehicleDropdown();
        }
    }, 100);

    const bookingForm = document.getElementById('bookingForm');
    if (bookingForm) bookingForm.addEventListener('submit', handleBookingSubmit);
});

async function populateVehicleDropdown() {
    const select = document.getElementById('vehicleSelect');
    if (!select) return;

    const userId = appState.currentUser ? appState.currentUser.userId : 'U001';

    try {
        const { data: vehicles } = await window.supabaseClient
            .from('vehicles')
            .select('*')
            .eq('owner_id', userId);

        if (vehicles && vehicles.length > 0) {
            select.innerHTML = '<option value="" disabled selected>เลือกคันที่ต้องการซ่อม</option>';
            vehicles.forEach(v => {
                const option = document.createElement('option');
                option.value = v.id;
                option.textContent = `${v.make} ${v.model} (${v.license_plate})`;
                if (appState.currentVehicle && v.id === appState.currentVehicle.id) option.selected = true;
                select.appendChild(option);
            });
        } else {
            select.innerHTML = '<option value="" disabled>ไม่พบข้อมูลรถ โปรดเพิ่มรถก่อน</option>';
        }
    } catch (error) { 
        console.error(error); 
    }
}

async function handleBookingSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const userId = appState.currentUser ? appState.currentUser.userId : 'U001';

    const bookingData = {
        id: `J${Date.now()}`,
        customer_id: userId,
        vehicle_id: form.vehicleSelect.value,
        service_type: form.serviceType.value,
        symptoms: form.symptoms.value,
        location_text: form.location ? form.location.value : 'ระบุในแอป',
        status: 'pending',
        request_date: new Date().toISOString()
    };

    try {
        const { error } = await window.supabaseClient.from('jobs').insert([bookingData]);
        if (error) throw error;
        
        utils.showNotification('ส่งคำขอจองซ่อมสำเร็จ!', 'success');
        form.reset();
        setTimeout(() => window.location.href = '../index.html', 2000);
    } catch (error) {
        console.error('Error saving job:', error);
        utils.showNotification('การจองล้มเหลว กรุณาลองใหม่', 'error');
    }
}