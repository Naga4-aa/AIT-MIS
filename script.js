function getRandomAverageScore() {
    return Math.floor(Math.random() * 11) + 85;
}

function getRandomAttendanceRate() {
    return Math.floor(Math.random() * 11) + 90;
}

function generatePaymentReference() {
    return `PAY-${Math.floor(Math.random() * 900000) + 100000}`;
}

function createPaymentEntry(date, amount, description, status = 'Paid') {
    return {
        id: `pay-${Math.random().toString(36).substring(2, 8)}`,
        date,
        amount,
        description,
        status,
        reference: generatePaymentReference()
    };
}

function createDefaultPaymentHistory() {
    const currentYear = new Date().getFullYear();
    return [
        createPaymentEntry(`${currentYear}-06-15`, 500, 'Enrollment Fee', 'Paid'),
        createPaymentEntry(`${currentYear}-07-15`,1500, 'Tuition Fee - 1st Term ', 'Paid'),
        createPaymentEntry(`${currentYear}-08-15`,1500, 'Tuition Fee - 2nd Term', 'Paid'),
    ];
}

const STUDENT_FIELD_DEFAULTS = {
    dateOfBirth: '',
    gender: '',
    phone: '',
    address: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    nationality: 'BISAYA',
    trackStrand: '',
    subjectsEnrolled: '',
    gpa: '',
    attendanceNotes: '',
    disciplinaryRecord: '',
    healthInfo: '',
    scholarships: '',
    extracurricularActivities: '',
    feesPaidStatus: 'Paid'
};

const TRACK_SEQUENCE = ['STEM', 'ABM', 'HUMSS', 'GAS', 'Home Economics'];
const TRACK_GROUPS = [
    { title: 'Academic Track', tracks: ['STEM', 'ABM', 'HUMSS', 'GAS'] },
    { title: 'TVL Track', tracks: ['Home Economics'] }
];
const TRACK_ADVISERS = {
    'STEM': '1',
    'ABM': '2',
    'HUMSS': '3',
    'GAS': '2',
    'Home Economics': '4'
};
const TEACHER_TRACK_ASSIGNMENTS = {
    '1': ['STEM'],
    '2': ['ABM', 'GAS'],
    '3': ['HUMSS'],
    '4': ['Home Economics']
};

let currentStudentTrack = 'all';
let currentTeacherTrack = 'all';
let currentClassTrack = 'all';
let trackAdvisorMap = {};

// Populate advisor dropdown with teachers
function populateAdvisorOptions() {
    const select = document.getElementById('student-advisor');
    if (!select) return;
    const teachers = teachersCache;
    select.innerHTML = '<option value="">Auto-assign</option>' + teachers.map(teacher => {
        const tracks = teacher.tracks && teacher.tracks.length ? teacher.tracks.join(', ') : 'N/A';
        return `<option value="${teacher.id}">${teacher.name} (${tracks})</option>`;
    }).join('');
}

// Remote API configuration
const API_BASE_URL = 'api/index.php';
let studentsCache = [];
let teachersCache = [];
let usersCache = [];

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        headers: { 'Content-Type': 'application/json' },
        ...options
    });
    let payload = {};
    try {
        payload = await response.json();
    } catch (err) {
        // Ignore JSON parse errors so we can surface the raw status below
    }
    if (!response.ok) {
        const message = payload.error || 'Request failed';
        throw new Error(message);
    }
    return payload;
}

async function fetchStudentsFromApi() {
    const data = await apiRequest(`${API_BASE_URL}?resource=students`, { method: 'GET' });
    studentsCache = data.students || [];
    return studentsCache;
}

async function saveStudentToApi(student) {
    const method = student.id ? 'PUT' : 'POST';
    const url = student.id
        ? `${API_BASE_URL}?resource=students&id=${encodeURIComponent(student.id)}`
        : `${API_BASE_URL}?resource=students`;
    const data = await apiRequest(url, {
        method,
        body: JSON.stringify(student)
    });
    return data.student;
}

async function deleteStudentFromApi(id) {
    await apiRequest(`${API_BASE_URL}?resource=students&id=${encodeURIComponent(id)}`, { method: 'DELETE' });
}

async function fetchTeachersFromApi() {
    const data = await apiRequest(`${API_BASE_URL}?resource=teachers`, { method: 'GET' });
    teachersCache = data.teachers || [];
    return teachersCache;
}

function getTeacherById(id) {
    return teachersCache.find(t => t.id === id);
}

async function fetchUsersFromApi() {
    const data = await apiRequest(`${API_BASE_URL}?resource=users`, { method: 'GET' });
    usersCache = data.users || [];
    return usersCache;
}

function assignAdvisorForStudent(student) {
    if (!student.trackStrand) {
        return null;
    }

    const track = student.trackStrand;
    const existingAdvisorId = trackAdvisorMap[track];
    if (existingAdvisorId) {
        return getTeacherById(existingAdvisorId);
    }

    const teachers = getTeachersData();
    const available = teachers.find(teacher => (teacher.tracks || []).includes(track));
    if (available) {
        trackAdvisorMap[track] = available.id;
        return available;
    }

    return teachers[0] || null;
}

function setStudentTrackFilter(event, track) {
    currentStudentTrack = track;
    updateTrackTabState('student-track-tabs', track);
    filterStudents();
}

function setTeacherTrackFilter(event, track) {
    currentTeacherTrack = track;
    updateTrackTabState('teacher-track-tabs', track);
    filterTeachers();
}

function setClassTrackFilter(event, track) {
    currentClassTrack = track;
    updateTrackTabState('class-track-tabs', track);
    filterClassRecords();
}

function updateTrackTabState(containerId, track) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.querySelectorAll('.track-tab').forEach(button => {
        if (button.dataset.track === track) {
            button.classList.add('active');
        } else {
            button.classList.remove('active');
        }
    });
}

function generateStudentRecordExtras(student, index = 0) {
    const month = String((index % 12) + 1).padStart(2, '0');
    const baseYear = 2005 + (index % 3);
    const computedGpa = (90 - (index % 5)).toFixed(2);
    const trackFallback = TRACK_SEQUENCE[index % TRACK_SEQUENCE.length];
    return {
        dateOfBirth: student.dateOfBirth || `${baseYear}-${month}-15`,
        gender: student.gender || (index % 2 === 0 ? 'Male' : 'Female'),
        phone: student.phone || `(555) 800-${String(1200 + index).padStart(4, '0')}`,
        address: student.address || `${120 + index} Rizal St., Digos City`,
        emergencyContactName: student.emergencyContactName || student.guardianName || 'Emergency Contact',
        emergencyContactPhone: student.emergencyContactPhone || student.guardianPhone || '(555) 111-2222',
        nationality: student.nationality || 'Filipino',
        trackStrand: student.trackStrand || trackFallback,
        subjectsEnrolled: student.subjectsEnrolled || 'Mathematics, English, Science',
        gpa: student.gpa || Number(computedGpa),
        attendanceNotes: student.attendanceNotes || 'Consistent attendance',
        disciplinaryRecord: student.disciplinaryRecord || 'None',
        healthInfo: student.healthInfo || 'No known conditions',
        scholarships: student.scholarships || 'Academic Excellence Grant',
        extracurricularActivities: student.extracurricularActivities || 'Student Council',
        feesPaidStatus: student.feesPaidStatus || 'Paid'
    };
}

// Initialize default data
function initializeData() {
    normalizeUserRoles();
    normalizeStudentData();
}

const ADMIN_ONLY_SECTIONS = ['teachers', 'staff', 'payments', 'admin'];
const TRACKS = ['STEM', 'ABM', 'HUMSS', 'GAS', 'Home Economics'];
const TRACK_DEPARTMENT_MAP = {
    'STEM': 'Science & Math',
    'ABM': 'Business & Management',
    'HUMSS': 'Humanities',
    'GAS': 'General Academics',
    'Home Economics': 'TVL Department'
};

function normalizeUserRoles() {
    const users = usersCache;
    let updated = false;

    const normalizedUsers = users.map(user => {
        if (user.role === 'User') {
            updated = true;
            return { ...user, role: 'Teacher' };
        }
        return user;
    });

    if (updated) {
        usersCache = normalizedUsers;
    }
}

function normalizeStudentData() {
    if (!studentsCache.length) {
        return;
    }

    studentsCache = studentsCache.map((student, index) => {
        const normalized = { ...student };
        normalized.trackStrand = normalized.trackStrand || TRACK_SEQUENCE[index % TRACK_SEQUENCE.length];
        if (normalized.trackStrand === 'TVL') {
            normalized.trackStrand = 'Home Economics';
        }

        if (!normalized.paymentHistory) {
            normalized.paymentHistory = createDefaultPaymentHistory();
        }
        if (!normalized.classAverage) {
            normalized.classAverage = getRandomAverageScore();
        }
        if (!normalized.attendanceRate) {
            normalized.attendanceRate = getRandomAttendanceRate();
        }
        if (!normalized.recordUpdatedAt) {
            normalized.recordUpdatedAt = new Date().toISOString();
        }

        const generatedExtras = generateStudentRecordExtras(normalized, index);
        Object.keys(STUDENT_FIELD_DEFAULTS).forEach(key => {
            if (normalized[key] === undefined || normalized[key] === null || normalized[key] === '') {
                normalized[key] = generatedExtras[key];
            }
        });

        applyAdvisorInfo(normalized);
        return normalized;
    });
}

function normalizeTeacherData() {
    const teachers = teachersCache;
    let updated = false;

    const normalized = teachers.map(teacher => {
        const tracks = teacher.tracks && teacher.tracks.length ? teacher.tracks : (TEACHER_TRACK_ASSIGNMENTS[teacher.id] || []);
        if (!teacher.tracks || teacher.tracks.length !== tracks.length) {
            teacher.tracks = tracks;
            updated = true;
        }
        return teacher;
    });

    if (updated) {
        localStorage.setItem('teachers', JSON.stringify(normalized));
    }
}

function applyAdvisorInfo(student) {
    const trackKey = student.trackStrand || TRACK_SEQUENCE[0];
    const adviserId = TRACK_ADVISERS[trackKey] || TRACK_ADVISERS['STEM'];
    const adviser = getTeacherById(adviserId);
    if (adviser) {
        student.advisorId = adviser.id;
        student.advisorName = adviser.name;
        student.advisorEmail = adviser.email;
    }
}

function getPayments() {
    return JSON.parse(localStorage.getItem('payments') || '[]');
}

function savePayments(payments) {
    localStorage.setItem('payments', JSON.stringify(payments));
}

function getCurrentUser() {
    return JSON.parse(localStorage.getItem('currentUser'));
}

function isAdminUser() {
    const currentUser = getCurrentUser();
    return currentUser && currentUser.role === 'Admin';
}

function canEditStudentRecords() {
    const currentUser = getCurrentUser();
    return currentUser && (currentUser.role === 'Admin' || currentUser.role === 'Teacher');
}

function applyRoleBasedAccess() {
    const currentUser = getCurrentUser();
    if (!currentUser) return;

    const role = (currentUser.role || 'Teacher').toLowerCase();
    const banner = document.getElementById('limited-access-banner');

    if (banner) {
        if (role === 'admin') {
            banner.style.display = 'none';
        } else {
            banner.style.display = 'flex';
            const message = banner.querySelector('.limited-access-text span');
            if (message) {
                message.textContent = role === 'teacher'
                    ? 'You are signed in as a teacher. Class records and student information are available.'
                    : `You are signed in as ${currentUser.role}.`;
            }
        }
    }

    document.querySelectorAll('[data-role-access]').forEach(element => {
        const accessAttr = (element.getAttribute('data-role-access') || 'all').toLowerCase();
        const allowedRoles = accessAttr.split(',').map(r => r.trim()).filter(Boolean);
        const isAllowed = accessAttr === 'all' || allowedRoles.includes(role);

        if (element.classList.contains('nav-tab')) {
            element.style.display = isAllowed ? '' : 'none';
        } else {
            if (isAllowed) {
                element.classList.remove('admin-disabled');
                element.disabled = false;
            } else {
                element.classList.add('admin-disabled');
                element.disabled = true;
            }
        }
    });

    const activeSection = document.querySelector('.content-section.active');
    const activeSectionKey = activeSection ? activeSection.id.replace('-section', '') : '';

    if (role === 'teacher') {
        if (!activeSection || activeSectionKey === 'students' || ADMIN_ONLY_SECTIONS.includes(activeSectionKey)) {
            showSection('class-records');
        }
    } else if (role !== 'admin' && ADMIN_ONLY_SECTIONS.includes(activeSectionKey)) {
        showSection('students');
    }
}

function setLandingVisibility(isVisible) {
    const landing = document.getElementById('landing-page');
    const authPage = document.getElementById('auth-page');
    const dashboard = document.getElementById('dashboard-page');

    if (landing) {
        landing.style.display = isVisible ? 'block' : 'none';
    }
    if (authPage) {
        authPage.style.display = isVisible ? 'flex' : 'none';
    }
    if (dashboard && isVisible) {
        dashboard.style.display = 'none';
    }
}

function updateFooterYear() {
    const footerYear = document.getElementById('year');
    if (footerYear) {
        footerYear.textContent = new Date().getFullYear();
    }
}

// Authentication Functions
function switchTab(tab) {
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');
    const tabs = document.querySelectorAll('.tab-btn');

    tabs.forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');

    if (tab === 'login') {
        loginForm.classList.add('active');
        signupForm.classList.remove('active');
    } else {
        loginForm.classList.remove('active');
        signupForm.classList.add('active');
    }
}

async function handleSignup() {
    const name = document.getElementById('signup-name').value;
    const email = document.getElementById('signup-email').value;
    const password = document.getElementById('signup-password').value;
    const confirmPassword = document.getElementById('signup-confirm-password').value;
    const role = document.getElementById('signup-role').value;

    if (!name || !email || !password || !confirmPassword) {
        alert('Please fill in all fields');
        return;
    }

    if (password !== confirmPassword) {
        alert('Passwords do not match');
        return;
    }

    if (password.length < 6) {
        alert('Password must be at least 6 characters');
        return;
    }

    try {
        await apiRequest(`${API_BASE_URL}?resource=users`, {
            method: 'POST',
            body: JSON.stringify({ name, email, password, role })
        });
        await fetchUsersFromApi();
        alert('Account created successfully! Please login.');
        switchTab('login');
        document.getElementById('login-email').value = email;
    } catch (error) {
        alert(error.message || 'Unable to create account right now.');
    }
}

async function handleLogin() {
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
        const resp = await apiRequest(`${API_BASE_URL}?resource=login`, {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });
        const user = resp.user;
        localStorage.setItem('currentUser', JSON.stringify(user));
        await fetchUsersFromApi();
        showDashboard();
    } catch (error) {
        alert(error.message || 'Invalid email or password');
    }
}

function handleLogout() {
    localStorage.removeItem('currentUser');
    setLandingVisibility(true);
    const dashboard = document.getElementById('dashboard-page');
    if (dashboard) {
        dashboard.style.display = 'none';
    }
    document.body.classList.remove('role-admin', 'role-teacher');
    currentStudentTrack = 'all';
    currentTeacherTrack = 'all';
    const studentButtons = document.querySelectorAll('#student-track-controls .track-btn');
    studentButtons.forEach(btn => btn.classList.remove('active'));
    const studentAll = document.querySelector('#student-track-controls .track-btn[data-track="all"]');
    if (studentAll) studentAll.classList.add('active');
    const teacherButtons = document.querySelectorAll('#teacher-track-controls .track-btn');
    teacherButtons.forEach(btn => btn.classList.remove('active'));
    const teacherAll = document.querySelector('#teacher-track-controls .track-btn[data-track="all"]');
    if (teacherAll) teacherAll.classList.add('active');
    window.location.hash = '#home';
}

function openLoginModal() {
    const modal = document.getElementById('login-modal');
    if (!modal) return;
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    const emailInput = document.getElementById('login-email');
    if (emailInput) {
        emailInput.focus();
    }
}

function closeLoginModal() {
    const modal = document.getElementById('login-modal');
    if (!modal) return;
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
}

function showDashboard() {
    const currentUser = getCurrentUser();
    if (!currentUser) {
        return;
    }

    // Ensure we have latest users from API (for admin panel / role displays)
    fetchUsersFromApi().catch(err => console.error('Failed to refresh users', err));

    document.body.classList.remove('role-admin', 'role-teacher');
    document.body.classList.add(currentUser.role === 'Admin' ? 'role-admin' : 'role-teacher');

    setLandingVisibility(false);
    const dashboard = document.getElementById('dashboard-page');
    if (dashboard) {
        dashboard.style.display = 'block';
    }
    closeLoginModal();

    updateProfileUI(currentUser);

    applyRoleBasedAccess();
    loadDashboard();
}

// Navigation Functions
function showSection(section, evt = null) {
    const isAdmin = isAdminUser();
    if (!isAdmin && ADMIN_ONLY_SECTIONS.includes(section)) {
        alert('This section is restricted to administrators.');
        return;
    }

    document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));

    const sectionElement = document.getElementById(`${section}-section`);
    if (sectionElement) {
        sectionElement.classList.add('active');
    }
    const trigger = evt && evt.currentTarget ? evt.currentTarget : document.querySelector(`.nav-tab[data-section="${section}"]`);
    if (trigger) {
        trigger.classList.add('active');
    }

    if (section === 'students') {
        loadStudents();
    } else if (section === 'class-records') {
        loadClassRecords();
    } else if (section === 'teachers') {
        loadTeachers();
    } else if (section === 'staff') {
        loadStaff();
    } else if (section === 'payments') {
        loadPayments();
    } else if (section === 'admin') {
        loadUsers();
    }
}

// Navigation Drawer Functions (fixed navigation - stubs maintained for compatibility)
function toggleNavDrawer() {
    // Navigation is fixed; no toggle needed
}

function closeNavDrawer() {
    // Navigation is fixed; no close action needed
}

function handleNavClick() {
    // No drawer state changes required
}

function handleDrawerClose() {
    // Navigation remains fixed
}

function initNavigation() {
    // Reserved for future responsive behavior
}

document.addEventListener('DOMContentLoaded', initNavigation);

// Student Functions
function buildStudentRow(student, canManageStudents) {
    const actionsMarkup = canManageStudents ? `
        <div class="action-buttons" onclick="event.stopPropagation();">
            <button class="btn-icon btn-edit" onclick="editStudent('${student.id}')">
                <i class="fas fa-edit"></i>
            </button>
            ${isAdminUser() ? `
                <button class="btn-icon btn-delete" onclick="deleteStudent('${student.id}')">
                    <i class="fas fa-trash"></i>
                </button>
            ` : ''}
        </div>
    ` : `<span class="access-note">View only</span>`;

    const trackLabel = student.trackStrand || 'Track not set';
    const adviserLabel = student.advisorName ? `<span class="adviser-note">Adviser: ${student.advisorName}</span>` : '';

    return `
        <tr class="student-row" onclick="viewStudentDetails('${student.id}')" style="cursor: pointer;">
            <td>
                <div class="student-name-cell">
                    <strong>${student.name}</strong>
                    <div class="track-pill small">${trackLabel}</div>
                    ${adviserLabel}
                </div>
            </td>
            <td>${student.studentId}</td>
            <td>${student.email}</td>
            <td><span class="badge badge-purple">${student.grade}</span></td>
            <td>${student.guardianName}<br><small>${student.guardianPhone}</small></td>
            <td>${formatDate(student.enrollmentDate)}</td>
            <td><span class="badge ${student.status === 'active' ? 'badge-green' : 'badge-gray'}">${student.status}</span></td>
            <td>
                ${actionsMarkup}
            </td>
        </tr>
    `;
}

async function loadStudents() {
    try {
        await fetchStudentsFromApi();
    } catch (error) {
        console.error('Failed to load students from API', error);
        addNotification('Student load failed', 'Could not reach the server. Showing any locally cached students.', 'warning');
        studentsCache = JSON.parse(localStorage.getItem('students') || '[]');
    }
    normalizeStudentData();
    updateStudentStats();
    filterStudents();
}

function updateStudentStats() {
    const active = studentsCache.filter(s => s.status === 'active').length;
    const inactive = studentsCache.filter(s => s.status === 'inactive').length;

    document.getElementById('total-students').textContent = studentsCache.length;
    document.getElementById('active-students').textContent = active;
    document.getElementById('inactive-students').textContent = inactive;
}

function setStudentFormFields(data = {}) {
    const setValue = (id, value) => {
        const element = document.getElementById(id);
        if (element) {
            element.value = value !== undefined && value !== null ? value : '';
        }
    };

    setValue('student-dob', data.dateOfBirth);
    setValue('student-gender', data.gender);
    setValue('student-phone', data.phone);
    setValue('student-address', data.address);
    setValue('student-track', data.trackStrand);
    setValue('student-subjects', data.subjectsEnrolled);
    setValue('student-emergency-name', data.emergencyContactName);
    setValue('student-emergency-phone', data.emergencyContactPhone);
    setValue('student-nationality', data.nationality);
    setValue('student-gpa', data.gpa);
    setValue('student-attendance-notes', data.attendanceNotes);
    setValue('student-disciplinary', data.disciplinaryRecord);
    setValue('student-health', data.healthInfo);
    setValue('student-scholarships', data.scholarships);
    setValue('student-extracurricular', data.extracurricularActivities);
    setValue('student-fees-status', data.feesPaidStatus);
}

function openStudentModal(id = null) {
    const modal = document.getElementById('student-modal');
    const form = document.getElementById('student-form');
    const title = document.getElementById('student-modal-title');

    form.reset();
    document.getElementById('student-id').value = '';
    setStudentFormFields(STUDENT_FIELD_DEFAULTS);
    populateAdvisorOptions();

    if (id) {
        const student = studentsCache.find(s => s.id === id);
        if (student) {
            title.textContent = 'Edit Student';
            document.getElementById('student-id').value = student.id;
            document.getElementById('student-name').value = student.name;
            document.getElementById('student-email').value = student.email;
            document.getElementById('student-grade').value = student.grade;
            document.getElementById('student-guardian-name').value = student.guardianName;
            document.getElementById('student-guardian-phone').value = student.guardianPhone;
            document.getElementById('student-enrollment-date').value = student.enrollmentDate;
            document.getElementById('student-status').value = student.status;
            setStudentFormFields(student);
            const advisorSelect = document.getElementById('student-advisor');
            if (advisorSelect) {
                advisorSelect.value = student.advisorId || '';
            }
        }
    } else {
        title.textContent = 'Add Student';
    }

    modal.classList.add('active');
}

function closeStudentModal() {
    document.getElementById('student-modal').classList.remove('active');
}

async function saveStudent(event) {
    event.preventDefault();

    const id = document.getElementById('student-id').value;
    const name = document.getElementById('student-name').value;
    const email = document.getElementById('student-email').value;
    const dateOfBirth = document.getElementById('student-dob').value;
    const gender = document.getElementById('student-gender').value;
    const phone = document.getElementById('student-phone').value;
    const address = document.getElementById('student-address').value;
    const grade = document.getElementById('student-grade').value;
    const trackStrand = document.getElementById('student-track').value;
    const subjectsEnrolled = document.getElementById('student-subjects').value;
    const guardianName = document.getElementById('student-guardian-name').value;
    const guardianPhone = document.getElementById('student-guardian-phone').value;
    const emergencyContactName = document.getElementById('student-emergency-name').value;
    const emergencyContactPhone = document.getElementById('student-emergency-phone').value;
    const nationality = document.getElementById('student-nationality').value;
    const enrollmentDate = document.getElementById('student-enrollment-date').value;
    const status = document.getElementById('student-status').value;
    const gpaInput = document.getElementById('student-gpa').value;
    const gpa = gpaInput ? parseFloat(gpaInput) : '';
    const attendanceNotes = document.getElementById('student-attendance-notes').value;
    const disciplinaryRecord = document.getElementById('student-disciplinary').value;
    const healthInfo = document.getElementById('student-health').value;
    const scholarships = document.getElementById('student-scholarships').value;
    const extracurricularActivities = document.getElementById('student-extracurricular').value;
    const feesPaidStatus = document.getElementById('student-fees-status').value;
    const advisorId = document.getElementById('student-advisor') ? document.getElementById('student-advisor').value : '';
    const advisor = advisorId ? getTeacherById(advisorId) : null;

    const existingStudent = id ? studentsCache.find(s => s.id === id) : null;
    const counter = parseInt(localStorage.getItem('studentCounter') || '0') + 1;
    const generatedStudentId = `STU-${new Date().getFullYear()}-${String(counter).padStart(3, '0')}`;

    const studentPayload = {
        id: id || undefined,
        studentId: existingStudent?.studentId || generatedStudentId,
        name,
        email,
        dateOfBirth,
        gender,
        phone,
        address,
        grade,
        trackStrand,
        subjectsEnrolled,
        guardianName,
        guardianPhone,
        emergencyContactName,
        emergencyContactPhone,
        nationality,
        enrollmentDate,
        status,
        gpa,
        attendanceNotes,
        disciplinaryRecord,
        healthInfo,
        scholarships,
        extracurricularActivities,
        feesPaidStatus,
        paymentHistory: existingStudent?.paymentHistory || createDefaultPaymentHistory(),
        classAverage: existingStudent?.classAverage || getRandomAverageScore(),
        attendanceRate: existingStudent?.attendanceRate || getRandomAttendanceRate(),
        recordUpdatedAt: new Date().toISOString(),
        advisorId: advisor?.id || existingStudent?.advisorId || null,
        advisorName: advisor?.name || existingStudent?.advisorName || null,
        advisorEmail: advisor?.email || existingStudent?.advisorEmail || null
    };

    if (!advisor) {
        applyAdvisorInfo(studentPayload);
    }

    try {
        await saveStudentToApi(studentPayload);
        if (!id) {
            localStorage.setItem('studentCounter', counter.toString());
        }
        addNotification(
            id ? 'Student Updated' : 'New Student Added',
            id ? `${name}'s information has been updated` : `${name} has been enrolled successfully`,
            'success'
        );
    } catch (error) {
        console.error('Failed to save student', error);
        alert(error.message || 'Unable to save student right now.');
        return;
    }

    await loadStudents();
    closeStudentModal();
    loadClassRecords();
}

function editStudent(id) {
    openStudentModal(id);
}

async function deleteStudent(id) {
    if (!confirm('Are you sure you want to delete this student?')) {
        return;
    }

    const student = studentsCache.find(s => s.id === id);

    try {
        await deleteStudentFromApi(id);
        addNotification('Student Deleted', `${student ? student.name : 'Student'} has been removed from the system`, 'warning');
    } catch (error) {
        console.error('Failed to delete student', error);
        alert(error.message || 'Unable to delete student right now.');
        return;
    }

    await loadStudents();
}

function filterStudents() {
    const search = document.getElementById('student-search').value.toLowerCase();
    const gradeFilter = document.getElementById('grade-filter').value;
    const statusFilter = document.getElementById('status-filter-students').value;
    const canManageStudents = isAdminUser();

    const filtered = studentsCache.filter(student => {
        const matchesSearch = !search || 
            student.name.toLowerCase().includes(search) ||
            student.studentId.toLowerCase().includes(search) ||
            student.email.toLowerCase().includes(search);
        
        const matchesGrade = gradeFilter === 'all' || student.grade === gradeFilter;
        const matchesStatus = statusFilter === 'all' || student.status === statusFilter;
        const matchesTrack = currentStudentTrack === 'all' || (student.trackStrand || '').toLowerCase() === currentStudentTrack.toLowerCase();

        return matchesSearch && matchesGrade && matchesStatus && matchesTrack;
    });

    const tbody = document.getElementById('students-tbody');
    tbody.innerHTML = filtered.map(student => buildStudentRow(student, canManageStudents)).join('');
}

// Class Record Functions
function getClassRecordData() {
    return studentsCache.map(student => ({
        id: student.id,
        studentId: student.studentId,
        name: student.name,
        grade: student.grade,
        trackStrand: student.trackStrand || 'Not set',
        advisorName: student.advisorName || '',
        classAverage: Math.round(student.classAverage || getRandomAverageScore()),
        attendanceRate: Math.round(student.attendanceRate || getRandomAttendanceRate()),
        recordUpdatedAt: student.recordUpdatedAt || student.enrollmentDate,
        status: student.status
    }));
}

function buildClassRecordRow(record, canEdit) {
    return `
        <tr>
            <td>
                <div class="record-student">
                    <strong>${record.name}</strong>
                    <small>${record.studentId}</small>
                    <small>${record.trackStrand} · ${record.advisorName ? `Adviser: ${record.advisorName}` : 'Adviser pending'}</small>
                </div>
            </td>
            <td>${record.grade}</td>
            <td>${record.trackStrand}</td>
            <td>${record.classAverage}%</td>
            <td>${record.attendanceRate}%</td>
            <td>${formatDate(record.recordUpdatedAt)}</td>
            <td><span class="badge ${record.status === 'active' ? 'badge-green' : 'badge-gray'}">${record.status}</span></td>
            <td>
                <div class="record-actions">
                    <button class="btn-link" onclick="viewStudentDetails('${record.id}')">View Student</button>
                    ${canEdit ? `<button class="btn-link" onclick="editStudent('${record.id}')">Edit Record</button>` : ''}
                </div>
            </td>
        </tr>
    `;
}

function renderClassRecordRows(records) {
    const tbody = document.getElementById('class-records-tbody');
    if (!tbody) return;
    const canEdit = canEditStudentRecords();

    if (records.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; color: #6b7280;">No class records found.</td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = records.map(record => buildClassRecordRow(record, canEdit)).join('');
}

function loadClassRecords() {
    const records = getClassRecordData();
    renderClassRecordRows(records);
}

function filterClassRecords() {
    const search = document.getElementById('class-record-search').value.toLowerCase();
    const gradeFilter = document.getElementById('class-grade-filter').value;
    const statusFilter = document.getElementById('class-status-filter').value;

    const records = getClassRecordData();

    const filtered = records.filter(record => {
        const matchesSearch = !search ||
            record.name.toLowerCase().includes(search) ||
            record.studentId.toLowerCase().includes(search);

        const matchesGrade = gradeFilter === 'all' || record.grade === gradeFilter;
        const matchesStatus = statusFilter === 'all' || record.status === statusFilter;
        const matchesTrack = currentClassTrack === 'all' || (record.trackStrand || '').toLowerCase() === currentClassTrack.toLowerCase();

        return matchesSearch && matchesGrade && matchesStatus && matchesTrack;
    });

    renderClassRecordRows(filtered);
}

// Student Details Functions
function viewStudentDetails(id) {
    const student = studentsCache.find(s => s.id === id);
    
    if (!student) {
        alert('Student not found');
        return;
    }

    const modal = document.getElementById('student-details-modal');
    const content = document.getElementById('student-details-content');
    
    // Calculate academic year from enrollment date
    const enrollmentYear = new Date(student.enrollmentDate).getFullYear();
    const academicYear = `${enrollmentYear}/${enrollmentYear + 1}`;
    
    // Generate initials for avatar
    const initials = student.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);

    const adviser = student.advisorId ? getTeacherById(student.advisorId) : null;
    const trackLabel = student.trackStrand || 'Not set';
    const gradeLevel = student.grade || '11th Grade';
    const classCode = `${gradeLevel.replace('th Grade', '')}-${trackLabel.split(' ')[0].substring(0, 3).toUpperCase()}`;
    const attendanceRate = Math.round(student.attendanceRate || getRandomAttendanceRate());
    const classAverage = Math.round(student.classAverage || getRandomAverageScore());
    const absenceDays = Math.max(0, Math.round((100 - attendanceRate) / 5));

    const paymentHistory = (student.paymentHistory || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date));
    const paymentRows = paymentHistory.map(payment => `
        <tr>
            <td>${formatDate(payment.date)}</td>
            <td>${payment.description}</td>
            <td>${formatCurrency(payment.amount)}</td>
            <td><span class="payment-status ${payment.status ? payment.status.toLowerCase() : ''}">${payment.status || 'Pending'}</span></td>
            <td>${payment.reference || '-'}</td>
        </tr>
    `).join('');
    
    content.innerHTML = `
        <div class="student-details-layout">
            <div class="student-details-left">
                <div class="details-form-section">
                    <div class="form-row">
                        <div class="form-field">
                            <label>Student Name</label>
                            <div class="form-value">${student.name}</div>
                        </div>
                        <div class="form-field">
                            <label>Student Code</label>
                            <div class="form-value">${student.studentId}</div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field">
                            <label>Date Of Birth</label>
                            <div class="form-value">${formatDate(student.dateOfBirth)}</div>
                        </div>
                        <div class="form-field">
                            <label>Gender</label>
                            <div class="form-value">${student.gender || 'Not Specified'}</div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field">
                            <label>Academic Year</label>
                            <div class="form-value">${academicYear}</div>
                        </div>
                        <div class="form-field">
                            <label>Educational Level</label>
                            <div class="form-value">
                                <span class="badge badge-purple">${student.grade}</span>
                            </div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field">
                            <label>Track / Strand</label>
                            <div class="form-value">${trackLabel}</div>
                        </div>
                        <div class="form-field">
                            <label>Class Adviser</label>
                            <div class="form-value">${adviser ? adviser.name : 'Not assigned'}</div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field">
                            <label>Classroom</label>
                            <div class="form-value">${classCode}</div>
                        </div>
                        <div class="form-field">
                            <label>Nationality</label>
                            <div class="form-value">${student.nationality || 'Filipino'}</div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field">
                            <label>Second Nationality</label>
                            <div class="form-value">-</div>
                        </div>
                        <div class="form-field">
                            <label>Religion</label>
                            <div class="form-value">Not Specified</div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field full-width">
                            <label>Language most commonly spoken at home</label>
                            <div class="form-value">Filipino</div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field">
                            <label>Previous nursery/school attended</label>
                            <div class="form-value">-</div>
                        </div>
                        <div class="form-field">
                            <label>Language of instruction</label>
                            <div class="form-value">English</div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field">
                            <label>Language Exemption</label>
                            <div class="form-value">No</div>
                        </div>
                        <div class="form-field">
                            <label>Second language</label>
                            <div class="form-value">-</div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="student-details-right">
                <div class="student-photo-section">
                    <div class="student-photo">
                        <div class="photo-placeholder">
                            <span class="photo-initials">${initials}</span>
                        </div>
                    </div>
                    <div class="enrollment-status-bar ${student.status === 'active' ? '' : 'inactive'}">
                        <span class="status-text">${student.status === 'active' ? 'Enrolled' : 'Inactive'}</span>
                    </div>
                    <div class="student-metrics">
                        <div class="metric-item">
                            <span class="metric-label">AVERAGE SCORE</span>
                            <span class="metric-value">${classAverage}%</span>
                        </div>
                        <div class="metric-item">
                            <span class="metric-label">ATTENDANCE</span>
                            <span class="metric-value positive">${attendanceRate}%</span>
                        </div>
                        <div class="metric-item">
                            <span class="metric-label">ABSENCE(S) DAYS</span>
                            <span class="metric-value">${absenceDays}</span>
                        </div>
                    </div>
                    <div class="student-action-links">
                        <a href="#" class="action-link" onclick="event.preventDefault();">
                            <i class="fas fa-user"></i>
                            <span>Applicant</span>
                        </a>
                        <a href="#" class="action-link" onclick="event.preventDefault();">
                            <i class="fas fa-id-card"></i>
                            <span>Student ID Card</span>
                        </a>
                        <a href="#" class="action-link" onclick="event.preventDefault();">
                            <i class="fas fa-sign-in-alt"></i>
                            <span>Login as Student</span>
                        </a>
                    </div>
                </div>
            </div>
        </div>

        <div class="payment-history-section">
            <h4 class="footer-title">
                <i class="fas fa-receipt"></i>
                Payment History
            </h4>
            ${paymentHistory.length ? `
            <div class="payment-table-container">
                <table class="payment-table">
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Description</th>
                            <th>Amount</th>
                            <th>Status</th>
                            <th>Reference</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${paymentRows}
                    </tbody>
                </table>
            </div>
            ` : `
            <div class="payment-empty">
                No payment records found for this student.
            </div>
            `}
        </div>
        
            <div class="student-details-footer">
                <div class="footer-section">
                    <h4 class="footer-title">
                        <i class="fas fa-envelope"></i>
                        Contact Information
                    </h4>
                    <div class="contact-info">
                        <div class="contact-item">
                            <label>Email Address</label>
                            <div>${student.email}</div>
                        </div>
                    </div>
                </div>
                
                <div class="footer-section">
                    <h4 class="footer-title">
                        <i class="fas fa-users"></i>
                        Guardian Information
                    </h4>
                    <div class="contact-info">
                        <div class="contact-item">
                            <label>Guardian Name</label>
                            <div>${student.guardianName}</div>
                        </div>
                        <div class="contact-item">
                            <label>Guardian Phone</label>
                            <div>${student.guardianPhone}</div>
                        </div>
                    </div>
                </div>

                <div class="footer-section">
                    <h4 class="footer-title">
                        <i class="fas fa-user-tie"></i>
                        Adviser Information
                    </h4>
                    <div class="contact-info">
                        <div class="contact-item">
                            <label>Name</label>
                            <div>${adviser ? adviser.name : 'Not assigned'}</div>
                        </div>
                        <div class="contact-item">
                            <label>Email</label>
                            <div>${adviser ? adviser.email : '—'}</div>
                        </div>
                        <div class="contact-item">
                            <label>Assigned Tracks</label>
                            <div>${adviser && adviser.tracks ? adviser.tracks.join(', ') : trackLabel}</div>
                        </div>
                    </div>
                </div>
            </div>
        
        <div class="student-details-actions">
            <button class="btn-secondary" onclick="closeStudentDetailsModal()">
                <i class="fas fa-times"></i> Close
            </button>
            <button class="btn-primary" onclick="editStudentFromDetails('${student.id}')">
                <i class="fas fa-edit"></i> Edit Student
            </button>
        </div>
    `;
    
    modal.classList.add('active');
}

function editStudentFromDetails(id) {
    closeStudentDetailsModal();
    editStudent(id);
}

function closeStudentDetailsModal() {
    document.getElementById('student-details-modal').classList.remove('active');
}

// Teacher Functions
function renderTeacherRows(teachers) {
    return teachers.map(teacher => `
        <tr class="teacher-row" onclick="viewTeacherDetails('${teacher.id}')" style="cursor: pointer;">
            <td>${teacher.name}</td>
            <td>${teacher.employeeId}</td>
            <td>${teacher.email}</td>
            <td>
                <span class="badge badge-gray">${teacher.subject}</span>
                <div class="track-pill-group">
                    ${(teacher.tracks || []).map(track => `<span class="track-pill">${track}</span>`).join('')}
                </div>
            </td>
            <td>${teacher.department}</td>
            <td>${formatDate(teacher.hireDate)}</td>
            <td><span class="badge ${teacher.status === 'active' ? 'badge-green' : 'badge-yellow'}">${teacher.status}</span></td>
            <td>
                <div class="action-buttons" onclick="event.stopPropagation();">
                    <button class="btn-icon btn-edit" onclick="editTeacher('${teacher.id}')">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-icon btn-delete" onclick="deleteTeacher('${teacher.id}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function loadTeachers() {
    fetchTeachersFromApi()
        .then(() => {
            filterTeachers();
            updateTeacherStats();
        })
        .catch(error => {
            console.error('Failed to load teachers from API', error);
            addNotification('Teacher load failed', 'Could not reach the server. Showing any locally cached teachers.', 'warning');
            teachersCache = JSON.parse(localStorage.getItem('teachers') || '[]');
            filterTeachers();
            updateTeacherStats();
        });
}

function updateTeacherStats() {
    const active = teachersCache.filter(t => t.status === 'active').length;

    document.getElementById('total-teachers').textContent = teachersCache.length;
    document.getElementById('active-teachers').textContent = active;
}

function openTeacherModal(id = null) {
    const modal = document.getElementById('teacher-modal');
    const form = document.getElementById('teacher-form');
    const title = document.getElementById('teacher-modal-title');

    form.reset();
    document.getElementById('teacher-id').value = '';

    if (id) {
        const teachers = JSON.parse(localStorage.getItem('teachers') || '[]');
        const teacher = teachers.find(t => t.id === id);
        if (teacher) {
            title.textContent = 'Edit Teacher';
            document.getElementById('teacher-id').value = teacher.id;
            document.getElementById('teacher-name').value = teacher.name;
            document.getElementById('teacher-email').value = teacher.email;
            document.getElementById('teacher-subject').value = teacher.subject;
            document.getElementById('teacher-department').value = teacher.department;
            document.getElementById('teacher-hire-date').value = teacher.hireDate;
            document.getElementById('teacher-status').value = teacher.status;
            document.getElementById('teacher-tracks').value = (teacher.tracks || []).join(',');
        }
    } else {
        title.textContent = 'Add Teacher';
        document.getElementById('teacher-tracks').value = '';
    }

    modal.classList.add('active');
}

function closeTeacherModal() {
    document.getElementById('teacher-modal').classList.remove('active');
}

async function saveTeacher(event) {
    event.preventDefault();

    const id = document.getElementById('teacher-id').value;
    const name = document.getElementById('teacher-name').value;
    const email = document.getElementById('teacher-email').value;
    const subject = document.getElementById('teacher-subject').value;
    const department = document.getElementById('teacher-department').value;
    const hireDate = document.getElementById('teacher-hire-date').value;
    const status = document.getElementById('teacher-status').value;
    const tracksInput = document.getElementById('teacher-tracks').value;
    const selectedTracks = tracksInput ? tracksInput.split(',').map(track => track.trim()).filter(Boolean) : [];
    const normalizedDepartment = selectedTracks.length ? TRACK_DEPARTMENT_MAP[selectedTracks[0]] || department : department;

    const payload = {
        id: id || undefined,
        employeeId: id ? (teachersCache.find(t => t.id === id)?.employeeId) : undefined,
        name,
        email,
        subject,
        department: normalizedDepartment,
        hireDate,
        status,
        tracks: selectedTracks
    };

    try {
        const url = id ? `${API_BASE_URL}?resource=teachers&id=${encodeURIComponent(id)}` : `${API_BASE_URL}?resource=teachers`;
        const method = id ? 'PUT' : 'POST';
        await apiRequest(url, {
            method,
            body: JSON.stringify(payload)
        });
        addNotification(id ? 'Teacher Updated' : 'New Teacher Added', id ? `${name}'s information has been updated` : `${name} has been added to the faculty`, 'success');
    } catch (error) {
        console.error('Failed to save teacher', error);
        alert(error.message || 'Unable to save teacher right now.');
        return;
    }

    await loadTeachers();
    closeTeacherModal();
    loadStudents();
}

function editTeacher(id) {
    openTeacherModal(id);
}

function deleteTeacher(id) {
    if (confirm('Are you sure you want to delete this teacher?')) {
        const teacher = teachersCache.find(t => t.id === id);
        apiRequest(`${API_BASE_URL}?resource=teachers&id=${encodeURIComponent(id)}`, { method: 'DELETE' })
            .then(() => {
                if (teacher) {
                    addNotification('Teacher Deleted', `${teacher.name} has been removed from the system`, 'warning');
                }
                loadTeachers();
                loadStudents();
            })
            .catch(error => {
                console.error('Failed to delete teacher', error);
                alert(error.message || 'Unable to delete teacher right now.');
            });
    }
}

function filterTeachers() {
    const search = document.getElementById('teacher-search').value.toLowerCase();
    const departmentFilter = document.getElementById('department-filter').value;
    const statusFilter = document.getElementById('status-filter-teachers').value;

    const filtered = teachersCache.filter(teacher => {
        const matchesSearch = !search || 
            teacher.name.toLowerCase().includes(search) ||
            (teacher.employeeId || '').toLowerCase().includes(search) ||
            (teacher.subject || '').toLowerCase().includes(search);
        
        const matchesDepartment = departmentFilter === 'all' || teacher.department === departmentFilter;
        const matchesStatus = statusFilter === 'all' || teacher.status === statusFilter;
        const matchesTrack = currentTeacherTrack === 'all' || (teacher.tracks || []).some(track => track.toLowerCase() === currentTeacherTrack.toLowerCase());

        return matchesSearch && matchesDepartment && matchesStatus && matchesTrack;
    });

    const tbody = document.getElementById('teachers-tbody');
    tbody.innerHTML = renderTeacherRows(filtered);
}

// Teacher Details Functions
function viewTeacherDetails(id) {
    const teacher = teachersCache.find(t => t.id === id);
    
    if (!teacher) {
        alert('Teacher not found');
        return;
    }

    const modal = document.getElementById('teacher-details-modal');
    const content = document.getElementById('teacher-details-content');
    
    // Calculate years of service
    const hireDate = new Date(teacher.hireDate);
    const today = new Date();
    const yearsOfService = Math.floor((today - hireDate) / (1000 * 60 * 60 * 24 * 365));
    
    // Generate initials for avatar
    const initials = teacher.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
    const assignedClasses = getTeacherAssignedClasses(teacher.id);
    const studentsTaught = assignedClasses.reduce((sum, cls) => sum + cls.studentCount, 0);
    const classCount = assignedClasses.length;
    const classesMarkup = assignedClasses.length ? `
        <ul>
            ${assignedClasses.map(cls => `
                <li>
                    <strong>${cls.track}</strong>
                    <span>${cls.gradeLevels.join(', ') || 'Grades TBD'}</span>
                    <span>${cls.studentCount} students</span>
                </li>
            `).join('')}
        </ul>
    ` : `<p class="empty-state">No classes assigned yet.</p>`;
    
    content.innerHTML = `
        <div class="teacher-details-layout">
            <div class="teacher-details-left">
                <div class="details-form-section">
                    <div class="form-row">
                        <div class="form-field">
                            <label>Teacher Name</label>
                            <div class="form-value">${teacher.name}</div>
                        </div>
                        <div class="form-field">
                            <label>Employee ID</label>
                            <div class="form-value">${teacher.employeeId}</div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field">
                            <label>Email Address</label>
                            <div class="form-value">${teacher.email}</div>
                        </div>
                        <div class="form-field">
                            <label>Subject</label>
                            <div class="form-value">
                                <span class="badge badge-gray">${teacher.subject}</span>
                            </div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field">
                            <label>Department</label>
                            <div class="form-value">${teacher.department}</div>
                        </div>
                        <div class="form-field">
                            <label>Hire Date</label>
                            <div class="form-value">${formatDate(teacher.hireDate)}</div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field">
                            <label>Years of Service</label>
                            <div class="form-value">${yearsOfService} ${yearsOfService === 1 ? 'year' : 'years'}</div>
                        </div>
                        <div class="form-field">
                            <label>Status</label>
                            <div class="form-value">
                                <span class="badge ${teacher.status === 'active' ? 'badge-green' : 'badge-yellow'}">${teacher.status}</span>
                            </div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field full-width">
                            <label>Academic Qualifications</label>
                            <div class="form-value">Bachelor's Degree in ${teacher.subject}</div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field">
                            <label>Specialization</label>
                            <div class="form-value">${teacher.subject} Education</div>
                        </div>
                        <div class="form-field">
                            <label>Teaching Experience</label>
                            <div class="form-value">${yearsOfService} ${yearsOfService === 1 ? 'year' : 'years'}</div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field full-width">
                            <label>Assigned Tracks</label>
                            <div class="form-value">
                                <div class="track-pill-group">
                                    ${(teacher.tracks || []).map(track => `<span class="track-pill">${track}</span>`).join('')}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="teacher-details-right">
                <div class="faculty-photo-section">
                    <div class="faculty-photo">
                        <div class="photo-placeholder">
                            <span class="photo-initials">${initials}</span>
                        </div>
                    </div>
                    <div class="faculty-status-bar ${teacher.status === 'active' ? '' : 'inactive'}">
                        <span class="status-text">${teacher.status === 'active' ? 'Active Faculty' : 'On Leave'}</span>
                    </div>
                    <div class="faculty-metrics">
                        <div class="metric-item">
                            <span class="metric-label">STUDENTS TAUGHT</span>
                            <span class="metric-value">${studentsTaught}</span>
                        </div>
                        <div class="metric-item">
                            <span class="metric-label">CLASSES</span>
                            <span class="metric-value positive">${classCount}</span>
                        </div>
                        <div class="metric-item">
                            <span class="metric-label">YEARS OF SERVICE</span>
                            <span class="metric-value">${yearsOfService}</span>
                        </div>
                    </div>
                    <div class="faculty-action-links">
                        <a href="#" class="action-link" onclick="event.preventDefault(); toggleTeacherClasses('${teacher.id}')">
                            <i class="fas fa-chalkboard-teacher"></i>
                            <span>View Classes</span>
                        </a>
                        <a href="#" class="action-link" onclick="event.preventDefault();">
                            <i class="fas fa-id-card"></i>
                            <span>Faculty ID Card</span>
                        </a>
                        <a href="#" class="action-link" onclick="event.preventDefault();">
                            <i class="fas fa-calendar-alt"></i>
                            <span>Schedule</span>
                        </a>
                    </div>
                    <div class="teacher-classes-section" id="teacher-classes-${teacher.id}">
                        <h4>Assigned Classes</h4>
                        ${classesMarkup}
                    </div>
                </div>
            </div>
        </div>
        
        <div class="teacher-details-footer">
            <div class="footer-section">
                <h4 class="footer-title">
                    <i class="fas fa-envelope"></i>
                    Contact Information
                </h4>
                <div class="contact-info">
                    <div class="contact-item">
                        <label>Email Address</label>
                        <div>${teacher.email}</div>
                    </div>
                </div>
            </div>
            
            <div class="footer-section">
                <h4 class="footer-title">
                    <i class="fas fa-briefcase"></i>
                    Employment Details
                </h4>
                <div class="contact-info">
                    <div class="contact-item">
                        <label>Hire Date</label>
                        <div>${formatDate(teacher.hireDate)}</div>
                    </div>
                    <div class="contact-item">
                        <label>Department</label>
                        <div>${teacher.department}</div>
                    </div>
                </div>
            </div>
        </div>
        
        <div class="teacher-details-actions">
            <button class="btn-secondary" onclick="closeTeacherDetailsModal()">
                <i class="fas fa-times"></i> Close
            </button>
            <button class="btn-primary" onclick="editTeacherFromDetails('${teacher.id}')">
                <i class="fas fa-edit"></i> Edit Teacher
            </button>
        </div>
    `;
    
    modal.classList.add('active');
}

function editTeacherFromDetails(id) {
    closeTeacherDetailsModal();
    editTeacher(id);
}

function closeTeacherDetailsModal() {
    document.getElementById('teacher-details-modal').classList.remove('active');
}

function getTeacherAssignedClasses(teacherId) {
    const grouped = {};

    studentsCache.forEach(student => {
        const advisorMatch = student.advisorId === teacherId || student.assignedTeacherId === teacherId;
        if (advisorMatch) {
            const track = student.trackStrand || 'General';
            if (!grouped[track]) {
                grouped[track] = { track, students: [] };
            }
            grouped[track].students.push(student);
        }
    });

    return Object.values(grouped).map(group => ({
        track: group.track,
        studentCount: group.students.length,
        gradeLevels: [...new Set(group.students.map(s => s.grade || ''))].filter(Boolean)
    }));
}

function toggleTeacherClasses(teacherId) {
    const panel = document.getElementById(`teacher-classes-${teacherId}`);
    if (panel) {
        const isOpen = panel.classList.toggle('open');
        if (isOpen) {
            panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }
}

// Staff Functions
function loadStaff() {
    const staff = JSON.parse(localStorage.getItem('staff') || '[]');
    const tbody = document.getElementById('staff-tbody');
    
    tbody.innerHTML = staff.map(staffMember => `
        <tr class="staff-row" onclick="viewStaffDetails('${staffMember.id}')" style="cursor: pointer;">
            <td>${staffMember.name}</td>
            <td>${staffMember.employeeId}</td>
            <td>${staffMember.email}</td>
            <td><span class="badge badge-gray">${staffMember.position}</span></td>
            <td>${staffMember.department}</td>
            <td>${formatDate(staffMember.hireDate)}</td>
            <td><span class="badge ${staffMember.status === 'active' ? 'badge-green' : 'badge-yellow'}">${staffMember.status}</span></td>
            <td>
                <div class="action-buttons" onclick="event.stopPropagation();">
                    <button class="btn-icon btn-edit" onclick="editStaff('${staffMember.id}')">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-icon btn-delete" onclick="deleteStaff('${staffMember.id}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');

    updateStaffStats();
}

function updateStaffStats() {
    const staff = JSON.parse(localStorage.getItem('staff') || '[]');
    const active = staff.filter(s => s.status === 'active').length;

    document.getElementById('total-staff').textContent = staff.length;
    document.getElementById('active-staff').textContent = active;
}

function openStaffModal(id = null) {
    const modal = document.getElementById('staff-modal');
    const form = document.getElementById('staff-form');
    const title = document.getElementById('staff-modal-title');

    form.reset();
    document.getElementById('staff-id').value = '';

    if (id) {
        const staff = JSON.parse(localStorage.getItem('staff') || '[]');
        const staffMember = staff.find(s => s.id === id);
        if (staffMember) {
            title.textContent = 'Edit Staff';
            document.getElementById('staff-id').value = staffMember.id;
            document.getElementById('staff-name').value = staffMember.name;
            document.getElementById('staff-email').value = staffMember.email;
            document.getElementById('staff-position').value = staffMember.position;
            document.getElementById('staff-department').value = staffMember.department;
            document.getElementById('staff-hire-date').value = staffMember.hireDate;
            document.getElementById('staff-status').value = staffMember.status;
        }
    } else {
        title.textContent = 'Add Staff';
    }

    modal.classList.add('active');
}

function closeStaffModal() {
    document.getElementById('staff-modal').classList.remove('active');
}

function saveStaff(event) {
    event.preventDefault();

    const id = document.getElementById('staff-id').value;
    const name = document.getElementById('staff-name').value;
    const email = document.getElementById('staff-email').value;
    const position = document.getElementById('staff-position').value;
    const department = document.getElementById('staff-department').value;
    const hireDate = document.getElementById('staff-hire-date').value;
    const status = document.getElementById('staff-status').value;

    let staff = JSON.parse(localStorage.getItem('staff') || '[]');

    if (id) {
        // Edit existing
        const index = staff.findIndex(s => s.id === id);
        if (index !== -1) {
            staff[index] = {
                ...staff[index],
                name,
                email,
                position,
                department,
                hireDate,
                status
            };
            addNotification('Staff Updated', `${name}'s information has been updated`, 'success');
        }
    } else {
        // Add new
        const counter = parseInt(localStorage.getItem('staffCounter') || '0') + 1;
        localStorage.setItem('staffCounter', counter.toString());
        
        const newStaff = {
            id: Date.now().toString(),
            employeeId: `STF-${String(counter).padStart(3, '0')}`,
            name,
            email,
            position,
            department,
            hireDate,
            status
        };
        staff.push(newStaff);
        addNotification('New Staff Added', `${name} has been added to the staff`, 'success');
    }

    localStorage.setItem('staff', JSON.stringify(staff));
    closeStaffModal();
    loadStaff();
}

function editStaff(id) {
    openStaffModal(id);
}

function deleteStaff(id) {
    if (confirm('Are you sure you want to delete this staff member?')) {
        let staff = JSON.parse(localStorage.getItem('staff') || '[]');
        const staffMember = staff.find(s => s.id === id);
        staff = staff.filter(s => s.id !== id);
        localStorage.setItem('staff', JSON.stringify(staff));
        if (staffMember) {
            addNotification('Staff Deleted', `${staffMember.name} has been removed from the system`, 'warning');
        }
        loadStaff();
    }
}

function filterStaff() {
    const search = document.getElementById('staff-search').value.toLowerCase();
    const positionFilter = document.getElementById('position-filter').value;
    const statusFilter = document.getElementById('status-filter-staff').value;
    const staff = JSON.parse(localStorage.getItem('staff') || '[]');

    const filtered = staff.filter(staffMember => {
        const matchesSearch = !search || 
            staffMember.name.toLowerCase().includes(search) ||
            staffMember.employeeId.toLowerCase().includes(search) ||
            staffMember.position.toLowerCase().includes(search);
        
        const matchesPosition = positionFilter === 'all' || staffMember.position === positionFilter;
        const matchesStatus = statusFilter === 'all' || staffMember.status === statusFilter;

        return matchesSearch && matchesPosition && matchesStatus;
    });

    const tbody = document.getElementById('staff-tbody');
    tbody.innerHTML = filtered.map(staffMember => `
        <tr class="staff-row" onclick="viewStaffDetails('${staffMember.id}')" style="cursor: pointer;">
            <td>${staffMember.name}</td>
            <td>${staffMember.employeeId}</td>
            <td>${staffMember.email}</td>
            <td><span class="badge badge-gray">${staffMember.position}</span></td>
            <td>${staffMember.department}</td>
            <td>${formatDate(staffMember.hireDate)}</td>
            <td><span class="badge ${staffMember.status === 'active' ? 'badge-green' : 'badge-yellow'}">${staffMember.status}</span></td>
            <td>
                <div class="action-buttons" onclick="event.stopPropagation();">
                    <button class="btn-icon btn-edit" onclick="editStaff('${staffMember.id}')">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-icon btn-delete" onclick="deleteStaff('${staffMember.id}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

// Staff Details Functions
function viewStaffDetails(id) {
    const staff = JSON.parse(localStorage.getItem('staff') || '[]');
    const staffMember = staff.find(s => s.id === id);
    
    if (!staffMember) {
        alert('Staff member not found');
        return;
    }

    const modal = document.getElementById('staff-details-modal');
    const content = document.getElementById('staff-details-content');
    
    // Calculate years of service
    const hireDate = new Date(staffMember.hireDate);
    const today = new Date();
    const yearsOfService = Math.floor((today - hireDate) / (1000 * 60 * 60 * 24 * 365));
    
    // Generate initials for avatar
    const initials = staffMember.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
    
    content.innerHTML = `
        <div class="staff-details-layout">
            <div class="staff-details-left">
                <div class="details-form-section">
                    <div class="form-row">
                        <div class="form-field">
                            <label>Staff Name</label>
                            <div class="form-value">${staffMember.name}</div>
                        </div>
                        <div class="form-field">
                            <label>Employee ID</label>
                            <div class="form-value">${staffMember.employeeId}</div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field">
                            <label>Email Address</label>
                            <div class="form-value">${staffMember.email}</div>
                        </div>
                        <div class="form-field">
                            <label>Position</label>
                            <div class="form-value">
                                <span class="badge badge-gray">${staffMember.position}</span>
                            </div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field">
                            <label>Department</label>
                            <div class="form-value">${staffMember.department}</div>
                        </div>
                        <div class="form-field">
                            <label>Hire Date</label>
                            <div class="form-value">${formatDate(staffMember.hireDate)}</div>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-field">
                            <label>Years of Service</label>
                            <div class="form-value">${yearsOfService} ${yearsOfService === 1 ? 'year' : 'years'}</div>
                        </div>
                        <div class="form-field">
                            <label>Status</label>
                            <div class="form-value">
                                <span class="badge ${staffMember.status === 'active' ? 'badge-green' : 'badge-yellow'}">${staffMember.status}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="staff-details-right">
                <div class="staff-photo-section">
                    <div class="staff-photo">
                        <div class="photo-placeholder">
                            <span class="photo-initials">${initials}</span>
                        </div>
                    </div>
                    <div class="staff-status-bar ${staffMember.status === 'active' ? '' : 'inactive'}">
                        <span class="status-text">${staffMember.status === 'active' ? 'Active Staff' : 'On Leave'}</span>
                    </div>
                    <div class="staff-metrics">
                        <div class="metric-item">
                            <span class="metric-label">YEARS OF SERVICE</span>
                            <span class="metric-value">${yearsOfService}</span>
                        </div>
                        <div class="metric-item">
                            <span class="metric-label">POSITION</span>
                            <span class="metric-value positive">${staffMember.position}</span>
                        </div>
                    </div>
                    <div class="staff-action-links">
                        <a href="#" class="action-link" onclick="event.preventDefault();">
                            <i class="fas fa-id-card"></i>
                            <span>Staff ID Card</span>
                        </a>
                        <a href="#" class="action-link" onclick="event.preventDefault();">
                            <i class="fas fa-calendar-alt"></i>
                            <span>Schedule</span>
                        </a>
                    </div>
                </div>
            </div>
        </div>
        
        <div class="staff-details-footer">
            <div class="footer-section">
                <h4 class="footer-title">
                    <i class="fas fa-envelope"></i>
                    Contact Information
                </h4>
                <div class="contact-info">
                    <div class="contact-item">
                        <label>Email Address</label>
                        <div>${staffMember.email}</div>
                    </div>
                </div>
            </div>
            
            <div class="footer-section">
                <h4 class="footer-title">
                    <i class="fas fa-briefcase"></i>
                    Employment Details
                </h4>
                <div class="contact-info">
                    <div class="contact-item">
                        <label>Hire Date</label>
                        <div>${formatDate(staffMember.hireDate)}</div>
                    </div>
                    <div class="contact-item">
                        <label>Department</label>
                        <div>${staffMember.department}</div>
                    </div>
                </div>
            </div>
        </div>
        
        <div class="staff-details-actions">
            <button class="btn-secondary" onclick="closeStaffDetailsModal()">
                <i class="fas fa-times"></i> Close
            </button>
            <button class="btn-primary" onclick="editStaffFromDetails('${staffMember.id}')">
                <i class="fas fa-edit"></i> Edit Staff
            </button>
        </div>
    `;
    
    modal.classList.add('active');
}

function editStaffFromDetails(id) {
    closeStaffDetailsModal();
    editStaff(id);
}

function closeStaffDetailsModal() {
    document.getElementById('staff-details-modal').classList.remove('active');
}

// User Management Functions
// Payment Records Functions
function renderPaymentRows(payments) {
    const tbody = document.getElementById('payments-tbody');
    if (!tbody) return;

    if (payments.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-state">No payment records available.</td></tr>`;
        return;
    }

    tbody.innerHTML = payments.map(payment => `
        <tr>
            <td>${payment.payee}</td>
            <td>${payment.reference}</td>
            <td>${formatCurrency(payment.amount)}</td>
            <td>${formatDate(payment.date)}</td>
            <td><span class="badge ${payment.status === 'Verified' ? 'badge-green' : payment.status === 'Pending' ? 'badge-yellow' : 'badge-gray'}">${payment.status}</span></td>
            <td>${payment.remarks || '—'}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn-icon btn-edit" onclick="openPaymentModal('${payment.id}')">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-icon btn-delete" onclick="deletePayment('${payment.id}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function updatePaymentStats(payments) {
    const total = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
    const pending = payments.filter(p => p.status === 'Pending').length;
    const verified = payments.filter(p => p.status === 'Verified').length;

    document.getElementById('total-payments').textContent = formatCurrency(total);
    document.getElementById('pending-payments').textContent = pending;
    document.getElementById('verified-payments').textContent = verified;
}

function loadPayments() {
    const payments = getPayments();
    renderPaymentRows(payments);
    updatePaymentStats(payments);
}

function filterPayments() {
    const search = (document.getElementById('payment-search')?.value || '').toLowerCase();
    const statusFilter = document.getElementById('payment-status-filter')?.value || 'all';
    const payments = getPayments();

    const filtered = payments.filter(payment => {
        const matchesStatus = statusFilter === 'all' || payment.status === statusFilter;
        const matchesSearch = !search ||
            payment.payee.toLowerCase().includes(search) ||
            payment.reference.toLowerCase().includes(search) ||
            (payment.remarks || '').toLowerCase().includes(search);
        return matchesStatus && matchesSearch;
    });

    renderPaymentRows(filtered);
    updatePaymentStats(payments);
}

function openPaymentModal(id = null) {
    const modal = document.getElementById('payment-modal');
    const form = document.getElementById('payment-form');
    const title = document.getElementById('payment-modal-title');

    form.reset();
    document.getElementById('payment-id').value = '';

    if (id) {
        const payment = getPayments().find(p => p.id === id);
        if (payment) {
            title.textContent = 'Edit Payment';
            document.getElementById('payment-id').value = payment.id;
            document.getElementById('payment-payee').value = payment.payee;
            document.getElementById('payment-reference').value = payment.reference;
            document.getElementById('payment-amount').value = payment.amount;
            document.getElementById('payment-date').value = payment.date;
            document.getElementById('payment-status').value = payment.status;
            document.getElementById('payment-remarks').value = payment.remarks || '';
        }
    } else {
        title.textContent = 'Add Payment';
    }

    modal.classList.add('active');
}

function closePaymentModal() {
    document.getElementById('payment-modal').classList.remove('active');
}

function savePayment(event) {
    event.preventDefault();

    const id = document.getElementById('payment-id').value;
    const payee = document.getElementById('payment-payee').value;
    const reference = document.getElementById('payment-reference').value;
    const amount = parseFloat(document.getElementById('payment-amount').value) || 0;
    const date = document.getElementById('payment-date').value;
    const status = document.getElementById('payment-status').value;
    const remarks = document.getElementById('payment-remarks').value;

    let payments = getPayments();
    if (id) {
        const index = payments.findIndex(p => p.id === id);
        if (index !== -1) {
            payments[index] = { ...payments[index], payee, reference, amount, date, status, remarks };
            addNotification('Payment Updated', `${reference} has been updated.`, 'info');
        }
    } else {
        payments.unshift({
            id: `PAY-${Date.now()}`,
            payee,
            reference,
            amount,
            date,
            status,
            remarks
        });
        addNotification('Payment Added', `${payee}'s payment recorded.`, 'success');
    }

    savePayments(payments);
    closePaymentModal();
    filterPayments();
}

function deletePayment(id) {
    if (!confirm('Delete this payment record?')) return;
    let payments = getPayments();
    const payment = payments.find(p => p.id === id);
    payments = payments.filter(p => p.id !== id);
    savePayments(payments);
    if (payment) {
        addNotification('Payment Removed', `${payment.reference} deleted.`, 'warning');
    }
    filterPayments();
}

async function loadUsers() {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    try {
        await fetchUsersFromApi();
    } catch (error) {
        console.error('Failed to load users from API', error);
        addNotification('User load failed', 'Could not reach the server. Showing any locally cached users.', 'warning');
    }
    const users = usersCache;
    const tbody = document.getElementById('users-tbody');
    
    tbody.innerHTML = users.map(user => `
        <tr>
            <td>${user.name}${user.id === currentUser.id ? '<span class="you-badge">You</span>' : ''}</td>
            <td>${user.email}</td>
            <td><span class="badge badge-admin">${user.role}</span></td>
            <td>${formatDateTime(user.createdAt)}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn-icon btn-edit" onclick="editUser('${user.id}')" ${user.id === currentUser.id ? '' : ''}>
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-icon btn-delete" onclick="deleteUser('${user.id}')" ${user.id === currentUser.id ? 'disabled style="opacity: 0.5; cursor: not-allowed;"' : ''}>
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');

    updateUserStats();
}

function updateUserStats() {
    const admins = usersCache.filter(u => u.role === 'Admin').length;
    const teachers = usersCache.filter(u => u.role === 'Teacher').length;

    document.getElementById('total-users').textContent = usersCache.length;
    document.getElementById('admin-count').textContent = admins;
    document.getElementById('teacher-count').textContent = teachers;
}

function openUserModal(id = null) {
    const modal = document.getElementById('user-modal');
    const form = document.getElementById('user-form');
    const title = document.getElementById('user-modal-title');

    form.reset();
    document.getElementById('user-edit-id').value = '';
    document.getElementById('user-password').required = true;

    if (id) {
        const user = usersCache.find(u => u.id === id);
        if (user) {
            title.textContent = 'Edit User';
            document.getElementById('user-edit-id').value = user.id;
            document.getElementById('user-name').value = user.name;
            document.getElementById('user-email').value = user.email;
            document.getElementById('user-role').value = user.role;
            document.getElementById('user-password').required = false;
        }
    } else {
        title.textContent = 'Add User';
    }

    modal.classList.add('active');
}

function closeUserModal() {
    document.getElementById('user-modal').classList.remove('active');
}

async function saveUser(event) {
    event.preventDefault();

    const id = document.getElementById('user-edit-id').value;
    const name = document.getElementById('user-name').value;
    const email = document.getElementById('user-email').value;
    const password = document.getElementById('user-password').value;
    const role = document.getElementById('user-role').value;

    if (!id && !password) {
        alert('Password is required for new users');
        return;
    }

    const payload = {
        id: id || undefined,
        name,
        email,
        role,
        ...(password ? { password } : {})
    };

    try {
        const url = id ? `${API_BASE_URL}?resource=users&id=${encodeURIComponent(id)}` : `${API_BASE_URL}?resource=users`;
        const method = id ? 'PUT' : 'POST';
        await apiRequest(url, { method, body: JSON.stringify(payload) });
    } catch (error) {
        alert(error.message || 'Unable to save user right now.');
        return;
    }

    await fetchUsersFromApi();

    // Update current user if editing self
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (currentUser && currentUser.id === id) {
        const updatedUser = usersCache.find(u => u.id === id);
        if (updatedUser) {
            localStorage.setItem('currentUser', JSON.stringify(updatedUser));
            updateProfileUI(updatedUser);
            applyRoleBasedAccess();
        }
    }

    closeUserModal();
    loadUsers();
}

function editUser(id) {
    openUserModal(id);
}

function deleteUser(id) {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (id === currentUser.id) {
        alert('You cannot delete your own account');
        return;
    }

    if (confirm('Are you sure you want to delete this user?')) {
        apiRequest(`${API_BASE_URL}?resource=users&id=${encodeURIComponent(id)}`, { method: 'DELETE' })
            .then(async () => {
                await fetchUsersFromApi();
                loadUsers();
            })
            .catch(error => {
                alert(error.message || 'Unable to delete user right now.');
            });
    }
}

function filterUsers() {
    const search = document.getElementById('user-search').value.toLowerCase();
    const roleFilter = document.getElementById('role-filter').value;
    const users = usersCache;
    const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');

    const filtered = users.filter(user => {
        const matchesSearch = !search || 
            user.name.toLowerCase().includes(search) ||
            user.email.toLowerCase().includes(search);
        
        const matchesRole = roleFilter === 'all' || user.role === roleFilter;

        return matchesSearch && matchesRole;
    });

    const tbody = document.getElementById('users-tbody');
    tbody.innerHTML = filtered.map(user => `
        <tr>
            <td>${user.name}${user.id === currentUser.id ? '<span class="you-badge">You</span>' : ''}</td>
            <td>${user.email}</td>
            <td><span class="badge badge-admin">${user.role}</span></td>
            <td>${formatDateTime(user.createdAt)}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn-icon btn-edit" onclick="editUser('${user.id}')">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-icon btn-delete" onclick="deleteUser('${user.id}')" ${user.id === currentUser.id ? 'disabled style="opacity: 0.5; cursor: not-allowed;"' : ''}>
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

// Utility Functions
function formatDate(dateString) {
    if (!dateString) {
        return '—';
    }
    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
        return '—';
    }
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

function formatCurrency(amount) {
    const value = Number(amount) || 0;
    return `₱${value.toLocaleString(undefined, { minimumFractionDigits: 0 })}`;
}

function formatValue(value, fallback = 'Not provided') {
    return value !== undefined && value !== null && value !== '' ? value : fallback;
}

function formatGPA(value) {
    if (value === undefined || value === null || value === '') {
        return 'Not provided';
    }
    const num = Number(value);
    return isNaN(num) ? value : num.toFixed(2);
}

function formatDateTime(dateString) {
    const date = new Date(dateString);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    const displayMinutes = minutes < 10 ? '0' + minutes : minutes;
    return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}, ${displayHours}:${displayMinutes} ${ampm}`;
}

function loadDashboard() {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (!currentUser) return;

    // Initialize navigation state
    initNavigation();

    // Load notifications
    loadNotifications();
    
    // Add sample notifications if none exist
    const notifications = getNotifications();
    if (notifications.length === 0) {
        addNotification('Welcome!', 'Welcome to the School Management System', 'success');
        addNotification('System Update', 'All systems are running smoothly', 'info');
    }

    // Load the active section
    const activeSection = document.querySelector('.content-section.active');
    if (activeSection) {
        if (activeSection.id === 'students-section') {
            loadStudents();
        } else if (activeSection.id === 'class-records-section') {
            loadClassRecords();
        } else if (activeSection.id === 'teachers-section') {
            loadTeachers();
        } else if (activeSection.id === 'staff-section') {
            loadStaff();
        } else if (activeSection.id === 'payments-section') {
            loadPayments();
        } else if (activeSection.id === 'admin-section') {
            loadUsers();
        }
    } else {
        // Default to students section
        showSection('students');
    }
}

// Notification Functions
function getNotifications() {
    return JSON.parse(localStorage.getItem('notifications') || '[]');
}

function saveNotifications(notifications) {
    localStorage.setItem('notifications', JSON.stringify(notifications));
}

function addNotification(title, message, type = 'info') {
    const notifications = getNotifications();
    const newNotification = {
        id: Date.now().toString(),
        title: title,
        message: message,
        type: type,
        read: false,
        timestamp: new Date().toISOString()
    };
    notifications.unshift(newNotification);
    saveNotifications(notifications);
    loadNotifications();
}

function loadNotifications() {
    const notifications = getNotifications();
    const list = document.getElementById('notification-list');
    const countBadge = document.getElementById('notification-count');
    
    const unreadCount = notifications.filter(n => !n.read).length;
    
    if (unreadCount > 0) {
        countBadge.textContent = unreadCount > 99 ? '99+' : unreadCount;
        countBadge.classList.remove('hidden');
    } else {
        countBadge.classList.add('hidden');
    }
    
    if (notifications.length === 0) {
        list.innerHTML = '<div class="notification-empty">No notifications</div>';
        return;
    }
    
    list.innerHTML = notifications.map(notification => {
        const timeAgo = getTimeAgo(notification.timestamp);
        const iconClass = notification.type || 'info';
        const iconMap = {
            'info': 'fa-info-circle',
            'success': 'fa-check-circle',
            'warning': 'fa-exclamation-triangle',
            'error': 'fa-times-circle'
        };
        
        return `
            <div class="notification-item ${notification.read ? '' : 'unread'}" onclick="markAsRead('${notification.id}')">
                <div class="notification-icon ${iconClass}">
                    <i class="fas ${iconMap[iconClass] || 'fa-info-circle'}"></i>
                </div>
                <div class="notification-content">
                    <div class="notification-title">${notification.title}</div>
                    <div class="notification-message">${notification.message}</div>
                    <div class="notification-time">${timeAgo}</div>
                </div>
                <button class="notification-close" onclick="event.stopPropagation(); deleteNotification('${notification.id}')">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `;
    }).join('');
}

function markAsRead(id) {
    const notifications = getNotifications();
    const notification = notifications.find(n => n.id === id);
    if (notification) {
        notification.read = true;
        saveNotifications(notifications);
        loadNotifications();
    }
}

function deleteNotification(id) {
    const notifications = getNotifications();
    const filtered = notifications.filter(n => n.id !== id);
    saveNotifications(filtered);
    loadNotifications();
}

function clearAllNotifications() {
    if (confirm('Are you sure you want to clear all notifications?')) {
        saveNotifications([]);
        loadNotifications();
    }
}

function toggleNotifications() {
    const dropdown = document.getElementById('notification-dropdown');
    dropdown.classList.toggle('active');
    
    // Mark all as read when opening
    if (dropdown.classList.contains('active')) {
        const notifications = getNotifications();
        let updated = false;
        notifications.forEach(n => {
            if (!n.read) {
                n.read = true;
                updated = true;
            }
        });
        if (updated) {
            saveNotifications(notifications);
            loadNotifications();
        }
    }
}

function getTimeAgo(timestamp) {
    const now = new Date();
    const time = new Date(timestamp);
    const diff = Math.floor((now - time) / 1000);
    
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
    return formatDate(timestamp);
}

// Close notification dropdown when clicking outside
document.addEventListener('click', function(event) {
    const container = document.querySelector('.notification-container');
    const dropdown = document.getElementById('notification-dropdown');
    
    if (container && !container.contains(event.target) && dropdown) {
        dropdown.classList.remove('active');
    }
});

function updateProfileUI(user) {
    const initials = user.initialsOverride || (user.name ? user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : 'US');
    document.getElementById('username-display').textContent = user.name;
    document.getElementById('user-role-badge').textContent = user.role;
    document.getElementById('profile-name').textContent = user.name;
    document.getElementById('profile-role').textContent = user.role;
    document.getElementById('profile-email').textContent = user.email || '';
    document.getElementById('profile-modal-name').textContent = user.name;
    document.getElementById('profile-modal-role').textContent = user.role;
    document.getElementById('profile-modal-email').textContent = user.email || '';
    document.getElementById('profile-modal-fullname').textContent = user.name;
    document.getElementById('profile-modal-email-inline').textContent = user.email || '';
    document.getElementById('profile-modal-role-inline').textContent = user.role;
    document.getElementById('profile-modal-created').textContent = user.createdAt ? formatDate(user.createdAt) : formatDate(new Date());
    document.getElementById('user-avatar').textContent = initials;
    document.getElementById('profile-avatar').textContent = initials;
    document.getElementById('profile-modal-avatar').textContent = initials;
    document.getElementById('settings-name').value = user.name || '';
    document.getElementById('settings-email').value = user.email || '';
    document.getElementById('settings-initials').value = user.initialsOverride || '';
}

function toggleProfileMenu() {
    const dropdown = document.getElementById('profile-dropdown');
    dropdown.classList.toggle('active');
}

function openProfileModal() {
    document.getElementById('profile-modal').classList.add('active');
    document.getElementById('profile-dropdown').classList.remove('active');
}

function closeProfileModal() {
    document.getElementById('profile-modal').classList.remove('active');
}

function openSettingsModal() {
    document.getElementById('settings-modal').classList.add('active');
    document.getElementById('profile-dropdown').classList.remove('active');
}

function closeSettingsModal() {
    document.getElementById('settings-modal').classList.remove('active');
}

document.addEventListener('click', function(event) {
    const profile = document.getElementById('user-profile');
    const dropdown = document.getElementById('profile-dropdown');
    if (profile && dropdown && !profile.contains(event.target)) {
        dropdown.classList.remove('active');
    }
});

function saveProfileSettings(event) {
    event.preventDefault();
    const currentUser = getCurrentUser();
    if (!currentUser) return;

    const newName = document.getElementById('settings-name').value.trim();
    const newEmail = document.getElementById('settings-email').value.trim();
    const initialsOverride = document.getElementById('settings-initials').value.trim().toUpperCase();

    if (!newName || !newEmail) {
        alert('Name and email are required.');
        return;
    }

    let users = JSON.parse(localStorage.getItem('users') || '[]');
    const index = users.findIndex(u => u.id === currentUser.id);

    if (index !== -1) {
        users[index] = {
            ...users[index],
            name: newName,
            email: newEmail,
            initialsOverride: initialsOverride || undefined
        };
        localStorage.setItem('users', JSON.stringify(users));
        localStorage.setItem('currentUser', JSON.stringify(users[index]));
        updateProfileUI(users[index]);
        alert('Profile updated successfully.');
    }

    closeSettingsModal();
}

// Close modals when clicking outside
window.onclick = function(event) {
    const loginModal = document.getElementById('login-modal');
    if (loginModal && event.target === loginModal) {
        closeLoginModal();
        return;
    }

    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        if (event.target === modal) {
            modal.classList.remove('active');
        }
    });
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    initializeData();
    updateFooterYear();
    
    const currentUser = localStorage.getItem('currentUser');
    if (currentUser) {
        showDashboard();
    } else {
        setLandingVisibility(true);
        document.body.classList.remove('role-admin', 'role-teacher');
    }

    document.querySelectorAll('[data-open-login]').forEach(trigger => {
        trigger.addEventListener('click', function(event) {
            event.preventDefault();
            openLoginModal();
        });
    });

    const closeLoginButton = document.getElementById('close-login-modal');
    if (closeLoginButton) {
        closeLoginButton.addEventListener('click', closeLoginModal);
    }
});

