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
