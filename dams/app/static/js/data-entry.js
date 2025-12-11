// ============================================
// DATA ENTRY (RESIDENTS)
// ============================================

async function loadBarangayDropdowns() {
    try {
        const barangays = await api('/barangays/');
        const options = '<option value="">Select Barangay</option>' + 
            barangays.map(b => `<option value="${b.name}">${b.name}</option>`).join('') +
            '<option value="__new__">+ Add New Barangay</option>';
        
        document.querySelectorAll('.barangay-select').forEach(select => {
            const currentVal = select.value;
            select.innerHTML = options;
            if (currentVal && currentVal !== '__new__') select.value = currentVal;
        });
        
        const filterBarangay = document.getElementById('filterBarangay');
        if (filterBarangay) {
            filterBarangay.innerHTML = '<option value="">All Barangays</option>' + 
                barangays.map(b => `<option value="${b.name}">${b.name}</option>`).join('');
        }
        
        return barangays;
    } catch (error) {
        console.error('Error loading barangays:', error);
        return [];
    }
}

async function loadMunicipalityDropdowns() {
    try {
        const municipalities = await api('/municipalities/');
        const options = '<option value="">Select Municipality</option>' + 
            municipalities.map(m => `<option value="${m.name}">${m.name}</option>`).join('') +
            '<option value="__new__">+ Add New Municipality</option>';
        
        document.querySelectorAll('.municipality-select').forEach(select => {
            const currentVal = select.value;
            select.innerHTML = options;
            if (currentVal && currentVal !== '__new__') select.value = currentVal;
        });
        
        return municipalities;
    } catch (error) {
        console.error('Error loading municipalities:', error);
        return [];
    }
}

async function handleBarangaySelect(selectElement) {
    if (selectElement.value === '__new__') {
        const newName = prompt('Enter new barangay name:');
        if (newName && newName.trim()) {
            try {
                await api('/barangays/', 'POST', { name: newName.trim() });
                await loadBarangayDropdowns();
                selectElement.value = newName.trim();
            } catch (error) {
                alert('Error: ' + (error.message || 'Could not add barangay'));
                selectElement.value = '';
            }
        } else {
            selectElement.value = '';
        }
    }
}

async function handleMunicipalitySelect(selectElement) {
    if (selectElement.value === '__new__') {
        const newName = prompt('Enter new municipality name:');
        if (newName && newName.trim()) {
            try {
                await api('/municipalities/', 'POST', { name: newName.trim() });
                await loadMunicipalityDropdowns();
                selectElement.value = newName.trim();
            } catch (error) {
                alert('Error: ' + (error.message || 'Could not add municipality'));
                selectElement.value = '';
            }
        } else {
            selectElement.value = '';
        }
    }
}

// Attach change handlers
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.barangay-select').forEach(select => {
        select.addEventListener('change', (e) => handleBarangaySelect(e.target));
    });
    document.querySelectorAll('.municipality-select').forEach(select => {
        select.addEventListener('change', (e) => handleMunicipalitySelect(e.target));
    });
});

async function loadResidents() {
    try {
        await Promise.all([loadBarangayDropdowns(), loadMunicipalityDropdowns()]);
        
        const households = await api('/households/');
        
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
    
    if (!data.barangay || data.barangay === '__new__') {
        alert('Please select a barangay');
        return;
    }
    
    try {
        const householdData = {
            household_head: data.head_of_family,
            barangay_location: data.barangay,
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
            address: `${data.street_address || ''}, ${data.barangay}, ${data.municipality || ''}`.replace(/^, |, $/g, ''),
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
