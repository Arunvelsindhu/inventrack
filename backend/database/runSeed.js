/**
 * Runs schema.sql then seed.sql against the configured MySQL database.
 * Usage: npm run seed
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function run() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'Arunvel@2001',
    multipleStatements: true,
  });

  try {
    const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    console.log('Applying schema...');
    await connection.query(schema);

    const seed = fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8');
    console.log('Applying seed data...');
    await connection.query(seed);

    console.log('Database schema and seed data applied successfully.');
    console.log('Login with: admin@inventory.com / Admin@123 (Admin)');
    console.log('       or:  staff@inventory.com / Staff@123 (Staff)');
  } catch (err) {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  } finally {
    await connection.end();
  }
}

run();
