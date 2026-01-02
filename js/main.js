const DB = {
    save: (key, data) => localStorage.setItem(`sub_sys_${key}`, JSON.stringify(data)),
    get: (key) => JSON.parse(localStorage.getItem(`sub_sys_${key}`)) || [],
    getVal: (key) => localStorage.getItem(`sub_sys_${key}`),
    setVal: (key, val) => localStorage.setItem(`sub_sys_${key}`, val)
};

const state = {
    customers: DB.get('customers'),
    groups: DB.get('groups'),
    packages: DB.get('packages'),
    payments: DB.get('payments'),
    currentUser: null
};

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    if (!DB.getVal('pass')) DB.setVal('pass', 'admin123');
    initApp();
});

function initApp() {
    setupEventListeners();
    renderDashboard();
    populateSelects();
}

// --- Auth Logic ---
const auth = {
    login: () => {
        const pass = document.getElementById('login-password').value;
        if (pass === DB.getVal('pass')) {
            document.getElementById('login-screen').classList.add('hidden');
            document.getElementById('app-container').classList.remove('hidden');
            state.currentUser = 'admin';
        } else {
            alert('كلمة المرور خاطئة');
        }
    },
    logout: () => {
        location.reload();
    }
};

// --- UI Controller ---
const ui = {
    openModal: (id) => {
        document.getElementById(id).classList.add('open');
    },
    closeModal: (id) => {
        document.getElementById(id).classList.remove('open');
        const form = document.querySelector(`#${id} form`);
        if (form) form.reset();
        if (id === 'customer-modal') document.getElementById('special-fields').classList.add('hidden');
    },
    switchTab: (tabId) => {
        document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
        document.getElementById(tabId).classList.add('active');
        document.querySelector(`[data-tab="${tabId}"]`).classList.add('active');
        
        if (tabId === 'customers') renderCustomers();
        if (tabId === 'groups') renderGroups();
        if (tabId === 'packages') renderPackages();
        if (tabId === 'payments') renderPayments();
        if (tabId === 'defaulters') renderDefaulters();
        if (tabId === 'dashboard') renderDashboard();
    }
};

// --- Core Functions ---
function setupEventListeners() {
    document.getElementById('login-btn').onclick = auth.login;
    document.getElementById('logout-btn').onclick = auth.logout;

    document.querySelector('.main-nav').onclick = (e) => {
        if (e.target.dataset.tab) ui.switchTab(e.target.dataset.tab);
    };

    // Forms
    document.getElementById('customer-form').onsubmit = handleCustomerSubmit;
    document.getElementById('group-form').onsubmit = handleGroupSubmit;
    document.getElementById('package-form').onsubmit = handlePackageSubmit;

    // Special fields toggle
    document.getElementById('cust-is-special').onchange = (e) => {
        document.getElementById('special-fields').classList.toggle('hidden', !e.target.checked);
    };

    // Search & Filter
    document.getElementById('search-customer').oninput = renderCustomers;
    document.getElementById('filter-status').onchange = renderCustomers;
    document.getElementById('filter-group-select').onchange = renderCustomers;

    // Payments
    document.getElementById('generate-payments-btn').onclick = generateMonthlyPayments;

    // Settings
    document.getElementById('save-password-btn').onclick = () => {
        const np = document.getElementById('new-password').value;
        if (np.length < 4) return alert('كلمة مرور ضعيفة');
        DB.setVal('pass', np);
        alert('تم التغيير');
    };

    document.getElementById('export-data-btn').onclick = exportData;
    document.getElementById('import-data-trigger').onclick = () => document.getElementById('import-file').click();
    document.getElementById('import-file').onchange = importData;

    // Table Actions (Event Delegation)
    document.body.onclick = (e) => {
        const id = e.target.dataset.id;
        const action = e.target.dataset.action;
        if (!id || !action) return;

        if (action === 'edit-cust') editCustomer(id);
        if (action === 'del-cust') deleteCustomer(id);
        if (action === 'edit-group') editGroup(id);
        if (action === 'del-group') deleteGroup(id);
        if (action === 'edit-pkg') editPackage(id);
        if (action === 'del-pkg') deletePackage(id);
        if (action === 'toggle-pay') togglePaymentStatus(id);
        if (action === 'remind') sendReminder(id);
    };
}

// --- CRUD Handlers ---

function handleCustomerSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('cust-id').value || Date.now().toString();
    const isSpecial = document.getElementById('cust-is-special').checked;
    
    const customer = {
        id,
        name: document.getElementById('cust-name').value,
        phone: document.getElementById('cust-phone').value,
        packageId: document.getElementById('cust-package').value,
        groupId: document.getElementById('cust-group').value,
        status: document.getElementById('cust-status').value,
        isSpecial,
        specialType: isSpecial ? document.getElementById('cust-special-type').value : null,
        specialValue: isSpecial ? parseFloat(document.getElementById('cust-special-value').value) : 0,
        specialNote: isSpecial ? document.getElementById('cust-special-note').value : '',
        createdAt: new Date().toLocaleDateString('ar-EG')
    };

    const idx = state.customers.findIndex(c => c.id === id);
    if (idx > -1) state.customers[idx] = customer;
    else state.customers.push(customer);

    DB.save('customers', state.customers);
    ui.closeModal('customer-modal');
    renderCustomers();
}

function renderCustomers() {
    const query = document.getElementById('search-customer').value.toLowerCase();
    const status = document.getElementById('filter-status').value;
    const group = document.getElementById('filter-group-select').value;

    const filtered = state.customers.filter(c => {
        const matchSearch = c.name.toLowerCase().includes(query) || c.phone.includes(query);
        const matchStatus = status === 'all' || c.status === status;
        const matchGroup = group === 'all' || c.groupId === group;
        return matchSearch && matchStatus && matchGroup;
    });

    const tbody = document.querySelector('#customers-table tbody');
    tbody.innerHTML = filtered.map(c => {
        const pkg = state.packages.find(p => p.id === c.packageId)?.name || 'بدون';
        const grp = state.groups.find(g => g.id === c.groupId)?.name || 'بدون';
        return `
            <tr class="${c.isSpecial ? 'special-row' : ''}">
                <td>${c.name} ${c.isSpecial ? '<span class="badge badge-special">★ استثنائي</span>' : ''}</td>
                <td>${c.phone}</td>
                <td>${pkg}</td>
                <td>${grp}</td>
                <td><span class="badge badge-${c.status}">${c.status === 'active' ? 'نشط' : 'موقوف'}</span></td>
                <td>${c.createdAt}</td>
                <td>
                    <button class="btn-sm btn-primary" data-id="${c.id}" data-action="edit-cust">تعديل</button>
                    <button class="btn-sm btn-danger" data-id="${c.id}" data-action="del-cust">حذف</button>
                </td>
            </tr>
        `;
    }).join('');
}

function editCustomer(id) {
    const c = state.customers.find(x => x.id === id);
    if (!c) return;
    ui.openModal('customer-modal');
    document.getElementById('cust-id').value = c.id;
    document.getElementById('cust-name').value = c.name;
    document.getElementById('cust-phone').value = c.phone;
    document.getElementById('cust-package').value = c.packageId;
    document.getElementById('cust-group').value = c.groupId;
    document.getElementById('cust-status').value = c.status;
    document.getElementById('cust-is-special').checked = c.isSpecial;
    if (c.isSpecial) {
        document.getElementById('special-fields').classList.remove('hidden');
        document.getElementById('cust-special-type').value = c.specialType;
        document.getElementById('cust-special-value').value = c.specialValue;
        document.getElementById('cust-special-note').value = c.specialNote;
    }
}

function deleteCustomer(id) {
    if (confirm('هل أنت متأكد من حذف هذا العميل؟')) {
        state.customers = state.customers.filter(c => c.id !== id);
        DB.save('customers', state.customers);
        renderCustomers();
    }
}

// --- Group Management ---
function handleGroupSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('group-id').value || Date.now().toString();
    const group = {
        id,
        name: document.getElementById('group-name').value,
        adminPhone: document.getElementById('group-admin-phone').value,
        limit: parseInt(document.getElementById('group-limit').value)
    };
    const idx = state.groups.findIndex(g => g.id === id);
    if (idx > -1) state.groups[idx] = group;
    else state.groups.push(group);
    DB.save('groups', state.groups);
    ui.closeModal('group-modal');
    renderGroups();
    populateSelects();
}

function renderGroups() {
    const tbody = document.querySelector('#groups-table tbody');
    tbody.innerHTML = state.groups.map(g => {
        const count = state.customers.filter(c => c.groupId === g.id).length;
        return `
            <tr>
                <td>${g.name}</td>
                <td>${g.adminPhone}</td>
                <td>${g.limit}</td>
                <td>${count}</td>
                <td>
                    <button class="btn-sm btn-primary" data-id="${g.id}" data-action="edit-group">تعديل</button>
                    <button class="btn-sm btn-danger" data-id="${g.id}" data-action="del-group">حذف</button>
                </td>
            </tr>
        `;
    }).join('');
}

function editGroup(id) {
    const g = state.groups.find(x => x.id === id);
    ui.openModal('group-modal');
    document.getElementById('group-id').value = g.id;
    document.getElementById('group-name').value = g.name;
    document.getElementById('group-admin-phone').value = g.adminPhone;
    document.getElementById('group-limit').value = g.limit;
}

function deleteGroup(id) {
    if (state.customers.some(c => c.groupId === id)) return alert('لا يمكن حذف مجموعة بها عملاء');
    if (confirm('حذف المجموعة؟')) {
        state.groups = state.groups.filter(g => g.id !== id);
        DB.save('groups', state.groups);
        renderGroups();
        populateSelects();
    }
}

// --- Package Management ---
function handlePackageSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('pkg-id').value || Date.now().toString();
    const pkg = {
        id,
        name: document.getElementById('pkg-name').value,
        price: parseFloat(document.getElementById('pkg-price').value),
        description: document.getElementById('pkg-desc').value
    };
    const idx = state.packages.findIndex(p => p.id === id);
    if (idx > -1) state.packages[idx] = pkg;
    else state.packages.push(pkg);
    DB.save('packages', state.packages);
    ui.closeModal('package-modal');
    renderPackages();
    populateSelects();
}

function renderPackages() {
    const tbody = document.querySelector('#packages-table tbody');
    tbody.innerHTML = state.packages.map(p => `
        <tr>
            <td>${p.name}</td>
            <td>${p.price} ج.م</td>
            <td>${p.description}</td>
            <td>
                <button class="btn-sm btn-primary" data-id="${p.id}" data-action="edit-pkg">تعديل</button>
                <button class="btn-sm btn-danger" data-id="${p.id}" data-action="del-pkg">حذف</button>
            </td>
        </tr>
    `).join('');
}

function editPackage(id) {
    const p = state.packages.find(x => x.id === id);
    ui.openModal('package-modal');
    document.getElementById('pkg-id').value = p.id;
    document.getElementById('pkg-name').value = p.name;
    document.getElementById('pkg-price').value = p.price;
    document.getElementById('pkg-desc').value = p.description;
}

function deletePackage(id) {
    if (state.customers.some(c => c.packageId === id)) {
        if (!confirm('هذه الباقة مرتبطة بعملاء، هل تريد حذفها فعلاً؟')) return;
    }
    state.packages = state.packages.filter(p => p.id !== id);
    DB.save('packages', state.packages);
    renderPackages();
    populateSelects();
}

// --- Payments Logic ---
function generateMonthlyPayments() {
    const month = document.getElementById('pay-month').value;
    const year = document.getElementById('pay-year').value;
    const period = `${year}-${month}`;

    const exists = state.payments.some(p => p.period === period);
    if (exists) return alert('سجلات هذا الشهر موجودة بالفعل');

    const activeCustomers = state.customers.filter(c => c.status === 'active');
    
    activeCustomers.forEach(c => {
        const pkg = state.packages.find(p => p.id === c.packageId);
        if (!pkg) return;

        let originalPrice = pkg.price;
        let discount = 0;
        let finalPrice = originalPrice;

        if (c.isSpecial) {
            if (c.specialType === 'discount') {
                discount = c.specialValue;
                finalPrice = originalPrice - discount;
            } else if (c.specialType === 'customPrice') {
                finalPrice = c.specialValue;
                discount = originalPrice - finalPrice;
            }
        }

        state.payments.push({
            id: Date.now() + Math.random(),
            customerId: c.id,
            period,
            originalPrice,
            discount,
            finalPrice: Math.max(0, finalPrice),
            isPaid: false,
            paidAt: null,
            reminderCount: 0,
            lastReminder: null,
            note: c.isSpecial ? c.specialNote : ''
        });
    });

    DB.save('payments', state.payments);
    renderPayments();
}

function renderPayments() {
    const month = document.getElementById('pay-month').value;
    const year = document.getElementById('pay-year').value;
    const period = `${year}-${month}`;

    const list = state.payments.filter(p => p.period === period);
    
    let totalReq = 0, totalDone = 0;
    
    const tbody = document.querySelector('#payments-table tbody');
    tbody.innerHTML = list.map(p => {
        const cust = state.customers.find(c => c.id === p.customerId);
        const pkg = state.packages.find(pk => pk.id === cust?.packageId);
        
        totalReq += p.finalPrice;
        if (p.isPaid) totalDone += p.finalPrice;

        return `
            <tr>
                <td>${cust?.name || 'محذوف'}</td>
                <td>${pkg?.name || '-'}</td>
                <td>${p.originalPrice}</td>
                <td>${p.discount}</td>
                <td><b>${p.finalPrice}</b></td>
                <td>
                    <input type="checkbox" data-id="${p.id}" data-action="toggle-pay" ${p.isPaid ? 'checked' : ''}>
                    ${p.isPaid ? 'تم الدفع' : 'معلق'}
                </td>
                <td>${p.paidAt || '-'}</td>
                <td>${p.note}</td>
            </tr>
        `;
    }).join('');

    document.getElementById('pay-total-req').innerText = totalReq + ' ج.م';
    document.getElementById('pay-total-done').innerText = totalDone + ' ج.م';
    document.getElementById('pay-total-rem').innerText = (totalReq - totalDone) + ' ج.m';
}

function togglePaymentStatus(id) {
    const pay = state.payments.find(p => p.id == id);
    if (!pay) return;
    pay.isPaid = !pay.isPaid;
    pay.paidAt = pay.isPaid ? new Date().toLocaleString('ar-EG') : null;
    DB.save('payments', state.payments);
    renderPayments();
}

// --- Defaulters & Reminders ---
function renderDefaulters() {
    const now = new Date();
    const period = `${now.getFullYear()}-${now.getMonth() + 1}`;
    const list = state.payments.filter(p => p.period === period && !p.isPaid);

    const tbody = document.querySelector('#defaulters-table tbody');
    tbody.innerHTML = list.map(p => {
        const cust = state.customers.find(c => c.id === p.customerId);
        if (!cust) return '';
        return `
            <tr>
                <td>${cust.name}</td>
                <td>${cust.phone}</td>
                <td>${p.finalPrice} ج.م</td>
                <td>${p.reminderCount}</td>
                <td>${p.lastReminder || 'لم يرسل'}</td>
                <td>
                    <button class="btn-sm btn-success" data-id="${p.id}" data-action="remind">WhatsApp 📱</button>
                </td>
            </tr>
        `;
    }).join('');
}

function sendReminder(payId) {
    const pay = state.payments.find(p => p.id == payId);
    const cust = state.customers.find(c => c.id === pay.customerId);
    
    const msg = `عزيزي ${cust.name}, نذكركم بسداد اشتراك شهر ${pay.period} بقيمة ${pay.finalPrice} ج.م. شكراً لكم.`;
    const url = `https://wa.me/${cust.phone}?text=${encodeURIComponent(msg)}`;
    
    pay.reminderCount++;
    pay.lastReminder = new Date().toLocaleString('ar-EG');
    DB.save('payments', state.payments);
    
    window.open(url, '_blank');
    renderDefaulters();
}

// --- Dashboard & Helpers ---
function renderDashboard() {
    const now = new Date();
    const period = `${now.getFullYear()}-${now.getMonth() + 1}`;
    
    document.getElementById('stat-total-cust').innerText = state.customers.length;
    document.getElementById('stat-active-cust').innerText = state.customers.filter(c => c.status === 'active').length;
    document.getElementById('stat-special-cust').innerText = state.customers.filter(c => c.isSpecial).length;
    
    const monthPays = state.payments.filter(p => p.period === period);
    const revenue = monthPays.filter(p => p.isPaid).reduce((sum, p) => sum + p.finalPrice, 0);
    const discounts = monthPays.reduce((sum, p) => sum + p.discount, 0);
    
    document.getElementById('stat-current-revenue').innerText = revenue + ' ج.م';
    document.getElementById('discount-impact').innerText = discounts + ' ج.م';

    const groupRpt = state.groups.map(g => {
        const count = state.customers.filter(c => c.groupId === g.id).length;
        return `<div>${g.name}: ${count} عميل (الحد: ${g.limit})</div>`;
    }).join('');
    document.getElementById('group-report-list').innerHTML = groupRpt;
}

function populateSelects() {
    const pkgSelects = [document.getElementById('cust-package')];
    const grpSelects = [document.getElementById('cust-group'), document.getElementById('filter-group-select')];
    
    pkgSelects[0].innerHTML = state.packages.map(p => `<option value="${p.id}">${p.name} (${p.price} ج.م)</option>`).join('');
    
    const groupOpts = state.groups.map(g => `<option value="${g.id}">${g.name}</option>`).join('');
    grpSelects[0].innerHTML = groupOpts;
    grpSelects[1].innerHTML = '<option value="all">كل المجموعات</option>' + groupOpts;

    // Month/Year Selects
    const mSel = document.getElementById('pay-month');
    const ySel = document.getElementById('pay-year');
    mSel.innerHTML = Array.from({length: 12}, (_, i) => `<option value="${i+1}" ${new Date().getMonth() === i ? 'selected' : ''}>${i+1}</option>`).join('');
    const currentYear = new Date().getFullYear();
    ySel.innerHTML = [currentYear-1, currentYear, currentYear+1].map(y => `<option value="${y}" ${y === currentYear ? 'selected' : ''}>${y}</option>`).join('');
}

// --- Export / Import ---
function exportData() {
    const data = { state, pass: DB.getVal('pass') };
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_${new Date().toISOString().slice(0,10)}.json`;
    a.click();
}

function importData(e) {
    if (!confirm('سيتم استبدال كافة البيانات الحالية. هل أنت متأكد؟')) return;
    const file = e.target.files[0];
    const reader = new FileReader();
    reader.onload = (event) => {
        try {
            const data = JSON.parse(event.target.result);
            if (data.state) {
                Object.assign(state, data.state);
                DB.save('customers', state.customers);
                DB.save('groups', state.groups);
                DB.save('packages', state.packages);
                DB.save('payments', state.payments);
                if (data.pass) DB.setVal('pass', data.pass);
                alert('تم الاستيراد بنجاح');
                location.reload();
            }
        } catch (err) { alert('ملف غير صالح'); }
    };
    reader.readAsText(file);
}