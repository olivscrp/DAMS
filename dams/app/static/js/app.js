// ===========================================
// DAMS - Auto-generated from modular JS
// DO NOT EDIT - Run build.py to regenerate
// ===========================================


// === core.js ===

// ============================================
// CORE - API, Auth, Navigation, State
// ============================================

const API_BASE = '/api';
let token = localStorage.getItem('dams_token');
let userRole = localStorage.getItem('dams_role');
let editingId = null;

// Role-based navigation configuration
const ROLE_PERMISSIONS = {
    Admin: ['dashboard', 'households', 'residents', 'distributions', 'inventory', 'damage'],
    Encoder: ['dashboard', 'households', 'residents', 'distributions', 'inventory'],
    Responder: ['dashboard', 'households', 'damage']
};

// API Helper
async function api(endpoint, method = 'GET', data = null) {
    const options = {
        method,
        headers: { 'Content-Type': 'application/json' }
    };
    if (token) options.headers['Authorization'] = `Bearer ${token}`;
    if (data) options.body = JSON.stringify(data);
    
    const response = await fetch(`${API_BASE}${endpoint}`, options);
    if (response.status === 401) { logout(); throw new Error('Unauthorized'); }
    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.detail || 'API Error');
    }
    if (response.status === 204) return null;
    return response.json();
}

// Auth
document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
        const formData = new URLSearchParams();
        formData.append('username', document.getElementById('username').value);
        formData.append('password', document.getElementById('password').value);
        
        const response = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: formData
        });
        if (!response.ok) throw new Error('Invalid credentials');
        
        const data = await response.json();
        token = data.access_token;
        userRole = data.role;
        localStorage.setItem('dams_token', token);
        localStorage.setItem('dams_role', userRole);
        showApp();
    } catch (error) {
        document.getElementById('loginError').textContent = error.message;
        document.getElementById('loginError').style.display = 'block';
    }
});

function logout() {
    token = null;
    userRole = null;
    localStorage.removeItem('dams_token');
    localStorage.removeItem('dams_role');
    document.getElementById('loginSection').classList.add('active');
    document.getElementById('appSection').classList.remove('active');
}

document.getElementById('logoutBtn').addEventListener('click', logout);

function showApp() {
    document.getElementById('loginSection').classList.remove('active');
    document.getElementById('appSection').classList.add('active');
    applyRoleBasedNav();
    loadDashboard();
}

function applyRoleBasedNav() {
    const allowedSections = ROLE_PERMISSIONS[userRole] || ROLE_PERMISSIONS.Responder;
    
    document.querySelectorAll('.nav-btn').forEach(btn => {
        const section = btn.dataset.section;
        btn.style.display = allowedSections.includes(section) ? '' : 'none';
    });
    
    const headerP = document.querySelector('header p');
    if (headerP) {
        headerP.textContent = `Logged in as ${userRole}`;
    }
}

// Navigation
document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
        document.getElementById(`${btn.dataset.section}Section`).classList.add('active');
        loadSection(btn.dataset.section);
    });
});

function loadSection(section) {
    const loaders = {
        dashboard: loadDashboard,
        households: loadHouseholds,
        residents: loadResidents,
        damage: loadDamageReports,
        inventory: loadInventory,
        distributions: loadDistributions
    };
    if (loaders[section]) loaders[section]();
}

// Modals
function openModal(id) { document.getElementById(id).classList.add('active'); }

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
    editingId = null;
    const titles = { 
        householdModal: 'Add Household', 
        residentModal: 'Add Resident', 
        damageModal: 'Add Damage Report', 
        itemModal: 'Add Relief Item', 
        distributionModal: 'New Distribution' 
    };
    if (titles[id]) document.querySelector(`#${id} .modal-header h2`).textContent = titles[id];
}

document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal.id); });
});

// Init on page load
if (token) showApp();


// === dashboard.js ===

// ============================================
// DASHBOARD
// ============================================

async function loadDashboard() {
    try {
        const [stats, households, reports, distributions, barangays] = await Promise.all([
            api('/reports/dashboard'),
            api('/households/'),
            api('/damage-reports/'),
            api('/distributions/'),
            api('/reports/barangay-summary')
        ]);

        const totalPersons = households.reduce((sum, h) => sum + h.family_count, 0);
        const totalDamaged = reports.filter(r => r.damage_level === 'Total').length;
        const partialDamaged = reports.filter(r => ['Minor', 'Moderate', 'Severe'].includes(r.damage_level)).length;
        const rate = stats.total_households > 0 ? ((stats.served_households / stats.total_households) * 100).toFixed(1) : 0;

        // Update stat cards
        document.getElementById('totalHouseholds').textContent = stats.total_households;
        document.getElementById('affectedPersons').textContent = totalPersons;
        document.getElementById('totallyDamaged').textContent = totalDamaged;
        document.getElementById('partiallyDamaged').textContent = partialDamaged;
        document.getElementById('servedHouseholds').textContent = stats.served_households;
        document.getElementById('awaitingAid').textContent = stats.unserved_households;
        document.getElementById('totalDistributions').textContent = stats.total_distributions;
        document.getElementById('distributionRate').textContent = rate + '%';

        // Awaiting aid alert
        const unservedHouseholds = households.filter(h => h.status === 'unserved');
        document.getElementById('awaitingCount').textContent = unservedHouseholds.length;
        
        document.getElementById('awaitingList').innerHTML = unservedHouseholds.slice(0, 5).map(h => `
            <div class="awaiting-item">
                <span class="dot"></span>
                <span class="name">${h.household_head} Family</span>
                <span class="location">- ${h.barangay_location}</span>
            </div>
        `).join('');

        // Barangay coverage
        document.getElementById('barangayCoverage').innerHTML = barangays.map(b => {
            const coverage = b.total_households > 0 ? Math.round((b.served / b.total_households) * 100) : 0;
            return `
                <div class="barangay-item">
                    <div class="barangay-header">
                        <span class="barangay-name">${b.barangay}</span>
                        <span class="barangay-count">${b.total_households} households</span>
                    </div>
                    <div class="barangay-stats">
                        <span>Served: <strong>${b.served}</strong></span>
                        <span>Pending: <strong>${b.unserved}</strong></span>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${coverage}%"></div>
                    </div>
                    <div class="coverage-percent">
                        <span>Coverage</span>
                        <span>${coverage}%</span>
                    </div>
                </div>
            `;
        }).join('');

        // Recent activity
        let activities = [];
        distributions.slice(0, 2).forEach(d => {
            const hh = households.find(h => h.household_id === d.household_id);
            activities.push({
                type: 'distribution',
                title: `Aid to ${hh ? hh.household_head : 'Unknown'} Family`,
                subtitle: `AID${String(d.distribution_id).padStart(3, '0')}`,
                date: new Date(d.distribution_date)
            });
        });
        reports.slice(0, 2).forEach(r => {
            const hh = households.find(h => h.household_id === r.household_id);
            activities.push({
                type: 'assessment',
                title: `${hh ? hh.household_head : 'Unknown'} assessed`,
                subtitle: `${r.damage_level} damage`,
                date: new Date(r.report_date)
            });
        });
        
        activities.sort((a, b) => b.date - a.date);
        
        document.getElementById('recentActivity').innerHTML = activities.slice(0, 4).map(a => `
            <div class="activity-item">
                <div class="activity-icon ${a.type}">${a.type === 'distribution' ? '📦' : '📋'}</div>
                <div class="activity-content">
                    <div class="activity-title">${a.title}</div>
                    <div class="activity-subtitle">${a.subtitle}</div>
                    <div class="activity-time">${a.date.toLocaleDateString()}</div>
                </div>
            </div>
        `).join('') || '<p style="color:var(--gray-500);">No recent activity</p>';

    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}


// === households.js ===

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


// === data-entry.js ===

// ============================================
// DATA ENTRY (RESIDENTS)
// ============================================

// Cache for data
let allBarangays = [];
let allMunicipalities = [];

async function loadBarangayDropdowns(municipalityId = null) {
    try {
        allBarangays = await api('/barangays/');
        
        // Filter by municipality if specified
        let filteredBarangays = allBarangays;
        if (municipalityId) {
            filteredBarangays = allBarangays.filter(b => b.municipality_id === municipalityId);
        }
        
        const options = '<option value="">Select Barangay</option>' + 
            filteredBarangays.map(b => `<option value="${b.name}" data-muni-id="${b.municipality_id}">${b.name}</option>`).join('') +
            '<option value="__new__">+ Add New Barangay</option>';
        
        document.querySelectorAll('.barangay-select').forEach(select => {
            const currentVal = select.value;
            select.innerHTML = options;
            if (currentVal && currentVal !== '__new__') select.value = currentVal;
        });
        
        // Filter dropdown shows all barangays
        const filterBarangay = document.getElementById('filterBarangay');
        if (filterBarangay) {
            filterBarangay.innerHTML = '<option value="">All Barangays</option>' + 
                allBarangays.map(b => `<option value="${b.name}">${b.name}</option>`).join('');
        }
        
        return filteredBarangays;
    } catch (error) {
        console.error('Error loading barangays:', error);
        return [];
    }
}

async function loadMunicipalityDropdowns() {
    try {
        allMunicipalities = await api('/municipalities/');
        const options = '<option value="">Select Municipality</option>' + 
            allMunicipalities.map(m => `<option value="${m.name}" data-id="${m.municipality_id}">${m.name}</option>`).join('') +
            '<option value="__new__">+ Add New Municipality</option>';
        
        document.querySelectorAll('.municipality-select').forEach(select => {
            const currentVal = select.value;
            select.innerHTML = options;
            if (currentVal && currentVal !== '__new__') select.value = currentVal;
        });
        
        return allMunicipalities;
    } catch (error) {
        console.error('Error loading municipalities:', error);
        return [];
    }
}

// Update barangay dropdown when municipality changes
async function updateBarangaysByMunicipality(municipalityName, barangaySelect) {
    if (!municipalityName || municipalityName === '__new__') {
        // Reset barangay dropdown
        barangaySelect.innerHTML = '<option value="">Select Municipality First</option>';
        barangaySelect.disabled = true;
        return;
    }
    
    const muni = allMunicipalities.find(m => m.name === municipalityName);
    if (!muni) return;
    
    const filteredBarangays = allBarangays.filter(b => b.municipality_id === muni.municipality_id);
    
    barangaySelect.innerHTML = '<option value="">Select Barangay</option>' + 
        filteredBarangays.map(b => `<option value="${b.name}">${b.name}</option>`).join('') +
        '<option value="__new__">+ Add New Barangay</option>';
    barangaySelect.disabled = false;
}

async function handleBarangaySelect(selectElement) {
    if (selectElement.value === '__new__') {
        const form = selectElement.closest('form');
        const muniSelect = form?.querySelector('.municipality-select');
        const selectedMuni = muniSelect?.value;
        
        if (!selectedMuni || selectedMuni === '__new__') {
            alert('Please select a municipality first before adding a new barangay.');
            selectElement.value = '';
            return;
        }
        
        const muni = allMunicipalities.find(m => m.name === selectedMuni);
        if (!muni) {
            alert('Please select a valid municipality first.');
            selectElement.value = '';
            return;
        }
        
        const newName = prompt('Enter new barangay name:');
        if (newName && newName.trim()) {
            try {
                await api('/barangays/', 'POST', { 
                    name: newName.trim(),
                    municipality_id: muni.municipality_id
                });
                // Reload and filter
                await loadBarangayDropdowns();
                await updateBarangaysByMunicipality(selectedMuni, selectElement);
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
    const form = selectElement.closest('form');
    const barangaySelect = form?.querySelector('.barangay-select');
    
    if (selectElement.value === '__new__') {
        const newName = prompt('Enter new municipality name:');
        if (newName && newName.trim()) {
            try {
                await api('/municipalities/', 'POST', { name: newName.trim() });
                await loadMunicipalityDropdowns();
                selectElement.value = newName.trim();
                // Update barangay dropdown for new municipality (will be empty)
                if (barangaySelect) {
                    await updateBarangaysByMunicipality(newName.trim(), barangaySelect);
                }
            } catch (error) {
                alert('Error: ' + (error.message || 'Could not add municipality'));
                selectElement.value = '';
            }
        } else {
            selectElement.value = '';
        }
    } else if (barangaySelect) {
        // Filter barangays by selected municipality
        await updateBarangaysByMunicipality(selectElement.value, barangaySelect);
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
    
    // Initially disable barangay selects until municipality is chosen
    document.querySelectorAll('.barangay-select').forEach(select => {
        const form = select.closest('form');
        const muniSelect = form?.querySelector('.municipality-select');
        if (muniSelect && !muniSelect.value) {
            select.innerHTML = '<option value="">Select Municipality First</option>';
            select.disabled = true;
        }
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


// === inventory.js ===

// ============================================
// INVENTORY
// ============================================

let categoriesCache = [];

async function loadCategories() {
    try {
        categoriesCache = await api('/categories');
        const select = document.querySelector('#itemForm [name="category_id"]');
        if (select) {
            select.innerHTML = '<option value="">Select Category</option>' +
                categoriesCache.map(c => `<option value="${c.category_id}">${c.name}</option>`).join('');
        }
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

async function loadInventory() {
    try {
        // Load categories first if not cached
        if (categoriesCache.length === 0) {
            await loadCategories();
        }
        
        const [items, distSummary] = await Promise.all([
            api('/relief-items/'),
            api('/distributions/summary')
        ]);
        
        let totalStock = 0, totalDistributed = 0;
        
        const itemsWithDist = items.map(item => {
            const dist = distSummary.find(d => d.item_id === item.item_id);
            const distributed = dist ? dist.distributed_quantity : 0;
            const originalStock = item.stock_quantity + distributed;
            totalStock += originalStock;
            totalDistributed += distributed;
            return { ...item, distributed, originalStock };
        });
        
        const totalAvailable = totalStock - totalDistributed;
        const availPercent = totalStock > 0 ? ((totalAvailable / totalStock) * 100).toFixed(1) : 0;
        const distPercent = totalStock > 0 ? ((totalDistributed / totalStock) * 100).toFixed(1) : 0;
        
        document.getElementById('invTotalItems').textContent = totalStock.toLocaleString();
        document.getElementById('invItemTypes').textContent = `${items.length} types`;
        document.getElementById('invAvailable').textContent = totalAvailable.toLocaleString();
        document.getElementById('invAvailPercent').textContent = `${availPercent}%`;
        document.getElementById('invDistributed').textContent = totalDistributed.toLocaleString();
        document.getElementById('invDistPercent').textContent = `${distPercent}%`;
        
        document.getElementById('inventoryTable').innerHTML = itemsWithDist.map(i => {
            const stockPercent = i.originalStock > 0 ? Math.round((i.stock_quantity / i.originalStock) * 100) : 0;
            const stockClass = stockPercent < 30 ? 'low' : (stockPercent < 60 ? 'medium' : '');
            const categoryName = i.category_name || getCategoryName(i.category_id);
            const unit = getUnit(categoryName);
            
            return `
                <tr>
                    <td><strong>${i.item_name}</strong></td>
                    <td>${categoryName}</td>
                    <td>${i.originalStock} ${unit}</td>
                    <td>${i.distributed} ${unit}</td>
                    <td><span class="available-text">${i.stock_quantity} ${unit}</span></td>
                    <td>
                        <div class="stock-level">
                            <div class="stock-bar"><div class="stock-fill ${stockClass}" style="width:${stockPercent}%"></div></div>
                            <span class="stock-percent">${stockPercent}%</span>
                        </div>
                    </td>
                    <td class="actions">
                        <button class="btn btn-primary btn-sm" onclick="editItem(${i.item_id}, '${i.item_name}', ${i.category_id}, ${i.stock_quantity})">Edit</button>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (error) { console.error('Error:', error); }
}

function getCategoryName(categoryId) {
    const cat = categoriesCache.find(c => c.category_id === categoryId);
    return cat ? cat.name : 'Unknown';
}

function getUnit(categoryName) {
    return { Food: 'kg', Water: 'L', Medical: 'kits', Hygiene: 'sets', Shelter: 'pcs' }[categoryName] || 'pcs';
}

function editItem(id, name, categoryId, quantity) {
    editingId = id;
    document.querySelector('#itemForm [name="item_name"]').value = name;
    document.querySelector('#itemForm [name="category_id"]').value = categoryId;
    document.querySelector('#itemForm [name="stock_quantity"]').value = quantity;
    document.querySelector('#itemModal .modal-header h2').textContent = 'Edit Item';
    openModal('itemModal');
}

document.getElementById('itemForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    data.stock_quantity = parseInt(data.stock_quantity);
    data.category_id = parseInt(data.category_id);
    try {
        await api(editingId ? `/relief-items/${editingId}` : '/relief-items/', editingId ? 'PUT' : 'POST', data);
        closeModal('itemModal');
        e.target.reset();
        editingId = null;
        loadInventory();
    } catch (error) { alert('Error: ' + error.message); }
});

async function deleteItem(id) {
    if (!confirm('Delete this item?')) return;
    try { await api(`/relief-items/${id}`, 'DELETE'); loadInventory(); }
    catch (error) { alert('Error: ' + error.message); }
}


// Category form handler
document.getElementById('categoryForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    try {
        await api('/categories', 'POST', data);
        closeModal('categoryModal');
        e.target.reset();
        // Reload categories dropdown
        await loadCategories();
        alert('Category added!');
    } catch (error) { 
        alert('Error: ' + error.message); 
    }
});


// === distribution.js ===

// ============================================
// DISTRIBUTIONS
// ============================================

let distHouseholds = [];
let distItems = [];
let selectedDistHousehold = null;
let selectedDistItems = []; // Stack of items to distribute

async function loadDistributions() {
    try {
        const [households, items, distributions, reports] = await Promise.all([
            api('/households/'),
            api('/relief-items/'),
            api('/distributions/'),
            api('/damage-reports/')
        ]);
        
        distHouseholds = households;
        distItems = items;
        
        document.getElementById('historyCount').textContent = distributions.length;
        
        const itemSelect = document.getElementById('distItemSelect');
        if (itemSelect) {
            itemSelect.innerHTML = '<option value="">Select item...</option>' + 
                items.filter(i => i.stock_quantity > 0).map(i => 
                    `<option value="${i.item_id}">${i.item_name} (${i.stock_quantity})</option>`
                ).join('');
        }
        
        renderDistHouseholds(reports);
        renderDistHistory(households, items, distributions);
        
    } catch (error) { console.error('Error:', error); }
}

function renderDistHouseholds(reports) {
    const list = document.getElementById('distHouseholdList');
    if (!list) return;
    
    const searchTerm = document.getElementById('distHouseholdSearch')?.value.toLowerCase() || '';
    
    const filtered = distHouseholds.filter(h => 
        !searchTerm || 
        h.household_head.toLowerCase().includes(searchTerm) ||
        `HH-0-${String(h.household_id).padStart(3, '0')}`.toLowerCase().includes(searchTerm)
    );
    
    list.innerHTML = filtered.map(h => {
        const report = reports?.find(r => r.household_id === h.household_id);
        const damage = report ? report.damage_level : 'None';
        const isSelected = selectedDistHousehold === h.household_id;
        
        return `
            <div class="household-item ${isSelected ? 'selected' : ''}" onclick="selectDistHousehold(${h.household_id}, '${h.household_head}')">
                <div class="household-item-header">
                    <span class="household-item-name">${h.household_head}</span>
                    <span class="household-item-status ${h.status === 'served' ? 'completed' : 'eligible'}">
                        ${h.status === 'served' ? 'Served' : 'Eligible'}
                    </span>
                </div>
                <div class="household-item-details">
                    <span>HH-0-${String(h.household_id).padStart(3, '0')} | ${h.barangay_location} | ${h.family_count} members</span>
                </div>
            </div>
        `;
    }).join('') || '<p style="color:var(--gray-500);padding:16px;">No households found</p>';
}

function selectDistHousehold(id, name) {
    selectedDistHousehold = id;
    document.getElementById('distHouseholdId').value = id;
    document.getElementById('selectedHouseholdName').textContent = name;
    document.getElementById('selectedHouseholdInfo').style.display = 'block';
    api('/damage-reports/').then(reports => renderDistHouseholds(reports));
}

function searchDistHouseholds() {
    api('/damage-reports/').then(reports => renderDistHouseholds(reports));
}

function renderDistHistory(households, items, distributions) {
    const historyDiv = document.getElementById('distributionHistory');
    if (!historyDiv) return;
    
    const grouped = {};
    distributions.forEach(d => {
        if (!grouped[d.household_id]) grouped[d.household_id] = [];
        grouped[d.household_id].push(d);
    });
    
    historyDiv.innerHTML = Object.entries(grouped).map(([hhId, dists]) => {
        const hh = households.find(h => h.household_id === parseInt(hhId));
        if (!hh) return '';
        
        const itemsList = dists.map(d => {
            const item = items.find(i => i.item_id === d.item_id);
            return `<li>${item ? item.item_name : 'Unknown'} x ${d.quantity}</li>`;
        }).join('');
        
        return `
            <div class="history-item">
                <div class="history-header">
                    <div>
                        <div class="history-family">${hh.household_head}</div>
                        <div class="history-location">${hh.barangay_location}</div>
                    </div>
                    <div class="history-date">${new Date(dists[0].distribution_date).toLocaleDateString()}</div>
                </div>
                <div class="history-items"><h5>Items:</h5><ul>${itemsList}</ul></div>
            </div>
        `;
    }).join('') || '<p style="color:var(--gray-500);">No history yet</p>';
}

function showDistTab(tab) {
    document.querySelectorAll('.dist-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.dist-tab-content').forEach(c => c.classList.remove('active'));
    
    if (tab === 'distribute') {
        document.querySelector('.dist-tab:first-child').classList.add('active');
        document.getElementById('distributeTab').classList.add('active');
    } else {
        document.querySelector('.dist-tab:last-child').classList.add('active');
        document.getElementById('historyTab').classList.add('active');
    }
}

// Add item to the stack
function addDistItem() {
    const select = document.getElementById('distItemSelect');
    const qtyInput = document.getElementById('distItemQty');
    const itemId = parseInt(select.value);
    const qty = parseInt(qtyInput.value) || 1;
    
    if (!itemId) {
        alert('Please select an item');
        return;
    }
    
    const item = distItems.find(i => i.item_id === itemId);
    if (!item) return;
    
    // Check if item already in stack
    const existing = selectedDistItems.find(i => i.item_id === itemId);
    if (existing) {
        existing.quantity += qty;
    } else {
        selectedDistItems.push({
            item_id: itemId,
            item_name: item.item_name,
            quantity: qty,
            unit: getUnit(item.category_name)
        });
    }
    
    renderDistItemsList();
    select.value = '';
    qtyInput.value = 1;
}

// Remove item from stack
function removeDistItem(itemId) {
    selectedDistItems = selectedDistItems.filter(i => i.item_id !== itemId);
    renderDistItemsList();
}

// Render the stacked items list
function renderDistItemsList() {
    const container = document.getElementById('distItemsList');
    if (!container) return;
    
    if (selectedDistItems.length === 0) {
        container.innerHTML = '';
        return;
    }
    
    container.innerHTML = selectedDistItems.map(item => `
        <div class="dist-item-row">
            <span class="dist-item-name">${item.item_name} - ${item.quantity} ${item.unit}</span>
            <button type="button" class="btn-remove-item" onclick="removeDistItem(${item.item_id})">🗑</button>
        </div>
    `).join('');
}

document.getElementById('distForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    if (!selectedDistHousehold) {
        alert('Please select a household first');
        return;
    }
    
    if (selectedDistItems.length === 0) {
        alert('Please add at least one item');
        return;
    }
    
    try {
        // Submit each item in the stack
        for (const item of selectedDistItems) {
            await api('/distributions/?allow_duplicate=true', 'POST', {
                household_id: selectedDistHousehold,
                item_id: item.item_id,
                quantity: item.quantity
            });
        }
        
        alert('Distribution recorded!');
        e.target.reset();
        selectedDistHousehold = null;
        selectedDistItems = [];
        document.getElementById('selectedHouseholdInfo').style.display = 'none';
        renderDistItemsList();
        loadDistributions();
        loadDashboard();
        loadInventory();
    } catch (error) { 
        alert('Error: ' + error.message); 
    }
});


// === reports.js ===

// ============================================
// REPORTS & ANALYTICS
// ============================================

async function loadDamageReports() {
    try {
        const [households, reports, distributions, items, barangays, distSummary] = await Promise.all([
            api('/households/'),
            api('/damage-reports/'),
            api('/distributions/'),
            api('/relief-items/'),
            api('/reports/barangay-summary'),
            api('/distributions/summary')
        ]);

        const totalHH = households.length;
        const totalPersons = households.reduce((s, h) => s + h.family_count, 0);
        const totalDmg = reports.filter(r => r.damage_level === 'Total').length;
        const partialDmg = reports.filter(r => r.damage_level !== 'Total').length;
        const served = households.filter(h => h.status === 'served').length;
        const unserved = households.filter(h => h.status === 'unserved').length;

        // Executive Summary
        document.getElementById('rptTotalHouseholds').textContent = totalHH;
        document.getElementById('rptAffectedPersons').textContent = totalPersons;
        document.getElementById('rptTotallyDamaged').textContent = totalDmg;
        document.getElementById('rptAidDistributed').textContent = distributions.length;

        // Damage Assessment
        document.getElementById('rptTotalDmg').textContent = totalDmg;
        document.getElementById('rptTotalDmgPct').textContent = totalHH > 0 ? `${((totalDmg/totalHH)*100).toFixed(1)}%` : '0%';
        document.getElementById('rptPartialDmg').textContent = partialDmg;
        document.getElementById('rptPartialDmgPct').textContent = totalHH > 0 ? `${((partialDmg/totalHH)*100).toFixed(1)}%` : '0%';
        const noDmg = Math.max(0, totalHH - totalDmg - partialDmg);
        document.getElementById('rptNoDmg').textContent = noDmg;
        document.getElementById('rptNoDmgPct').textContent = totalHH > 0 ? `${((noDmg/totalHH)*100).toFixed(1)}%` : '0%';

        // Aid Distribution
        document.getElementById('rptServed').textContent = served;
        document.getElementById('rptServedPct').textContent = totalHH > 0 ? `${((served/totalHH)*100).toFixed(1)}%` : '0%';
        document.getElementById('rptAwaiting').textContent = unserved;
        document.getElementById('rptTotalDist').textContent = distributions.length;

        // Inventory
        let invTotal = 0, invDist = 0;
        items.forEach(i => {
            const d = distSummary.find(ds => ds.item_id === i.item_id);
            const dist = d ? d.distributed_quantity : 0;
            invTotal += i.stock_quantity + dist;
            invDist += dist;
        });
        document.getElementById('rptInvTotal').textContent = invTotal.toLocaleString();
        document.getElementById('rptInvTypes').textContent = `${items.length} types`;
        document.getElementById('rptInvAvail').textContent = (invTotal - invDist).toLocaleString();
        document.getElementById('rptInvDist').textContent = invDist.toLocaleString();

        // Render charts
        renderDamageStatusChart(totalDmg, partialDmg, noDmg);
        renderAidStatusChart(served, unserved);
        renderBarangayChart(barangays, 'barangayChart', ['blue', 'teal', 'orange']);
        renderBarangayChart(barangays.map(b => ({...b, total_households: 0})), 'aidByBarangayChart', ['teal', 'orange']);
        renderDamageByBarangay(households, reports, barangays);
        renderInventoryChart(items, distSummary);
        renderStockTable(items, distSummary);
        renderRecentDist(households, items, distributions);

    } catch (error) { console.error('Error:', error); }
}

function renderDamageStatusChart(total, partial, none) {
    const container = document.getElementById('damageStatusChart');
    if (!container) return;
    const sum = total + partial + none;
    if (sum === 0) {
        container.innerHTML = '<p style="color:var(--gray-500);text-align:center;">No data</p>';
        return;
    }
    container.innerHTML = `
        <div class="pie-chart-simple">
            <div class="pie-item"><span class="pie-color red"></span> Total: ${total} (${((total/sum)*100).toFixed(0)}%)</div>
            <div class="pie-item"><span class="pie-color orange"></span> Partial: ${partial} (${((partial/sum)*100).toFixed(0)}%)</div>
            <div class="pie-item"><span class="pie-color green"></span> None: ${none} (${((none/sum)*100).toFixed(0)}%)</div>
        </div>
    `;
}

function renderAidStatusChart(served, unserved) {
    const container = document.getElementById('aidStatusChart');
    if (!container) return;
    const sum = served + unserved;
    if (sum === 0) {
        container.innerHTML = '<p style="color:var(--gray-500);text-align:center;">No data</p>';
        return;
    }
    container.innerHTML = `
        <div class="pie-chart-simple">
            <div class="pie-item"><span class="pie-color teal"></span> Served: ${served} (${((served/sum)*100).toFixed(0)}%)</div>
            <div class="pie-item"><span class="pie-color orange"></span> Awaiting: ${unserved} (${((unserved/sum)*100).toFixed(0)}%)</div>
        </div>
    `;
}

function renderBarangayChart(data, containerId, colors) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const maxVal = Math.max(...data.map(b => b.total_households || b.served + b.unserved), 1);
    container.innerHTML = data.map(b => `
        <div class="bar-group">
            <div class="bar-group-bars">
                ${b.total_households ? `<div class="bar ${colors[0]}" style="height:${(b.total_households/maxVal)*120}px"></div>` : ''}
                <div class="bar ${colors[1]}" style="height:${(b.served/maxVal)*120}px"></div>
                <div class="bar ${colors[2]}" style="height:${(b.unserved/maxVal)*120}px"></div>
            </div>
            <span class="bar-label">${b.barangay}</span>
        </div>
    `).join('') || '<p>No data</p>';
}

function renderDamageByBarangay(households, reports, barangays) {
    const container = document.getElementById('damageByBarangayChart');
    if (!container) return;
    const data = barangays.map(b => {
        const hhIds = households.filter(h => h.barangay_location === b.barangay).map(h => h.household_id);
        return {
            barangay: b.barangay,
            total: reports.filter(r => hhIds.includes(r.household_id) && r.damage_level === 'Total').length,
            partial: reports.filter(r => hhIds.includes(r.household_id) && r.damage_level !== 'Total').length
        };
    });
    const maxVal = Math.max(...data.map(d => d.total + d.partial), 1);
    container.innerHTML = data.map(d => `
        <div class="bar-group">
            <div class="bar-group-bars">
                <div class="bar red" style="height:${(d.total/maxVal)*120}px"></div>
                <div class="bar orange" style="height:${(d.partial/maxVal)*120}px"></div>
            </div>
            <span class="bar-label">${d.barangay}</span>
        </div>
    `).join('') || '<p>No data</p>';
}

function renderInventoryChart(items, distSummary) {
    const container = document.getElementById('inventoryCategoryChart');
    if (!container) return;
    const categories = [...new Set(items.map(i => i.category_name || 'Unknown'))];
    const data = categories.map(cat => {
        const catItems = items.filter(i => (i.category_name || 'Unknown') === cat);
        let avail = 0, dist = 0;
        catItems.forEach(i => {
            const d = distSummary.find(ds => ds.item_id === i.item_id);
            dist += d ? d.distributed_quantity : 0;
            avail += i.stock_quantity;
        });
        return { category: cat, avail, dist };
    });
    const maxVal = Math.max(...data.map(d => d.avail + d.dist), 1);
    container.innerHTML = data.map(d => `
        <div class="bar-group">
            <div class="bar-group-bars">
                <div class="bar teal" style="height:${(d.avail/maxVal)*120}px"></div>
                <div class="bar orange" style="height:${(d.dist/maxVal)*120}px"></div>
            </div>
            <span class="bar-label">${d.category}</span>
        </div>
    `).join('') || '<p>No data</p>';
}

function renderStockTable(items, distSummary) {
    const table = document.getElementById('rptStockTable');
    if (!table) return;
    table.innerHTML = items.map(i => {
        const d = distSummary.find(ds => ds.item_id === i.item_id);
        const dist = d ? d.distributed_quantity : 0;
        return `<tr><td>${i.item_name}</td><td>${i.category_name || 'Unknown'}</td><td>${i.stock_quantity + dist}</td><td>${i.stock_quantity}</td><td>${dist}</td></tr>`;
    }).join('');
}

function renderRecentDist(households, items, distributions) {
    const container = document.getElementById('recentDistList');
    if (!container) return;
    const grouped = {};
    distributions.slice(-10).forEach(d => {
        if (!grouped[d.household_id]) grouped[d.household_id] = [];
        grouped[d.household_id].push(d);
    });
    container.innerHTML = Object.entries(grouped).slice(0, 5).map(([hhId, dists]) => {
        const hh = households.find(h => h.household_id === parseInt(hhId));
        const itemsStr = dists.map(d => {
            const item = items.find(i => i.item_id === d.item_id);
            return `${item ? item.item_name : 'Item'} (${d.quantity})`;
        }).join(', ');
        return `
            <div class="recent-dist-item">
                <div class="recent-dist-header">
                    <span class="recent-dist-family">${hh ? hh.household_head : 'Unknown'}</span>
                    <span class="recent-dist-date">${new Date(dists[0].distribution_date).toLocaleDateString()}</span>
                </div>
                <div class="recent-dist-items">${itemsStr}</div>
            </div>
        `;
    }).join('') || '<p>No recent distributions</p>';
}

function showReportTab(tab) {
    document.querySelectorAll('.report-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.report-tab-content').forEach(c => c.classList.remove('active'));
    const idx = ['executive','damage','aid','inventory'].indexOf(tab);
    document.querySelectorAll('.report-tab')[idx]?.classList.add('active');
    document.getElementById(tab + 'Tab')?.classList.add('active');
}

async function exportReport() {
    // Get current active tab to determine which data to export
    const activeTab = document.querySelector('.report-tab-content.active');
    let endpoint = '/reports/export/households'; // default
    let filename = 'households.csv';
    
    if (activeTab) {
        const tabId = activeTab.id;
        if (tabId === 'damageTab') {
            endpoint = '/reports/export/damage-reports';
            filename = 'damage_reports.csv';
        } else if (tabId === 'aidTab') {
            endpoint = '/reports/export/distributions';
            filename = 'distributions.csv';
        } else if (tabId === 'inventoryTab') {
            endpoint = '/reports/export/inventory';
            filename = 'inventory.csv';
        }
    }
    
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) throw new Error('Export failed');
        
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        a.remove();
    } catch (error) {
        alert('Export failed: ' + error.message);
    }
}

document.getElementById('damageForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    data.household_id = parseInt(data.household_id);
    try {
        await api(editingId ? `/damage-reports/${editingId}` : '/damage-reports/', editingId ? 'PUT' : 'POST', data);
        closeModal('damageModal');
        e.target.reset();
        editingId = null;
        loadDamageReports();
        loadDashboard();
    } catch (error) { alert('Error: ' + error.message); }
});
