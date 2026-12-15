/* Transporter Portal — Company Profile & Banking sections */

async function loadTransporterProfile() {
  const el = document.getElementById('profile-content');
  el.innerHTML = '<div class="empty-state"><div class="spinner"></div></div>';

  try {
    const p = await api('GET', '/api/transporter/profile');

    const badge = document.getElementById('profile-status-badge');
    if (badge) badge.innerHTML = statusBadge(p.status || 'pending');

    const canEdit = ['approved', 'under_review', 'info_requested'].includes(p.status);

    el.innerHTML = `
      <div class="card" style="margin-bottom:1.5rem">
        <div class="card-header" style="display:flex;justify-content:space-between;align-items:center">
          <h3>Company Information</h3>
          ${canEdit ? `<button class="btn btn-sm btn-ghost" onclick="openEditTransporterProfileModal(${JSON.stringify(p).replace(/"/g,'&quot;')})">Edit Contact Info</button>` : ''}
        </div>
        <div class="card-body">
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:1rem">
            ${tProfileField('Company Name',    p.company_name)}
            ${tProfileField('GSTIN',           p.gstin)}
            ${tProfileField('PAN',             p.pan_number)}
            ${tProfileField('Address',         [p.reg_addr_line1, p.reg_addr_line2, p.reg_addr_city, p.reg_addr_state, p.reg_addr_pin].filter(Boolean).join(', '))}
            ${tProfileField('Contact Person',  p.contact_name)}
            ${tProfileField('Designation',     p.contact_designation)}
            ${tProfileField('Mobile',          p.contact_mobile)}
            ${tProfileField('Email',           p.contact_email)}
            ${tProfileField('Fleet Size',      p.fleet_size ? p.fleet_size + ' vehicles' : null)}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h3>Registration Status</h3></div>
        <div class="card-body">
          <div style="display:flex;align-items:center;gap:1rem">
            <div>${statusBadge(p.status || 'pending')}</div>
            <div style="font-size:.875rem;color:var(--gray-500)">${tStatusNote(p.status)}</div>
          </div>
          ${p.rejection_reason ? `<div class="alert alert-danger" style="margin-top:1rem">
            <strong>Rejection Reason:</strong> ${escHtml(p.rejection_reason)}
          </div>` : ''}
        </div>
      </div>`;
  } catch (e) {
    el.innerHTML = '<div class="empty-state"><p style="color:var(--danger)">Failed to load profile.</p></div>';
    console.error('Transporter profile error', e);
  }
}

function tProfileField(label, value) {
  return `
    <div>
      <div style="font-size:.75rem;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:var(--gray-400);margin-bottom:2px">${label}</div>
      <div style="font-size:.9rem;color:var(--gray-800)">${escHtml(value || '—')}</div>
    </div>`;
}

function tStatusNote(status) {
  const notes = {
    pending:        'Your application is queued for review.',
    under_review:   'Our team is currently reviewing your application.',
    info_requested: 'Additional information has been requested. Please check email.',
    approved:       'Your account is fully approved. All features are available.',
    rejected:       'Your application was not approved. See rejection reason below.',
  };
  return notes[status] || '';
}

// ── Banking Details ────────────────────────────────────────────────────────────────

async function loadTransporterBanking() {
  const el = document.getElementById('banking-content');
  el.innerHTML = '<div class="empty-state"><div class="spinner"></div></div>';

  try {
    const p = await api('GET', '/api/transporter/profile');
    const hasBanking = p.bank_account_number;

    el.innerHTML = `
      <div class="card">
        <div class="card-header" style="display:flex;justify-content:space-between;align-items:center">
          <h3>Bank Account Details</h3>
          <button class="btn btn-sm btn-primary" onclick="openTransporterBankingModal()">
            ${hasBanking ? 'Update Banking' : 'Add Banking Details'}
          </button>
        </div>
        <div class="card-body">
          ${hasBanking ? `
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:1rem">
            ${tProfileField('Account Holder',   p.bank_account_holder)}
            ${tProfileField('Account Type',     p.bank_account_type)}
            ${tProfileField('Account Number',   tMaskAccNo(p.bank_account_number))}
            ${tProfileField('IFSC Code',        p.bank_ifsc)}
            ${tProfileField('Bank Name',        p.bank_name)}
          </div>` : `
          <div class="empty-state">
            <div class="empty-icon">🏦</div>
            <p>No banking details saved. Add your bank account to receive payments.</p>
          </div>`}
        </div>
      </div>

      <!-- Edit Banking Modal -->
      <div class="modal-overlay" id="modal-transporter-banking">
        <div class="modal" style="max-width:480px">
          <div class="modal-header">
            <h3>Banking Details</h3>
            <button class="modal-close">&#x2715;</button>
          </div>
          <div class="modal-body">
            <div class="form-group">
              <label>Account Holder Name <span class="required">*</span></label>
              <input type="text" id="tb-holder" value="${escHtml(p.bank_account_holder || '')}">
            </div>
            <div class="form-group">
              <label>Account Type <span class="required">*</span></label>
              <select id="tb-type">
                <option value="">Select…</option>
                <option value="Current" ${p.bank_account_type==='Current'?'selected':''}>Current</option>
                <option value="Savings" ${p.bank_account_type==='Savings'?'selected':''}>Savings</option>
              </select>
            </div>
            <div class="form-group">
              <label>Account Number <span class="required">*</span></label>
              <input type="text" id="tb-accno" value="${escHtml(p.bank_account_number || '')}" inputmode="numeric">
            </div>
            <div class="form-group">
              <label>IFSC Code <span class="required">*</span></label>
              <input type="text" id="tb-ifsc" value="${escHtml(p.bank_ifsc || '')}" maxlength="11" style="text-transform:uppercase" placeholder="SBIN0001234">
            </div>
            <div class="form-group">
              <label>Bank Name</label>
              <input type="text" id="tb-bank" value="${escHtml(p.bank_name || '')}" placeholder="Optional">
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" onclick="closeModal('modal-transporter-banking')">Cancel</button>
            <button class="btn btn-primary" onclick="saveTransporterBanking()">Save</button>
          </div>
        </div>
      </div>`;
  } catch (e) {
    el.innerHTML = '<div class="empty-state"><p style="color:var(--danger)">Failed to load banking details.</p></div>';
    console.error('Transporter banking error', e);
  }
}

function openTransporterBankingModal() {
  openModal('modal-transporter-banking');
}

async function saveTransporterBanking() {
  const body = {
    bank_account_holder: document.getElementById('tb-holder').value.trim(),
    bank_account_type:   document.getElementById('tb-type').value,
    bank_account_number: document.getElementById('tb-accno').value.trim(),
    bank_ifsc:           document.getElementById('tb-ifsc').value.trim().toUpperCase(),
    bank_name:           document.getElementById('tb-bank').value.trim(),
  };
  try {
    await api('PUT', '/api/transporter/profile', body);
    Toast.success('Banking details saved.');
    closeModal('modal-transporter-banking');
    loadTransporterBanking();
  } catch (e) {
    Toast.error(e.data?.errors ? Object.values(e.data.errors).join(' ') : 'Failed to save.');
  }
}

function tMaskAccNo(n) {
  if (!n) return '—';
  return n.length > 4 ? '•'.repeat(n.length - 4) + n.slice(-4) : n;
}

// ── Edit Contact Info ──────────────────────────────────────────────────────────

function openEditTransporterProfileModal(p) {
  const existing = document.getElementById('modal-edit-t-profile');
  if (existing) existing.remove();

  const m = document.createElement('div');
  m.className = 'modal-overlay';
  m.id = 'modal-edit-t-profile';
  m.innerHTML = `
    <div class="modal" style="max-width:520px">
      <div class="modal-header">
        <h3>Edit Contact Info</h3>
        <button class="modal-close" onclick="closeModal('modal-edit-t-profile')">&#x2715;</button>
      </div>
      <div class="modal-body">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem">
          <div class="form-group" style="grid-column:1/-1">
            <label>Contact Person Name</label>
            <input type="text" id="etp-cname" value="${escHtml(p.contact_name || '')}">
          </div>
          <div class="form-group">
            <label>Designation</label>
            <input type="text" id="etp-cdesig" value="${escHtml(p.contact_designation || '')}">
          </div>
          <div class="form-group">
            <label>Mobile</label>
            <input type="tel" id="etp-cmobile" value="${escHtml(p.contact_mobile || '')}">
          </div>
          <div class="form-group" style="grid-column:1/-1">
            <label>Email</label>
            <input type="email" id="etp-cemail" value="${escHtml(p.contact_email || '')}">
          </div>
        </div>
        <hr style="margin:1rem 0">
        <div style="font-size:.8rem;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--gray-400);margin-bottom:.75rem">Address</div>
        <div class="form-group">
          <label>Address Line 1</label>
          <input type="text" id="etp-addr1" value="${escHtml(p.reg_addr_line1 || '')}">
        </div>
        <div class="form-group">
          <label>Address Line 2</label>
          <input type="text" id="etp-addr2" value="${escHtml(p.reg_addr_line2 || '')}">
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:1rem">
          <div class="form-group">
            <label>City</label>
            <input type="text" id="etp-city" value="${escHtml(p.reg_addr_city || '')}">
          </div>
          <div class="form-group">
            <label>State</label>
            <input type="text" id="etp-state" value="${escHtml(p.reg_addr_state || '')}">
          </div>
          <div class="form-group">
            <label>PIN</label>
            <input type="text" id="etp-pin" value="${escHtml(p.reg_addr_pin || '')}" maxlength="6" inputmode="numeric">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" onclick="closeModal('modal-edit-t-profile')">Cancel</button>
        <button class="btn btn-primary" onclick="saveTransporterProfile()">Save Changes</button>
      </div>
    </div>`;
  document.body.appendChild(m);
  openModal('modal-edit-t-profile');
}

async function saveTransporterProfile() {
  const body = {
    contact_name:        document.getElementById('etp-cname').value.trim(),
    contact_designation: document.getElementById('etp-cdesig').value.trim(),
    contact_mobile:      document.getElementById('etp-cmobile').value.trim(),
    contact_email:       document.getElementById('etp-cemail').value.trim(),
    reg_addr_line1:      document.getElementById('etp-addr1').value.trim(),
    reg_addr_line2:      document.getElementById('etp-addr2').value.trim(),
    reg_addr_city:       document.getElementById('etp-city').value.trim(),
    reg_addr_state:      document.getElementById('etp-state').value.trim(),
    reg_addr_pin:        document.getElementById('etp-pin').value.trim(),
  };
  try {
    await api('PUT', '/api/transporter/profile', body);
    Toast.success('Profile updated.');
    closeModal('modal-edit-t-profile');
    loadTransporterProfile();
  } catch (e) {
    Toast.error(e.data?.message || 'Failed to save.');
  }
}

// ── Account Settings ───────────────────────────────────────────────────────────

function loadTransporterSettings() {
  const el = document.getElementById('settings-content');
  if (!el) return;
  el.innerHTML = `
    <div class="card" style="max-width:480px">
      <div class="card-header"><h3>Change Password</h3></div>
      <div class="card-body">
        <div class="form-group">
          <label>Current Password</label>
          <input type="password" id="ts-cur-pw" autocomplete="current-password" placeholder="Enter current password">
        </div>
        <div class="form-group">
          <label>New Password</label>
          <input type="password" id="ts-new-pw" autocomplete="new-password" placeholder="At least 8 characters">
        </div>
        <div class="form-group">
          <label>Confirm New Password</label>
          <input type="password" id="ts-conf-pw" autocomplete="new-password" placeholder="Repeat new password">
        </div>
        <button class="btn btn-primary" onclick="changeTransporterPassword()">Update Password</button>
      </div>
    </div>`;
}

async function changeTransporterPassword() {
  const cur  = document.getElementById('ts-cur-pw').value;
  const nw   = document.getElementById('ts-new-pw').value;
  const conf = document.getElementById('ts-conf-pw').value;
  if (!cur || !nw) return Toast.error('Please fill in all fields.');
  if (nw !== conf) return Toast.error('New passwords do not match.');
  if (nw.length < 8) return Toast.error('Password must be at least 8 characters.');
  try {
    await api('POST', '/api/auth/change-password', { current_password: cur, new_password: nw });
    Toast.success('Password updated successfully.');
    document.getElementById('ts-cur-pw').value = '';
    document.getElementById('ts-new-pw').value = '';
    document.getElementById('ts-conf-pw').value = '';
  } catch (e) {
    Toast.error(e.data?.message || 'Failed to update password.');
  }
}
