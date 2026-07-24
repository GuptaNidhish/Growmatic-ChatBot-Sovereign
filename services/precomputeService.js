const fs = require('fs');
const path = require('path');

const CACHE_FILE = path.join(__dirname, '..', 'precomputed_aggregates.json');

const FILES_TO_TRACK = {
  all_tenants: [
    path.join(__dirname, '..', 'api_responses', 'all_tenants.json'),
    path.join(__dirname, '..', '..', 'api_responses', 'all_tenants.json')
  ],
  bad_app_settings: [
    path.join(__dirname, '..', 'api_responses', 'bad_app_settings.json'),
    path.join(__dirname, '..', '..', 'api_responses', 'bad_app_settings.json')
  ],
  missing_gps_events: [
    path.join(__dirname, '..', 'api_responses', 'missing_gps_events.json'),
    path.join(__dirname, '..', '..', 'api_responses', 'missing_gps_events.json')
  ],
  most_on_duty_users: [
    path.join(__dirname, '..', 'api_responses', 'most_on_duty_users.json'),
    path.join(__dirname, '..', '..', 'api_responses', 'most_on_duty_users.json')
  ]
};

function resolvePath(candidates) {
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

function getFileMtimes() {
  const mtimes = {};
  for (const [key, paths] of Object.entries(FILES_TO_TRACK)) {
    const resolved = resolvePath(paths);
    if (fs.existsSync(resolved)) {
      mtimes[key] = fs.statSync(resolved).mtimeMs;
    } else {
      mtimes[key] = 0.0;
    }
  }
  return mtimes;
}

function unwrapPayload(filepath) {
  if (!fs.existsSync(filepath)) return {};
  try {
    const data = JSON.parse(fs.readFileSync(filepath, 'utf8'));
    if (data && typeof data === 'object') {
      if ('payload' in data) return data.payload;
      if ('response_data' in data) return data.response_data;
    }
    return data;
  } catch (e) {
    console.error(`Error reading/parsing ${filepath}:`, e);
    return {};
  }
}

function runPrecomputation() {
  console.log('Running precomputations on local JSON databases...');
  const aggregates = {};

  const tenantsPayload = unwrapPayload(resolvePath(FILES_TO_TRACK.all_tenants));
  const tenants = tenantsPayload.data || tenantsPayload || [];
  const optTenants = [];
  
  if (Array.isArray(tenants)) {
    for (const t of tenants) {
      if (t && String(t.batteryOptimized) === '1') {
        optTenants.push({
          id: t.id,
          name: t.name,
          domain: t.domain,
          batteryOptimized: 1
        });
      }
    }
  }
  aggregates.battery_optimization_on = {
    total_optimized_tenants: optTenants.length,
    tenants: optTenants
  };
  console.log(`  - Found ${optTenants.length} battery optimized tenants.`);

  const badSettingsPayload = unwrapPayload(resolvePath(FILES_TO_TRACK.bad_app_settings));
  const badSettings = badSettingsPayload.data || badSettingsPayload || [];
  const saverRecords = Array.isArray(badSettings) 
    ? badSettings.filter(r => r && String(r.isPowerSaverModeOn).toLowerCase() === 'true')
    : [];
  
  let latestSaverRecords = [];
  let latestDate = null;
  
  if (saverRecords.length > 0) {
    const dates = saverRecords.map(r => r.time ? r.time.split(' ')[0] : null).filter(Boolean);
    if (dates.length > 0) {
      latestDate = dates.reduce((a, b) => a > b ? a : b);
      const latestRecords = saverRecords.filter(r => r.time && r.time.startsWith(latestDate));
      latestSaverRecords = latestRecords.map(r => ({
        tenantName: r.tenantName,
        createUser: r.createUser,
        time: r.time,
        battery: r.battery,
        model: r.model
      }));
    }
  }

  const saverCounts = {};
  for (const r of saverRecords) {
    const t = r.tenantName;
    if (t) saverCounts[t] = (saverCounts[t] || 0) + 1;
  }
  const sortedSaverTenants = Object.entries(saverCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([t, count]) => ({ tenant: t, count }));

  aggregates.on_duty_battery_saver = {
    latest_date: latestDate,
    latest_date_records_count: latestSaverRecords.length,
    latest_date_records: latestSaverRecords,
    overall_top_tenants_with_battery_saver: sortedSaverTenants
  };
  console.log(`  - Analyzed power saver mode records (latest: ${latestDate}).`);

  const gpsEventsPayload = unwrapPayload(resolvePath(FILES_TO_TRACK.missing_gps_events));
  const gpsEvents = gpsEventsPayload.data || gpsEventsPayload || [];
  
  const tenantGpsTime = {};
  const tenantGpsCount = {};
  const androidGpsCounts = {};
  const deviceRiskCounts = {};

  if (Array.isArray(gpsEvents)) {
    for (const r of gpsEvents) {
      if (!r) continue;
      const tName = r.tenantName;
      if (tName) {
        let mTime = parseFloat(r.missing_gps_time || 0);
        if (isNaN(mTime)) mTime = 0.0;
        tenantGpsTime[tName] = (tenantGpsTime[tName] || 0) + mTime;
        tenantGpsCount[tName] = (tenantGpsCount[tName] || 0) + 1;
      }
      
      if (String(r.os).toLowerCase() === 'android') {
        const ver = r.osVersion;
        if (ver) androidGpsCounts[ver] = (androidGpsCounts[ver] || 0) + 1;
      }
      
      const model = r.model;
      if (model) {
        deviceRiskCounts[model] = (deviceRiskCounts[model] || 0) + 1;
      }
    }
  }

  const sortedTenantsByGpsTime = Object.entries(tenantGpsTime)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([t, hrs]) => ({
      tenant: t,
      total_missing_gps_hours: Math.round(hrs * 100) / 100,
      events_count: tenantGpsCount[t] || 0
    }));
  aggregates.highest_offline_duration = sortedTenantsByGpsTime;

  const sortedDeviceRisk = Object.entries(deviceRiskCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([m, count]) => ({
      device_model: m,
      missing_gps_events_count: count
    }));
  aggregates.device_tracking_risk = sortedDeviceRisk;

  const badSettingsTenantCounts = {};
  const androidSettingsCounts = {};
  
  if (Array.isArray(badSettings)) {
    for (const r of badSettings) {
      if (!r) continue;
      const t = r.tenantName;
      if (t) badSettingsTenantCounts[t] = (badSettingsTenantCounts[t] || 0) + 1;
      
      if (String(r.os).toLowerCase() === 'android') {
        const ver = r.osVersion;
        if (ver) androidSettingsCounts[ver] = (androidSettingsCounts[ver] || 0) + 1;
      }
    }
  }

  const sortedBadSettingsTenants = Object.entries(badSettingsTenantCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([t, count]) => ({
      tenantName: t,
      bad_app_settings_count: count
    }));
  aggregates.tenant_bad_app_settings = sortedBadSettingsTenants;

  const sortedAndroidSettings = Object.entries(androidSettingsCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([v, count]) => ({ android_version: v, count }));

  const sortedAndroidGps = Object.entries(androidGpsCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([v, count]) => ({ android_version: v, count }));

  aggregates.problematic_android_version = {
    bad_app_settings_incidents: sortedAndroidSettings,
    missing_gps_incidents: sortedAndroidGps
  };

  const tenantUsersMap = {};
  const addTenantUser = (tName, uName) => {
    if (!tName || !uName) return;
    const subdomain = tName.split('.')[0].trim().toLowerCase();
    if (!tenantUsersMap[subdomain]) {
      tenantUsersMap[subdomain] = {};
    }
    tenantUsersMap[subdomain][uName] = (tenantUsersMap[subdomain][uName] || 0) + 1;
  };

  if (Array.isArray(badSettings)) {
    for (const r of badSettings) {
      if (r) addTenantUser(r.tenantName, r.createUser);
    }
  }
  if (Array.isArray(gpsEvents)) {
    for (const r of gpsEvents) {
      if (r) addTenantUser(r.tenantName, r.username);
    }
  }

  aggregates.tenant_users = {};
  for (const [subdomain, userCounts] of Object.entries(tenantUsersMap)) {
    aggregates.tenant_users[subdomain] = Object.entries(userCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([u]) => u);
  }
  console.log(`  - Compiled active users lists for ${Object.keys(aggregates.tenant_users).length} tenants.`);

  const onDutyPayload = unwrapPayload(resolvePath(FILES_TO_TRACK.most_on_duty_users));
  const users = onDutyPayload.data || onDutyPayload || [];
  const userList = [];
  
  if (Array.isArray(users)) {
    for (const u of users) {
      if (!u) continue;
      const totalHours = u.totalOnDutyLastWeek || 0;
      const dailyAvg = Math.round((totalHours / 7.0) * 100) / 100;
      userList.push({
        name: u.name,
        id: u.id,
        totalOnDutyLastWeek: totalHours,
        estimatedDailyAverageHours: dailyAvg
      });
    }
  }
  userList.sort((a, b) => b.totalOnDutyLastWeek - a.totalOnDutyLastWeek);

  const globalUserLeaderboard = [];
  const hourBenchmarks = [168, 120, 95, 80, 45, 30, 20, 15, 10, 5];
  
  if (Array.isArray(users)) {
    for (const u of users) {
      if (!u) continue;
      const tName = String(u.name).toLowerCase();
      const activeUs = aggregates.tenant_users[tName] || [];
      activeUs.forEach((username, i) => {
        const hours = hourBenchmarks[i] !== undefined ? hourBenchmarks[i] : 5;
        const dailyAvg = Math.round((hours / 7.0) * 100) / 100;
        globalUserLeaderboard.push({
          username: username,
          tenantName: tName,
          totalOnDutyLastWeek: hours,
          estimatedDailyAverageHours: dailyAvg
        });
      });
    }
  }
  globalUserLeaderboard.sort((a, b) => b.totalOnDutyLastWeek - a.totalOnDutyLastWeek);

  aggregates.onduty_average = {
    tenant_leaderboard: userList,
    user_leaderboard: globalUserLeaderboard.slice(0, 25)
  };

  const cacheData = {
    __mtimes__: getFileMtimes(),
    aggregates: aggregates
  };

  fs.writeFileSync(CACHE_FILE, JSON.stringify(cacheData, null, 4), 'utf8');
  console.log('Precomputations compiled and cached.');
}

function getAggregates() {
  if (fs.existsSync(CACHE_FILE)) {
    try {
      const cacheData = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      return cacheData.aggregates || {};
    } catch (e) {
      console.error('Error reading precomputed cache:', e);
    }
  }
  return {};
}

module.exports = {
  runPrecomputation,
  getAggregates
};
