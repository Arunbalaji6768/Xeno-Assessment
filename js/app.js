/* ========================================
   DataForge — Main Application Controller
   Universal CSV validation orchestrator
   ======================================== */

(function () {
    'use strict';

    const state = {
        uploadMode: 'single',
        parsedResult: null,
        multiFiles: { orders: null, products: null, payments: null },
        columnTypeMapping: {}, // { "csv_header": "validation_type" }
        enabledCountries: Object.keys(CONFIG.COUNTRY_PHONE_RULES),
        enabledDateFormats: CONFIG.DATE_FORMATS.map((_, i) => i),
        chunkSize: 1000,
        validationResult: null,
        currentErrorPage: 1,
        filteredErrors: null,
        pieChart: null,
        barChart: null
    };

    const ui = new UI();
    const csvHandler = new CSVHandler();

    function init() {
        bindUploadEvents();
        bindConfigEvents();
        bindValidateEvents();
        bindResultEvents();
        bindThemeToggle();
        bindNavLinks();
        bindCountryModal();
        bindSampleData();
        ui.renderCountryChips(state.enabledCountries);
        ui.renderDateFormats(state.enabledDateFormats);
    }

    // ═══════════ UPLOAD ═══════════

    function bindUploadEvents() {
        document.getElementById('mode-single').addEventListener('click', () => switchMode('single'));
        document.getElementById('mode-multiple').addEventListener('click', () => switchMode('multiple'));

        const dropSingle = document.getElementById('drop-zone-single');
        const inputSingle = document.getElementById('file-input-single');
        document.getElementById('btn-browse-single').addEventListener('click', (e) => { e.stopPropagation(); inputSingle.click(); });
        dropSingle.addEventListener('click', () => inputSingle.click());
        inputSingle.addEventListener('change', (e) => handleSingleFile(e.target.files[0]));
        setupDragDrop(dropSingle, handleSingleFile);

        ['orders', 'products', 'payments'].forEach(type => {
            const zone = document.getElementById(`drop-zone-${type}`);
            const input = document.getElementById(`file-input-${type}`);
            zone.addEventListener('click', () => input.click());
            input.addEventListener('change', (e) => handleMultiFile(type, e.target.files[0]));
            setupDragDrop(zone, (file) => handleMultiFile(type, file));
        });

        document.getElementById('btn-remove-file').addEventListener('click', resetUpload);
    }

    function setupDragDrop(zone, onFile) {
        zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('drag-over'); });
        zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
        zone.addEventListener('drop', (e) => {
            e.preventDefault(); zone.classList.remove('drag-over');
            const file = e.dataTransfer.files[0];
            if (file && file.name.endsWith('.csv')) onFile(file);
            else ui.showToast('Please drop a .csv file', 'error');
        });
    }

    function switchMode(mode) {
        state.uploadMode = mode;
        document.getElementById('mode-single').classList.toggle('active', mode === 'single');
        document.getElementById('mode-multiple').classList.toggle('active', mode === 'multiple');
        ui.toggle('single-upload-wrapper', mode === 'single');
        ui.toggle('multiple-upload-wrapper', mode === 'multiple');
        resetUpload();
    }

    async function handleSingleFile(file) {
        if (!file) return;
        if (!file.name.endsWith('.csv')) { ui.showToast('Please upload a .csv file', 'error'); return; }
        if (file.size > CONFIG.DEFAULTS.maxFileSize) { ui.showToast('File too large (max 50MB)', 'error'); return; }
        try {
            ui.showToast('Parsing CSV...', 'info');
            const result = await csvHandler.parseSingleFile(file);
            state.parsedResult = result;
            showFilePreview(result);
            autoDetectColumnTypes(result.headers, result.data);
            document.getElementById('btn-validate').disabled = false;
            ui.showToast(`Loaded ${result.rowCount.toLocaleString()} rows from ${file.name}`, 'success');
        } catch (err) { ui.showToast(`Error: ${err.message}`, 'error'); }
    }

    async function handleMultiFile(type, file) {
        if (!file || !file.name.endsWith('.csv')) { ui.showToast('Please upload a .csv file', 'error'); return; }
        state.multiFiles[type] = file;
        const attached = document.getElementById(`file-attached-${type}`);
        attached.querySelector('.file-name').textContent = file.name;
        ui.show(attached);
        ui.showToast(`${type} file loaded: ${file.name}`, 'success');

        const hasFiles = Object.values(state.multiFiles).some(f => f !== null);
        if (hasFiles) {
            try {
                const result = await csvHandler.parseMultipleFiles(state.multiFiles);
                state.parsedResult = result;
                showFilePreview(result);
                autoDetectColumnTypes(result.headers, result.data);
                document.getElementById('btn-validate').disabled = false;
            } catch (err) { ui.showToast(`Error: ${err.message}`, 'error'); }
        }
    }

    function showFilePreview(result) {
        document.getElementById('preview-filename').textContent = result.fileName;
        document.getElementById('preview-meta').textContent = `${result.rowCount.toLocaleString()} rows · ${result.headers.length} columns · ${(result.fileSize / 1024).toFixed(1)} KB`;
        ui.renderPreviewTable(result.headers, result.data, 5);
        ui.show('file-preview');
    }

    /**
     * Smart auto-detection: maps CSV headers to validation types
     */
    function autoDetectColumnTypes(headers, data) {
        const mapping = {};

        headers.forEach(header => {
            const normalized = header.toLowerCase().replace(/[\s_\-\.]+/g, '_').replace(/^_|_$/g, '');

            // Check direct match in hints
            if (CONFIG.HEADER_TYPE_HINTS[normalized]) {
                mapping[header] = CONFIG.HEADER_TYPE_HINTS[normalized];
                return;
            }

            // Check partial matches
            for (const [hint, type] of Object.entries(CONFIG.HEADER_TYPE_HINTS)) {
                if (normalized.includes(hint) || hint.includes(normalized)) {
                    mapping[header] = type;
                    return;
                }
            }

            // Data-based heuristic: sample first 10 rows
            const samples = data.slice(0, 10).map(row => String(row[header] || '').trim()).filter(v => v);
            if (samples.length > 0) {
                // All emails?
                if (samples.every(v => /^[^@]+@[^@]+\.[^@]+$/.test(v))) { mapping[header] = 'email'; return; }
                // All dates?
                if (samples.every(v => !isNaN(Date.parse(v)) && /\d{4}/.test(v))) { mapping[header] = 'date'; return; }
                // All numbers?
                if (samples.every(v => !isNaN(Number(v.replace(/[,$]/g, ''))))) {
                    // Check if integer
                    if (samples.every(v => Number.isInteger(Number(v)))) {
                        // Could be ID or integer — check if unique
                        const uniq = new Set(samples);
                        if (uniq.size === samples.length && samples.length > 3) { mapping[header] = 'id'; return; }
                        mapping[header] = 'positive_integer';
                    } else { mapping[header] = 'positive_number'; }
                    return;
                }
                // Looks like phone? (7-15 digit strings)
                if (samples.every(v => /^\+?\d[\d\s\-\(\)\.]{6,16}$/.test(v))) { mapping[header] = 'phone'; return; }
            }

            // Default: skip
            mapping[header] = 'skip';
        });

        state.columnTypeMapping = mapping;
        ui.renderColumnMapping(headers, mapping);
    }

    function resetUpload() {
        state.parsedResult = null;
        state.multiFiles = { orders: null, products: null, payments: null };
        state.columnTypeMapping = {};
        state.validationResult = null;
        state.filteredErrors = null;
        document.getElementById('btn-validate').disabled = true;
        ui.hide('file-preview');
        ui.hide('results');
        ['orders', 'products', 'payments'].forEach(t => {
            ui.hide(`file-attached-${t}`);
            document.getElementById(`file-input-${t}`).value = '';
        });
        document.getElementById('file-input-single').value = '';
        document.getElementById('mapping-grid').innerHTML = '<p class="mapping-placeholder">Upload a file to configure column mappings</p>';
    }

    // ═══════════ CONFIG ═══════════

    function bindConfigEvents() {
        document.addEventListener('mapping-changed', (e) => {
            state.columnTypeMapping[e.detail.column] = e.detail.type;
        });
        document.addEventListener('country-toggled', (e) => {
            const { country, active } = e.detail;
            if (active && !state.enabledCountries.includes(country)) state.enabledCountries.push(country);
            else if (!active) state.enabledCountries = state.enabledCountries.filter(c => c !== country);
        });
        document.addEventListener('dateformat-toggled', (e) => {
            const { index, active } = e.detail;
            if (active && !state.enabledDateFormats.includes(index)) state.enabledDateFormats.push(index);
            else if (!active) state.enabledDateFormats = state.enabledDateFormats.filter(i => i !== index);
        });
        const chunkSlider = document.getElementById('chunk-size');
        chunkSlider.addEventListener('input', () => {
            state.chunkSize = parseInt(chunkSlider.value);
            document.getElementById('chunk-size-value').textContent = state.chunkSize.toLocaleString();
        });
    }

    // ═══════════ VALIDATION ═══════════

    function bindValidateEvents() {
        document.getElementById('btn-validate').addEventListener('click', runValidation);
    }

    async function runValidation() {
        if (!state.parsedResult?.data?.length) { ui.showToast('No data. Upload a file first.', 'error'); return; }

        ui.show('processing-overlay');
        ui.updateProgress(0, 'Initializing validation engine...', 0, 0);
        await sleep(300);

        const validator = new DataValidator({
            enabledCountries: state.enabledCountries,
            enabledDateFormats: state.enabledDateFormats,
            autoDetectCountry: document.getElementById('chk-auto-detect-country').checked,
            removeDuplicates: document.getElementById('chk-remove-duplicates').checked,
            trimWhitespace: document.getElementById('chk-trim-whitespace').checked,
            standardizePhone: document.getElementById('chk-standardize-phone').checked,
            columnTypeMapping: state.columnTypeMapping
        });

        ui.updateProgress(5, 'Running validations...', 0, 0);
        await sleep(100);

        const result = validator.validate(state.parsedResult.data, (p) => {
            const status = p.percent < 50 ? 'Validating phone numbers & dates...' : p.percent < 80 ? 'Checking data integrity...' : 'Finalizing...';
            ui.updateProgress(p.percent, status, p.processed, p.errors);
        });

        state.validationResult = result;
        ui.updateProgress(100, 'Complete!', result.stats.totalRows, result.errors.length);
        await sleep(500);
        ui.hide('processing-overlay');
        showResults(result);
        ui.showToast(`Done! ${result.stats.validRows} valid, ${result.stats.invalidRows} invalid records.`, 'success');
    }

    function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

    // ═══════════ RESULTS ═══════════

    function showResults(result) {
        ui.show('results');
        ui.scrollTo('results');

        document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
        document.querySelector('.nav-link[data-section="results"]').classList.add('active');

        ui.animateNumber('stat-total-rows', result.stats.totalRows);
        ui.animateNumber('stat-valid-rows', result.stats.validRows);
        ui.animateNumber('stat-invalid-rows', result.stats.invalidRows);
        const passRate = result.stats.totalRows > 0 ? ((result.stats.validRows / result.stats.totalRows) * 100).toFixed(1) + '%' : '0%';
        setTimeout(() => { document.getElementById('stat-pass-rate').textContent = passRate; }, 800);

        renderCharts(result);
        ui.renderErrorChart(result.stats.errorsByType, result.errors.length);
        state.currentErrorPage = 1;
        state.filteredErrors = null;
        ui.renderErrorTable(result.errors, 1, CONFIG.DEFAULTS.errorsPerPage);

        document.getElementById('dl-cleaned-meta').textContent = `${result.validRows.length.toLocaleString()} rows`;
        document.getElementById('dl-errors-meta').textContent = `${result.errors.length.toLocaleString()} errors`;
        const numChunks = Math.ceil(result.validRows.length / state.chunkSize);
        document.getElementById('dl-chunks-meta').textContent = `${numChunks} chunk${numChunks !== 1 ? 's' : ''}`;
        document.getElementById('dl-report-meta').textContent = 'Full summary';
    }

    function renderCharts(result) {
        if (state.pieChart) state.pieChart.destroy();
        if (state.barChart) state.barChart.destroy();

        const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
        Chart.defaults.color = isDark ? '#a0a0b8' : '#4a4a5e';
        Chart.defaults.font.family = "'Inter', sans-serif";

        state.pieChart = new Chart(document.getElementById('chart-pie').getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: ['Valid Records', 'Invalid Records'],
                datasets: [{ data: [result.stats.validRows, result.stats.invalidRows], backgroundColor: ['#10b981', '#ef4444'], borderColor: isDark ? '#1a1a2e' : '#fff', borderWidth: 3, hoverOffset: 8 }]
            },
            options: { responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { position: 'bottom', labels: { padding: 16, usePointStyle: true, font: { size: 12 } } } } }
        });

        const eTypes = result.stats.errorsByType;
        const tLabels = { phone: 'Phone', date: 'Date', integrity: 'Integrity', format: 'Format', duplicate: 'Duplicates' };
        const tColors = { phone: '#f59e0b', date: '#ef4444', integrity: '#8b5cf6', format: '#3b82f6', duplicate: '#ec4899' };

        state.barChart = new Chart(document.getElementById('chart-bar').getContext('2d'), {
            type: 'bar',
            data: {
                labels: Object.keys(eTypes).map(k => tLabels[k] || k),
                datasets: [{ label: 'Errors', data: Object.values(eTypes), backgroundColor: Object.keys(eTypes).map(k => (tColors[k] || '#6366f1') + '99'), borderColor: Object.keys(eTypes).map(k => tColors[k] || '#6366f1'), borderWidth: 1, borderRadius: 6, barPercentage: 0.6 }]
            },
            options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, grid: { color: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' } }, x: { grid: { display: false } } }, plugins: { legend: { display: false } } }
        });
    }

    function bindResultEvents() {
        document.getElementById('btn-prev-page').addEventListener('click', () => {
            if (state.currentErrorPage > 1) { state.currentErrorPage--; ui.renderErrorTable(state.filteredErrors || state.validationResult.errors, state.currentErrorPage, CONFIG.DEFAULTS.errorsPerPage); }
        });
        document.getElementById('btn-next-page').addEventListener('click', () => {
            const errs = state.filteredErrors || state.validationResult.errors;
            if (state.currentErrorPage < Math.ceil(errs.length / CONFIG.DEFAULTS.errorsPerPage)) { state.currentErrorPage++; ui.renderErrorTable(errs, state.currentErrorPage, CONFIG.DEFAULTS.errorsPerPage); }
        });

        // Search
        document.getElementById('error-search').addEventListener('input', (e) => {
            const q = e.target.value.toLowerCase().trim();
            if (!state.validationResult) return;
            if (q === '') { state.filteredErrors = null; } else {
                state.filteredErrors = state.validationResult.errors.filter(err =>
                    err.field.toLowerCase().includes(q) || err.error.toLowerCase().includes(q) ||
                    String(err.value).toLowerCase().includes(q) || String(err.row).includes(q) || err.type.toLowerCase().includes(q));
            }
            state.currentErrorPage = 1;
            ui.renderErrorTable(state.filteredErrors || state.validationResult.errors, 1, CONFIG.DEFAULTS.errorsPerPage);
        });

        document.getElementById('btn-dl-cleaned').addEventListener('click', () => {
            if (!state.validationResult) return;
            csvHandler.downloadCSV(csvHandler.generateCleanedCSV(state.validationResult.validRows, state.parsedResult.headers), 'cleaned_data.csv');
            ui.showToast('Cleaned data downloaded!', 'success');
        });
        document.getElementById('btn-dl-errors').addEventListener('click', () => {
            if (!state.validationResult) return;
            csvHandler.downloadCSV(csvHandler.generateErrorReport(state.validationResult.invalidRows), 'error_report.csv');
            ui.showToast('Error report downloaded!', 'success');
        });
        document.getElementById('btn-dl-chunks').addEventListener('click', async () => {
            if (!state.validationResult) return;
            const chunks = csvHandler.splitIntoChunks(state.validationResult.validRows, state.chunkSize, state.parsedResult.headers);
            if (chunks.length <= 1) csvHandler.downloadCSV(chunks[0].data, 'data_chunk_1.csv');
            else await csvHandler.downloadChunksAsZip(chunks, 'data');
            ui.showToast(`${chunks.length} chunk(s) downloaded!`, 'success');
        });
        document.getElementById('btn-dl-pdf').addEventListener('click', downloadPDF);
        document.getElementById('btn-restart').addEventListener('click', () => {
            resetUpload();
            ui.scrollTo('upload');
            document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
            document.querySelector('.nav-link[data-section="upload"]').classList.add('active');
        });
    }

    // ═══════════ PDF EXPORT ═══════════

    function downloadPDF() {
        if (!state.validationResult) return;
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        const r = state.validationResult;
        const passRate = r.stats.totalRows > 0 ? ((r.stats.validRows / r.stats.totalRows) * 100).toFixed(1) + '%' : '0%';

        doc.setFontSize(22); doc.setTextColor(99, 102, 241);
        doc.text('DataForge - Validation Report', 14, 22);
        doc.setFontSize(10); doc.setTextColor(100);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 30);
        doc.text(`File: ${state.parsedResult?.fileName || 'N/A'}`, 14, 36);

        doc.setFontSize(14); doc.setTextColor(40);
        doc.text('Validation Summary', 14, 48);
        doc.autoTable({
            startY: 52, head: [['Metric', 'Value']],
            body: [['Total Records', r.stats.totalRows.toLocaleString()], ['Valid Records', r.stats.validRows.toLocaleString()], ['Invalid Records', r.stats.invalidRows.toLocaleString()], ['Pass Rate', passRate], ['Total Errors', r.errors.length.toLocaleString()]],
            theme: 'grid', headStyles: { fillColor: [99, 102, 241] }, styles: { fontSize: 10 }, columnStyles: { 0: { fontStyle: 'bold' } }
        });

        const y2 = doc.lastAutoTable.finalY + 12;
        doc.setFontSize(14); doc.setTextColor(40); doc.text('Error Breakdown', 14, y2);
        const tl = { phone: 'Phone Validation', date: 'Date Format', integrity: 'Data Integrity', format: 'Format Errors', duplicate: 'Duplicates' };
        const bd = Object.entries(r.stats.errorsByType).map(([t, c]) => [tl[t] || t, c.toLocaleString()]);
        if (bd.length) doc.autoTable({ startY: y2 + 4, head: [['Type', 'Count']], body: bd, theme: 'grid', headStyles: { fillColor: [139, 92, 246] }, styles: { fontSize: 10 } });

        const y3 = (doc.lastAutoTable?.finalY || y2) + 12;
        doc.setFontSize(14); doc.setTextColor(40); doc.text('Error Details (First 50)', 14, y3);
        const ed = r.errors.slice(0, 50).map(e => [`Row ${e.row}`, e.field, String(e.value).substring(0, 25), e.error.substring(0, 45), e.severity]);
        if (ed.length) doc.autoTable({ startY: y3 + 4, head: [['Row', 'Field', 'Value', 'Error', 'Severity']], body: ed, theme: 'grid', headStyles: { fillColor: [239, 68, 68] }, styles: { fontSize: 8, cellPadding: 2 } });

        const y4 = (doc.lastAutoTable?.finalY || y3) + 12;
        if (y4 < 270) {
            doc.setFontSize(14); doc.setTextColor(40); doc.text('Country Rules', 14, y4);
            const rd = state.enabledCountries.map(cc => { const r = CONFIG.COUNTRY_PHONE_RULES[cc]; return r ? [cc, r.name, r.code, Array.isArray(r.length) ? r.length.join('-') : String(r.length), r.description] : null; }).filter(Boolean);
            if (rd.length) doc.autoTable({ startY: y4 + 4, head: [['Code', 'Country', 'Dial', 'Length', 'Rule']], body: rd, theme: 'grid', headStyles: { fillColor: [16, 185, 129] }, styles: { fontSize: 9 } });
        }

        doc.save('validation_report.pdf');
        ui.showToast('PDF exported!', 'success');
    }

    // ═══════════ THEME ═══════════

    function bindThemeToggle() {
        const btn = document.getElementById('btn-theme-toggle');
        const saved = localStorage.getItem('dataforge-theme');
        if (saved) { document.documentElement.setAttribute('data-theme', saved); updateThemeIcons(saved); }

        btn.addEventListener('click', () => {
            const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', next);
            localStorage.setItem('dataforge-theme', next);
            updateThemeIcons(next);
            if (state.validationResult && !document.getElementById('results').classList.contains('hidden')) renderCharts(state.validationResult);
        });
    }

    function updateThemeIcons(theme) {
        document.getElementById('theme-icon-dark').classList.toggle('hidden', theme === 'light');
        document.getElementById('theme-icon-light').classList.toggle('hidden', theme !== 'light');
    }

    // ═══════════ NAV ═══════════

    function bindNavLinks() {
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => { e.preventDefault(); document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active')); link.classList.add('active'); ui.scrollTo(link.dataset.section); });
        });
    }

    // ═══════════ COUNTRY MODAL ═══════════

    function bindCountryModal() {
        document.getElementById('btn-manage-countries').addEventListener('click', () => { renderCountryRules(); ui.show('country-modal-overlay'); });
        document.getElementById('btn-close-country-modal').addEventListener('click', () => { ui.hide('country-modal-overlay'); ui.renderCountryChips(state.enabledCountries); });
        document.getElementById('country-modal-overlay').addEventListener('click', (e) => { if (e.target === e.currentTarget) { ui.hide('country-modal-overlay'); ui.renderCountryChips(state.enabledCountries); } });
        document.getElementById('btn-add-country-rule').addEventListener('click', addCountryRule);
    }

    function renderCountryRules() {
        document.getElementById('country-rules-list').innerHTML = Object.entries(CONFIG.COUNTRY_PHONE_RULES).map(([code, rule]) => `
            <div class="country-rule-item"><span class="country-rule-flag">${rule.flag || '🏳️'}</span>
            <div class="country-rule-info"><h4>${rule.name} (${code})</h4><p>Dial: ${rule.code} · Length: ${Array.isArray(rule.length) ? rule.length.join('-') : rule.length} · ${rule.description}</p></div>
            <button class="btn-delete-rule" data-code="${code}">✕</button></div>`).join('');

        document.querySelectorAll('.btn-delete-rule').forEach(btn => {
            btn.addEventListener('click', () => {
                const code = btn.dataset.code;
                if (confirm(`Remove ${CONFIG.COUNTRY_PHONE_RULES[code]?.name}?`)) {
                    delete CONFIG.COUNTRY_PHONE_RULES[code];
                    state.enabledCountries = state.enabledCountries.filter(c => c !== code);
                    renderCountryRules();
                    ui.showToast(`Removed ${code}`, 'info');
                }
            });
        });
    }

    function addCountryRule() {
        const code = document.getElementById('new-country-code').value.trim().toUpperCase();
        const name = document.getElementById('new-country-name').value.trim();
        const dial = document.getElementById('new-country-dial').value.trim();
        const length = parseInt(document.getElementById('new-country-length').value);
        const pat = document.getElementById('new-country-pattern').value.trim();

        if (!code || code.length !== 2) { ui.showToast('Enter 2-letter code', 'error'); return; }
        if (!name) { ui.showToast('Enter country name', 'error'); return; }
        if (!dial) { ui.showToast('Enter dial code', 'error'); return; }
        if (!length || length < 4) { ui.showToast('Enter valid length', 'error'); return; }

        let pattern;
        try { pattern = pat ? new RegExp(pat) : new RegExp(`^\\d{${length}}$`); } catch (e) { ui.showToast('Invalid regex', 'error'); return; }

        CONFIG.COUNTRY_PHONE_RULES[code] = { name, flag: '🏳️', code: dial, length, pattern, description: `${length} digits` };
        if (!state.enabledCountries.includes(code)) state.enabledCountries.push(code);

        ['new-country-code', 'new-country-name', 'new-country-dial', 'new-country-length', 'new-country-pattern'].forEach(id => document.getElementById(id).value = '');
        renderCountryRules();
        ui.showToast(`Added ${name} (${code})`, 'success');
    }

    // ═══════════ SAMPLE DATA ═══════════

    function bindSampleData() {
        document.getElementById('btn-sample-data').addEventListener('click', loadSampleData);
    }

    function loadSampleData() {
        const csv = `customer_id,full_name,email,phone_number,city,signup_date
251212,Shanaya Madan,ahana-vora@gmail.com,7332867654,Chennai,2023-04-21
848133,Mannat Talwar,akarsh20@wason.com,8578396720,Pune,2024-06-11
511492,Aaryahi Shenoy,rde@gola.info,7994838320,Chennai,2024-06-02
128097,Jayesh Jha,urvi41@yahoo.com,9834699453,Kolkata,2025-03-24
866511,Ayesha Shetty,,8855091969,Chennai,2023-10-31
553987,Samiha Gill,,7518091323,Ahmedabad,2025-04-05
597401,Kiaan Bansal,,7766959137,Delhi,2025-03-20
240679,Ahana  Kumar,chirag63@sabharwal.com,8580016724,Mumbai,2025-03-18
273809,Inaaya  Mahal,aarush69@srinivasan.org,8801066317,Kolkata,2023-09-10
712633,Yuvraj  Rout,cheriangokul@iyer.com,8425123235,Ahmedabad,2024-08-08
999001,Test User,invalid-email,12345,Singapore,not-a-date
999002,,valid@email.com,9876543210,Mumbai,2024-01-15
999003,John123,john@test.com,9876543210,Delhi,2024-01-15
999001,Duplicate ID,dup@email.com,8765432109,Pune,2024-02-20
999004,Valid Person,person@email.com,555123,London,2024-06-15`;

        const blob = new Blob([csv], { type: 'text/csv' });
        const file = new File([blob], 'sample_data.csv', { type: 'text/csv' });
        switchMode('single');
        handleSingleFile(file);
        ui.showToast('Sample dataset loaded with valid & invalid records for testing.', 'info', 5000);
    }

    document.addEventListener('DOMContentLoaded', init);
})();
