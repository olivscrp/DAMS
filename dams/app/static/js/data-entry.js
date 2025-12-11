// ============================================
// DATA ENTRY (RESIDENTS)
// ============================================

async function loadResidents() {
    try {
        const households = await api('/households/');
        const barangays = [...new Set(households.map(h => h.barangay_location))];
        
        const barangaySelect = document.getElementById('entryBarangay');
        if (barangaySelect) {
            barangaySelect.innerHTML = '<option value="">Select Barangay</option>' + 
                barangays.map(b => `<option value="${b}">${b}</option>`).join('') +
                '<option value="new">+ Add New</option>';
        }
        
        const nextId = households.length > 0 ? Math.max(...households.map(h => h.household_id)) + 1 : 1;
        const idInput = document.getElementById('entryHouseholdId');
        if (idInput) idInput.value = `HH-0-${String(nextId).padStart(3, '0')}`;
        
        const reports = await api('/damage-reports/');
        const recentTable = document.getElementById('recentEntriesTable');
        if (recentTable) {
            const recent = households.slice(-5).reverse();
            recentTable.innerHTML = recent.map(h => {
                const report = reports.find(r => r.household_id === h.household_id);
                const damage = report ? report.damage_level : 'None';
                return `
                    <tr>
                        <td><span class="household-id">HH-0-${String(h.household_id).padStart(3, '0')}</span></td>
                        <td>${h.household_head}</td>
                        <td>${h.barangay_location}</td>
                        <td>${h.family_count}</td>
                        <td><span class="${damage === 'Total' ? 'damage-total' : (damage !== 'None' ? 'damage-partial' : 'damage-none')}">${damage === 'Total' ? 'TOTAL' : (damage !== 'None' ? 'PARTIAL' : '-')}</span></td>
                        <td><span class="${h.status === 'served' ? 'aid-received' : 'aid-awaiting'}">${h.status === 'served' ? 'Received' : 'Awaiting'}</span></td>
                    </tr>
                `;
            }).join('') || '<tr><td colspan="6">No entries yet</td></tr>';
        }
    } catch (error) { console.error('Error:', error); }
}

function captureGPS() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (pos) => alert(`GPS: ${pos.coords.latitude}, ${pos.coords.longitude}`),
            () => alert('Unable to capture GPS location.')
        );
    } else {
        alert('Geolocation not supported.');
    }
}

document.getElementById('dataEntryForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    
    try {
        const householdData = {
            household_head: data.head_of_family,
            barangay_location: data.barangay === 'new' ? prompt('Enter new barangay:') : data.barangay,
            family_count: parseInt(data.family_count)
        };
        
        const household = await api('/households/', 'POST', householdData);
        
        if (data.damage_status && data.damage_status !== 'None') {
            await api('/damage-reports/', 'POST', {
                household_id: household.household_id,
                damage_level: data.damage_status,
                description: data.notes || ''
            });
        }
        
        await api('/residents/', 'POST', {
            full_name: data.head_of_family,
            address: `${data.street_address}, ${data.barangay}, ${data.municipality}`,
            contact_number: data.contact_number,
            household_id: household.household_id
        });
        
        alert('Record submitted!');
        e.target.reset();
        loadResidents();
        loadDashboard();
    } catch (error) { 
        alert('Error: ' + error.message); 
    }
});
