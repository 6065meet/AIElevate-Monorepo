const reporter = require('multiple-cucumber-html-reporter');
const fs = require('fs');
const path = require('path');
const glob = require('glob');

// Ensure the reports directory exists
const reportsDir = path.join(__dirname, 'cypress', 'reports', 'html');
const jsonReportDir = path.join(__dirname, 'cypress', 'reports', 'json');
const screenshotsDir = path.join(__dirname, 'cypress', 'reports', 'screenshots');

// Create all necessary directories
[reportsDir, screenshotsDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Ensure json reports directory exists
if (!fs.existsSync(jsonReportDir)) {
  fs.mkdirSync(jsonReportDir, { recursive: true });
}

console.log('Looking for JSON reports in:', jsonReportDir);
console.log('HTML report will be generated to:', reportsDir);

/**
 * Validates and sanitizes Cucumber report data
 * Fixes issues like undefined entries, missing name properties, etc.
 */
function sanitizeReportData(data) {
  if (!Array.isArray(data)) {
    return [];
  }

  return data
    .filter(feature => feature && typeof feature === 'object')
    .map(feature => {
      // Ensure feature has a name
      if (!feature.name) {
        feature.name = 'Unnamed Feature';
      }

      // Validate and sanitize elements (scenarios)
      if (Array.isArray(feature.elements)) {
        feature.elements = feature.elements
          .filter(element => element && typeof element === 'object')
          .map(element => {
            // Ensure scenario has a name
            if (!element.name) {
              element.name = 'Unnamed Scenario';
            }

            // Validate and sanitize steps
            if (Array.isArray(element.steps)) {
              element.steps = element.steps
                .filter(step => step && typeof step === 'object')
                .map(step => {
                  if (!step.name) {
                    step.name = 'Unnamed Step';
                  }
                  return step;
                });
            }

            return element;
          });
      }

      return feature;
    });
}

// Find JSON files
let jsonFiles = [];
if (fs.existsSync(jsonReportDir)) {
  jsonFiles = glob.sync(path.join(jsonReportDir, '**/*.json'));
  console.log('Found JSON files:', jsonFiles);
}

// Only generate report if JSON exists
if (jsonFiles.length > 0) {
  console.log(`\nValidating and sanitizing ${jsonFiles.length} JSON file(s)...`);

  try {
    // Process each JSON file: read, validate, and write back
    jsonFiles.forEach(file => {
      try {
        const fileContent = fs.readFileSync(file, 'utf8');
        const parsedData = JSON.parse(fileContent);
        
        // Handle both array and object responses
        const dataArray = Array.isArray(parsedData) ? parsedData : [parsedData];
        const sanitizedData = sanitizeReportData(dataArray);

        // Write sanitized data back to file
        fs.writeFileSync(file, JSON.stringify(sanitizedData, null, 2));
        console.log(`✅ Sanitized ${file}`);
      } catch (error) {
        console.warn(`⚠️  Error processing ${file}: ${error.message}`);
      }
    });

    console.log('\nGenerating HTML report...');

    reporter.generate({
      theme: 'bootstrap',
      jsonDir: jsonReportDir,
      reportPath: reportsDir,
      reportFileName: 'cucumber-report.html',
      reportSuiteAsScenarios: true,
      scenarioTimestamp: true,
      launchReport: false,
      displayDuration: true,
      pageTitle: 'Cypress Cucumber Test Report',
      reportName: 'Cypress Cucumber Test Results',
      metadata: {
        'App Version': '1.0.0',
        'Test Environment': 'Pipeline',
        'Browser': 'Chrome',
        'Platform': process.platform,
        'Executed': 'CI Pipeline',
        'Execution Time': new Date().toISOString(),
      }
    });

    console.log('\n========================================');
    console.log('✅ HTML Report Generation Completed (or partially completed)');
    console.log('📊 Report Location: cypress/reports/html/cucumber-report.html');
    console.log('📸 Screenshots: cypress/reports/screenshots/');
    console.log('========================================\n');

  } catch (error) {
    console.error('\n⚠️  HTML report generation failed, but pipeline will continue.');
    console.error('Error message:', error.message);
    
    // Optional: log full stack for debugging
    console.error('Stack trace:', error.stack);

    // IMPORTANT: do NOT fail pipeline
    process.exitCode = 0;
  }

} else {
  console.log('\n⚠️  No JSON test results found in:', jsonReportDir);
  console.log('Skipping HTML report generation.\n');
}