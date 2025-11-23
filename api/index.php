<?php
declare(strict_types=1);

$pretty = isset($_GET['pretty']);

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit;
}

require __DIR__ . '/db.php';

function send_json($data, int $status = 200): void {
    global $pretty;
    http_response_code($status);
    echo json_encode($data, $pretty ? JSON_PRETTY_PRINT : 0);
    exit;
}

function get_json_body(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function add_missing_columns(PDO $pdo, string $table, array $columns): void {
    $existingStmt = $pdo->query("SHOW COLUMNS FROM `$table`");
    $existing = $existingStmt->fetchAll(PDO::FETCH_COLUMN, 0);
    $existing = array_map('strtolower', $existing);

    foreach ($columns as $name => $definition) {
        if (!in_array(strtolower($name), $existing, true)) {
            $pdo->exec("ALTER TABLE `$table` ADD COLUMN $definition");
        }
    }
}

function ensure_students_table(PDO $pdo): void {
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS students (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            student_id VARCHAR(100) NOT NULL,
            name VARCHAR(200) NOT NULL,
            email VARCHAR(200) NULL,
            grade VARCHAR(50) NULL,
            status VARCHAR(50) DEFAULT "active",
            track VARCHAR(100) NULL,
            enrollment_date DATE NULL,
            extra_json LONGTEXT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            KEY idx_student_id (student_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
    );

    add_missing_columns($pdo, 'students', [
        'date_of_birth' => 'date_of_birth DATE NULL AFTER enrollment_date',
        'gender' => 'gender VARCHAR(20) NULL AFTER date_of_birth',
        'phone' => 'phone VARCHAR(50) NULL AFTER gender',
        'address' => 'address VARCHAR(255) NULL AFTER phone',
        'subjects_enrolled' => 'subjects_enrolled TEXT NULL AFTER address',
        'guardian_name' => 'guardian_name VARCHAR(200) NULL AFTER subjects_enrolled',
        'guardian_phone' => 'guardian_phone VARCHAR(50) NULL AFTER guardian_name',
        'emergency_contact_name' => 'emergency_contact_name VARCHAR(200) NULL AFTER guardian_phone',
        'emergency_contact_phone' => 'emergency_contact_phone VARCHAR(50) NULL AFTER emergency_contact_name',
        'nationality' => 'nationality VARCHAR(100) NULL AFTER emergency_contact_phone',
        'gpa' => 'gpa DECIMAL(5,2) NULL AFTER nationality',
        'attendance_notes' => 'attendance_notes TEXT NULL AFTER gpa',
        'disciplinary_record' => 'disciplinary_record TEXT NULL AFTER attendance_notes',
        'health_info' => 'health_info TEXT NULL AFTER disciplinary_record',
        'scholarships' => 'scholarships TEXT NULL AFTER health_info',
        'extracurricular_activities' => 'extracurricular_activities TEXT NULL AFTER scholarships',
        'fees_paid_status' => 'fees_paid_status VARCHAR(50) NULL AFTER extracurricular_activities',
        'class_average' => 'class_average DECIMAL(5,2) NULL AFTER fees_paid_status',
        'attendance_rate' => 'attendance_rate DECIMAL(5,2) NULL AFTER class_average',
        'record_updated_at' => 'record_updated_at DATETIME NULL AFTER attendance_rate',
        'advisor_id' => 'advisor_id VARCHAR(50) NULL AFTER record_updated_at',
        'advisor_name' => 'advisor_name VARCHAR(200) NULL AFTER advisor_id',
        'advisor_email' => 'advisor_email VARCHAR(200) NULL AFTER advisor_name',
        'assigned_teacher_id' => 'assigned_teacher_id VARCHAR(50) NULL AFTER advisor_email'
    ]);
}

function ensure_payments_table(PDO $pdo): void {
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS payments (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            student_id INT UNSIGNED NOT NULL,
            date DATE NULL,
            amount DECIMAL(10,2) NULL,
            description VARCHAR(255) NULL,
            status VARCHAR(50) NULL,
            reference VARCHAR(100) NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            KEY idx_student (student_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
    );

    try {
        $pdo->exec('ALTER TABLE payments ADD CONSTRAINT fk_payments_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE');
    } catch (Throwable $e) {
        // likely exists
    }
}

function ensure_teachers_table(PDO $pdo): void {
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS teachers (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            employee_id VARCHAR(100) NOT NULL,
            name VARCHAR(200) NOT NULL,
            email VARCHAR(200) NULL,
            subject VARCHAR(200) NULL,
            department VARCHAR(200) NULL,
            hire_date DATE NULL,
            status VARCHAR(50) DEFAULT "active",
            tracks VARCHAR(255) NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            KEY idx_employee_id (employee_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
    );
}

function ensure_users_table(PDO $pdo): void {
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS users (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(200) NOT NULL,
            email VARCHAR(200) NOT NULL UNIQUE,
            password_hash VARCHAR(255) NOT NULL,
            role VARCHAR(50) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
    );
}

function ensure_tables(PDO $pdo): void {
    ensure_students_table($pdo);
    ensure_payments_table($pdo);
    ensure_teachers_table($pdo);
    ensure_users_table($pdo);
}

function fetch_payments(PDO $pdo, array $studentIds): array {
    if (!$studentIds) {
        return [];
    }
    $placeholders = implode(',', array_fill(0, count($studentIds), '?'));
    $stmt = $pdo->prepare("SELECT * FROM payments WHERE student_id IN ($placeholders) ORDER BY date DESC, id DESC");
    $stmt->execute($studentIds);
    $rows = $stmt->fetchAll();

    $grouped = [];
    foreach ($rows as $row) {
        $grouped[$row['student_id']][] = [
            'id' => (string)$row['id'],
            'date' => $row['date'],
            'amount' => $row['amount'] !== null ? (float)$row['amount'] : null,
            'description' => $row['description'],
            'status' => $row['status'],
            'reference' => $row['reference'],
        ];
    }
    return $grouped;
}

function normalize_student_row(array $row, array $payments): array {
    return [
        'id' => (string)$row['id'],
        'studentId' => $row['student_id'],
        'name' => $row['name'],
        'email' => $row['email'],
        'grade' => $row['grade'],
        'status' => $row['status'],
        'trackStrand' => $row['track'],
        'enrollmentDate' => $row['enrollment_date'],
        'dateOfBirth' => $row['date_of_birth'],
        'gender' => $row['gender'],
        'phone' => $row['phone'],
        'address' => $row['address'],
        'subjectsEnrolled' => $row['subjects_enrolled'],
        'guardianName' => $row['guardian_name'],
        'guardianPhone' => $row['guardian_phone'],
        'emergencyContactName' => $row['emergency_contact_name'],
        'emergencyContactPhone' => $row['emergency_contact_phone'],
        'nationality' => $row['nationality'],
        'gpa' => $row['gpa'] !== null ? (float)$row['gpa'] : null,
        'attendanceNotes' => $row['attendance_notes'],
        'disciplinaryRecord' => $row['disciplinary_record'],
        'healthInfo' => $row['health_info'],
        'scholarships' => $row['scholarships'],
        'extracurricularActivities' => $row['extracurricular_activities'],
        'feesPaidStatus' => $row['fees_paid_status'],
        'classAverage' => $row['class_average'] !== null ? (float)$row['class_average'] : null,
        'attendanceRate' => $row['attendance_rate'] !== null ? (float)$row['attendance_rate'] : null,
        'recordUpdatedAt' => $row['record_updated_at'],
        'advisorId' => $row['advisor_id'],
        'advisorName' => $row['advisor_name'],
        'advisorEmail' => $row['advisor_email'],
        'assignedTeacherId' => $row['assigned_teacher_id'],
        'paymentHistory' => $payments[$row['id']] ?? [],
    ];
}

function list_students(PDO $pdo): void {
    ensure_tables($pdo);
    $stmt = $pdo->query('SELECT * FROM students ORDER BY id DESC');
    $rows = $stmt->fetchAll();
    $payments = fetch_payments($pdo, array_column($rows, 'id'));
    $students = array_map(static fn($row) => normalize_student_row($row, $payments), $rows);
    send_json(['students' => $students]);
}

function sanitize_decimal($value): ?float {
    return is_numeric($value) ? (float)$value : null;
}

function sanitize_string($value): ?string {
    if ($value === null) return null;
    $trimmed = trim((string)$value);
    return $trimmed === '' ? null : $trimmed;
}

function student_insert_values(array $data, ?array $existing = null): array {
    $now = (new DateTimeImmutable())->format('Y-m-d H:i:s');
    return [
        'student_id' => sanitize_string($data['studentId'] ?? $existing['student_id'] ?? null) ?? ('STU-' . date('Y') . '-' . str_pad((string)rand(1, 999), 3, '0', STR_PAD_LEFT)),
        'name' => sanitize_string($data['name'] ?? $existing['name'] ?? '') ?? '',
        'email' => sanitize_string($data['email'] ?? $existing['email'] ?? null),
        'grade' => sanitize_string($data['grade'] ?? $existing['grade'] ?? null),
        'status' => sanitize_string($data['status'] ?? $existing['status'] ?? 'active') ?? 'active',
        'track' => sanitize_string($data['trackStrand'] ?? $existing['track'] ?? null),
        'enrollment_date' => sanitize_string($data['enrollmentDate'] ?? $existing['enrollment_date'] ?? null),
        'date_of_birth' => sanitize_string($data['dateOfBirth'] ?? $existing['date_of_birth'] ?? null),
        'gender' => sanitize_string($data['gender'] ?? $existing['gender'] ?? null),
        'phone' => sanitize_string($data['phone'] ?? $existing['phone'] ?? null),
        'address' => sanitize_string($data['address'] ?? $existing['address'] ?? null),
        'subjects_enrolled' => sanitize_string($data['subjectsEnrolled'] ?? $existing['subjects_enrolled'] ?? null),
        'guardian_name' => sanitize_string($data['guardianName'] ?? $existing['guardian_name'] ?? null),
        'guardian_phone' => sanitize_string($data['guardianPhone'] ?? $existing['guardian_phone'] ?? null),
        'emergency_contact_name' => sanitize_string($data['emergencyContactName'] ?? $existing['emergency_contact_name'] ?? null),
        'emergency_contact_phone' => sanitize_string($data['emergencyContactPhone'] ?? $existing['emergency_contact_phone'] ?? null),
        'nationality' => sanitize_string($data['nationality'] ?? $existing['nationality'] ?? null),
        'gpa' => sanitize_decimal($data['gpa'] ?? $existing['gpa'] ?? null),
        'attendance_notes' => sanitize_string($data['attendanceNotes'] ?? $existing['attendance_notes'] ?? null),
        'disciplinary_record' => sanitize_string($data['disciplinaryRecord'] ?? $existing['disciplinary_record'] ?? null),
        'health_info' => sanitize_string($data['healthInfo'] ?? $existing['health_info'] ?? null),
        'scholarships' => sanitize_string($data['scholarships'] ?? $existing['scholarships'] ?? null),
        'extracurricular_activities' => sanitize_string($data['extracurricularActivities'] ?? $existing['extracurricular_activities'] ?? null),
        'fees_paid_status' => sanitize_string($data['feesPaidStatus'] ?? $existing['fees_paid_status'] ?? null),
        'class_average' => sanitize_decimal($data['classAverage'] ?? $existing['class_average'] ?? null),
        'attendance_rate' => sanitize_decimal($data['attendanceRate'] ?? $existing['attendance_rate'] ?? null),
        'record_updated_at' => sanitize_string($data['recordUpdatedAt'] ?? $existing['record_updated_at'] ?? $now),
        'advisor_id' => sanitize_string($data['advisorId'] ?? $existing['advisor_id'] ?? null),
        'advisor_name' => sanitize_string($data['advisorName'] ?? $existing['advisor_name'] ?? null),
        'advisor_email' => sanitize_string($data['advisorEmail'] ?? $existing['advisor_email'] ?? null),
        'assigned_teacher_id' => sanitize_string($data['assignedTeacherId'] ?? $existing['assigned_teacher_id'] ?? null),
    ];
}

function save_payments(PDO $pdo, int $studentId, array $payments): void {
    $pdo->prepare('DELETE FROM payments WHERE student_id = ?')->execute([$studentId]);
    if (!$payments) {
        return;
    }
    $stmt = $pdo->prepare('INSERT INTO payments (student_id, date, amount, description, status, reference) VALUES (?, ?, ?, ?, ?, ?)');
    foreach ($payments as $payment) {
        $date = sanitize_string($payment['date'] ?? null);
        $amount = sanitize_decimal($payment['amount'] ?? null);
        $description = sanitize_string($payment['description'] ?? null);
        $status = sanitize_string($payment['status'] ?? null);
        $reference = sanitize_string($payment['reference'] ?? null);
        $stmt->execute([$studentId, $date, $amount, $description, $status, $reference]);
    }
}

function create_student(PDO $pdo): void {
    ensure_tables($pdo);
    $data = get_json_body();
    $name = trim($data['name'] ?? '');
    if ($name === '') {
        send_json(['error' => 'Name is required'], 422);
    }

    $values = student_insert_values($data, null);

    $stmt = $pdo->prepare(
        'INSERT INTO students (
            student_id, name, email, grade, status, track, enrollment_date, date_of_birth, gender, phone, address,
            subjects_enrolled, guardian_name, guardian_phone, emergency_contact_name, emergency_contact_phone,
            nationality, gpa, attendance_notes, disciplinary_record, health_info, scholarships, extracurricular_activities,
            fees_paid_status, class_average, attendance_rate, record_updated_at, advisor_id, advisor_name, advisor_email, assigned_teacher_id
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
    );

    $stmt->execute(array_values($values));
    $id = (int)$pdo->lastInsertId();

    $paymentHistory = is_array($data['paymentHistory'] ?? null) ? $data['paymentHistory'] : [];
    save_payments($pdo, $id, $paymentHistory);

    $payments = fetch_payments($pdo, [$id]);
    send_json(['student' => normalize_student_row(array_merge(['id' => $id], $values), $payments)], 201);
}

function update_student(PDO $pdo, int $id): void {
    if ($id <= 0) {
        send_json(['error' => 'Missing id'], 400);
    }
    ensure_tables($pdo);

    $stmt = $pdo->prepare('SELECT * FROM students WHERE id = ?');
    $stmt->execute([$id]);
    $existing = $stmt->fetch();

    if (!$existing) {
        send_json(['error' => 'Student not found'], 404);
    }

    $data = get_json_body();
    if (!$data) {
        send_json(['error' => 'Empty body'], 400);
    }

    $values = student_insert_values($data, $existing);

    $update = $pdo->prepare(
        'UPDATE students SET
            student_id = ?, name = ?, email = ?, grade = ?, status = ?, track = ?, enrollment_date = ?, date_of_birth = ?, gender = ?, phone = ?, address = ?,
            subjects_enrolled = ?, guardian_name = ?, guardian_phone = ?, emergency_contact_name = ?, emergency_contact_phone = ?,
            nationality = ?, gpa = ?, attendance_notes = ?, disciplinary_record = ?, health_info = ?, scholarships = ?, extracurricular_activities = ?,
            fees_paid_status = ?, class_average = ?, attendance_rate = ?, record_updated_at = ?, advisor_id = ?, advisor_name = ?, advisor_email = ?, assigned_teacher_id = ?
        WHERE id = ?'
    );

    $update->execute([...array_values($values), $id]);

    $paymentHistory = is_array($data['paymentHistory'] ?? null) ? $data['paymentHistory'] : [];
    save_payments($pdo, $id, $paymentHistory);

    $payments = fetch_payments($pdo, [$id]);
    send_json(['student' => normalize_student_row(array_merge(['id' => $id], $values), $payments)]);
}

function delete_student(PDO $pdo, int $id): void {
    if ($id <= 0) {
        send_json(['error' => 'Missing id'], 400);
    }
    ensure_tables($pdo);
    $pdo->prepare('DELETE FROM students WHERE id = ?')->execute([$id]);
    send_json(['success' => true]);
}

// Teacher helpers
function normalize_teacher_row(array $row): array {
    return [
        'id' => (string)$row['id'],
        'employeeId' => $row['employee_id'],
        'name' => $row['name'],
        'email' => $row['email'],
        'subject' => $row['subject'],
        'department' => $row['department'],
        'hireDate' => $row['hire_date'],
        'status' => $row['status'],
        'tracks' => $row['tracks'] ? explode(',', $row['tracks']) : [],
    ];
}

function list_teachers(PDO $pdo): void {
    ensure_tables($pdo);
    $stmt = $pdo->query('SELECT * FROM teachers ORDER BY id DESC');
    $rows = $stmt->fetchAll();
    $teachers = array_map('normalize_teacher_row', $rows);
    send_json(['teachers' => $teachers]);
}

function teacher_insert_values(array $data, ?array $existing = null): array {
    return [
        'employee_id' => sanitize_string($data['employeeId'] ?? $existing['employee_id'] ?? null) ?? ('TCH-' . str_pad((string)rand(1, 9999), 3, '0', STR_PAD_LEFT)),
        'name' => sanitize_string($data['name'] ?? $existing['name'] ?? '') ?? '',
        'email' => sanitize_string($data['email'] ?? $existing['email'] ?? null),
        'subject' => sanitize_string($data['subject'] ?? $existing['subject'] ?? null),
        'department' => sanitize_string($data['department'] ?? $existing['department'] ?? null),
        'hire_date' => sanitize_string($data['hireDate'] ?? $existing['hire_date'] ?? null),
        'status' => sanitize_string($data['status'] ?? $existing['status'] ?? 'active') ?? 'active',
        'tracks' => isset($data['tracks']) && is_array($data['tracks']) ? implode(',', $data['tracks']) : ($existing['tracks'] ?? ''),
    ];
}

function create_teacher(PDO $pdo): void {
    ensure_tables($pdo);
    $data = get_json_body();
    $name = trim($data['name'] ?? '');
    if ($name === '') {
        send_json(['error' => 'Name is required'], 422);
    }
    $values = teacher_insert_values($data, null);
    $stmt = $pdo->prepare('INSERT INTO teachers (employee_id, name, email, subject, department, hire_date, status, tracks) VALUES (?,?,?,?,?,?,?,?)');
    $stmt->execute(array_values($values));
    $id = (int)$pdo->lastInsertId();
    send_json(['teacher' => normalize_teacher_row(array_merge(['id' => $id], $values))], 201);
}

function update_teacher(PDO $pdo, int $id): void {
    if ($id <= 0) {
        send_json(['error' => 'Missing id'], 400);
    }
    ensure_tables($pdo);
    $stmt = $pdo->prepare('SELECT * FROM teachers WHERE id = ?');
    $stmt->execute([$id]);
    $existing = $stmt->fetch();
    if (!$existing) {
        send_json(['error' => 'Teacher not found'], 404);
    }
    $data = get_json_body();
    if (!$data) {
        send_json(['error' => 'Empty body'], 400);
    }
    $values = teacher_insert_values($data, $existing);
    $update = $pdo->prepare('UPDATE teachers SET employee_id = ?, name = ?, email = ?, subject = ?, department = ?, hire_date = ?, status = ?, tracks = ? WHERE id = ?');
    $update->execute([...array_values($values), $id]);
    send_json(['teacher' => normalize_teacher_row(array_merge(['id' => $id], $values))]);
}

function delete_teacher(PDO $pdo, int $id): void {
    if ($id <= 0) {
        send_json(['error' => 'Missing id'], 400);
    }
    ensure_tables($pdo);
    $pdo->prepare('DELETE FROM teachers WHERE id = ?')->execute([$id]);
    send_json(['success' => true]);
}

// User helpers
function normalize_user_row(array $row): array {
    return [
        'id' => (string)$row['id'],
        'name' => $row['name'],
        'email' => $row['email'],
        'role' => $row['role'],
        'createdAt' => $row['created_at'],
    ];
}

function hash_password(string $plain): string {
    return password_hash($plain, PASSWORD_BCRYPT);
}

function verify_password(string $plain, string $hash): bool {
    return password_verify($plain, $hash);
}

function list_users(PDO $pdo): void {
    ensure_tables($pdo);
    // Seed one default admin if table is empty
    $count = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
    if ($count === 0) {
        $seedHash = password_hash('12345678', PASSWORD_BCRYPT);
        $pdo->prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')->execute([
            'Sir Nash Arian',
            'nasharian@gmail.com',
            $seedHash,
            'Admin'
        ]);
    }
    $stmt = $pdo->query('SELECT id, name, email, role, created_at FROM users ORDER BY id DESC');
    $rows = $stmt->fetchAll();
    send_json(['users' => array_map('normalize_user_row', $rows)]);
}

function create_user(PDO $pdo): void {
    ensure_tables($pdo);
    $data = get_json_body();
    $name = trim($data['name'] ?? '');
    $email = trim($data['email'] ?? '');
    $password = $data['password'] ?? '';
    $role = $data['role'] ?? '';

    if ($name === '' || $email === '' || $password === '' || $role === '') {
        send_json(['error' => 'Name, email, password, and role are required'], 422);
    }

    // Check unique email
    $check = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
    $check->execute([$email]);
    if ($check->fetch()) {
        send_json(['error' => 'Email already exists'], 409);
    }

    $hash = hash_password($password);
    $stmt = $pdo->prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)');
    $stmt->execute([$name, $email, $hash, $role]);
    $id = (int)$pdo->lastInsertId();
    send_json(['user' => normalize_user_row(['id' => $id, 'name' => $name, 'email' => $email, 'role' => $role, 'created_at' => date('Y-m-d H:i:s')])], 201);
}

function update_user(PDO $pdo, int $id): void {
    if ($id <= 0) {
        send_json(['error' => 'Missing id'], 400);
    }
    ensure_tables($pdo);
    $stmt = $pdo->prepare('SELECT * FROM users WHERE id = ?');
    $stmt->execute([$id]);
    $existing = $stmt->fetch();
    if (!$existing) {
        send_json(['error' => 'User not found'], 404);
    }
    $data = get_json_body();
    if (!$data) {
        send_json(['error' => 'Empty body'], 400);
    }

    $name = trim($data['name'] ?? $existing['name']);
    $email = trim($data['email'] ?? $existing['email']);
    $role = $data['role'] ?? $existing['role'];
    $password = $data['password'] ?? null;

    if ($email !== $existing['email']) {
        $check = $pdo->prepare('SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1');
        $check->execute([$email, $id]);
        if ($check->fetch()) {
            send_json(['error' => 'Email already exists'], 409);
        }
    }

    $hash = $password ? hash_password($password) : $existing['password_hash'];

    $update = $pdo->prepare('UPDATE users SET name = ?, email = ?, password_hash = ?, role = ? WHERE id = ?');
    $update->execute([$name, $email, $hash, $role, $id]);

    send_json(['user' => normalize_user_row(['id' => $id, 'name' => $name, 'email' => $email, 'role' => $role, 'created_at' => $existing['created_at']])]);
}

function delete_user(PDO $pdo, int $id): void {
    if ($id <= 0) {
        send_json(['error' => 'Missing id'], 400);
    }
    ensure_tables($pdo);
    $pdo->prepare('DELETE FROM users WHERE id = ?')->execute([$id]);
    send_json(['success' => true]);
}

function login_user(PDO $pdo): void {
    ensure_tables($pdo);
    $data = get_json_body();
    $email = trim($data['email'] ?? '');
    $password = $data['password'] ?? '';
    if ($email === '' || $password === '') {
        send_json(['error' => 'Email and password are required'], 422);
    }
    $stmt = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $user = $stmt->fetch();
    if (!$user || !verify_password($password, $user['password_hash'])) {
        send_json(['error' => 'Invalid credentials'], 401);
    }
    send_json(['user' => normalize_user_row($user)]);
}

$resource = $_GET['resource'] ?? 'students';
$method = $_SERVER['REQUEST_METHOD'];

try {
    $pdo = get_pdo();
} catch (Throwable $e) {
    send_json(['error' => 'Database connection failed'], 500);
}

switch ($resource) {
    case 'students':
        if ($method === 'GET') list_students($pdo);
        elseif ($method === 'POST') create_student($pdo);
        elseif ($method === 'PUT') update_student($pdo, isset($_GET['id']) ? (int)$_GET['id'] : 0);
        elseif ($method === 'DELETE') delete_student($pdo, isset($_GET['id']) ? (int)$_GET['id'] : 0);
        else send_json(['error' => 'Method not allowed'], 405);
        break;
    case 'teachers':
        if ($method === 'GET') list_teachers($pdo);
        elseif ($method === 'POST') create_teacher($pdo);
        elseif ($method === 'PUT') update_teacher($pdo, isset($_GET['id']) ? (int)$_GET['id'] : 0);
        elseif ($method === 'DELETE') delete_teacher($pdo, isset($_GET['id']) ? (int)$_GET['id'] : 0);
        else send_json(['error' => 'Method not allowed'], 405);
        break;
    case 'users':
        if ($method === 'GET') list_users($pdo);
        elseif ($method === 'POST') create_user($pdo);
        elseif ($method === 'PUT') update_user($pdo, isset($_GET['id']) ? (int)$_GET['id'] : 0);
        elseif ($method === 'DELETE') delete_user($pdo, isset($_GET['id']) ? (int)$_GET['id'] : 0);
        else send_json(['error' => 'Method not allowed'], 405);
        break;
    case 'login':
        if ($method === 'POST') login_user($pdo);
        else send_json(['error' => 'Method not allowed'], 405);
        break;
    default:
        send_json(['error' => 'Unknown resource'], 404);
}
