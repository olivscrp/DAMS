// DAMS Frontend Application
const API_BASE = '/api';
let token = localStorage.getItem('dams_token');
let editingId = null;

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
        localStorage.setItem('dams_token', token);
        showApp();
    } catch (error) {
        document.getElementById('loginError').textContent = error.message;
        document.getElementById('loginError').style.display = 'block';
    }
});

function logout() {
    token = null;
    localStorage.removeItem('dams_token');
    document.getElementById('loginSection').classList.add('active');
    document.getElementById('appSection').classList.remove('active');
}

document.getElementById('logoutBtn').addEventListener('click', logout);

function showApp() {
    document.getElementById('loginSection').classList.remove('active');
    document.getElementById('appSection').classList.add('active');
    loadDashboard();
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


// ==================== DASHBOARD ====================
async function loadDashboard() {
    try {
        // Get all data
        const [stats, households, reports, distributions, barangays] = await Promise.all([
            api('/reports/dashboard'),
            api('/households/'),
            api('/damage-reports/'),
            api('/distributions/'),
            api('/reports/barangay-summary')
        ]);

        // Calculate stats
        const totalPersons = households.reduce((sum, h) => sum + h.family_count, 0);
        const totalDamaged = reports.filter(r => r.damage_level === 'Total').length;
        const partialDamaged = reports.filter(r => ['Minor', 'Moderate', 'Severe'].includes(r.damage_level)).length;
        const awaitingAid = stats.unserved_households;
        const rate = stats.total_households > 0 ? ((stats.served_households / stats.total_households) * 100).toFixed(1) : 0;

        // Update stat cards
        document.getElementById('totalHouseholds').textContent = stats.total_households;
        document.getElementById('affectedPersons').textContent = totalPersons;
        document.getElementById('totallyDamaged').textContent = totalDamaged;
        document.getElementById('partiallyDamaged').textContent = partialDamaged;
        document.getElementById('servedHouseholds').textContent = stats.served_households;
        document.getElementById('awaitingAid').textContent = awaitingAid;
        document.getElementById('totalDistributions').textContent = stats.total_distributions;
        document.getElementById('distributionRate').textContent = rate + '%';

        // Awaiting aid alert
        const unservedHouseholds = households.filter(h => h.status === 'unserved');
        document.getElementById('awaitingCount').textContent = unservedHouseholds.length;
        
        const awaitingList = document.getElementById('awaitingList');
        awaitingList.innerHTML = unservedHouseholds.slice(0, 5).map(h => `
            <div class="awaiting-item">
                <span class="dot"></span>
                <span class="name">${h.household_head} Family</span>
                <span class="location">- ${h.barangay_location}</span>
            </div>
        `).join('');

        // Barangay coverage
        const coverageDiv = document.getElementById('barangayCoverage');
        coverageDiv.innerHTML = barangays.map(b => {
            const coverage = b.total_households > 0 ? Math.round((b.served / b.total_households) * 100) : 0;
            const totalDmg = reports.filter(r => {
                const hh = households.find(h => h.household_id === r.household_id);
                return hh && hh.barangay_location === b.barangay && r.damage_level === 'Total';
            }).length;
            const partialDmg = reports.filter(r => {
                const hh = households.find(h => h.household_id === r.household_id);
                return hh && hh.barangay_location === b.barangay && r.damage_level !== 'Total';
            }).length;
            
            return `
                <div class="barangay-item">
                    <div class="barangay-header">
                        <span class="barangay-name">${b.barangay}</span>
                        <span class="barangay-count">${b.total_households} households</span>
                    </div>
                    <div class="barangay-stats">
                        <span>Served: <strong>${b.served}</strong></span>
                        <span>Pending: <strong>${b.unserved}</strong></span>
                        <span>Total Damage: <strong>${totalDmg}</strong></span>
                        <span>Partial: <strong>${partialDmg}</strong></span>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${coverage}%"></div>
                    </div>
                    <div class="coverage-percent">
                        <span>Aid Coverage</span>
                        <span>${coverage}%</span>
                    </div>
                </div>
            `;
        }).join('');

        // Recent activity
        const activityDiv = document.getElementById('recentActivity');
        const recentDist = distributions.slice(0, 2);
        const recentReports = reports.slice(0, 2);
        
        let activities = [];
        recentDist.forEach(d => {
            const hh = households.find(h => h.household_id === d.household_id);
            activities.push({
                type: 'distribution',
                title: `Aid distributed to ${hh ? hh.household_head : 'Unknown'} Family`,
                subtitle: `Receipt - AID${String(d.distribution_id).padStart(3, '0')}`,
                date: new Date(d.distribution_date)
            });
        });
        recentReports.forEach(r => {
            const hh = households.find(h => h.household_id === r.household_id);
            activities.push({
                type: 'assessment',
                title: `${hh ? hh.household_head : 'Unknown'} Family assessed`,
                subtitle: `${r.damage_level} damage - ${hh ? hh.barangay_location : ''}`,
                date: new Date(r.report_date)
            });
        });
        
        activities.sort((a, b) => b.date - a.date);
        
        activityDiv.innerHTML = activities.slice(0, 4).map(a => `
            <div class="activity-item">
                <div class="activity-icon ${a.type}">
                    ${a.type === 'distribution' ? '📦' : '📋'}
                </div>
                <div class="activity-content">
                    <div class="activity-title">${a.title}</div>
                    <div class="activity-subtitle">${a.subtitle}</div>
                    <div class="activity-time">${a.date.toLocaleDateString()} ${a.date.toLocaleTimeString()}</div>
                </div>
            </div>
        `).join('') || '<p style="color:#666;font-size:0.9rem;">No recent activity</p>';

    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}


// ==================== HOUSEHOLDS ====================
let allHouseholds = [];
let allDamageReports = [];

async function loadHouseholds() {
    try {
        const [households, reports] = await Promise.all([
            api('/households/'),
            api('/damage-reports/')
        ]);
        
        allHouseholds = households;
        allDamageReports = reports;
        
        // Populate barangay filter
        const barangays = [...new Set(households.map(h => h.barangay_location))];
        const filterBarangay = document.getElementById('filterBarangay');
        filterBarangay.innerHTML = '<option value="">All Barangays</option>' + 
            barangays.map(b => `<option value="${b}">${b}</option>`).join('');
        
        renderHouseholds();
    } catch (error) { console.error('Error:', error); }
}

function renderHouseholds() {
    const searchTerm = document.getElementById('householdSearch').value.toLowerCase();
    const filterBarangay = document.getElementById('filterBarangay').value;
    const filterDamage = document.getElementById('filterDamage').value;
    const filterAidStatus = document.getElementById('filterAidStatus').value;
    
    let filtered = allHouseholds.filter(h => {
        // Search filter
        const matchSearch = !searchTerm || 
            h.household_head.toLowerCase().includes(searchTerm) ||
            h.barangay_location.toLowerCase().includes(searchTerm) ||
            `HH-0-${String(h.household_id).padStart(3, '0')}`.toLowerCase().includes(searchTerm);
        
        // Barangay filter
        const matchBarangay = !filterBarangay || h.barangay_location === filterBarangay;
        
        // Aid status filter
        const matchAid = !filterAidStatus || h.status === filterAidStatus;
        
        // Damage filter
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
                <td>
                    <div class="location-cell">
                        <span class="location-barangay">${h.barangay_location}</span>
                        <span class="location-address">Address on file</span>
                    </div>
                </td>
                <td style="text-align:center;">${h.family_count}</td>
                <td><span class="${damageClass}">${damageDisplay}</span></td>
                <td><span class="${h.status === 'served' ? 'aid-received' : 'aid-awaiting'}">${h.status === 'served' ? 'Received' : 'Awaiting'}</span></td>
                <td>
                    <span class="view-details-link" onclick="viewHouseholdDetails(${h.household_id})">View Details</span>
                </td>
            </tr>
        `;
    }).join('');
}

function viewHouseholdDetails(id) {
    const h = allHouseholds.find(hh => hh.household_id === id);
    if (h) {
        editHousehold(id, h.household_head, h.barangay_location, h.family_count);
    }
}

// Add event listeners for filters
document.getElementById('householdSearch')?.addEventListener('input', renderHouseholds);
document.getElementById('filterBarangay')?.addEventListener('change', renderHouseholds);
document.getElementById('filterDamage')?.addEventListener('change', renderHouseholds);
document.getElementById('filterAidStatus')?.addEventListener('change', renderHouseholds);

async function toggleStatus(id, status) {
    try {
        await api(`/households/${id}`, 'PUT', { status: status === 'served' ? 'unserved' : 'served' });
        loadHouseholds();
        loadDashboard();
    } catch (error) { alert('Error: ' + error.message); }
}

function editHousehold(id, head, barangay, count) {
    editingId = id;
    document.querySelector('#householdForm [name="household_head"]').value = head;
    document.querySelector('#householdForm [name="barangay_location"]').value = barangay;
    document.querySelector('#householdForm [name="family_count"]').value = count;
    document.querySelector('#householdModal .modal-header h2').textContent = 'Edit Household';
    openModal('householdModal');
}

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

// ==================== RESIDENTS ====================
async function loadResidents() {
    try {
        const residents = await api('/residents/');
        document.getElementById('residentsTable').innerHTML = residents.map(r => `
            <tr>
                <td>${r.resident_id}</td>
                <td>${r.full_name}</td>
                <td>${r.address || '-'}</td>
                <td>${r.contact_number || '-'}</td>
                <td>${r.household_id}</td>
                <td class="actions">
                    <button class="btn btn-primary btn-sm" onclick="editResident(${r.resident_id}, '${r.full_name}', '${r.address || ''}', '${r.contact_number || ''}', ${r.household_id})">Edit</button>
                    <button class="btn btn-danger btn-sm" onclick="deleteResident(${r.resident_id})">Delete</button>
                </td>
            </tr>
        `).join('');
    } catch (error) { console.error('Error:', error); }
}

function editResident(id, name, address, contact, householdId) {
    editingId = id;
    document.querySelector('#residentForm [name="full_name"]').value = name;
    document.querySelector('#residentForm [name="address"]').value = address;
    document.querySelector('#residentForm [name="contact_number"]').value = contact;
    document.querySelector('#residentForm [name="household_id"]').value = householdId;
    document.querySelector('#residentModal .modal-header h2').textContent = 'Edit Resident';
    openModal('residentModal');
}

document.getElementById('residentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    data.household_id = parseInt(data.household_id);
    try {
        await api(editingId ? `/residents/${editingId}` : '/residents/', editingId ? 'PUT' : 'POST', data);
        closeModal('residentModal');
        e.target.reset();
        editingId = null;
        loadResidents();
    } catch (error) { alert('Error: ' + error.message); }
});

async function deleteResident(id) {
    if (!confirm('Delete this resident?')) return;
    try { await api(`/residents/${id}`, 'DELETE'); loadResidents(); }
    catch (error) { alert('Error: ' + error.message); }
}


// ==================== DAMAGE REPORTS ====================
async function loadDamageReports() {
    try {
        const reports = await api('/damage-reports/');
        document.getElementById('damageTable').innerHTML = reports.map(r => `
            <tr>
                <td>${r.damage_id}</td>
                <td>${r.household_id}</td>
                <td><span class="badge badge-${getDamageBadge(r.damage_level)}">${r.damage_level}</span></td>
                <td>${r.description || '-'}</td>
                <td><span class="badge badge-${getStatusBadge(r.verification_status)}">${r.verification_status}</span></td>
                <td class="actions">
                    ${r.verification_status === 'Pending' ? `<button class="btn btn-success btn-sm" onclick="verifyReport(${r.damage_id})">Verify</button>` : ''}
                    <button class="btn btn-primary btn-sm" onclick="editDamageReport(${r.damage_id}, ${r.household_id}, '${r.damage_level}', '${(r.description || '').replace(/'/g, "\\'")}')">Edit</button>
                    <button class="btn btn-danger btn-sm" onclick="deleteDamageReport(${r.damage_id})">Delete</button>
                </td>
            </tr>
        `).join('');
    } catch (error) { console.error('Error:', error); }
}

function getDamageBadge(level) {
    return { Minor: 'info', Moderate: 'warning', Severe: 'danger', Total: 'danger' }[level] || 'info';
}

function getStatusBadge(status) {
    return { Pending: 'warning', Verified: 'success', Rejected: 'danger' }[status] || 'info';
}

function editDamageReport(id, householdId, level, description) {
    editingId = id;
    document.querySelector('#damageForm [name="household_id"]').value = householdId;
    document.querySelector('#damageForm [name="damage_level"]').value = level;
    document.querySelector('#damageForm [name="description"]').value = description;
    document.querySelector('#damageModal .modal-header h2').textContent = 'Edit Damage Report';
    openModal('damageModal');
}

document.getElementById('damageForm').addEventListener('submit', async (e) => {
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

async function verifyReport(id) {
    try {
        await api('/verifications/', 'POST', { damage_id: id, verification_notes: 'Verified', new_status: 'Verified' });
        loadDamageReports();
        loadDashboard();
    } catch (error) { alert('Error: ' + error.message); }
}

async function deleteDamageReport(id) {
    if (!confirm('Delete this report?')) return;
    try { await api(`/damage-reports/${id}`, 'DELETE'); loadDamageReports(); loadDashboard(); }
    catch (error) { alert('Error: ' + error.message); }
}

// ==================== INVENTORY ====================
async function loadInventory() {
    try {
        const items = await api('/relief-items/');
        document.getElementById('inventoryTable').innerHTML = items.map(i => `
            <tr>
                <td>${i.item_id}</td>
                <td>${i.item_name}</td>
                <td>${i.category}</td>
                <td>${i.stock_quantity}</td>
                <td class="actions">
                    <button class="btn btn-primary btn-sm" onclick="editItem(${i.item_id}, '${i.item_name}', '${i.category}', ${i.stock_quantity})">Edit</button>
                    <button class="btn btn-danger btn-sm" onclick="deleteItem(${i.item_id})">Delete</button>
                </td>
            </tr>
        `).join('');
    } catch (error) { console.error('Error:', error); }
}

function editItem(id, name, category, quantity) {
    editingId = id;
    document.querySelector('#itemForm [name="item_name"]').value = name;
    document.querySelector('#itemForm [name="category"]').value = category;
    document.querySelector('#itemForm [name="stock_quantity"]').value = quantity;
    document.querySelector('#itemModal .modal-header h2').textContent = 'Edit Relief Item';
    openModal('itemModal');
}

document.getElementById('itemForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    data.stock_quantity = parseInt(data.stock_quantity);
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

// ==================== DISTRIBUTIONS ====================
async function loadDistributions() {
    try {
        const distributions = await api('/distributions/');
        document.getElementById('distributionsTable').innerHTML = distributions.map(d => `
            <tr>
                <td>${d.distribution_id}</td>
                <td>${d.household_id}</td>
                <td>${d.item_id}</td>
                <td>${d.quantity}</td>
                <td>${new Date(d.distribution_date).toLocaleDateString()}</td>
                <td class="actions">
                    <button class="btn btn-danger btn-sm" onclick="deleteDistribution(${d.distribution_id})">Delete</button>
                </td>
            </tr>
        `).join('');
    } catch (error) { console.error('Error:', error); }
}

document.getElementById('distributionForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    data.household_id = parseInt(data.household_id);
    data.item_id = parseInt(data.item_id);
    data.quantity = parseInt(data.quantity);
    try {
        await api('/distributions/?allow_duplicate=true', 'POST', data);
        closeModal('distributionModal');
        e.target.reset();
        loadDistributions();
        loadDashboard();
        loadInventory();
    } catch (error) { alert('Error: ' + error.message); }
});

async function deleteDistribution(id) {
    if (!confirm('Delete this distribution?')) return;
    try { await api(`/distributions/${id}`, 'DELETE'); loadDistributions(); loadDashboard(); }
    catch (error) { alert('Error: ' + error.message); }
}

// ==================== MODALS ====================
function openModal(id) { document.getElementById(id).classList.add('active'); }

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
    editingId = null;
    const titles = { householdModal: 'Add Household', residentModal: 'Add Resident', damageModal: 'Add Damage Report', itemModal: 'Add Relief Item', distributionModal: 'New Distribution' };
    if (titles[id]) document.querySelector(`#${id} .modal-header h2`).textContent = titles[id];
}

document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal.id); });
});

// Init
document.addEventListener('DOMContentLoaded', () => {
    // Add filter event listeners
    const searchInput = document.getElementById('householdSearch');
    const filterBarangay = document.getElementById('filterBarangay');
    const filterDamage = document.getElementById('filterDamage');
    const filterAidStatus = document.getElementById('filterAidStatus');
    
    if (searchInput) searchInput.addEventListener('input', renderHouseholds);
    if (filterBarangay) filterBarangay.addEventListener('change', renderHouseholds);
    if (filterDamage) filterDamage.addEventListener('change', renderHouseholds);
    if (filterAidStatus) filterAidStatus.addEventListener('change', renderHouseholds);
});

if (token) showApp();
