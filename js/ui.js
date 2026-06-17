/* ========================================
   DataForge — UI Module
   Toast, tables, column mapping, charts
   ======================================== */

class UI {
    constructor() {
        this.toastContainer = document.getElementById('toast-container');
    }

    // ─── Toast ───
    showToast(message, type = 'info', duration = 4000) {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        const icons = { success: '✓', error: '✕', warning: '⚠', info: 'ℹ' };
        toast.innerHTML = `<span style="font-weight:700;font-size:1.1rem;">${icons[type] || 'ℹ'}</span><span>${message}</span>`;
        this.toastContainer.appendChild(toast);
        setTimeout(() => { toast.classList.add('toast-exit'); setTimeout(() => toast.remove(), 300); }, duration);
    }

    show(id) { const el = typeof id === 'string' ? document.getElementById(id) : id; if (el) el.classList.remove('hidden'); }
    hide(id) { const el = typeof id === 'string' ? document.getElementById(id) : id; if (el) el.classList.add('hidden'); }
    toggle(id, show) { show ? this.show(id) : this.hide(id); }

    // ─── Animate Number ───
    animateNumber(elementId, targetValue, duration = 800) {
        const el = document.getElementById(elementId);
        if (!el) return;
        const startTime = performance.now();
        const update = (currentTime) => {
            const progress = Math.min((currentTime - startTime) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            const current = Math.round(targetValue * eased);
            el.textContent = typeof targetValue === 'number' ? current.toLocaleString() : targetValue;
            if (progress < 1) requestAnimationFrame(update);
            else el.textContent = typeof targetValue === 'number' ? targetValue.toLocaleString() : targetValue;
        };
        requestAnimationFrame(update);
    }

    // ─── Preview Table ───
    renderPreviewTable(headers, rows, maxRows = 5) {
        const thead = document.getElementById('preview-thead');
        const tbody = document.getElementById('preview-tbody');
        thead.innerHTML = '<tr>' + headers.map(h => `<th>${this.esc(h)}</th>`).join('') + '</tr>';
        tbody.innerHTML = rows.slice(0, maxRows).map(row =>
            '<tr>' + headers.map(h => `<td>${this.esc(String(row[h] || ''))}</td>`).join('') + '</tr>'
        ).join('');
    }

    // ─── Column Type Mapping (universal) ───
    renderColumnMapping(headers, currentMapping) {
        const grid = document.getElementById('mapping-grid');
        const types = CONFIG.VALIDATION_TYPES;

        let html = `<p style="font-size:0.75rem;color:var(--text-muted);margin-bottom:12px;">Map each column to a validation type. Auto-detected types are pre-selected. Choose <strong>Skip</strong> for columns that don't need validation.</p>`;

        headers.forEach(header => {
            const currentType = currentMapping[header] || 'skip';
            const autoDetected = currentType !== 'skip';

            html += `<div class="mapping-row">
                <span class="mapping-label" title="${this.esc(header)}">${this.esc(header.length > 18 ? header.substring(0, 16) + '…' : header)}</span>
                <select class="mapping-select" data-column="${this.esc(header)}">
                    ${types.map(t => `<option value="${t.type}" ${currentType === t.type ? 'selected' : ''}>${t.icon} ${t.label}</option>`).join('')}
                </select>
                <span class="mapping-status ${autoDetected ? 'mapped' : 'unmapped'}">${autoDetected ? '✓ Auto' : '—'}</span>
            </div>`;
        });

        grid.innerHTML = html;

        // Event listeners
        grid.querySelectorAll('.mapping-select').forEach(select => {
            select.addEventListener('change', (e) => {
                const col = e.target.dataset.column;
                const val = e.target.value;
                const status = e.target.closest('.mapping-row').querySelector('.mapping-status');
                status.className = `mapping-status ${val !== 'skip' ? 'mapped' : 'unmapped'}`;
                status.textContent = val !== 'skip' ? '✓' : '—';
                document.dispatchEvent(new CustomEvent('mapping-changed', { detail: { column: col, type: val } }));
            });
        });
    }

    // ─── Country Chips ───
    renderCountryChips(enabledCountries) {
        const container = document.getElementById('country-chips');
        container.innerHTML = Object.entries(CONFIG.COUNTRY_PHONE_RULES).map(([code, rule]) => {
            const isActive = enabledCountries.includes(code);
            return `<button class="country-chip ${isActive ? 'active' : ''}" data-country="${code}" title="${rule.description}">
                <span class="chip-flag">${rule.flag}</span>${code} (${rule.code})</button>`;
        }).join('');

        container.querySelectorAll('.country-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                chip.classList.toggle('active');
                document.dispatchEvent(new CustomEvent('country-toggled', { detail: { country: chip.dataset.country, active: chip.classList.contains('active') } }));
            });
        });
    }

    // ─── Date Formats ───
    renderDateFormats(enabledFormats) {
        const container = document.getElementById('date-format-list');
        container.innerHTML = CONFIG.DATE_FORMATS.map((fmt, i) => {
            const isActive = enabledFormats.includes(i);
            return `<div class="date-format-item ${isActive ? 'active' : ''}">
                <input type="checkbox" id="date-fmt-${i}" data-index="${i}" ${isActive ? 'checked' : ''}>
                <label for="date-fmt-${i}">${fmt.format}</label>
                <span class="date-example">${fmt.example}</span></div>`;
        }).join('');

        container.querySelectorAll('input[type="checkbox"]').forEach(cb => {
            cb.addEventListener('change', (e) => {
                e.target.closest('.date-format-item').classList.toggle('active', e.target.checked);
                document.dispatchEvent(new CustomEvent('dateformat-toggled', { detail: { index: parseInt(e.target.dataset.index), active: e.target.checked } }));
            });
        });
    }

    // ─── Error Chart ───
    renderErrorChart(errorsByType, totalErrors) {
        const container = document.getElementById('error-chart');
        const labels = { phone: 'Phone Validation', date: 'Date/Time Format', integrity: 'Data Integrity', format: 'Format Errors', duplicate: 'Duplicates' };
        const colors = { phone: 'phone', date: 'date', integrity: 'integrity', format: 'format', duplicate: 'duplicate' };
        const entries = Object.entries(errorsByType).sort((a, b) => b[1] - a[1]);
        const max = Math.max(...entries.map(([, v]) => v), 1);

        container.innerHTML = entries.map(([type, count]) => `<div class="error-bar-item">
            <div class="error-bar-label"><span class="error-bar-name">${labels[type] || type}</span><span class="error-bar-count">${count}</span></div>
            <div class="error-bar-track"><div class="error-bar-fill ${colors[type] || 'format'}" style="width:${(count / max * 100).toFixed(1)}%"></div></div>
        </div>`).join('');

        document.getElementById('total-error-types').textContent = `${entries.length} types`;
    }

    // ─── Error Table ───
    renderErrorTable(errors, page = 1, perPage = 20) {
        const tbody = document.getElementById('error-tbody');
        const start = (page - 1) * perPage;
        const pageErrors = errors.slice(start, start + perPage);

        tbody.innerHTML = pageErrors.map(err => `<tr>
            <td>${err.row}</td>
            <td>${this.esc(err.field)}</td>
            <td title="${this.esc(String(err.value))}">${this.esc(String(err.value).substring(0, 30))}</td>
            <td>${this.esc(err.error)}</td>
            <td><span class="severity-badge severity-${err.severity}">${err.severity}</span></td>
        </tr>`).join('');

        const totalPages = Math.max(Math.ceil(errors.length / perPage), 1);
        document.getElementById('page-info').textContent = `Page ${page} of ${totalPages}`;
        document.getElementById('btn-prev-page').disabled = page <= 1;
        document.getElementById('btn-next-page').disabled = page >= totalPages;
        return { page, totalPages };
    }

    // ─── Progress ───
    updateProgress(percent, status, rowsProcessed, errorsFound) {
        document.getElementById('progress-fill').style.width = `${percent}%`;
        document.getElementById('progress-text').textContent = `${percent}%`;
        if (status) document.getElementById('processing-status').textContent = status;
        if (rowsProcessed !== undefined) document.getElementById('rows-processed').textContent = rowsProcessed.toLocaleString();
        if (errorsFound !== undefined) document.getElementById('errors-found').textContent = errorsFound.toLocaleString();
    }

    esc(str) { const d = document.createElement('div'); d.appendChild(document.createTextNode(str)); return d.innerHTML; }

    scrollTo(id) { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}

window.UI = UI;
