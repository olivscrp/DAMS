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
