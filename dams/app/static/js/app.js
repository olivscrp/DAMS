// DAMS Frontend Application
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

// Apply role-based navigation visibility
function applyRoleBasedNav() {
    const allowedSections = ROLE_PERMISSIONS[userRole] || ROLE_PERMISSIONS.Responder;
    
    document.querySelectorAll('.nav-btn').forEach(btn => {
        const section = btn.dataset.section;
        if (allowedSections.includes(section)) {
            btn.style.display = '';
        } else {
            btn.style.display = 'none';
        }
    });
    
    // Update header to show current role
    const headerP = document.querySelector('header p');
    if (headerP) {
        headerP.textContent = `Logged in as ${userRole} | Centralized disaster response and relief management`;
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

async function viewHouseholdDetails(id) {
    const h = allHouseholds.find(hh => hh.household_id === id);
    if (!h) return;
    
    // Get damage report for this household
    const damageReport = allDamageReports.find(r => r.household_id === id);
    
    // Get resident info for contact number
    let contactNumber = '-';
    let address = h.barangay_location;
    try {
        const residents = await api('/residents/');
        const resident = residents.find(r => r.household_id === id);
        if (resident) {
            contactNumber = resident.contact_number || '-';
            address = resident.address || h.barangay_location;
        }
    } catch (e) { console.log('Could not fetch resident info'); }
    
    // Populate modal fields
    document.getElementById('detailHouseholdId').textContent = `HH-0-${String(h.household_id).padStart(3, '0')}`;
    document.getElementById('detailFamilyName').textContent = `${h.household_head.split(' ').pop()} Family`;
    document.getElementById('detailHeadOfFamily').textContent = h.household_head;
    document.getElementById('detailContactNumber').textContent = contactNumber;
    document.getElementById('detailAddress').textContent = address;
    document.getElementById('detailMemberCount').textContent = h.family_count;
    
    // Damage status
    const damageEl = document.getElementById('detailDamageStatus');
    if (damageReport) {
        const level = damageReport.damage_level;
        damageEl.textContent = level === 'Total' ? 'TOTAL' : level.toUpperCase();
        damageEl.className = 'detail-value damage-status ' + (level === 'Total' ? 'damage-total' : 'damage-partial');
    } else {
        damageEl.textContent = 'None';
        damageEl.className = 'detail-value damage-status damage-none';
    }
    
    // Date assessed and assessed by
    if (damageReport) {
        const reportDate = new Date(damageReport.report_date);
        document.getElementById('detailDateAssessed').textContent = reportDate.toLocaleDateString();
    } else {
        document.getElementById('detailDateAssessed').textContent = '-';
    }
    document.getElementById('detailAssessedBy').textContent = 'Brgy. Official - Maria Cruz';
    
    openModal('householdDetailsModal');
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

// ==================== DATA ENTRY (RESIDENTS) ====================
async function loadResidents() {
    try {
        // Populate barangay dropdown
        const households = await api('/households/');
        const barangays = [...new Set(households.map(h => h.barangay_location))];
        const barangaySelect = document.getElementById('entryBarangay');
        if (barangaySelect) {
            barangaySelect.innerHTML = '<option value="">Select Barangay</option>' + 
                barangays.map(b => `<option value="${b}">${b}</option>`).join('') +
                '<option value="new">+ Add New Barangay</option>';
        }
        
        // Generate next household ID
        const nextId = households.length > 0 ? Math.max(...households.map(h => h.household_id)) + 1 : 1;
        const idInput = document.getElementById('entryHouseholdId');
        if (idInput) idInput.value = `HH-0-${String(nextId).padStart(3, '0')}`;
        
        // Load recent entries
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
            (position) => {
                alert(`GPS Location captured!\nLatitude: ${position.coords.latitude}\nLongitude: ${position.coords.longitude}`);
            },
            (error) => {
                alert('Unable to capture GPS location. Please ensure location services are enabled.');
            }
        );
    } else {
        alert('Geolocation is not supported by this browser.');
    }
}

// Data Entry Form Submit
document.getElementById('dataEntryForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData);
    
    try {
        // Create household
        const householdData = {
            household_head: data.head_of_family,
            barangay_location: data.barangay === 'new' ? prompt('Enter new barangay name:') : data.barangay,
            family_count: parseInt(data.family_count)
        };
        
        const household = await api('/households/', 'POST', householdData);
        
        // Create damage report if damage exists
        if (data.damage_status && data.damage_status !== 'None') {
            await api('/damage-reports/', 'POST', {
                household_id: household.household_id,
                damage_level: data.damage_status,
                description: data.notes || ''
            });
        }
        
        // Create resident record
        await api('/residents/', 'POST', {
            full_name: data.head_of_family,
            address: `${data.street_address}, ${data.barangay}, ${data.municipality}`,
            contact_number: data.contact_number,
            household_id: household.household_id
        });
        
        alert('Household record submitted successfully!');
        e.target.reset();
        loadResidents();
        loadDashboard();
        loadHouseholds();
    } catch (error) { 
        alert('Error: ' + error.message); 
    }
});


// ==================== REPORTS & ANALYTICS ====================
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
        document.getElementById('rptTotalDmgPct').textContent = totalHH > 0 ? `${((totalDmg/totalHH)*100).toFixed(1)}% of total` : '0%';
        document.getElementById('rptPartialDmg').textContent = partialDmg;
        document.getElementById('rptPartialDmgPct').textContent = totalHH > 0 ? `${((partialDmg/totalHH)*100).toFixed(1)}% of total` : '0%';
        const noDmg = totalHH - totalDmg - partialDmg;
        document.getElementById('rptNoDmg').textContent = Math.max(0, noDmg);
        document.getElementById('rptNoDmgPct').textContent = totalHH > 0 ? `${((Math.max(0,noDmg)/totalHH)*100).toFixed(1)}% of total` : '0%';

        // Aid Distribution
        document.getElementById('rptServed').textContent = served;
        document.getElementById('rptServedPct').textContent = totalHH > 0 ? `${((served/totalHH)*100).toFixed(1)}% coverage` : '0%';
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
        document.getElementById('rptInvTypes').textContent = `${items.length} item types`;
        document.getElementById('rptInvAvail').textContent = (invTotal - invDist).toLocaleString();
        document.getElementById('rptInvDist').textContent = invDist.toLocaleString();

        // Render charts
        renderBarangayChart(barangays, 'barangayChart', ['blue', 'teal', 'orange']);
        renderBarangayChart(barangays.map(b => ({...b, total_households: 0})), 'aidByBarangayChart', ['teal', 'orange']);
        renderDamageByBarangay(households, reports, barangays);
        renderInventoryChart(items, distSummary);
        renderStockTable(items, distSummary);
        renderRecentDist(households, items, distributions);

    } catch (error) { console.error('Error:', error); }
}

function renderBarangayChart(data, containerId, colors) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const maxVal = Math.max(...data.map(b => b.total_households || b.served + b.unserved), 1);
    container.innerHTML = data.map(b => `
        <div class="bar-group">
            <div class="bar-group-bars">
                ${b.total_households ? `<div class="bar ${colors[0]}" style="height:${(b.total_households/maxVal)*150}px"></div>` : ''}
                <div class="bar ${colors[1] || 'teal'}" style="height:${(b.served/maxVal)*150}px"></div>
                <div class="bar ${colors[2] || 'orange'}" style="height:${(b.unserved/maxVal)*150}px"></div>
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
        const total = reports.filter(r => hhIds.includes(r.household_id) && r.damage_level === 'Total').length;
        const partial = reports.filter(r => hhIds.includes(r.household_id) && r.damage_level !== 'Total').length;
        return { barangay: b.barangay, total, partial };
    });
    const maxVal = Math.max(...data.map(d => d.total + d.partial), 1);
    container.innerHTML = data.map(d => `
        <div class="bar-group">
            <div class="bar-group-bars">
                <div class="bar red" style="height:${(d.total/maxVal)*150}px"></div>
                <div class="bar orange" style="height:${(d.partial/maxVal)*150}px"></div>
            </div>
            <span class="bar-label">${d.barangay}</span>
        </div>
    `).join('') || '<p>No data</p>';
}

function renderInventoryChart(items, distSummary) {
    const container = document.getElementById('inventoryCategoryChart');
    if (!container) return;
    const categories = [...new Set(items.map(i => i.category))];
    const data = categories.map(cat => {
        const catItems = items.filter(i => i.category === cat);
        let avail = 0, dist = 0;
        catItems.forEach(i => {
            const d = distSummary.find(ds => ds.item_id === i.item_id);
            dist += d ? d.distributed_quantity : 0;
            avail += i.stock_quantity;
        });
        return { category: cat, avail, dist, total: avail + dist };
    });
    const maxVal = Math.max(...data.map(d => d.total), 1);
    container.innerHTML = data.map(d => `
        <div class="bar-group">
            <div class="bar-group-bars">
                <div class="bar teal" style="height:${(d.avail/maxVal)*150}px"></div>
                <div class="bar orange" style="height:${(d.dist/maxVal)*150}px"></div>
                <div class="bar blue" style="height:${(d.total/maxVal)*150}px"></div>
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
        const unit = getUnit(i.category);
        return `<tr><td>${i.item_name}</td><td>${i.category}</td><td>${i.stock_quantity + dist} ${unit}</td><td>${i.stock_quantity} ${unit}</td><td>${dist} ${unit}</td></tr>`;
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
        const date = new Date(dists[0].distribution_date).toLocaleDateString();
        return `
            <div class="recent-dist-item">
                <div class="recent-dist-header">
                    <div>
                        <div class="recent-dist-family">${hh ? hh.household_head : 'Unknown'} Family</div>
                        <div class="recent-dist-receipt">Receipt: AID-${String(dists[0].distribution_id).padStart(3, '0')}</div>
                    </div>
                    <div class="recent-dist-date">${date}</div>
                </div>
                <div class="recent-dist-items">Items: ${itemsStr}</div>
            </div>
        `;
    }).join('') || '<p>No recent distributions</p>';
}

function showReportTab(tab) {
    document.querySelectorAll('.report-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.report-tab-content').forEach(c => c.classList.remove('active'));
    document.querySelector(`.report-tab:nth-child(${['executive','damage','aid','inventory'].indexOf(tab)+1})`).classList.add('active');
    document.getElementById(tab + 'Tab').classList.add('active');
}

function exportReport() {
    alert('Report export feature - In a production app, this would generate a PDF or Excel report.');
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
        const [items, distSummary] = await Promise.all([
            api('/relief-items/'),
            api('/distributions/summary')
        ]);
        
        // Calculate totals
        let totalStock = 0;
        let totalDistributed = 0;
        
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
        
        // Update summary cards
        document.getElementById('invTotalItems').textContent = totalStock.toLocaleString();
        document.getElementById('invItemTypes').textContent = `${items.length} item types`;
        document.getElementById('invAvailable').textContent = totalAvailable.toLocaleString();
        document.getElementById('invAvailPercent').textContent = `${availPercent}% of total`;
        document.getElementById('invDistributed').textContent = totalDistributed.toLocaleString();
        document.getElementById('invDistPercent').textContent = `${distPercent}% of total`;
        
        // Render table
        const locations = ['Warehouse A', 'Warehouse B', 'Warehouse C', 'Medical Storage'];
        document.getElementById('inventoryTable').innerHTML = itemsWithDist.map((i, idx) => {
            const stockPercent = i.originalStock > 0 ? Math.round((i.stock_quantity / i.originalStock) * 100) : 0;
            const stockClass = stockPercent < 30 ? 'low' : (stockPercent < 60 ? 'medium' : '');
            const catClass = getCategoryClass(i.category);
            const location = locations[idx % locations.length];
            const unit = getUnit(i.category);
            
            return `
                <tr>
                    <td><strong>${i.item_name}</strong></td>
                    <td><span class="${catClass}">${i.category}</span></td>
                    <td>${i.originalStock} ${unit}</td>
                    <td>${i.distributed} ${unit}</td>
                    <td><span class="available-text">${i.stock_quantity} ${unit}</span></td>
                    <td>
                        <div class="stock-level">
                            <div class="stock-bar">
                                <div class="stock-fill ${stockClass}" style="width: ${stockPercent}%"></div>
                            </div>
                            <span class="stock-percent">${stockPercent}%</span>
                        </div>
                    </td>
                    <td>${location}</td>
                    <td class="actions">
                        <button class="btn btn-primary btn-sm" onclick="editItem(${i.item_id}, '${i.item_name}', '${i.category}', ${i.stock_quantity})">Edit</button>
                        <button class="btn btn-danger btn-sm" onclick="deleteItem(${i.item_id})">Delete</button>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (error) { console.error('Error:', error); }
}

function getCategoryClass(category) {
    const classes = {
        'Food': 'cat-food',
        'Water': 'cat-water',
        'Medical': 'cat-medical',
        'Hygiene': 'cat-hygiene',
        'Shelter': 'cat-shelter'
    };
    return classes[category] || 'cat-food';
}

function getUnit(category) {
    const units = {
        'Food': 'kg',
        'Water': 'liters',
        'Medical': 'kits',
        'Hygiene': 'sets',
        'Shelter': 'pieces'
    };
    return units[category] || 'pcs';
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
let distHouseholds = [];
let distItems = [];
let distHistory = [];
let selectedDistHousehold = null;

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
        distHistory = distributions;
        
        // Update history count
        document.getElementById('historyCount').textContent = distributions.length;
        
        // Populate item dropdown
        const itemSelect = document.getElementById('distItemSelect');
        if (itemSelect) {
            itemSelect.innerHTML = '<option value="">Select item...</option>' + 
                items.filter(i => i.stock_quantity > 0).map(i => 
                    `<option value="${i.item_id}">${i.item_name} (${i.stock_quantity} available)</option>`
                ).join('');
        }
        
        // Render household list
        renderDistHouseholds(reports);
        
        // Render history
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
                        ${h.status === 'served' ? 'Completed' : 'Eligible'}
                    </span>
                </div>
                <div class="household-item-details">
                    <span>ID: HH-0-${String(h.household_id).padStart(3, '0')}</span>
                    <span>${h.barangay_location}</span>
                    <span>Members: ${h.family_count} | Damage: ${damage}</span>
                </div>
            </div>
        `;
    }).join('') || '<p style="color:#666;padding:20px;">No households found</p>';
}

function selectDistHousehold(id, name) {
    selectedDistHousehold = id;
    document.getElementById('distHouseholdId').value = id;
    document.getElementById('selectedHouseholdName').textContent = name;
    document.getElementById('selectedHouseholdInfo').style.display = 'block';
    
    // Re-render to show selection
    api('/damage-reports/').then(reports => renderDistHouseholds(reports));
}

function searchDistHouseholds() {
    api('/damage-reports/').then(reports => renderDistHouseholds(reports));
}

function renderDistHistory(households, items, distributions) {
    const historyDiv = document.getElementById('distributionHistory');
    if (!historyDiv) return;
    
    // Group distributions by household
    const grouped = {};
    distributions.forEach(d => {
        if (!grouped[d.household_id]) {
            grouped[d.household_id] = [];
        }
        grouped[d.household_id].push(d);
    });
    
    const entries = Object.entries(grouped).map(([householdId, dists]) => {
        const household = households.find(h => h.household_id === parseInt(householdId));
        if (!household) return '';
        
        const itemsList = dists.map(d => {
            const item = items.find(i => i.item_id === d.item_id);
            return `<li>${item ? item.item_name : 'Unknown'} x ${d.quantity}</li>`;
        }).join('');
        
        const lastDate = new Date(Math.max(...dists.map(d => new Date(d.distribution_date))));
        
        return `
            <div class="history-item">
                <div class="history-header">
                    <div>
                        <div class="history-family">${household.household_head}</div>
                        <div class="history-location">${household.barangay_location}</div>
                    </div>
                    <div class="history-date">
                        ${lastDate.toLocaleDateString()}<br>
                        <small>HH-0-${String(household.household_id).padStart(3, '0')}</small>
                    </div>
                </div>
                <div class="history-items">
                    <h5>Items Received:</h5>
                    <ul>${itemsList}</ul>
                </div>
            </div>
        `;
    });
    
    historyDiv.innerHTML = entries.join('') || '<p style="color:#666;">No distribution history yet</p>';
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

// Distribution form submit
document.getElementById('distForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    if (!selectedDistHousehold) {
        alert('Please select a household first');
        return;
    }
    
    const formData = new FormData(e.target);
    const data = {
        household_id: parseInt(formData.get('household_id')),
        item_id: parseInt(formData.get('item_id')),
        quantity: parseInt(formData.get('quantity'))
    };
    
    try {
        await api('/distributions/?allow_duplicate=true', 'POST', data);
        alert('Distribution recorded successfully!');
        e.target.reset();
        selectedDistHousehold = null;
        document.getElementById('selectedHouseholdInfo').style.display = 'none';
        loadDistributions();
        loadDashboard();
        loadInventory();
    } catch (error) { 
        alert('Error: ' + error.message); 
    }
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
