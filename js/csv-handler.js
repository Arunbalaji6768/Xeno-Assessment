/* ========================================
   DataForge — CSV Handler
   Parsing, merging, splitting, downloads
   ======================================== */

class CSVHandler {
    constructor() {
        this.parsedData = null;
        this.headers = [];
        this.fileName = '';
        this.fileSize = 0;
    }

    /**
     * Parse a single CSV file
     */
    parseSingleFile(file) {
        return new Promise((resolve, reject) => {
            this.fileName = file.name;
            this.fileSize = file.size;

            Papa.parse(file, {
                header: true,
                skipEmptyLines: true,
                dynamicTyping: false, // Keep as strings for validation
                transformHeader: (header) => header.trim(),
                complete: (results) => {
                    this.parsedData = results.data;
                    this.headers = results.meta.fields || [];
                    resolve({
                        data: results.data,
                        headers: results.meta.fields || [],
                        rowCount: results.data.length,
                        errors: results.errors,
                        fileName: file.name,
                        fileSize: file.size
                    });
                },
                error: (error) => {
                    reject(new Error(`Failed to parse CSV: ${error.message}`));
                }
            });
        });
    }

    /**
     * Parse multiple CSV files and merge them
     */
    async parseMultipleFiles(files) {
        const results = {};
        const allHeaders = new Set();

        for (const [type, file] of Object.entries(files)) {
            if (!file) continue;

            const parsed = await new Promise((resolve, reject) => {
                Papa.parse(file, {
                    header: true,
                    skipEmptyLines: true,
                    dynamicTyping: false,
                    transformHeader: (header) => header.trim(),
                    complete: (result) => resolve(result),
                    error: (error) => reject(error)
                });
            });

            results[type] = {
                data: parsed.data,
                headers: parsed.meta.fields || []
            };

            (parsed.meta.fields || []).forEach(h => allHeaders.add(h));
        }

        // Merge strategy: use order_id or product_id as join key
        let mergedData;
        if (results.orders && results.products) {
            mergedData = this.mergeDatasets(results);
        } else {
            // Just concatenate all data
            mergedData = Object.values(results).flatMap(r => r.data);
        }

        this.parsedData = mergedData;
        this.headers = [...allHeaders];
        this.fileName = 'merged_data.csv';

        return {
            data: mergedData,
            headers: [...allHeaders],
            rowCount: mergedData.length,
            errors: [],
            fileName: 'merged_data.csv',
            fileSize: Object.values(files).reduce((sum, f) => sum + (f?.size || 0), 0),
            mergedFrom: Object.keys(results)
        };
    }

    /**
     * Merge datasets by common key (order_id)
     */
    mergeDatasets(datasets) {
        const { orders, products, payments } = datasets;

        // If we have orders and products, try to merge by order_id
        const orderData = orders?.data || [];
        const productData = products?.data || [];
        const paymentData = payments?.data || [];

        // Find common join key
        const orderHeaders = orders?.headers || [];
        const productHeaders = products?.headers || [];
        const paymentHeaders = payments?.headers || [];

        // Look for order_id in each
        const findKey = (headers) => {
            const candidates = ['order_id', 'orderid', 'order id', 'id'];
            return headers.find(h => candidates.includes(h.toLowerCase().trim()));
        };

        const orderKey = findKey(orderHeaders);
        const productKey = findKey(productHeaders);
        const paymentKey = findKey(paymentHeaders);

        if (orderKey && (productKey || paymentKey)) {
            // Merge by key
            const merged = [];
            const productMap = new Map();
            const paymentMap = new Map();

            if (productKey) {
                productData.forEach(row => {
                    const key = row[productKey];
                    if (!productMap.has(key)) productMap.set(key, []);
                    productMap.get(key).push(row);
                });
            }

            if (paymentKey) {
                paymentData.forEach(row => {
                    const key = row[paymentKey];
                    if (!paymentMap.has(key)) paymentMap.set(key, []);
                    paymentMap.get(key).push(row);
                });
            }

            orderData.forEach(orderRow => {
                const key = orderRow[orderKey];
                const products = productMap.get(key) || [{}];
                const payments = paymentMap.get(key) || [{}];

                // Create merged rows (one per product per order)
                products.forEach(productRow => {
                    payments.forEach(paymentRow => {
                        merged.push({
                            ...orderRow,
                            ...productRow,
                            ...paymentRow
                        });
                    });
                });
            });

            return merged;
        }

        // Fallback: side-by-side merge (zip)
        const maxLen = Math.max(orderData.length, productData.length, paymentData.length);
        const merged = [];
        for (let i = 0; i < maxLen; i++) {
            merged.push({
                ...(orderData[i] || {}),
                ...(productData[i] || {}),
                ...(paymentData[i] || {})
            });
        }
        return merged;
    }

    /**
     * Generate cleaned CSV (valid rows only)
     */
    generateCleanedCSV(validRows, headers) {
        return Papa.unparse({
            fields: headers || this.headers,
            data: validRows
        });
    }

    /**
     * Generate error report CSV
     */
    generateErrorReport(invalidRows) {
        const reportRows = [];
        invalidRows.forEach(row => {
            const errors = row._errors || [];
            const rowIndex = row._rowIndex || 0;
            errors.forEach(err => {
                reportRows.push({
                    'Row Number': err.row,
                    'Field': err.field,
                    'Current Value': err.value,
                    'Error Description': err.error,
                    'Error Type': err.type,
                    'Severity': err.severity
                });
            });
        });

        return Papa.unparse(reportRows);
    }

    /**
     * Split data into chunks
     */
    splitIntoChunks(data, chunkSize, headers) {
        const chunks = [];
        for (let i = 0; i < data.length; i += chunkSize) {
            const chunkData = data.slice(i, i + chunkSize);
            const csv = Papa.unparse({
                fields: headers || this.headers,
                data: chunkData
            });
            chunks.push({
                index: Math.floor(i / chunkSize) + 1,
                data: csv,
                rowCount: chunkData.length,
                startRow: i + 1,
                endRow: Math.min(i + chunkSize, data.length)
            });
        }
        return chunks;
    }

    /**
     * Download a single CSV file
     */
    downloadCSV(csvContent, filename) {
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        saveAs(blob, filename);
    }

    /**
     * Download chunks as ZIP
     */
    async downloadChunksAsZip(chunks, baseFilename) {
        const zip = new JSZip();
        const folder = zip.folder(baseFilename.replace('.csv', '_chunks'));

        chunks.forEach(chunk => {
            const chunkFilename = `${baseFilename.replace('.csv', '')}_chunk_${chunk.index}.csv`;
            folder.file(chunkFilename, chunk.data);
        });

        const content = await zip.generateAsync({ type: 'blob' });
        saveAs(content, `${baseFilename.replace('.csv', '')}_chunks.zip`);
    }

    /**
     * Generate full validation report as JSON
     */
    generateFullReport(stats, errors, validRows, invalidRows, config) {
        const report = {
            reportGeneratedAt: new Date().toISOString(),
            fileName: this.fileName,
            summary: {
                totalRows: stats.totalRows,
                validRows: stats.validRows,
                invalidRows: stats.invalidRows,
                passRate: stats.totalRows > 0
                    ? ((stats.validRows / stats.totalRows) * 100).toFixed(2) + '%'
                    : '0%',
                totalErrors: errors.length
            },
            errorBreakdown: {
                byType: stats.errorsByType,
                byField: stats.errorsByField
            },
            configuration: {
                enabledCountries: config.enabledCountries,
                enabledDateFormats: config.enabledDateFormats,
                removeDuplicates: config.removeDuplicates,
                trimWhitespace: config.trimWhitespace,
                standardizePhone: config.standardizePhone
            },
            errorDetails: errors.slice(0, 1000) // Limit to first 1000 errors
        };

        return JSON.stringify(report, null, 2);
    }

    /**
     * Download JSON report
     */
    downloadJSON(jsonContent, filename) {
        const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
        saveAs(blob, filename);
    }

    /**
     * Auto-detect column mapping based on header names
     */
    autoDetectMapping(headers) {
        const mapping = {};
        const allFields = [
            ...CONFIG.EXPECTED_FIELDS.order,
            ...CONFIG.EXPECTED_FIELDS.product,
            ...CONFIG.EXPECTED_FIELDS.payment
        ];

        const normalizeStr = (s) => s.toLowerCase().replace(/[\s_\-\.]+/g, '');

        allFields.forEach(field => {
            const normalizedKey = normalizeStr(field.key);
            const normalizedLabel = normalizeStr(field.label);

            for (const header of headers) {
                const normalizedHeader = normalizeStr(header);

                if (
                    normalizedHeader === normalizedKey ||
                    normalizedHeader === normalizedLabel ||
                    normalizedHeader.includes(normalizedKey) ||
                    normalizedKey.includes(normalizedHeader) ||
                    this.fuzzyMatch(normalizedHeader, normalizedKey)
                ) {
                    if (!mapping[field.key]) {
                        mapping[field.key] = header;
                    }
                    break;
                }
            }
        });

        return mapping;
    }

    /**
     * Simple fuzzy matching
     */
    fuzzyMatch(a, b) {
        // Check common abbreviations and variations
        const aliases = {
            'orderid': ['order_id', 'orderid', 'ord_id', 'oid'],
            'order_date': ['orderdate', 'date', 'ord_date'],
            'customer_name': ['customername', 'custname', 'name', 'customer'],
            'phone': ['phone', 'mobile', 'phonenumber', 'mobilenumber', 'contactnumber', 'contact', 'tel', 'telephone'],
            'country_code': ['countrycode', 'country', 'cc'],
            'email': ['email', 'emailaddress', 'emailid', 'mail'],
            'product_id': ['productid', 'prodid', 'pid', 'itemid'],
            'product_name': ['productname', 'prodname', 'product', 'item', 'itemname'],
            'quantity': ['quantity', 'qty', 'count', 'units'],
            'unit_price': ['unitprice', 'price', 'rate', 'mrp', 'cost'],
            'total_price': ['totalprice', 'total', 'amount', 'totalamount', 'subtotal'],
            'payment_mode': ['paymentmode', 'paymentmethod', 'paytype', 'method', 'paymenttype'],
            'payment_status': ['paymentstatus', 'paystatus', 'status'],
            'transaction_id': ['transactionid', 'txnid', 'txn_id', 'transid'],
            'currency': ['currency', 'curr', 'ccy'],
            'category': ['category', 'cat', 'productcategory'],
            'discount': ['discount', 'disc', 'discountamount'],
            'address': ['address', 'addr', 'streetaddress', 'street'],
            'city': ['city', 'town'],
            'state': ['state', 'province', 'region'],
            'postal_code': ['postalcode', 'zipcode', 'zip', 'pincode', 'pin'],
            'payment_date': ['paymentdate', 'paydate', 'paiddate', 'paiddatetime'],
            'payment_amount': ['paymentamount', 'paidamount', 'payamount'],
            'sku': ['sku', 'skuid', 'stockkeepingunit'],
            'order_status': ['orderstatus', 'ordstatus']
        };

        for (const [key, aliasList] of Object.entries(aliases)) {
            if (aliasList.includes(a) && (key === b || aliasList.includes(b))) {
                return true;
            }
        }
        return false;
    }
}

window.CSVHandler = CSVHandler;
