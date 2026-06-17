# 🔷 DataForge — Transaction Data Validation & Processing Platform

> Enterprise-grade, client-side CSV validation platform that validates phone numbers, dates, emails, and data integrity across 10+ international formats. Upload any CSV — get cleaned data, error reports, and chunked downloads.

![DataForge](https://img.shields.io/badge/DataForge-v1.0-6366f1?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzIiIGhlaWdodD0iMzIiIHZpZXdCb3g9IjAgMCAzMiAzMiIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMzIiIGhlaWdodD0iMzIiIHJ4PSI4IiBmaWxsPSIjNjM2NkYxIi8+PHBhdGggZD0iTTggMTZMMTQgMTBMMjAgMTZMMTQgMjJMOCAxNloiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIwLjkiLz48cGF0aCBkPSJNMTQgMTZMMjAgMTBMMjYgMTZMMjAgMjJMMTQgMTZaIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMC42Ii8+PC9zdmc+)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-f7df1e?style=for-the-badge&logo=javascript&logoColor=black)
![CSS3](https://img.shields.io/badge/CSS3-Custom_Properties-1572B6?style=for-the-badge&logo=css3)

---

## 🎯 Overview

**DataForge** is a fully client-side web platform for transaction data validation and processing. It accepts **any CSV dataset** — auto-detects column types — and performs comprehensive validation including phone number checks (country-specific), date format validation, email verification, and data integrity checks.

**🔒 Privacy-First**: All processing happens in your browser. Your data never leaves your machine.

---

## ✨ Features

### Core Functionality
| Feature | Description |
|---------|-------------|
| 📤 **CSV Upload** | Single file or multiple files (orders, products, payments) with drag & drop |
| 🔍 **Smart Auto-Detection** | Automatically detects column types from header names and data patterns |
| 📱 **Phone Validation** | Country-specific rules — India (10 digits), Singapore (8 digits), US, UK, AU + 7 more |
| 📅 **Date Validation** | Supports 8 formats: `YYYY-MM-DD`, `DD/MM/YYYY`, `MM/DD/YYYY`, ISO 8601, and more |
| ✉️ **Email Validation** | RFC-compliant email format checking |
| 🔢 **Data Integrity** | Empty/null checks, duplicate detection, numeric validation, payment mode verification |
| ✅ **Cleaned Output** | Download valid records as a cleaned CSV |
| ❌ **Error Report** | Download invalid records with detailed error descriptions |
| 📦 **CSV Splitting** | Split large files into configurable chunks (100-10,000 rows) with ZIP download |
| 📊 **PDF Report** | Export complete validation summary as a formatted PDF |

### Bonus Features ⭐
| Feature | Description |
|---------|-------------|
| 🎨 **Dark/Light Theme** | Toggle between premium dark and light modes |
| 📈 **Interactive Charts** | Doughnut chart (valid vs invalid) + bar chart (errors by category) |
| 🔎 **Search Errors** | Real-time search/filter through validation errors |
| 🌍 **Country Rule Management** | Add, edit, delete phone validation rules via UI modal |
| 🖱️ **Drag & Drop Upload** | Drag CSV files directly onto the upload zone |
| 👁️ **Data Preview** | Preview first 5 rows before processing |
| ⚡ **Progress Tracking** | Real-time progress bar with row count and error tracking |
| 📋 **Sample Dataset** | Built-in sample data with valid & invalid records for instant testing |

---

## 🚀 Live Demo

🔗 **[Live Demo](YOUR_DEPLOYED_URL_HERE)** ← Replace with your Vercel/Netlify URL

---

## 📁 Project Structure

```
DataForge/
├── index.html              # Main application (single page)
├── css/
│   └── styles.css          # Design system (dark/light theme, glassmorphism)
├── js/
│   ├── config.js           # Configurable validation rules & auto-detect heuristics
│   ├── validator.js         # Universal validation engine
│   ├── csv-handler.js       # CSV parsing, merging, splitting, downloads
│   ├── ui.js               # UI components (toasts, tables, charts)
│   └── app.js              # Main application controller
└── TAM_INTERN_TABLE.csv     # Sample dataset (301 records)
```

---

## 🛠️ Tech Stack

- **Frontend**: Vanilla HTML5 + CSS3 + JavaScript (ES6+)
- **CSV Parsing**: [Papa Parse](https://www.papaparse.com/) — robust client-side CSV parser
- **Charts**: [Chart.js](https://www.chartjs.org/) — interactive doughnut & bar charts
- **PDF Export**: [jsPDF](https://github.com/parallax/jsPDF) + AutoTable plugin
- **ZIP Generation**: [JSZip](https://stuk.github.io/jszip/) — chunked file packaging
- **File Downloads**: [FileSaver.js](https://github.com/eligrey/FileSaver.js/)
- **Typography**: [Inter](https://fonts.google.com/specimen/Inter) + [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono)
- **No backend required** — 100% client-side processing

---

## 📋 How It Works

### 1️⃣ Upload
Upload any CSV file via drag & drop or file browser. Supports single or multiple file mode.

### 2️⃣ Configure
- **Auto-detection** maps columns to validation types (ID, Name, Email, Phone, Date, etc.)
- Adjust country phone rules, date formats, and processing options
- Add custom country validation rules via the management modal

### 3️⃣ Validate
Click "Validate & Process" — the engine checks every row against configured rules:
- **Phone**: Country-specific length & pattern (India: 10 digits starting with 6-9)
- **Date**: Validates against enabled formats (YYYY-MM-DD, DD/MM/YYYY, etc.)
- **Email**: RFC format validation
- **Integrity**: Required fields, duplicates, numeric values, payment modes

### 4️⃣ Results
- View total/valid/invalid record counts with animated stats
- Interactive charts showing validation overview
- Searchable, paginated error detail table
- Download: Cleaned CSV, Error Report, Chunked ZIP, PDF Summary

---

## 🌍 Configurable Country Rules

Phone validation is **fully configurable** — not hardcoded:

```json
{
  "IN": { "name": "India",     "length": 10, "pattern": "^[6-9]\\d{9}$" },
  "SG": { "name": "Singapore", "length": 8,  "pattern": "^[689]\\d{7}$" },
  "US": { "name": "USA",       "length": 10, "pattern": "^[2-9]\\d{2}[2-9]\\d{6}$" },
  "UK": { "name": "UK",        "length": [10, 11] },
  "AU": { "name": "Australia", "length": 9 }
}
```

Add new countries via the **⚙ Manage Rules** modal — no code changes needed.

---

## 🖥️ Running Locally

```bash
# Clone the repo
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git
cd YOUR_REPO

# Start any static server
python -m http.server 3000
# or
npx serve . -l 3000

# Open http://localhost:3000
```

No `npm install` needed — zero dependencies to install.

---

## 🌐 Deployment

### Vercel
1. Push to GitHub
2. Go to [vercel.com](https://vercel.com) → Import Project → Select repo
3. Framework: **Other** → Deploy

### Netlify
1. Push to GitHub
2. Go to [netlify.com](https://app.netlify.com) → Add new site → Import from Git
3. Build command: _(leave empty)_ → Publish directory: `.` → Deploy

---

## 📊 Sample Validation Output

```
┌─────────────────────────────────────┐
│     Validation Summary              │
├──────────────────┬──────────────────┤
│ Total Records    │ 300              │
│ Valid Records    │ 300              │
│ Invalid Records  │ 0               │
│ Pass Rate        │ 100.0%          │
│ Warnings         │ 389             │
└──────────────────┴──────────────────┘

Error Details:
  Row 8:  email → (empty) → Email is missing [warning]
  Row 10: email → (empty) → Email is missing [warning]
  Row 59: full_name → "Ahana  Kumar" → Has extra whitespace [warning]
```

---

## 📄 License

MIT License — free to use, modify, and distribute.

---

<p align="center">
  Built with ❤️ for the <strong>Xeno Assessment</strong><br>
  <em>All processing is client-side. Your data never leaves your browser.</em>
</p>
