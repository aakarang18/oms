// Admin Registration Management
// Handles vendor & transporter registration review, approval, rejection

'use strict';

const TAB_DEFAULT_STATUS = { vendors: 'under_review', transporters: 'pending' };
let _regCurrentTab = 'vendors';
let _regCurrentStatus = TAB_DEFAULT_STATUS['vendors'];
let _regList = [];

const STATUS_FILTERS = ['under_review', 'submitted', 'info_requested', 'approved', 'rejected', 'draft', 'pending'];

function initAdminRegistrations() {
  renderRegToolbar();
  loadRegistrationList();
}

function renderRegToolbar() {
  const wrap = document.getElementById('reg-toolbar');
  if (!wrap) return;
  wrap.innerHTML = `
    <div style="display:flex;gap:1rem;align-items:center;flex-wrap:wrap;">
      <div class="tab-bar">
        <button class="tab-btn ${_regCurrentTab === 'vendors' ? 'active' : ''}" onclick="switchRegTab('vendors')">Vendors</button>
        <button class="tab-btn ${_regCurrentTab === 'transporters' ? 'active' : ''}" onclick="switchRegTab('transporters')">Transporters</button>
      </div>
      <select class="form-control" style="width:180px;" onchange="switchRegStatus(this.value)">
        ${STATUS_FILTERS.map(s => `<option value="${s}" ${s === _regCurrentStatus ? 'selected' : ''}>${s.replace('_', ' ')}</option>`).join('')}
      </select>
      <button class="btn btn-outline btn-sm" onclick="loadRegistrationList()">↺ Refresh</button>
    </div>`;
}

async function switchRegTab(tab) {
  _regCurrentTab = tab;
  _regCurrentStatus = TAB_DEFAULT_STATUS[tab] || 'under_review';
  renderRegToolbar();
  await loadRegistrationList();
}

async function switchRegStatus(status) {
  _regCurrentStatus = status;
  await loadRegistrationList();
}

async function loadRegistrationList() {
  const el = document.getElementById('reg-list-body');
  if (!el) return;
  el.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--gray-500);">Loading...</td></tr>';
  try {
    const endpoint = _regCurrentTab === 'vendors'
      ? `/api/admin/vendors?status=${_regCurrentStatus}`
      : `/api/admin/transporters?status=${_regCurrentStatus}`;
    const res = await api('GET', endpoint);
    _regList = Array.isArray(res) ? res : (res.vendors || res.transporters || []);
    renderRegList(_regList);
  } catch (e) {
    el.innerHTML = `<tr><td colspan="6" class="text-danger" style="text-align:center;padding:1rem;">${escHtml(e.message || 'Failed to load')}</td></tr>`;
  }
}

function renderRegList(items) {
  const el = document.getElementById('reg-list-body');
  if (!el) return;
  if (!items.length) {
    el.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--gray-500);">No ${_regCurrentTab} with status "${_regCurrentStatus}"</td></tr>`;
    return;
  }
  el.innerHTML = items.map(item => `
    <tr>
      <td><strong>${escHtml(item.company_name || '')}</strong><br><small style="color:var(--gray-500);">${escHtml(item.gstin || '')}</small></td>
      <td>${escHtml(item.contact_name || '')}<br><small>${escHtml(item.contact_email || '')}</small></td>
      <td>${escHtml(item.reg_addr_city || '')}${item.reg_addr_state ? `, ${escHtml(item.reg_addr_state)}` : ''}</td>
      <td><span class="badge badge-${item.status}">${item.status.replace(/_/g, ' ')}</span></td>
      <td>${relTime(item.updated_at || item.created_at)}</td>
      <td>
        <button class="btn btn-outline btn-sm" onclick="openRegDetail('${item.id}')">Review</button>
      </td>
    </tr>`).join('');
}

async function openRegDetail(entityId) {
  const endpoint = _regCurrentTab === 'vendors'
    ? `/api/admin/vendors/${entityId}`
    : `/api/admin/transporters/${entityId}`;
  Loading.show();
  try {
    const data = await api('GET', endpoint);
    renderRegDetailModal(data);
  } catch (e) {
    Toast.error('Failed to load details');
  } finally {
    Loading.hide();
  }
}

function renderRegDetailModal(data) {
  const isVendor = _regCurrentTab === 'vendors';
  // API returns a flat object (not nested under data.vendor/data.transporter)
  const entity = data;
  const docs = data.documents || [];
  const canAct = ['submitted', 'under_review', 'info_requested'].includes(entity.status);

  const docRows = docs.length
    ? docs.map(d => `
        <tr>
          <td>${escHtml((d.doc_type || '').replace(/_/g, ' '))}</td>
          <td>${d.expiry_date ? fmtDate(d.expiry_date) : '—'}</td>
          <td><span class="badge badge-${d.expiry_status || 'ok'}">${d.expiry_status || 'ok'}</span></td>
          <td>${d.file_path ? `<a href="/${escHtml(d.file_path)}" target="_blank" class="btn btn-ghost btn-sm">View</a>` : '—'}</td>
        </tr>`).join('')
    : '<tr><td colspan="4" style="text-align:center;color:var(--gray-500);">No documents uploaded</td></tr>';

  const vendorExtra = isVendor ? `
    <div class="detail-section">
      <h4>Categories & Products</h4>
      ${(data.categories || []).length
        ? `<div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.5rem;">${(data.categories || []).map(c => `<span class="badge badge-info">${escHtml(c)}</span>`).join('')}</div>`
        : '<p style="color:var(--gray-500);">No categories</p>'}
      ${(data.products || []).length
        ? `<table class="data-table" style="margin-top:0.5rem;"><thead><tr><th>Product Name</th><th>Description</th></tr></thead><tbody>${(data.products || []).map(p => `<tr><td>${escHtml(p.product_name)}</td><td>${escHtml(p.description || '—')}</td></tr>`).join('')}</tbody></table>`
        : ''}
    </div>` : '';

  const transporterExtra = !isVendor ? `
    <div class="detail-section">
      <h4>Fleet Details</h4>
      ${(data.vehicles || []).length
        ? `<table class="data-table"><thead><tr><th>Reg Number</th><th>Type</th><th>Capacity</th><th>Status</th></tr></thead><tbody>${(data.vehicles || []).map(v => `<tr><td>${escHtml(v.reg_number)}</td><td>${escHtml(v.vehicle_type)}</td><td>${v.capacity_tons ? `${v.capacity_tons}T` : '—'}</td><td><span class="badge badge-${v.status}">${v.status}</span></td></tr>`).join('')}</tbody></table>`
        : '<p style="color:var(--gray-500);">No vehicles registered</p>'}
    </div>` : '';

  const address = [entity.reg_addr_line1, entity.reg_addr_line2, entity.reg_addr_city,
                   entity.reg_addr_state, entity.reg_addr_pin].filter(Boolean).join(', ');

  const html = `
    <div class="modal-header">
      <h3>${escHtml(entity.company_name)}</h3>
      <span class="badge badge-${entity.status}" style="margin-left:1rem;">${entity.status.replace(/_/g, ' ')}</span>
    </div>
    <div class="modal-body" style="max-height:70vh;overflow-y:auto;">
      <div class="detail-grid">
        <div class="detail-section">
          <h4>Company Info</h4>
          <dl class="detail-list">
            <dt>GSTIN</dt><dd>${escHtml(entity.gstin || '—')}</dd>
            <dt>PAN</dt><dd>${escHtml(entity.pan_number || '—')}</dd>
            <dt>Type</dt><dd>${escHtml(entity.company_type || '—')}</dd>
            <dt>Contact</dt><dd>${escHtml(entity.contact_name || '—')}</dd>
            <dt>Designation</dt><dd>${escHtml(entity.contact_designation || '—')}</dd>
            <dt>Email</dt><dd>${escHtml(entity.contact_email || '—')}</dd>
            <dt>Mobile</dt><dd>${escHtml(entity.contact_mobile || '—')}</dd>
            <dt>Address</dt><dd>${escHtml(address || '—')}</dd>
          </dl>
        </div>
        <div class="detail-section">
          <h4>Banking</h4>
          <dl class="detail-list">
            <dt>Account Holder</dt><dd>${escHtml(entity.bank_account_holder || '—')}</dd>
            <dt>Account No.</dt><dd>${escHtml(entity.bank_account_number || '—')}</dd>
            <dt>IFSC</dt><dd>${escHtml(entity.bank_ifsc || '—')}</dd>
            <dt>Bank</dt><dd>${escHtml(entity.bank_name || '—')}</dd>
            <dt>Account Type</dt><dd>${escHtml(entity.bank_account_type || '—')}</dd>
          </dl>
        </div>
      </div>
      ${vendorExtra}
      ${transporterExtra}
      <div class="detail-section">
        <h4>Documents</h4>
        <table class="data-table">
          <thead><tr><th>Document</th><th>Expiry</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>${docRows}</tbody>
        </table>
      </div>
      ${entity.info_request_note ? `<div class="alert alert-info"><strong>Info Requested:</strong> ${escHtml(entity.info_request_note)}</div>` : ''}
      ${entity.rejection_reason ? `<div class="alert alert-danger"><strong>Rejection Reason:</strong> ${escHtml(entity.rejection_reason)}</div>` : ''}
    </div>
    <div class="modal-footer" style="gap:0.75rem;flex-wrap:wrap;">
      <button class="btn btn-outline" onclick="closeModal('reg-detail-modal')">Close</button>
      <button class="btn btn-outline btn-sm" onclick="resetEntityPassword('${entity.id}')" title="Generate a temporary password and show it to the admin">Reset Password</button>
      ${canAct ? `
        <button class="btn btn-outline" onclick="showInfoRequestForm('${entity.id}')">Request Info</button>
        <button class="btn btn-danger" onclick="showRejectForm('${entity.id}')">Reject</button>
        <button class="btn btn-success" onclick="approveEntity('${entity.id}')">Approve</button>
      ` : ''}
    </div>`;

  let modal = document.getElementById('reg-detail-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'reg-detail-modal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `<div class="modal-box" style="max-width:800px;width:95%;">${html}</div>`;
    document.body.appendChild(modal);
  } else {
    modal.querySelector('.modal-box').innerHTML = html;
  }
  openModal('reg-detail-modal');
}

async function approveEntity(entityId) {
  if (!confirm('Approve this registration? The applicant will be notified.')) return;
  const endpoint = _regCurrentTab === 'vendors'
    ? `/api/admin/vendors/${entityId}/approve`
    : `/api/admin/transporters/${entityId}/approve`;
  Loading.show();
  try {
    await api('POST', endpoint);
    Toast.success('Registration approved');
    closeModal('reg-detail-modal');
    await loadRegistrationList();
  } catch (e) {
    Toast.error(e.message || 'Approval failed');
  } finally {
    Loading.hide();
  }
}

function showRejectForm(entityId) {
  const box = document.querySelector('#reg-detail-modal .modal-box');
  const footer = box.querySelector('.modal-footer');
  footer.innerHTML = `
    <div style="width:100%;">
      <label class="form-label required" style="display:block;margin-bottom:0.5rem;">Rejection Reason</label>
      <textarea class="form-control" id="reject-reason" rows="3" placeholder="Explain why the registration is being rejected..."></textarea>
      <div style="display:flex;gap:0.75rem;margin-top:1rem;justify-content:flex-end;">
        <button class="btn btn-outline" onclick="cancelRegAction('${entityId}')">Cancel</button>
        <button class="btn btn-danger" onclick="submitRejection('${entityId}')">Confirm Rejection</button>
      </div>
    </div>`;
}

async function submitRejection(entityId) {
  const reason = document.getElementById('reject-reason').value.trim();
  if (!reason) { Toast.error('Please provide a reason'); return; }
  const endpoint = _regCurrentTab === 'vendors'
    ? `/api/admin/vendors/${entityId}/reject`
    : `/api/admin/transporters/${entityId}/reject`;
  Loading.show();
  try {
    await api('POST', endpoint, { reason });
    Toast.success('Registration rejected');
    closeModal('reg-detail-modal');
    await loadRegistrationList();
  } catch (e) {
    Toast.error(e.message || 'Action failed');
  } finally {
    Loading.hide();
  }
}

function showInfoRequestForm(entityId) {
  const box = document.querySelector('#reg-detail-modal .modal-box');
  const footer = box.querySelector('.modal-footer');
  footer.innerHTML = `
    <div style="width:100%;">
      <label class="form-label required" style="display:block;margin-bottom:0.5rem;">Message to Applicant</label>
      <textarea class="form-control" id="info-note" rows="3" placeholder="Specify what additional information or corrections are needed..."></textarea>
      <div style="display:flex;gap:0.75rem;margin-top:1rem;justify-content:flex-end;">
        <button class="btn btn-outline" onclick="cancelRegAction('${entityId}')">Cancel</button>
        <button class="btn btn-primary" onclick="submitInfoRequest('${entityId}')">Send Request</button>
      </div>
    </div>`;
}

async function submitInfoRequest(entityId) {
  const note = document.getElementById('info-note').value.trim();
  if (!note) { Toast.error('Please provide a note'); return; }
  const endpoint = _regCurrentTab === 'vendors'
    ? `/api/admin/vendors/${entityId}/request-info`
    : `/api/admin/transporters/${entityId}/request-info`;
  Loading.show();
  try {
    await api('POST', endpoint, { note });
    Toast.success('Information request sent');
    closeModal('reg-detail-modal');
    await loadRegistrationList();
  } catch (e) {
    Toast.error(e.message || 'Action failed');
  } finally {
    Loading.hide();
  }
}

function cancelRegAction(entityId) {
  openRegDetail(entityId);
}

async function resetEntityPassword(entityId) {
  const entityLabel = _regCurrentTab === 'vendors' ? 'vendor' : 'transporter';
  if (!confirm(`Generate a temporary password for this ${entityLabel}? The current password (if any) will be replaced.`)) return;
  const endpoint = _regCurrentTab === 'vendors'
    ? `/api/admin/vendors/${entityId}/reset-password`
    : `/api/admin/transporters/${entityId}/reset-password`;
  Loading.show();
  try {
    const res = await api('POST', endpoint);
    const html = `
      <div class="modal-header"><h3>Temporary Password Generated</h3></div>
      <div class="modal-body">
        <p style="color:var(--gray-600);margin-bottom:1rem;">Share this password with the ${entityLabel} over phone or WhatsApp. They can use it to log in with their registered mobile number.</p>
        <div style="background:var(--gray-50);border:1px solid var(--gray-200);border-radius:8px;padding:1.25rem;text-align:center;">
          <div style="font-size:0.75rem;color:var(--gray-500);margin-bottom:0.5rem;">Temporary Password</div>
          <div style="font-size:1.5rem;font-weight:700;letter-spacing:0.1em;color:var(--brand-dark);font-family:monospace;" id="temp-pw-display">${escHtml(res.temporary_password)}</div>
        </div>
        <p style="color:var(--gray-500);font-size:0.8rem;margin-top:1rem;">This password is stored immediately. The ${entityLabel} can change it from their portal settings after logging in.</p>
      </div>
      <div class="modal-footer">
        <button class="btn btn-outline" onclick="navigator.clipboard.writeText('${escHtml(res.temporary_password)}').then(()=>Toast.success('Copied!'))">Copy</button>
        <button class="btn btn-primary" onclick="closeModal('reset-pw-modal')">Done</button>
      </div>`;
    let modal = document.getElementById('reset-pw-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'reset-pw-modal';
      modal.className = 'modal-overlay';
      modal.innerHTML = `<div class="modal-box" style="max-width:480px;">${html}</div>`;
      document.body.appendChild(modal);
    } else {
      modal.querySelector('.modal-box').innerHTML = html;
    }
    openModal('reset-pw-modal');
  } catch (e) {
    Toast.error(e.message || 'Failed to reset password');
  } finally {
    Loading.hide();
  }
}

// Audit log
async function initAuditLog() {
  await loadAuditLog(1);
}

let _auditPage = 1;

async function loadAuditLog(page) {
  _auditPage = page || 1;
  const entityType = document.getElementById('audit-entity-filter')?.value || '';
  const el = document.getElementById('audit-list-body');
  const pageInfo = document.getElementById('audit-page-info');
  if (!el) return;
  el.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:1rem;color:var(--gray-500);">Loading...</td></tr>';
  try {
    const qs = new URLSearchParams({ page: _auditPage });
    if (entityType) qs.set('entity_type', entityType);
    const res = await api('GET', `/api/admin/audit-log?${qs}`);
    renderAuditLog(res.logs || []);
    if (pageInfo) pageInfo.textContent = `Page ${_auditPage} of ${res.pages || 1} (${res.total || 0} records)`;
  } catch (e) {
    el.innerHTML = `<tr><td colspan="5" class="text-danger">${escHtml(e.message)}</td></tr>`;
  }
}

function renderAuditLog(logs) {
  const el = document.getElementById('audit-list-body');
  if (!el) return;
  if (!logs.length) {
    el.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:2rem;color:var(--gray-500);">No audit records</td></tr>';
    return;
  }
  el.innerHTML = logs.map(log => `
    <tr>
      <td style="font-size:0.8rem;">${fmtDate(log.created_at)}</td>
      <td>${escHtml(log.mobile || log.email || log.actor_user_id || 'System')}</td>
      <td>${escHtml(log.entity_type || '—')}</td>
      <td><strong>${escHtml(log.action || '—')}</strong></td>
      <td>
        ${log.after ? `<button class="btn btn-ghost btn-sm" onclick='showAuditDetail(${JSON.stringify(log)})'>Details</button>` : '—'}
      </td>
    </tr>`).join('');
}

function showAuditDetail(log) {
  const html = `
    <div class="modal-header"><h3>Audit Detail</h3></div>
    <div class="modal-body">
      <dl class="detail-list">
        <dt>Action</dt><dd><strong>${escHtml(log.action)}</strong></dd>
        <dt>Entity</dt><dd>${escHtml(log.entity_type)} / ${escHtml(log.entity_id || '—')}</dd>
        <dt>Actor</dt><dd>${escHtml(log.mobile || log.email || log.actor_user_id || 'System')}</dd>
        <dt>Time</dt><dd>${fmtDate(log.created_at)}</dd>
      </dl>
      ${log.before ? `<div class="detail-section"><h4>Before</h4><pre style="background:var(--gray-50);padding:1rem;border-radius:6px;overflow:auto;font-size:0.8rem;">${escHtml(JSON.stringify(JSON.parse(log.before), null, 2))}</pre></div>` : ''}
      ${log.after ? `<div class="detail-section"><h4>After</h4><pre style="background:var(--gray-50);padding:1rem;border-radius:6px;overflow:auto;font-size:0.8rem;">${escHtml(JSON.stringify(JSON.parse(log.after), null, 2))}</pre></div>` : ''}
    </div>
    <div class="modal-footer"><button class="btn btn-outline" onclick="closeModal('audit-detail-modal')">Close</button></div>`;
  let modal = document.getElementById('audit-detail-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'audit-detail-modal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `<div class="modal-box" style="max-width:700px;">${html}</div>`;
    document.body.appendChild(modal);
  } else {
    modal.querySelector('.modal-box').innerHTML = html;
  }
  openModal('audit-detail-modal');
}

// Admin user management (super_admin only)
async function initUserManagement() {
  await loadAdminUsers();
  const addBtn = document.getElementById('add-admin-user-btn');
  if (addBtn) addBtn.addEventListener('click', showAddAdminUserModal);
}

async function loadAdminUsers() {
  const el = document.getElementById('admin-users-body');
  if (!el) return;
  try {
    const res = await api('GET', '/api/admin/users');
    renderAdminUsers(Array.isArray(res) ? res : (res.users || []));
  } catch (e) {
    el.innerHTML = `<tr><td colspan="4" class="text-danger">${escHtml(e.message)}</td></tr>`;
  }
}

function renderAdminUsers(users) {
  const el = document.getElementById('admin-users-body');
  if (!el) return;
  if (!users.length) {
    el.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--gray-500);">No admin users found</td></tr>';
    return;
  }
  el.innerHTML = users.map(u => `
    <tr>
      <td>${escHtml(u.email || '—')}</td>
      <td>${escHtml(u.mobile)}</td>
      <td><span class="badge badge-info">${escHtml(u.role.replace(/_/g,' '))}</span></td>
      <td><span class="badge badge-${u.is_active ? 'approved' : 'rejected'}">${u.is_active ? 'Active' : 'Inactive'}</span></td>
      <td>
        <button class="btn btn-sm btn-${u.is_active ? 'danger' : 'primary'}"
                onclick="toggleAdminUser('${escHtml(u.id)}', ${u.is_active})">
          ${u.is_active ? 'Deactivate' : 'Activate'}
        </button>
      </td>
    </tr>`).join('');
}

function showAddAdminUserModal() {
  const html = `
    <div class="modal-header"><h3>Add Admin User</h3><button class="modal-close" onclick="closeModal('add-admin-modal')">&#x2715;</button></div>
    <div class="modal-body">
      <div class="form-group">
        <label class="form-label">Mobile <span class="required">*</span></label>
        <input class="form-control" id="new-admin-mobile" placeholder="10-digit mobile" inputmode="numeric" maxlength="10">
      </div>
      <div class="form-group">
        <label class="form-label">Email <span class="required">*</span></label>
        <input class="form-control" id="new-admin-email" type="email" placeholder="email@company.com">
      </div>
      <div class="form-group">
        <label class="form-label">Password <span class="required">*</span></label>
        <input class="form-control" id="new-admin-password" type="password" placeholder="Min 6 characters" autocomplete="new-password">
      </div>
      <div class="form-group">
        <label class="form-label">Role <span class="required">*</span></label>
        <select class="form-control" id="new-admin-role">
          <option value="procurement_admin">Procurement Admin</option>
          <option value="transport_admin">Transport Admin</option>
          <option value="finance_admin">Finance Admin</option>
          <option value="super_admin">Super Admin</option>
        </select>
      </div>
      <div id="add-admin-errors"></div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="closeModal('add-admin-modal')">Cancel</button>
      <button class="btn btn-primary" onclick="saveAdminUser()">Create User</button>
    </div>`;
  let modal = document.getElementById('add-admin-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'add-admin-modal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `<div class="modal-box">${html}</div>`;
    document.body.appendChild(modal);
  } else {
    modal.querySelector('.modal-box').innerHTML = html;
  }
  openModal('add-admin-modal');
}

async function toggleAdminUser(uid, currentlyActive) {
  if (currentlyActive && !confirm('Deactivate this admin user? They will no longer be able to log in.')) return;
  try {
    const res = await api('PATCH', `/api/admin/users/${uid}/toggle`);
    Toast.success(res.is_active ? 'User activated' : 'User deactivated');
    await loadAdminUsers();
  } catch (e) {
    Toast.error(e.data?.error || 'Failed to update user');
  }
}

async function saveAdminUser() {
  const mobile   = document.getElementById('new-admin-mobile').value.trim();
  const email    = document.getElementById('new-admin-email').value.trim();
  const password = document.getElementById('new-admin-password').value;
  const role     = document.getElementById('new-admin-role').value;
  const errs = [];
  if (!mobile || !validateMobile(mobile)) errs.push('Valid 10-digit mobile is required');
  if (!email) errs.push('Email is required');
  if (!password || password.length < 6) errs.push('Password must be at least 6 characters');
  if (!role) errs.push('Role is required');
  const errEl = document.getElementById('add-admin-errors');
  if (errs.length) {
    errEl.innerHTML = `<div class="alert alert-danger"><ul style="margin:0;padding-left:1.2rem;">${errs.map(e => `<li>${escHtml(e)}</li>`).join('')}</ul></div>`;
    return;
  }
  errEl.innerHTML = '';
  Loading.show();
  try {
    await api('POST', '/api/admin/users', { mobile, email, password, role });
    Toast.success('Admin user created');
    closeModal('add-admin-modal');
    await loadAdminUsers();
  } catch (e) {
    errEl.innerHTML = `<div class="alert alert-danger">${escHtml(e.message || 'Failed to create user')}</div>`;
  } finally {
    Loading.hide();
  }
}
