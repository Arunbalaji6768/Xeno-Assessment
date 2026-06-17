/* ========================================
   DataForge — Universal Validation Engine
   Works with ANY CSV - validates based on
   user-configured column type mappings
   ======================================== */

class DataValidator {
    constructor(options = {}) {
        this.enabledCountries = options.enabledCountries || Object.keys(CONFIG.COUNTRY_PHONE_RULES);
        this.enabledDateFormats = options.enabledDateFormats || CONFIG.DATE_FORMATS.map((_, i) => i);
        this.autoDetectCountry = options.autoDetectCountry !== false;
        this.removeDuplicates = options.removeDuplicates !== false;
        this.trimWhitespace = options.trimWhitespace !== false;
        this.standardizePhone = options.standardizePhone !== false;
        // columnTypeMapping: { "csv_header": "validation_type", ... }
        // e.g. { "phone_number": "phone", "email": "email", "signup_date": "date" }
        this.columnTypeMapping = options.columnTypeMapping || {};
        this.errors = [];
        this.stats = {
            totalRows: 0, validRows: 0, invalidRows: 0,
            errorsByType: {}, errorsByField: {}
        };
    }

    /**
     * Main validation entry point
     */
    validate(data, onProgress = null) {
        this.errors = [];
        this.stats = { totalRows: 0, validRows: 0, invalidRows: 0, errorsByType: {}, errorsByField: {} };

        const validRows = [];
        const invalidRows = [];
        const seenIds = {};     // key: column name → Set of seen values
        const seenRowHashes = new Set();

        // Pre-compute which columns have which type
        const typedColumns = {};
        for (const [col, vtype] of Object.entries(this.columnTypeMapping)) {
            if (vtype && vtype !== 'skip') {
                if (!typedColumns[vtype]) typedColumns[vtype] = [];
                typedColumns[vtype].push(col);
            }
        }

        // Init ID trackers
        if (typedColumns.id) {
            typedColumns.id.forEach(col => { seenIds[col] = new Set(); });
        }

        // Find city and country columns for phone validation
        const cityColumns = typedColumns.city || [];
        const countryColumns = typedColumns.country_code || [];

        let actualRowCount = 0;

        for (let i = 0; i < data.length; i++) {
            let row = { ...data[i] };
            const rowIndex = i + 2;
            const rowErrors = [];

            // Skip fully empty rows
            const vals = Object.values(row).map(v => String(v || '').trim());
            if (vals.every(v => v === '' || v === 'undefined' || v === 'null')) continue;

            actualRowCount++;

            // Trim whitespace
            if (this.trimWhitespace) {
                for (const k of Object.keys(row)) {
                    if (typeof row[k] === 'string') row[k] = row[k].trim();
                }
            }

            // Duplicate row check
            if (this.removeDuplicates) {
                const hash = JSON.stringify(row);
                if (seenRowHashes.has(hash)) {
                    rowErrors.push({ row: rowIndex, field: '(entire row)', value: '—', error: 'Duplicate row detected', type: 'duplicate', severity: 'warning' });
                }
                seenRowHashes.add(hash);
            }

            // Detect country for this row
            let rowCountry = null;
            if (countryColumns.length > 0) {
                const cc = String(row[countryColumns[0]] || '').trim().toUpperCase();
                if (cc && CONFIG.COUNTRY_PHONE_RULES[cc]) rowCountry = cc;
            }
            if (!rowCountry && this.autoDetectCountry && cityColumns.length > 0) {
                const city = String(row[cityColumns[0]] || '').trim().toLowerCase();
                rowCountry = CONFIG.CITY_COUNTRY_MAP[city] || null;
            }

            // ─── Validate each mapped column ───
            for (const [col, vtype] of Object.entries(this.columnTypeMapping)) {
                if (vtype === 'skip' || vtype === 'optional_text') continue;
                const value = row[col];
                const isEmpty = !value || String(value).trim() === '';

                switch (vtype) {
                    case 'id':
                        if (isEmpty) {
                            rowErrors.push({ row: rowIndex, field: col, value: value || '', error: `${col} is required (ID field)`, type: 'integrity', severity: 'error' });
                        } else {
                            const id = String(value).trim();
                            if (seenIds[col].has(id)) {
                                rowErrors.push({ row: rowIndex, field: col, value: value, error: `Duplicate ${col}: "${id}"`, type: 'duplicate', severity: 'warning' });
                            }
                            seenIds[col].add(id);
                        }
                        break;

                    case 'name':
                        if (isEmpty) {
                            rowErrors.push({ row: rowIndex, field: col, value: value || '', error: `${col} is required`, type: 'integrity', severity: 'error' });
                        } else {
                            const name = String(value).trim();
                            if (name.length < 2) {
                                rowErrors.push({ row: rowIndex, field: col, value: value, error: `${col} too short (min 2 chars)`, type: 'format', severity: 'warning' });
                            }
                            if (/\d/.test(name)) {
                                rowErrors.push({ row: rowIndex, field: col, value: value, error: `${col} should not contain numbers`, type: 'format', severity: 'warning' });
                            }
                            if (/\s{2,}/.test(name)) {
                                rowErrors.push({ row: rowIndex, field: col, value: value, error: `${col} has extra whitespace`, type: 'format', severity: 'warning' });
                            }
                        }
                        break;

                    case 'email':
                        if (isEmpty) {
                            rowErrors.push({ row: rowIndex, field: col, value: '(empty)', error: `${col} is missing`, type: 'integrity', severity: 'warning' });
                        } else {
                            if (!/^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(String(value).trim())) {
                                rowErrors.push({ row: rowIndex, field: col, value: value, error: 'Invalid email format', type: 'format', severity: 'error' });
                            }
                        }
                        break;

                    case 'phone':
                        if (isEmpty) {
                            rowErrors.push({ row: rowIndex, field: col, value: value || '', error: `${col} is required`, type: 'integrity', severity: 'error' });
                        } else {
                            const phoneErr = this.validatePhone(value, rowCountry);
                            if (!phoneErr.valid) {
                                rowErrors.push({ row: rowIndex, field: col, value: value, error: phoneErr.error, type: 'phone', severity: 'error' });
                            } else if (this.standardizePhone) {
                                row[col] = this.standardizePhoneNumber(value, rowCountry);
                            }
                        }
                        break;

                    case 'date':
                        if (isEmpty) {
                            rowErrors.push({ row: rowIndex, field: col, value: value || '', error: `${col} is required`, type: 'integrity', severity: 'error' });
                        } else {
                            if (!this.isValidDate(value)) {
                                rowErrors.push({ row: rowIndex, field: col, value: value, error: `Invalid date format. Expected: ${this.getExpectedFormats()}`, type: 'date', severity: 'error' });
                            } else {
                                const d = new Date(value);
                                if (!isNaN(d.getTime()) && d > new Date()) {
                                    rowErrors.push({ row: rowIndex, field: col, value: value, error: `${col} is in the future`, type: 'date', severity: 'warning' });
                                }
                            }
                        }
                        break;

                    case 'city':
                    case 'required_text':
                        if (isEmpty) {
                            rowErrors.push({ row: rowIndex, field: col, value: value || '', error: `${col} is required`, type: 'integrity', severity: 'error' });
                        }
                        break;

                    case 'country_code':
                        if (isEmpty) {
                            // Country code often optional — just warn
                            rowErrors.push({ row: rowIndex, field: col, value: value || '', error: `${col} is missing`, type: 'integrity', severity: 'warning' });
                        } else {
                            const cc = String(value).trim().toUpperCase();
                            if (!CONFIG.COUNTRY_PHONE_RULES[cc]) {
                                rowErrors.push({ row: rowIndex, field: col, value: value, error: `Unknown country code "${value}". Known: ${Object.keys(CONFIG.COUNTRY_PHONE_RULES).join(', ')}`, type: 'format', severity: 'warning' });
                            }
                        }
                        break;

                    case 'positive_number':
                        if (isEmpty) {
                            rowErrors.push({ row: rowIndex, field: col, value: value || '', error: `${col} is required`, type: 'integrity', severity: 'error' });
                        } else {
                            const n = Number(String(value).replace(/[,$\s]/g, ''));
                            if (isNaN(n)) {
                                rowErrors.push({ row: rowIndex, field: col, value: value, error: `${col} is not a valid number`, type: 'format', severity: 'error' });
                            } else if (n < 0) {
                                rowErrors.push({ row: rowIndex, field: col, value: value, error: `${col} must be non-negative`, type: 'format', severity: 'error' });
                            }
                        }
                        break;

                    case 'positive_integer':
                        if (isEmpty) {
                            rowErrors.push({ row: rowIndex, field: col, value: value || '', error: `${col} is required`, type: 'integrity', severity: 'error' });
                        } else {
                            const ni = Number(value);
                            if (isNaN(ni) || ni <= 0 || !Number.isInteger(ni)) {
                                rowErrors.push({ row: rowIndex, field: col, value: value, error: `${col} must be a positive integer`, type: 'format', severity: 'error' });
                            }
                        }
                        break;

                    case 'payment_mode':
                        if (isEmpty) {
                            rowErrors.push({ row: rowIndex, field: col, value: value || '', error: `${col} is required`, type: 'integrity', severity: 'error' });
                        } else {
                            const norm = String(value).trim().toLowerCase().replace(/[\s\-]+/g, '_');
                            if (!CONFIG.PAYMENT_MODES.includes(norm)) {
                                rowErrors.push({ row: rowIndex, field: col, value: value, error: `Invalid payment mode. Allowed: ${CONFIG.PAYMENT_MODES.join(', ')}`, type: 'format', severity: 'error' });
                            }
                        }
                        break;

                    case 'payment_status':
                        if (isEmpty) {
                            rowErrors.push({ row: rowIndex, field: col, value: value || '', error: `${col} is required`, type: 'integrity', severity: 'error' });
                        } else {
                            const ns = String(value).trim().toLowerCase().replace(/[\s\-]+/g, '_');
                            if (!CONFIG.PAYMENT_STATUSES.includes(ns)) {
                                rowErrors.push({ row: rowIndex, field: col, value: value, error: `Invalid payment status. Allowed: ${CONFIG.PAYMENT_STATUSES.join(', ')}`, type: 'format', severity: 'error' });
                            }
                        }
                        break;

                    case 'currency':
                        if (!isEmpty) {
                            if (!CONFIG.VALID_CURRENCIES.includes(String(value).trim().toUpperCase())) {
                                rowErrors.push({ row: rowIndex, field: col, value: value, error: 'Invalid currency code', type: 'format', severity: 'warning' });
                            }
                        }
                        break;
                }
            }

            // Classify
            const critical = rowErrors.filter(e => e.severity === 'error');
            if (critical.length > 0) {
                this.stats.invalidRows++;
                invalidRows.push({ ...row, _errors: rowErrors, _rowIndex: rowIndex });
            } else {
                this.stats.validRows++;
                validRows.push(row);
            }
            this.errors.push(...rowErrors);

            if (onProgress && i % 50 === 0) {
                onProgress({ processed: i + 1, total: data.length, errors: this.errors.length, percent: Math.round(((i + 1) / data.length) * 100) });
            }
        }

        this.stats.totalRows = actualRowCount;
        if (onProgress) onProgress({ processed: data.length, total: data.length, errors: this.errors.length, percent: 100 });

        this.errors.forEach(err => {
            this.stats.errorsByType[err.type] = (this.stats.errorsByType[err.type] || 0) + 1;
            this.stats.errorsByField[err.field] = (this.stats.errorsByField[err.field] || 0) + 1;
        });

        return { validRows, invalidRows, errors: this.errors, stats: this.stats };
    }

    // ─── Phone Validation ───
    validatePhone(phone, countryCode) {
        let cleaned = String(phone).replace(/[\s\-\(\)\.\+]/g, '');

        const country = countryCode || 'IN'; // default India
        const rule = CONFIG.COUNTRY_PHONE_RULES[country];

        if (rule) {
            const dialCode = rule.code.replace('+', '');
            if (cleaned.startsWith(dialCode) && cleaned.length > (Array.isArray(rule.length) ? Math.max(...rule.length) : rule.length)) {
                cleaned = cleaned.substring(dialCode.length);
            }
            if (cleaned.startsWith('0')) cleaned = cleaned.substring(1);

            const validLengths = Array.isArray(rule.length) ? rule.length : [rule.length];
            if (!validLengths.includes(cleaned.length)) {
                return { valid: false, error: `Invalid phone for ${rule.name}: expected ${validLengths.join(' or ')} digits, got ${cleaned.length}. Rule: ${rule.description}` };
            }
            if (!rule.pattern.test(cleaned)) {
                return { valid: false, error: `Invalid phone format for ${rule.name}: ${rule.description}` };
            }
            return { valid: true };
        }

        if (!/^\d{7,15}$/.test(cleaned)) {
            return { valid: false, error: `Invalid phone: must be 7-15 digits` };
        }
        return { valid: true };
    }

    standardizePhoneNumber(phone, countryCode) {
        let cleaned = String(phone).replace(/[\s\-\(\)\.\+]/g, '');
        const rule = CONFIG.COUNTRY_PHONE_RULES[countryCode];
        if (rule) {
            const dialCode = rule.code.replace('+', '');
            if (cleaned.startsWith(dialCode)) cleaned = cleaned.substring(dialCode.length);
            if (cleaned.startsWith('0')) cleaned = cleaned.substring(1);
            return `${rule.code}${cleaned}`;
        }
        return phone;
    }

    // ─── Date Validation ───
    isValidDate(dateStr) {
        const str = String(dateStr).trim();
        if (!str) return false;

        for (const idx of this.enabledDateFormats) {
            const fmt = CONFIG.DATE_FORMATS[idx];
            if (!fmt) continue;
            if (fmt.regex.test(str)) {
                const parsed = this.parseDate(str, fmt.parser);
                if (parsed && !isNaN(parsed.getTime())) {
                    const year = parsed.getFullYear();
                    if (year >= 1900 && year <= 2100) return true;
                }
            }
        }
        const native = new Date(str);
        return !isNaN(native.getTime()) && native.getFullYear() >= 1900 && native.getFullYear() <= 2100;
    }

    parseDate(str, parser) {
        try {
            const parts = str.split(/[\s,T]+/);
            const dp = parts[0], tp = parts[1];
            let d, m, y, h = 0, mi = 0, s = 0;
            switch (parser) {
                case 'ymd-dash': [y, m, d] = dp.split('-').map(Number); break;
                case 'dmy-slash': [d, m, y] = dp.split('/').map(Number); break;
                case 'mdy-slash': [m, d, y] = dp.split('/').map(Number); break;
                case 'dmy-dash': [d, m, y] = dp.split('-').map(Number); break;
                case 'ymd-slash': [y, m, d] = dp.split('/').map(Number); break;
                case 'ymd-dash-time':
                    [y, m, d] = dp.split('-').map(Number);
                    if (tp) { [h, mi, s] = tp.split(':').map(Number); s = s || 0; }
                    break;
                case 'dmy-slash-time':
                    [d, m, y] = dp.split('/').map(Number);
                    if (tp) { [h, mi] = tp.split(':').map(Number); }
                    break;
                case 'iso': return new Date(str);
                default: return new Date(str);
            }
            if (m < 1 || m > 12 || d < 1 || d > 31) return null;
            return new Date(y, m - 1, d, h, mi, s);
        } catch (e) { return null; }
    }

    getExpectedFormats() {
        return this.enabledDateFormats.map(i => CONFIG.DATE_FORMATS[i]?.format).filter(Boolean).slice(0, 3).join(', ');
    }
}

window.DataValidator = DataValidator;
