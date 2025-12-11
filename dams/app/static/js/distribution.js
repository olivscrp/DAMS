// ============================================
// DISTRIBUTIONS
// ============================================

let distHouseholds = [];
let distItems = [];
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
        alert('Distribution recorded!');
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
