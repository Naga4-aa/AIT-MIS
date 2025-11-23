# AIT-MIS

SIA Full Blown Project: browser-based interface with a PHP API for managing student information and related data.

## Project structure
- `index.html`, `style.css`, `script.js`: frontend UI
- `api/`: PHP API endpoints
- `.vscode/`: workspace settings
- `SIA_Proposal_Outline.docx`, `aitlogo.jpg`: supporting docs/assets

## Prerequisites
- PHP 7.4+ (XAMPP/LAMPP/WAMP)
- MySQL/MariaDB if the API is configured to persist data (update DB credentials in the API files as needed)

## Run locally (XAMPP)
1) Clone: `git clone https://github.com/Naga4-aa/AIT-MIS.git && cd AIT-MIS`
2) Move the folder into your XAMPP `htdocs` directory (or serve from elsewhere with PHP).
3) Start Apache (and MySQL if needed) from XAMPP.
4) Visit `http://localhost/AIT-MIS/` (or your chosen virtual host/path).

## Run with PHP built-in server (dev only)
1) From the repo root: `php -S localhost:8000`
2) Open `http://localhost:8000/index.html`

## Git
- Default branch: `main`
- Remote: `https://github.com/Naga4-aa/AIT-MIS.git`
