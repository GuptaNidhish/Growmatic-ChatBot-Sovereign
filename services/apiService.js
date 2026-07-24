const fs = require('fs');
const path = require('path');
const axios = require('axios');
const precomputeService = require('./precomputeService');

const APIS = {
  high_battery_usage_count:         "https://admin-dashboard.grow-matic.com/api/v1/dashboard/high-battery-usage-count",
  good_usage_onoff_duty_count:      "https://admin-dashboard.grow-matic.com/api/v1/dashboard/good-usage-onoff-duty-count",
  missing_gps_sessions:             "https://admin-dashboard.grow-matic.com/api/v1/dashboard/missing-gps-sessions",
  app_version_use_count:            "https://admin-dashboard.grow-matic.com/api/v1/dashboard/app-version-use-count",
  notification_events:              "https://admin-dashboard.grow-matic.com/api/v1/event/notification",
  missing_gps_events:               "https://admin-dashboard.grow-matic.com/api/v1/event/missing-gps",
  bad_app_settings:                 "https://admin-dashboard.grow-matic.com/api/v1/event/bad-app-settings",
  good_distance_sessions_count:     "https://admin-dashboard.grow-matic.com/api/v1/dashboard/good-distance-sessions-count",
  start_with_low_battery_count:     "https://admin-dashboard.grow-matic.com/api/v1/dashboard/start-with-low-battery-count",
  tenant:                           "https://admin-dashboard.grow-matic.com/api/tenant",
  user_profile:                     "https://admin-dashboard.grow-matic.com/api/user/profile",
  tenant_config_count:              "https://admin-dashboard.grow-matic.com/api/v1/dashboard/tenant-config-count",
  most_on_duty_users:               "https://admin-dashboard.grow-matic.com/api/v1/dashboard/most-on-duty-users",
  cumulative_tenant_count_history:  "https://admin-dashboard.grow-matic.com/api/v1/dashboard/cumulative-tenant-count-history",
  all_tenants:                      "https://admin-dashboard.grow-matic.com/api/tenants/get-all-tenants",
  tenant_list:                      "https://admin-dashboard.grow-matic.com/api/v1/dashboard/tenant-list",
  last_synced:                      "https://admin-dashboard.grow-matic.com/api/v1/live-sessions/last-synced",
  gps_tracking_history:             "https://admin-dashboard.grow-matic.com/api/v1/event/gps-tracking-history",
  gps_tracking_report:              "https://admin-dashboard.grow-matic.com/api/v1/event/gps-tracking-report",
  live_sessions_list:               "https://admin-dashboard.grow-matic.com/api/v1/live-sessions/list",
  live_sessions_export:             "https://admin-dashboard.grow-matic.com/api/v1/live-sessions/export",
  app_version_use_list:             "https://admin-dashboard.grow-matic.com/api/v1/dashboard/app-version-use-list",
  unique_users_report:              "https://admin-dashboard.grow-matic.com/api/v1/dashboard/unique-users-report",
  most_affected_users:              "https://admin-dashboard.grow-matic.com/api/v1/dashboard/most-affected-users",
  tenant_wise_missing_gps:          "https://admin-dashboard.grow-matic.com/api/v1/dashboard/tenant-wise-missing-gps",
  tenant_wise_severe_sessions:      "https://admin-dashboard.grow-matic.com/api/v1/dashboard/tenant-wise-severe-sessions",
  tenant_wise_users_low_battery:    "https://admin-dashboard.grow-matic.com/api/v1/dashboard/tenant-wise-users-with-low-battery",
  tenant_wise_high_battery_usage:   "https://admin-dashboard.grow-matic.com/api/v1/dashboard/tenant-wise-high-battery-usage",
  sessions_report:                  "https://admin-dashboard.grow-matic.com/api/v1/dashboard/sessions-report",
  bad_app_settings_count_history:   "https://admin-dashboard.grow-matic.com/api/v1/dashboard/bad-app-settings-count-history",
  distance_cal:                     "https://admin-dashboard.grow-matic.com/api/v1/dashboard/distance-cal",
  spn_work_count:                   "https://admin-dashboard.grow-matic.com/api/v1/dashboard/spn-work-count",
  user_count_device_wise:           "https://admin-dashboard.grow-matic.com/api/v1/dashboard/user-count-device-wise",
  most_travelled_users:             "https://admin-dashboard.grow-matic.com/api/v1/dashboard/most-travelled-users",
  most_gps_collected_users:         "https://admin-dashboard.grow-matic.com/api/v1/dashboard/most-gps-collected-users",
  most_battery_drainage:            "https://admin-dashboard.grow-matic.com/api/v1/dashboard/most-battery-drainage",
  most_odometer_sessions:           "https://admin-dashboard.grow-matic.com/api/v1/dashboard/most-odometer-sessions",
  notification_report:              "https://admin-dashboard.grow-matic.com/api/v1/event/notification-report",
  bad_app_settings_report:          "https://admin-dashboard.grow-matic.com/api/v1/event/bad-app-settings-report",
  missing_gps_report:               "https://admin-dashboard.grow-matic.com/api/v1/event/missing-gps-report",
  live_sessions_export_last_synced: "https://admin-dashboard.grow-matic.com/api/v1/live-sessions/export-last-synced"
};

const COOKIES = {
  "userId": "s%3A63490c42252ad0001b2051f8.0tEzEBbNxKErXgsa3p8votxAzi2ayGgrw8H0cFSu5dc",
  "express:sess": "eyJwYXNzcG9ydCI6eyJ1c2VyIjoiNjM0OTBjNDIyNTJhZDAwMDFiMjA1MWY4In19",
  "express:sess.sig": "T2dUQ0VJlNBxraZjV0ckmbC9qkE",
  "access_token": "s%3AJ7LJcgKA1DfhMQSAs6KWqdKEN9BQIxvII6Yiou5lnB71jA19lX7aZ4HAN4mpAHyB.lLNR22p3B%2Bl4eHUw%2FgcbKoyvWmUHSfp5VcdjtAkT67c"
};

const cookieHeaderString = Object.entries(COOKIES)
  .map(([k, v]) => `${k}=${v}`)
  .join('; ');

const HEADERS = {
  "Content-Type": "application/json",
  "Accept": "application/json, text/plain, */*",
  "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Cookie": cookieHeaderString
};

let tenantOptionsCache = null;
let userProfileCache = null;

function getFromToDates(days = 30) {
  const now = new Date();
  const toDate = now.toISOString();
  const from = new Date();
  from.setDate(now.getDate() - days);
  const fromDate = from.toISOString();
  return { fromDate, toDate };
}

function filterAndTrimData(key, data, tenantId, limit = 50) {
  if (!data) return data;
  
  if (Array.isArray(data)) {
    let list = data;
    if (list.length > 0 && typeof list[0] === 'object') {
      if ('tenantId' in list[0]) {
        list = list.filter(item => String(item.tenantId) === String(tenantId));
      }
    }
    
    if (key === 'all_tenants') {
      list = list.map(item => ({
        id: item.id,
        name: item.name,
        domain: item.domain,
        status: item.status,
        batteryOptimized: item.batteryOptimized,
        trackingFrequency: item.trackingFrequency,
        totalActiveUser: item.totalActiveUser,
        totalOnDutyLastWeek: item.totalOnDutyLastWeek
      }));
    }
    
    if (list.length > limit) {
      list = list.slice(0, limit);
    }
    return list;
  } else if (typeof data === 'object') {
    const newObj = {};
    for (const [k, v] of Object.entries(data)) {
      if ((k === 'data' || k === 'records') && Array.isArray(v)) {
        newObj[k] = filterAndTrimData(key, v, tenantId, limit);
      } else {
        newObj[k] = v;
      }
    }
    return newObj;
  }
  return data;
}

function trimUniqueIds(data, maxIds = 10) {
  if (!data) return data;
  if (Array.isArray(data)) {
    return data.map(item => trimUniqueIds(item, maxIds));
  } else if (typeof data === 'object') {
    const trimmed = {};
    for (const [k, v] of Object.entries(data)) {
      if (['ids', 'uniqueUserIds', 'uniqueUsersIds', 'totalCountIds'].includes(k) && Array.isArray(v)) {
        if (v.length > maxIds) {
          trimmed[k] = v.slice(0, maxIds).concat([`... (${v.length - maxIds} more)`]);
        } else {
          trimmed[k] = v;
        }
      } else {
        trimmed[k] = trimUniqueIds(v, maxIds);
      }
    }
    return trimmed;
  }
  return data;
}

async function getTenantOptions(forceCached = false) {
  if (tenantOptionsCache) return tenantOptionsCache;
  try {
    const resp = await axios.get(APIS.tenant_list, { headers: HEADERS, timeout: 5000 });
    if (resp.status === 200 && resp.data && resp.data.result === 0) {
      const tenants = resp.data.data || [];
      tenantOptionsCache = tenants
        .filter(t => t.id !== undefined)
        .map(t => [String(t.id), `${t.id} - ${t.name || t.domain}`]);
      if (tenantOptionsCache.length > 0) return tenantOptionsCache;
    }
  } catch (e) {
    console.error('Live tenant list fetch failed:', e.message);
    throw e;
  }
  throw new Error('Failed to retrieve tenant options from API');
}

async function getUserProfile(forceCached = false) {
  if (userProfileCache) return userProfileCache;
  try {
    const resp = await axios.get(APIS.user_profile, { headers: HEADERS, timeout: 5000 });
    if (resp.status === 200 && resp.data) {
      userProfileCache = resp.data;
      return userProfileCache;
    }
  } catch (e) {
    console.error('Live user profile fetch failed:', e.message);
    throw e;
  }
  throw new Error('Failed to retrieve user profile from API');
}

function engineerFeatures(apiData, dateRangeDays) {
  for (const [endpoint, data] of Object.entries(apiData)) {
    if (!data || typeof data !== 'object') continue;
    
    let actualDays = dateRangeDays;
    if (endpoint === 'most_on_duty_users') {
      actualDays = 7;
    } else {
      const metadata = data.__metadata__;
      const sentPayload = metadata?.sent_payload || data.sent_payload;
      if (sentPayload && sentPayload.fromDate && sentPayload.toDate) {
        try {
          const fromDt = new Date(sentPayload.fromDate);
          const toDt = new Date(sentPayload.toDate);
          const diffDays = Math.ceil((toDt - fromDt) / (1000 * 60 * 60 * 24));
          if (diffDays > 0) actualDays = diffDays;
        } catch (e) {}
      }
    }

    const payloadData = data.data || data.payload || data;
    
    if (endpoint === 'most_on_duty_users') {
      let records = null;
      if (Array.isArray(payloadData)) {
        records = payloadData;
      } else if (payloadData && Array.isArray(payloadData.data)) {
        records = payloadData.data;
      }
      
      if (records) {
        records.sort((a, b) => (b.totalOnDutyLastWeek || 0) - (a.totalOnDutyLastWeek || 0));
        records.forEach((item, i) => {
          if (item && typeof item === 'object') {
            item.rank = i + 1;
            const weekly = item.totalOnDutyLastWeek || 0;
            item.estimatedDailyAverageOnDutyHours = Math.round((weekly / actualDays) * 100) / 100;
          }
        });
      }
    }

    const categoryEndpoints = [
      'good_usage_onoff_duty_count', 'high_battery_usage_count', 'missing_gps_sessions',
      'app_version_use_count', 'good_distance_sessions_count', 'start_with_low_battery_count'
    ];
    if (categoryEndpoints.includes(endpoint)) {
      let records = null;
      if (payloadData && typeof payloadData === 'object') {
        records = payloadData.records || payloadData.data;
      } else if (Array.isArray(payloadData)) {
        records = payloadData;
      }
      if (Array.isArray(records)) {
        records.forEach(item => {
          if (item && typeof item === 'object') {
            const totalSessions = item.totalSessions || 0;
            const uniqueUsers = item.uniqueUsers || 0;
            const denominator = Math.max(actualDays, 1);
            item.estimatedSessionsPerDay = Math.round((totalSessions / denominator) * 100) / 100;
            item.estimatedUniqueUsersPerDay = Math.round((uniqueUsers / denominator) * 100) / 100;
            if (uniqueUsers > 0) {
              item.averageSessionsPerUser = Math.round((totalSessions / uniqueUsers) * 100) / 100;
            }
          }
        });
      }
    }
  }
  return apiData;
}

async function fetchApiData(
  endpointKeys,
  tenantId,
  dateRangeDays,
  pageSize = 50,
  forceCached = false,
  query = ''
) {
  const results = {};
  
  try {
    await getTenantOptions();
  } catch (e) {
    console.warn('Could not populate tenant options:', e.message);
  }

  const { fromDate, toDate } = getFromToDates(dateRangeDays);
  const postAnalyticsEndpoints = [
    "high_battery_usage_count", "good_usage_onoff_duty_count", "missing_gps_sessions",
    "app_version_use_count", "good_distance_sessions_count", "start_with_low_battery_count",
    "most_on_duty_users", "app_version_use_list", "unique_users_report", "most_affected_users",
    "tenant_wise_missing_gps", "tenant_wise_severe_sessions", "tenant_wise_users_low_battery",
    "tenant_wise_high_battery_usage", "sessions_report", "bad_app_settings_count_history",
    "distance_cal", "spn_work_count", "user_count_device_wise", "most_travelled_users",
    "most_gps_collected_users", "most_battery_drainage", "most_odometer_sessions"
  ];
  const postEventEndpoints = [
    "notification_events", "missing_gps_events", "bad_app_settings",
    "notification_report", "bad_app_settings_report", "missing_gps_report",
    "gps_tracking_history", "gps_tracking_report"
  ];

  for (const key of endpointKeys) {
    const url = APIS[key];
    if (!url) {
      results[key] = { error: `Unknown endpoint key: ${key}`, __data_source__: "error" };
      continue;
    }

    try {
      let resp;
      if (postAnalyticsEndpoints.includes(key)) {
        const isTenantWise = key.startsWith('tenant_wise_');
        const payload = isTenantWise
          ? { fromDate, toDate }
          : { tenantId: String(tenantId), fromDate, toDate };
        resp = await axios.post(url, payload, { headers: HEADERS, timeout: 15000 });
      } else if (postEventEndpoints.includes(key)) {
        let payload = { tenantId: String(tenantId), fromDate, toDate, page: 1, limit: pageSize, skip: 0 };
        if (key === 'gps_tracking_history' && query) {
          const userMatch = query.match(/user\s+([a-zA-Z0-9_-]+)/i) || query.match(/for\s+([a-zA-Z0-9_-]+)/i);
          const userVal = userMatch ? userMatch[1] : 'harish_krystal';
          payload = { userId: userVal, fromDate, toDate, skip: 0, limit: pageSize };
        }
        resp = await axios.post(url, payload, { headers: HEADERS, timeout: 15000 });
      } else if (key === 'cumulative_tenant_count_history') {
        const payload = { fromDate, toDate };
        resp = await axios.post(url, payload, { headers: HEADERS, timeout: 15000 });
      } else if (key === 'all_tenants') {
        resp = await axios.post(url, {}, { headers: HEADERS, timeout: 15000 });
      } else if (key === 'last_synced') {
        const tidVal = isNaN(Number(tenantId)) ? tenantId : Number(tenantId);
        const payload = { tenantId: tidVal, order: [], skip: 0, limit: pageSize };
        resp = await axios.post(url, payload, { headers: HEADERS, timeout: 15000 });
      } else if (key === 'live_sessions_list') {
        const payload = { tenantId: String(tenantId), skip: 0, limit: pageSize };
        resp = await axios.post(url, payload, { headers: HEADERS, timeout: 15000 });
      } else {
        resp = await axios.get(url, { headers: HEADERS, timeout: 15000 });
      }

      if (resp.status !== 200) {
        throw new Error(`HTTP status: ${resp.status}`);
      }

      const respJson = resp.data;
      if (respJson && typeof respJson === 'object') {
        if (respJson.result === -1 || respJson.errorMessage) {
          throw new Error(`SQL/Internal Service Error: ${JSON.stringify(respJson)}`);
        }
      }

      let filtered = filterAndTrimData(key, respJson, tenantId, pageSize);
      filtered = trimUniqueIds(filtered);
      
      if (filtered && typeof filtered === 'object') {
        filtered.__data_source__ = 'live';
      } else {
        filtered = { data: filtered, __data_source__: 'live' };
      }
      results[key] = filtered;

    } catch (e) {
      console.error(`Live fetch failed for ${key}: ${e.message}`);
      results[key] = {
        error: `Live fetch failed: ${e.message}`,
        __data_source__: 'error'
      };
    }
  }

  return engineerFeatures(results, dateRangeDays);
}

module.exports = {
  fetchApiData,
  getTenantOptions,
  getUserProfile
};
