/* ========================================
   DataForge — Configuration
   Universal validation rules - works with ANY CSV
   ======================================== */

const CONFIG = {
    // ─── Country Phone Validation Rules (Configurable) ───
    COUNTRY_PHONE_RULES: {
        IN: {
            name: 'India',
            flag: '🇮🇳',
            code: '+91',
            length: 10,
            pattern: /^[6-9]\d{9}$/,
            description: '10 digits, starts with 6-9'
        },
        SG: {
            name: 'Singapore',
            flag: '🇸🇬',
            code: '+65',
            length: 8,
            pattern: /^[689]\d{7}$/,
            description: '8 digits, starts with 6, 8, or 9'
        },
        US: {
            name: 'United States',
            flag: '🇺🇸',
            code: '+1',
            length: 10,
            pattern: /^[2-9]\d{2}[2-9]\d{6}$/,
            description: '10 digits (NPA-NXX-XXXX)'
        },
        UK: {
            name: 'United Kingdom',
            flag: '🇬🇧',
            code: '+44',
            length: [10, 11],
            pattern: /^0?[1-9]\d{8,9}$/,
            description: '10-11 digits'
        },
        AU: {
            name: 'Australia',
            flag: '🇦🇺',
            code: '+61',
            length: 9,
            pattern: /^[2-578]\d{8}$/,
            description: '9 digits'
        },
        MY: {
            name: 'Malaysia',
            flag: '🇲🇾',
            code: '+60',
            length: [9, 10],
            pattern: /^[1-9]\d{7,9}$/,
            description: '9-10 digits'
        },
        PH: {
            name: 'Philippines',
            flag: '🇵🇭',
            code: '+63',
            length: 10,
            pattern: /^9\d{9}$/,
            description: '10 digits, starts with 9'
        },
        ID: {
            name: 'Indonesia',
            flag: '🇮🇩',
            code: '+62',
            length: [10, 12],
            pattern: /^8\d{8,11}$/,
            description: '10-12 digits, starts with 8'
        },
        AE: {
            name: 'UAE',
            flag: '🇦🇪',
            code: '+971',
            length: 9,
            pattern: /^5[0-9]\d{7}$/,
            description: '9 digits, starts with 5X'
        },
        JP: {
            name: 'Japan',
            flag: '🇯🇵',
            code: '+81',
            length: [10, 11],
            pattern: /^[0-9]\d{8,9}$/,
            description: '10-11 digits'
        },
        DE: {
            name: 'Germany',
            flag: '🇩🇪',
            code: '+49',
            length: [10, 11],
            pattern: /^[1-9]\d{9,10}$/,
            description: '10-11 digits'
        },
        CA: {
            name: 'Canada',
            flag: '🇨🇦',
            code: '+1',
            length: 10,
            pattern: /^[2-9]\d{2}[2-9]\d{6}$/,
            description: '10 digits'
        }
    },

    // ─── Date Formats ───
    DATE_FORMATS: [
        { format: 'YYYY-MM-DD', example: '2026-01-15', regex: /^\d{4}-\d{2}-\d{2}$/, parser: 'ymd-dash' },
        { format: 'DD/MM/YYYY', example: '15/01/2026', regex: /^\d{2}\/\d{2}\/\d{4}$/, parser: 'dmy-slash' },
        { format: 'MM/DD/YYYY', example: '01/15/2026', regex: /^\d{2}\/\d{2}\/\d{4}$/, parser: 'mdy-slash' },
        { format: 'DD-MM-YYYY', example: '15-01-2026', regex: /^\d{2}-\d{2}-\d{4}$/, parser: 'dmy-dash' },
        { format: 'YYYY/MM/DD', example: '2026/01/15', regex: /^\d{4}\/\d{2}\/\d{2}$/, parser: 'ymd-slash' },
        { format: 'YYYY-MM-DD HH:mm:ss', example: '2026-01-15 14:30:00', regex: /^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2}$/, parser: 'ymd-dash-time' },
        { format: 'DD/MM/YYYY HH:mm', example: '15/01/2026 14:30', regex: /^\d{2}\/\d{2}\/\d{4}\s\d{2}:\d{2}$/, parser: 'dmy-slash-time' },
        { format: 'ISO 8601', example: '2026-01-15T14:30:00Z', regex: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/, parser: 'iso' }
    ],

    // ─── Validation Types: what validation to apply when a field is mapped ───
    // The UI lets users map ANY csv column to ANY of these semantic types
    VALIDATION_TYPES: [
        { key: 'id',              label: 'ID / Unique Key',      icon: '🔑', type: 'id',               description: 'Checks for empty values and duplicates' },
        { key: 'name',            label: 'Name / Text',          icon: '👤', type: 'name',             description: 'Checks for empty, extra spaces, numbers in name' },
        { key: 'email',           label: 'Email Address',        icon: '📧', type: 'email',            description: 'Validates email format (user@domain.com)' },
        { key: 'phone',           label: 'Phone Number',         icon: '📱', type: 'phone',            description: 'Validates by country rules (India: 10 digits, SG: 8 digits, etc.)' },
        { key: 'date',            label: 'Date / Datetime',      icon: '📅', type: 'date',             description: 'Validates against configured date formats' },
        { key: 'country_code',    label: 'Country Code',         icon: '🌍', type: 'country_code',     description: 'Used to determine phone validation rules' },
        { key: 'city',            label: 'City / Location',      icon: '🏙️', type: 'city',             description: 'Checks for empty, used to auto-detect country' },
        { key: 'positive_number', label: 'Price / Amount',       icon: '💰', type: 'positive_number',  description: 'Must be a non-negative number' },
        { key: 'positive_integer',label: 'Quantity / Count',     icon: '🔢', type: 'positive_integer', description: 'Must be a positive whole number' },
        { key: 'payment_mode',    label: 'Payment Mode',         icon: '💳', type: 'payment_mode',     description: 'UPI, Credit Card, Debit Card, Net Banking, Wallet, Cash, etc.' },
        { key: 'payment_status',  label: 'Payment Status',       icon: '📊', type: 'payment_status',   description: 'Paid, Pending, Failed, Refunded, etc.' },
        { key: 'currency',        label: 'Currency Code',        icon: '💱', type: 'currency',         description: 'ISO currency code (INR, USD, SGD, etc.)' },
        { key: 'required_text',   label: 'Required Text',        icon: '📝', type: 'required_text',    description: 'Any text field that cannot be empty' },
        { key: 'optional_text',   label: 'Optional Text',        icon: '📄', type: 'optional_text',    description: 'Any text field — no validation, just included' },
        { key: 'skip',            label: 'Skip (No Validation)', icon: '⏭️', type: 'skip',             description: 'Column is included in output but not validated' }
    ],

    // ─── Allowed values for enums ───
    PAYMENT_MODES: ['credit_card', 'debit_card', 'upi', 'net_banking', 'cash', 'wallet', 'cod', 'paypal', 'bank_transfer', 'emi', 'crypto'],
    PAYMENT_STATUSES: ['paid', 'pending', 'failed', 'refunded', 'partially_paid', 'processing'],
    VALID_CURRENCIES: ['USD', 'EUR', 'GBP', 'INR', 'SGD', 'AUD', 'CAD', 'JPY', 'MYR', 'PHP', 'IDR', 'AED', 'CNY', 'KRW', 'THB', 'VND', 'BRL', 'MXN', 'ZAR', 'NZD', 'HKD', 'SEK', 'NOK', 'CHF', 'RUB', 'TRY'],

    // ─── Known city → country mapping for auto-detection ───
    CITY_COUNTRY_MAP: {
        // India
        'delhi': 'IN', 'new delhi': 'IN', 'mumbai': 'IN', 'bangalore': 'IN', 'bengaluru': 'IN',
        'chennai': 'IN', 'kolkata': 'IN', 'hyderabad': 'IN', 'pune': 'IN', 'ahmedabad': 'IN',
        'jaipur': 'IN', 'lucknow': 'IN', 'kanpur': 'IN', 'nagpur': 'IN', 'patna': 'IN',
        'indore': 'IN', 'thane': 'IN', 'bhopal': 'IN', 'visakhapatnam': 'IN', 'vadodara': 'IN',
        'surat': 'IN', 'noida': 'IN', 'gurgaon': 'IN', 'gurugram': 'IN', 'chandigarh': 'IN',
        'coimbatore': 'IN', 'kochi': 'IN', 'trivandrum': 'IN', 'mysore': 'IN', 'mangalore': 'IN',
        'goa': 'IN', 'agra': 'IN', 'varanasi': 'IN', 'ranchi': 'IN', 'guwahati': 'IN',
        'bhubaneswar': 'IN', 'raipur': 'IN', 'amritsar': 'IN', 'dehradun': 'IN',
        'jodhpur': 'IN', 'nashik': 'IN', 'madurai': 'IN', 'rajkot': 'IN',
        // Singapore
        'singapore': 'SG',
        // US
        'new york': 'US', 'los angeles': 'US', 'chicago': 'US', 'houston': 'US', 'san francisco': 'US', 'seattle': 'US', 'boston': 'US', 'austin': 'US',
        // UK
        'london': 'UK', 'manchester': 'UK', 'birmingham': 'UK', 'leeds': 'UK', 'edinburgh': 'UK',
        // Australia
        'sydney': 'AU', 'melbourne': 'AU', 'brisbane': 'AU', 'perth': 'AU',
        // UAE
        'dubai': 'AE', 'abu dhabi': 'AE',
        // Japan
        'tokyo': 'JP', 'osaka': 'JP',
        // Germany
        'berlin': 'DE', 'munich': 'DE', 'frankfurt': 'DE',
        // Malaysia
        'kuala lumpur': 'MY',
        // Canada
        'toronto': 'CA', 'vancouver': 'CA', 'montreal': 'CA'
    },

    // ─── Auto-detect heuristics: header name → validation type ───
    HEADER_TYPE_HINTS: {
        // ID fields
        'id': 'id', 'customer_id': 'id', 'order_id': 'id', 'product_id': 'id', 'user_id': 'id',
        'transaction_id': 'id', 'txn_id': 'id', 'invoice_id': 'id', 'emp_id': 'id', 'employee_id': 'id',
        // Name fields
        'name': 'name', 'full_name': 'name', 'customer_name': 'name', 'first_name': 'name',
        'last_name': 'name', 'fullname': 'name', 'username': 'name', 'product_name': 'name',
        // Email
        'email': 'email', 'email_address': 'email', 'emailid': 'email', 'mail': 'email', 'e_mail': 'email',
        // Phone
        'phone': 'phone', 'phone_number': 'phone', 'mobile': 'phone', 'mobile_number': 'phone',
        'contact': 'phone', 'contact_number': 'phone', 'telephone': 'phone', 'tel': 'phone', 'cell': 'phone',
        // Date
        'date': 'date', 'signup_date': 'date', 'order_date': 'date', 'created_at': 'date',
        'updated_at': 'date', 'dob': 'date', 'birth_date': 'date', 'payment_date': 'date',
        'registration_date': 'date', 'join_date': 'date', 'created_date': 'date', 'purchase_date': 'date',
        // Country
        'country': 'country_code', 'country_code': 'country_code', 'cc': 'country_code', 'nation': 'country_code',
        // City
        'city': 'city', 'town': 'city', 'location': 'city', 'place': 'city',
        // Numbers
        'price': 'positive_number', 'amount': 'positive_number', 'total': 'positive_number',
        'unit_price': 'positive_number', 'total_price': 'positive_number', 'cost': 'positive_number',
        'payment_amount': 'positive_number', 'salary': 'positive_number', 'balance': 'positive_number',
        'quantity': 'positive_integer', 'qty': 'positive_integer', 'count': 'positive_integer', 'units': 'positive_integer',
        // Payment
        'payment_mode': 'payment_mode', 'payment_method': 'payment_mode', 'pay_mode': 'payment_mode', 'payment_type': 'payment_mode',
        'payment_status': 'payment_status', 'pay_status': 'payment_status', 'status': 'payment_status',
        // Currency
        'currency': 'currency', 'currency_code': 'currency', 'ccy': 'currency',
        // Text fields
        'address': 'optional_text', 'state': 'optional_text', 'zip': 'optional_text', 'postal_code': 'optional_text',
        'pincode': 'optional_text', 'description': 'optional_text', 'notes': 'optional_text',
        'category': 'optional_text', 'sku': 'optional_text', 'region': 'optional_text'
    },

    // ─── Defaults ───
    DEFAULTS: {
        chunkSize: 1000,
        maxFileSize: 50 * 1024 * 1024,
        previewRows: 5,
        errorsPerPage: 20
    }
};

window.CONFIG = CONFIG;
