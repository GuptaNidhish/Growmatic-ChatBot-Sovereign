const fs = require('fs');
const path = require('path');
const precomputeService = require('./services/precomputeService');
const apiService = require('./services/apiService');
const geminiService = require('./services/geminiService');

console.log('=== Grow-Matic Backend Validation Script ===\n');

// 1. Verify Environment Variables
console.log('1. Checking Env configurations...');
require('dotenv').config();
const keys = process.env.GEMINI_API_KEYS;
if (!keys) {
  console.error('❌ Error: GEMINI_API_KEYS is missing from the .env configuration file.');
} else {
  const count = keys.split(',').length;
  console.log(`✅ Success: Found ${count} API keys in rotation pool.`);
}

// 2. Validate Precompute Services
console.log('\n2. Validating Precompute service...');
try {
  const aggs = precomputeService.getAggregates();
  if (aggs && aggs.battery_optimization_on && aggs.tenant_users) {
    console.log(`✅ Success: Precompute parsed successfully.`);
    console.log(`   - Tenants with Battery Opt ON: ${aggs.battery_optimization_on.total_optimized_tenants}`);
    console.log(`   - Tenants subdomains indexed: ${Object.keys(aggs.tenant_users).length}`);
  } else {
    throw new Error('Precomputation fields missing from cache.');
  }
} catch (e) {
  console.error(`❌ Error during precomputations: ${e.message}`);
}

// 3. Test API Service caching
console.log('\n3. Validating API Service caches...');
(async () => {
  try {
    const profile = await apiService.getUserProfile(true);
    console.log(`✅ Success: User profile cached: ${profile.displayName}`);
    
    const tenants = await apiService.getTenantOptions(true);
    console.log(`✅ Success: Tenant dropdown options resolved: ${tenants.length} options.`);
    
    const sampleData = await apiService.fetchApiData(
      ['most_on_duty_users'], 
      '370', 
      30, 
      10, 
      true, 
      'Who spent the most time on duty?'
    );
    if (sampleData && sampleData.most_on_duty_users) {
      console.log('✅ Success: API proxying and fallback logic verified.');
    } else {
      throw new Error('Failed to load sample leaderboard data.');
    }
    console.log('\n🎉 ALL MOCK SERVICE CHECKS COMPLETED SUCCESSFULLY!');
  } catch (e) {
    console.error(`❌ Error in API service test: ${e.message}`);
  }
})();
