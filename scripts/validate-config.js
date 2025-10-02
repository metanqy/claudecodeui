#!/usr/bin/env node

/**
 * Configuration validation script for Claude Code UI
 * Run with: node scripts/validate-config.js
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = path.join(__dirname, '..');

// ANSI color codes for better output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  bold: '\x1b[1m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function validateConfig() {
  log('🔍 Claude Code UI Configuration Validator', 'bold');
  log('=============================================\n');

  const envPath = path.join(projectRoot, '.env');
  let hasErrors = false;
  let hasWarnings = false;

  // Check if .env file exists
  if (!fs.existsSync(envPath)) {
    log('❌ .env file not found!', 'red');
    log('💡 Copy .env.example to .env and configure it', 'yellow');
    return false;
  }

  log('✅ .env file found\n', 'green');

  // Read and parse .env file
  const envContent = fs.readFileSync(envPath, 'utf8');
  const envVars = {};

  envContent.split('\n').forEach((line, index) => {
    const trimmedLine = line.trim();

    if (trimmedLine && !trimmedLine.startsWith('#')) {
      const [key, ...valueParts] = trimmedLine.split('=');

      if (key && valueParts.length > 0) {
        const value = valueParts.join('=').trim();

        // Validate variable name format
        if (!/^[A-Z_][A-Z0-9_]*$/.test(key)) {
          log(`❌ Line ${index + 1}: Invalid variable name "${key}"`, 'red');
          log('   Must contain only uppercase letters, numbers, and underscores', 'yellow');
          hasErrors = true;
        } else {
          envVars[key] = value;
        }
      } else if (key) {
        log(`⚠️  Line ${index + 1}: Empty value for "${key}"`, 'yellow');
        hasWarnings = true;
      }
    }
  });

  log('\n📋 Configuration Analysis:', 'blue');

  // Validate required variables
  const requiredVars = ['PORT'];
  requiredVars.forEach(varName => {
    if (!envVars[varName]) {
      log(`❌ Missing required variable: ${varName}`, 'red');
      hasErrors = true;
    }
  });

  // Validate paths
  const pathVars = ['VITE_BASE_PATH', 'API_BASE_PATH', 'WS_BASE_PATH'];
  pathVars.forEach(varName => {
    if (envVars[varName]) {
      const path = envVars[varName];
      if (path !== '' && !path.startsWith('/')) {
        log(`❌ ${varName} must start with "/": ${path}`, 'red');
        hasErrors = true;
      } else if (varName === 'VITE_BASE_PATH') {
        // VITE_BASE_PATH should end with "/" for proper routing
        if (path !== '' && !path.endsWith('/')) {
          log(`⚠️  ${varName} should end with "/" for proper routing: ${path}`, 'yellow');
          hasWarnings = true;
        }
      } else {
        // Other paths should not end with "/"
        if (path.length > 1 && path.endsWith('/')) {
          log(`⚠️  ${varName} should not end with "/": ${path}`, 'yellow');
          hasWarnings = true;
        }
      }
    }
  });

  // Validate ports
  const portVars = ['PORT', 'VITE_PORT'];
  portVars.forEach(varName => {
    if (envVars[varName]) {
      const port = parseInt(envVars[varName]);
      if (isNaN(port) || port < 1 || port > 65535) {
        log(`❌ ${varName} must be a valid port (1-65535): ${envVars[varName]}`, 'red');
        hasErrors = true;
      }
    }
  });

  // Check for potential conflicts
  log('\n🔍 Conflict Analysis:', 'blue');

  const basePath = envVars.VITE_BASE_PATH || '';
  const apiBasePath = envVars.API_BASE_PATH || '/api';

  if (basePath && apiBasePath === '/api') {
    log('⚠️  Using default API path "/api" with custom base path', 'yellow');
    log('   Consider setting API_BASE_PATH to avoid conflicts', 'yellow');
    hasWarnings = true;
  }

  // Show current configuration
  log('\n📊 Current Configuration:', 'blue');
  log(`   Base Path: ${basePath || '(root)'}`);
  log(`   API Path: ${apiBasePath}`);
  log(`   WebSocket Path: ${envVars.WS_BASE_PATH || '(same as base)'}`);
  log(`   Server Port: ${envVars.PORT || '3001'}`);
  log(`   Frontend Port: ${envVars.VITE_PORT || '5173'}`);

  // Summary
  log('\n📝 Summary:', 'bold');
  if (hasErrors) {
    log('❌ Configuration has errors. Please fix them before starting the server.', 'red');
    return false;
  } else if (hasWarnings) {
    log('⚠️  Configuration has warnings. The server may work, but review these issues.', 'yellow');
    return true;
  } else {
    log('✅ Configuration looks good!', 'green');
    return true;
  }
}

// Run validation
if (import.meta.url === `file://${process.argv[1]}`) {
  const isValid = validateConfig();
  process.exit(isValid ? 0 : 1);
}

export { validateConfig };