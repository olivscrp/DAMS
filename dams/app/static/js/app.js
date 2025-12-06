// DAMS Frontend Application
const API_BASE = '/api';
let token = localStorage.getItem('dams_token');

// API Helper
async function api(endpoint, method = 'GET', data = null) {
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json',
        }
    };
    
    if (token) {
        options.headers['Authorization'] = `Bearer ${token}`;
    }
    
    if (data) {
        options.body = JSON.stringify(data);
    }
    
    const response = await fetch(`${API_BASE}${endpoint}`, options);
    
    if (response.status === 401) {
        logout();
        throw new Error('Unauthorized');
    }
    
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'API Error');
    }
    
    if (response.status === 204) return null;
    return response.json();
}

// Auth Functions
document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    
    try {
        const formData = new URLSearchParams();
        formData.append('username', username);
        formData.append('password', password);
        
        const response = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: formData
        });
        
        if (!response.ok) {
            throw new Error('Invalid credentials');
        }
        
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
document.querySelectorAll('nav button[data-section]').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('nav button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
        document.getElementById(`${btn.dataset.section}Section`).classList.add('active');
        
        loadSection(btn.dataset.section);
    });
});

function loadSection(section) {
    switch(section) {
        case 'dashboard': loadDashboard(); break;
        case 'households': loadHouseholds(); break;
        case 'residents': loadResidents(); break;
        case 'damage': loadDamageReports(); break;
        case 'inventory': loadInventory(); break;
        case 'distributions': loadDistributions(); break;
    }
}


// Dashboard
async function loadDashboard() {
    try {
        const stats = await api('/reports/dashboard');
        document.getElementById('totalHouseholds').textContent = stats.total_households;
        document.getElementById('servedHouseholds').textContent = stats.served_households;
        document.getElementById('unservedHouseholds').textContent = stats.unserved_households;
        document.getElementById('totalReports').textContent = stats.total_damage_reports;
        document.getElementById('pendingVerifications').textContent = stats.pending_verifications;
        document.getElementById('totalDistributions').textContent = stats.total_distributions;
    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}

// Households
async function loadHouseholds() {
    try {
        const households = await api('/households/');
        const tbody = document.getElementById('householdsTable');
        tbody.innerHTML = households.map(h => `
            <tr>
                <td>${h.household_id}</td>
                <td>${h.household_head}</td>
                <td>${h.barangay_location}</td>
                <td>${h.family_count}</td>
                <td><span class="badge badge-${h.status === 'served' ? 'success' : 'warning'}">${h.status}</span></td>
                <td class="actions">
                    <button class="btn btn-danger btn-sm" onclick="deleteHousehold(${h.household_id})">Delete</button>
                </td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Error loading households:', error);
    }
}

document.getElementById('householdForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData);
    data.family_count = parseInt(data.family_count);
    
    try {
        await api('/households/', 'POST', data);
        closeModal('householdModal');
        e.target.reset();
        loadHouseholds();
    } catch (error) {
        alert('Error: ' + error.message);
    }
});

async function deleteHousehold(id) {
    if (!confirm('Delete this household?')) return;
    try {
        await api(`/households/${id}`, 'DELETE');
        loadHouseholds();
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// Residents
async function loadResidents() {
    try {
        const residents = await api('/residents/');
        const tbody = document.getElementById('residentsTable');
        tbody.innerHTML = residents.map(r => `
            <tr>
                <td>${r.resident_id}</td>
                <td>${r.full_name}</td>
                <td>${r.address || '-'}</td>
                <td>${r.contact_number || '-'}</td>
                <td>${r.household_id}</td>
                <td class="actions">
                    <button class="btn btn-danger btn-sm" onclick="deleteResident(${r.resident_id})">Delete</button>
                </td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Error loading residents:', error);
    }
}

document.getElementById('residentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData);
    data.household_id = parseInt(data.household_id);
    
    try {
        await api('/residents/', 'POST', data);
        closeModal('residentModal');
        e.target.reset();
        loadResidents();
    } catch (error) {
        alert('Error: ' + error.message);
    }
});

async function deleteResident(id) {
    if (!confirm('Delete this resident?')) return;
    try {
        await api(`/residents/${id}`, 'DELETE');
        loadResidents();
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// Damage Reports
async function loadDamageReports() {
    try {
        const reports = await api('/damage-reports/');
        const tbody = document.getElementById('damageTable');
        tbody.innerHTML = reports.map(r => `
            <tr>
                <td>${r.damage_id}</td>
                <td>${r.household_id}</td>
                <td><span class="badge badge-${getDamageBadge(r.damage_level)}">${r.damage_level}</span></td>
                <td>${r.description || '-'}</td>
                <td><span class="badge badge-${getStatusBadge(r.verification_status)}">${r.verification_status}</span></td>
                <td class="actions">
                    <button class="btn btn-success btn-sm" onclick="verifyReport(${r.damage_id})">Verify</button>
                    <button class="btn btn-danger btn-sm" onclick="deleteDamageReport(${r.damage_id})">Delete</button>
                </td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Error loading damage reports:', error);
    }
}

function getDamageBadge(level) {
    const badges = { Minor: 'info', Moderate: 'warning', Severe: 'danger', Total: 'danger' };
    return badges[level] || 'info';
}

function getStatusBadge(status) {
    const badges = { Pending: 'warning', Verified: 'success', Rejected: 'danger' };
    return badges[status] || 'info';
}

document.getElementById('damageForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData);
    data.household_id = parseInt(data.household_id);
    
    try {
        await api('/damage-reports/', 'POST', data);
        closeModal('damageModal');
        e.target.reset();
        loadDamageReports();
    } catch (error) {
        alert('Error: ' + error.message);
    }
});

async function verifyReport(id) {
    try {
        await api('/verifications/', 'POST', {
            damage_id: id,
            verification_notes: 'Verified via web interface',
            new_status: 'Verified'
        });
        loadDamageReports();
        loadDashboard();
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

async function deleteDamageReport(id) {
    if (!confirm('Delete this damage report?')) return;
    try {
        await api(`/damage-reports/${id}`, 'DELETE');
        loadDamageReports();
    } catch (error) {
        alert('Error: ' + error.message);
    }
}


// Inventory
async function loadInventory() {
    try {
        const items = await api('/relief-items/');
        const tbody = document.getElementById('inventoryTable');
        tbody.innerHTML = items.map(i => `
            <tr>
                <td>${i.item_id}</td>
                <td>${i.item_name}</td>
                <td>${i.category}</td>
                <td>${i.stock_quantity}</td>
                <td class="actions">
                    <button class="btn btn-danger btn-sm" onclick="deleteItem(${i.item_id})">Delete</button>
                </td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Error loading inventory:', error);
    }
}

document.getElementById('itemForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData);
    data.stock_quantity = parseInt(data.stock_quantity);
    
    try {
        await api('/relief-items/', 'POST', data);
        closeModal('itemModal');
        e.target.reset();
        loadInventory();
    } catch (error) {
        alert('Error: ' + error.message);
    }
});

async function deleteItem(id) {
    if (!confirm('Delete this item?')) return;
    try {
        await api(`/relief-items/${id}`, 'DELETE');
        loadInventory();
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// Distributions
async function loadDistributions() {
    try {
        const distributions = await api('/distributions/');
        const tbody = document.getElementById('distributionsTable');
        tbody.innerHTML = distributions.map(d => `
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
    } catch (error) {
        console.error('Error loading distributions:', error);
    }
}

document.getElementById('distributionForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData);
    data.household_id = parseInt(data.household_id);
    data.item_id = parseInt(data.item_id);
    data.quantity = parseInt(data.quantity);
    
    try {
        await api('/distributions/', 'POST', data);
        closeModal('distributionModal');
        e.target.reset();
        loadDistributions();
        loadDashboard();
    } catch (error) {
        alert('Error: ' + error.message);
    }
});

async function deleteDistribution(id) {
    if (!confirm('Delete this distribution?')) return;
    try {
        await api(`/distributions/${id}`, 'DELETE');
        loadDistributions();
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// Modal Functions
function openModal(id) {
    document.getElementById(id).classList.add('active');
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
}

// Check auth on load
if (token) {
    showApp();
}
