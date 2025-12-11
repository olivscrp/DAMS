// ============================================
// HOUSEHOLDS
// ============================================

let allHouseholds = [];
let allDamageReports = [];

async function loadHouseholds() {
    try {
        const [households, reports, barangays] = await Promise.all([
            api('/households/'),
            api('/damage-reports/'),
            api('/barangays/')
        ]);
        
        allHouseholds = households;
        allDamageReports = reports;
        
        // Update filter dropdown with barangays from API
        const filterBarangay = document.getElementById('filterBarangay');
        if (filterBarangay) {
            filterBarangay.innerHTML = '<option value="">All Barangays</option>' + 
                barangays.map(b => `<option value="${b.name}">${b.name}</option>`).join('');
        }
        
        // Update modal barangay select
        const modalBarangay = document.querySelector('#householdForm .barangay-select');
        if (modalBarangay) {
            modalBarangay.innerHTML = '<option value="">Select Barangay</option>' + 
                barangays.map(b => `<option value="${b.name}">${b.name}</option>`).join('') +
                '<option value="__new__">+ Add New Barangay</option>';
        }
        
        renderHouseholds();
    } catch (error) { console.error('Error:', error); }
}

function renderHouseholds() {
    const searchTerm = document.getElementById('householdSearch').value.toLowerCase();
    const filterBarangay = document.getElementById('filterBarangay').value;
    const filterDamage = document.getElementById('filterDamage').value;
    const filterAidStatus = document.getElementById('filterAidStatus').value;
    
    let filtered = allHouseholds.filter(h => {
        const matchSearch = !searchTerm || 
            h.household_head.toLowerCase().includes(searchTerm) ||
            h.barangay_location.toLowerCase().includes(searchTerm) ||
            `HH-0-${String(h.household_id).padStart(3, '0')}`.toLowerCase().includes(searchTerm);
        
        const matchBarangay = !filterBarangay || h.barangay_location === filterBarangay;
        const matchAid = !filterAidStatus || h.status === filterAidStatus;
        
        const damageReport = allDamageReports.find(r => r.household_id === h.household_id);
        const damageLevel = damageReport ? (damageReport.damage_level === 'Total' ? 'Total' : 'Partial') : 'None';
        const matchDamage = !filterDamage || damageLevel === filterDamage;
        
        return matchSearch && matchBarangay && matchAid && matchDamage;
    });
    
    document.getElementById('householdCount').textContent = `${filtered.length} households`;
    
    document.getElementById('householdsTable').innerHTML = filtered.map(h => {
        const damageReport = allDamageReports.find(r => r.household_id === h.household_id);
        const damageLevel = damageReport ? damageReport.damage_level : null;
        const damageDisplay = damageLevel === 'Total' ? 'TOTAL' : (damageLevel ? 'PARTIAL' : '-');
        const damageClass = damageLevel === 'Total' ? 'damage-total' : (damageLevel ? 'damage-partial' : 'damage-none');
        
        return `
            <tr>
                <td><span class="household-id">HH-0-${String(h.household_id).padStart(3, '0')}</span></td>
                <td>
                    <div class="family-cell">
                        <span class="family-name">${h.household_head.split(' ').pop()} Family</span>
                        <span class="family-head">${h.household_head}</span>
                    </div>
                </td>
                <td><span class="location-barangay">${h.barangay_location}</span></td>
                <td style="text-align:center;">${h.family_count}</td>
                <td><span class="${damageClass}">${damageDisplay}</span></td>
                <td><span class="${h.status === 'served' ? 'aid-received' : 'aid-awaiting'}">${h.status === 'served' ? 'Received' : 'Awaiting'}</span></td>
                <td><span class="view-details-link" onclick="viewHouseholdDetails(${h.household_id})">View</span></td>
            </tr>
        `;
    }).join('');
}

async function viewHouseholdDetails(id) {
    const h = allHouseholds.find(hh => hh.household_id === id);
    if (!h) return;
    
    const damageReport = allDamageReports.find(r => r.household_id === id);
    
    let contactNumber = '-', address = h.barangay_location;
    try {
        const residents = await api('/residents/');
        const resident = residents.find(r => r.household_id === id);
        if (resident) {
            contactNumber = resident.contact_number || '-';
            address = resident.address || h.barangay_location;
        }
    } catch (e) {}
    
    document.getElementById('detailHouseholdId').textContent = `HH-0-${String(h.household_id).padStart(3, '0')}`;
    document.getElementById('detailFamilyName').textContent = `${h.household_head.split(' ').pop()} Family`;
    document.getElementById('detailHeadOfFamily').textContent = h.household_head;
    document.getElementById('detailContactNumber').textContent = contactNumber;
    document.getElementById('detailAddress').textContent = address;
    document.getElementById('detailMemberCount').textContent = h.family_count;
    
    const damageEl = document.getElementById('detailDamageStatus');
    if (damageReport) {
        damageEl.textContent = damageReport.damage_level.toUpperCase();
        damageEl.className = 'detail-value ' + (damageReport.damage_level === 'Total' ? 'damage-total' : 'damage-partial');
        document.getElementById('detailDateAssessed').textContent = new Date(damageReport.report_date).toLocaleDateString();
    } else {
        damageEl.textContent = 'None';
        damageEl.className = 'detail-value damage-none';
        document.getElementById('detailDateAssessed').textContent = '-';
    }
    document.getElementById('detailAssessedBy').textContent = '-';
    
    openModal('householdDetailsModal');
}

document.getElementById('householdSearch')?.addEventListener('input', renderHouseholds);
document.getElementById('filterBarangay')?.addEventListener('change', renderHouseholds);
document.getElementById('filterDamage')?.addEventListener('change', renderHouseholds);
document.getElementById('filterAidStatus')?.addEventListener('change', renderHouseholds);

document.getElementById('householdForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    data.family_count = parseInt(data.family_count);
    try {
        await api(editingId ? `/households/${editingId}` : '/households/', editingId ? 'PUT' : 'POST', data);
        closeModal('householdModal');
        e.target.reset();
        editingId = null;
        loadHouseholds();
        loadDashboard();
    } catch (error) { alert('Error: ' + error.message); }
});

async function deleteHousehold(id) {
    if (!confirm('Delete this household?')) return;
    try { await api(`/households/${id}`, 'DELETE'); loadHouseholds(); loadDashboard(); }
    catch (error) { alert('Error: ' + error.message); }
}
