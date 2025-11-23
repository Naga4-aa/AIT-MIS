<?php
declare(strict_types=1);

// Update these to match your XAMPP MySQL setup
// Default XAMPP MySQL root has no password; set DB_PASS if you created one.
const DB_HOST = '127.0.0.1';
const DB_NAME = 'ait_mis';
const DB_USER = 'root';
const DB_PASS = '';

function get_pdo(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', DB_HOST, DB_NAME);
    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];

    $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
    return $pdo;
}
