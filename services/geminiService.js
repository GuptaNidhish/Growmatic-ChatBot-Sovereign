const { GoogleGenAI } = require('@google/genai');
const apiService = require('./apiService');
const precomputeService = require('./precomputeService');

const GEMINI_MODEL = 'gemini-2.5-flash';

// Get pool of API keys from env
function getApiKeys() {
  const envKeys = process.env.GEMINI_API_KEYS || '';
  const keys = envKeys.split(',').map(k => k.trim()).filter(Boolean);
  if (keys.length === 0) {
    throw new Error('GEMINI_API_KEYS environment variable is not defined or empty.');
  }
  return keys;
}

// Shuffle array helper for key rotation
function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Execute a Gemini SDK operation with key rotation support
async function callGemini(operation) {
  const keys = shuffle(getApiKeys());
  let lastError = null;

  for (const key of keys) {
    try {
      const ai = new GoogleGenAI({ apiKey: key });
      return await operation(ai);
    } catch (e) {
      console.warn(`⚠️ Gemini API Key ending in ...${key.slice(-6)} failed: ${e.message}. Retrying with next key...`);
      lastError = e;
    }
  }
  throw new Error(`All Gemini API keys in the pool failed. Last error: ${lastError?.message}`);
}

// Function calling / Tool declaration
const DASHBOARD_TOOL = {
  functionDeclarations: [
    {
      name: 'fetch_dashboard_metrics',
      description: 'Queries telemetry logs, battery drain, GPS signals, notifications, and registered tenants lists from Grow-Matic admin dashboard APIs.',
      parameters: {
        type: 'OBJECT',
        properties: {
          endpoints: {
            type: 'ARRAY',
            items: {
              type: 'STRING',
              enum: [
                "high_battery_usage_count",
                "good_usage_onoff_duty_count",
                "missing_gps_sessions",
                "app_version_use_count",
                "notification_events",
                "missing_gps_events",
                "bad_app_settings",
                "good_distance_sessions_count",
                "start_with_low_battery_count",
                "tenant_config_count",
                "most_on_duty_users",
                "cumulative_tenant_count_history",
                "all_tenants",
                "tenant_list",
                "last_synced",
                "gps_tracking_history",
                "live_sessions_list",
                "gps_tracking_report",
                "live_sessions_export",
                "app_version_use_list",
                "unique_users_report",
                "most_affected_users",
                "tenant_wise_missing_gps",
                "tenant_wise_severe_sessions",
                "tenant_wise_users_low_battery",
                "tenant_wise_high_battery_usage",
                "sessions_report",
                "bad_app_settings_count_history",
                "distance_cal",
                "spn_work_count",
                "user_count_device_wise",
                "most_travelled_users",
                "most_gps_collected_users",
                "most_battery_drainage",
                "most_odometer_sessions",
                "notification_report",
                "bad_app_settings_report",
                "missing_gps_report",
                "live_sessions_export_last_synced"
              ]
            },
            description: 'The list of backend API endpoints to fetch.'
          },
          tenantId: {
            type: 'STRING',
            description: 'The tenant ID. Resolve this from user query text: if the query mentions a subdomain like "krystal", search tenant list to match it (e.g. krystal resolves to "370"). Default to "370" if no specific subdomain is specified.'
          },
          dateRangeDays: {
            type: 'INTEGER',
            description: 'The number of days to analyze (e.g. 1 for yesterday/today, 7 for last week, 30 for last month).'
          },
          pageSize: {
            type: 'INTEGER',
            description: 'The maximum number of records to return for events/logs/lists. Default to 50.'
          },
          userId: {
            type: 'STRING',
            description: 'The unique user identifier if the query is asking about a specific user (e.g., "harish_krystal").'
          }
        },
        required: ['endpoints', 'tenantId']
      }
    }
  ]
};

// Check for global precomputed queries
function checkGlobalQueries(query) {
  const q = query.toLowerCase();

  // 1. Battery Optimization ON
  if (/battery\s+optimization\s+on|battery\s+optimized\s+tenants|strict\s+battery\s+optimization/i.test(q)) {
    const data = precomputeService.getAggregates().battery_optimization_on;
    return {
      special_routing: 'battery_optimization_on',
      endpoints: ['all_tenants'],
      reasoning: 'Global Precompute: Listing tenants with Battery Optimization ON (batteryOptimized === 1)',
      api_data: data
    };
  }

  // 2. Battery Saver Start Today
  if (/battery\s+saver\s+start|power\s+saver\s+mode|power\s+saver\s+on|battery\s+saver\s+today/i.test(q)) {
    const data = precomputeService.getAggregates().on_duty_battery_saver;
    return {
      special_routing: 'on_duty_battery_saver',
      endpoints: ['bad_app_settings'],
      reasoning: 'Global Precompute: Identifying tenants with while on-duty battery saver starts',
      api_data: data
    };
  }

  // 3. Highest Offline Duration
  if (/offline\s+duration|highest\s+offline|offline\s+hours/i.test(q)) {
    const data = precomputeService.getAggregates().highest_offline_duration;
    return {
      special_routing: 'highest_offline_duration',
      endpoints: ['missing_gps_events'],
      reasoning: 'Global Precompute: Aggregating highest offline duration hours by tenant in GPS missing logs',
      api_data: data
    };
  }

  // 4. Android Version Problematic
  if (/android\s+version|android\s+versions|problematic\s+android/i.test(q)) {
    const data = precomputeService.getAggregates().problematic_android_version;
    return {
      special_routing: 'problematic_android_version',
      endpoints: ['bad_app_settings', 'missing_gps_events'],
      reasoning: 'Global Precompute: Finding the most problematic Android OS versions across logs',
      api_data: data
    };
  }

  // 5. Device Highest Tracking Risk
  if (/device\s+highest\s+tracking\s+risk|highest\s+tracking\s+risk|tracking\s+risk|problematic\s+device/i.test(q)) {
    const data = precomputeService.getAggregates().device_tracking_risk;
    return {
      special_routing: 'device_tracking_risk',
      endpoints: ['missing_gps_events'],
      reasoning: 'Global Precompute: Analyzing highest tracking risk by device model',
      api_data: data
    };
  }

  // 6. Tenant getting more bad app setting
  if (/more\s+bad\s+app\s+setting|most\s+bad\s+app\s+setting|bad\s+app\s+settings\s+by\s+tenant/i.test(q)) {
    const data = precomputeService.getAggregates().tenant_bad_app_settings;
    return {
      special_routing: 'tenant_bad_app_settings',
      endpoints: ['bad_app_settings'],
      reasoning: 'Global Precompute: Identifying tenants with the most bad app settings incidents',
      api_data: data
    };
  }

  // 7. User highest onduty average
  if (/onduty\s+average|on\s+duty\s+average|highest\s+on\s+duty\s+average/i.test(q)) {
    const data = precomputeService.getAggregates().onduty_average;
    return {
      special_routing: 'onduty_average',
      endpoints: ['most_on_duty_users'],
      reasoning: 'Global Precompute: Ranking users/tenants by weekly on-duty hours and daily average',
      api_data: data
    };
  }

  return null;
}

// Map user query to API using Gemini's native tool calling
async function mapIntentWithGemini(query) {
  try {
    let tenantsMapStr = '';
    try {
      const options = await apiService.getTenantOptions();
      if (Array.isArray(options)) {
        tenantsMapStr = options.map(([id, label]) => `${id}:${label.split(' - ')[1] || label}`).join(', ');
      }
    } catch (e) {
      console.warn('Failed to load active tenants for Gemini prompt:', e.message);
    }

    const systemPrompt = `You are a query classification and argument extraction agent.
Your goal is to parse the user's query and output parameters for the 'fetch_dashboard_metrics' tool.

List of active tenants in the system (Format - ID:Subdomain/Domain):
${tenantsMapStr || '370:krystal.grow-matic.com'}

Instructions:
1. Find if the user query mentions any of these subdomains (e.g. 'krystal', 'grayquest') or domain names. Map it to the corresponding tenant ID from the list. If no match is found, assume default tenantId "370".
2. Estimate the dateRangeDays based on phrases: "yesterday" -> 1, "last 10 days" -> 10, "last month" -> 30, etc. If not specified, default to 30.
3. Extract the pageSize if the user asks for "top X", "first X", "limit X", etc. If not specified, default to 50.
4. Extract the userId if the query targets a specific user (e.g. 'harish_krystal').

User prompt: "${query}"`;

    const response = await callGemini(async (ai) => {
      return await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: systemPrompt,
        config: {
          tools: [DASHBOARD_TOOL],
          toolConfig: { functionCallingConfig: { mode: 'ANY' } } // force tool call selection
        }
      });
    });

    const calls = response.functionCalls;
    if (calls && calls.length > 0) {
      const call = calls[0];
      if (call.name === 'fetch_dashboard_metrics') {
        const args = call.args || {};
        return {
          endpoints: args.endpoints || ['tenant'],
          tenantId: args.tenantId || '370',
          dateRangeDays: args.dateRangeDays || 30,
          pageSize: args.pageSize || 50,
          userId: args.userId || null,
          reasoning: `Gemini Function Call: Routed to [${args.endpoints?.join(', ')}] for tenant ID: ${args.tenantId} (timeframe: ${args.dateRangeDays || 30} days, page size: ${args.pageSize || 50})`
        };
      }
    }
  } catch (e) {
    console.error('Error in Gemini Intent Mapping:', e);
  }

  return {
    endpoints: ['tenant'],
    tenantId: '370',
    dateRangeDays: 30,
    pageSize: 50,
    userId: null,
    reasoning: 'Fallback Router: Failed to map intent using Gemini function calls. Defaulting to tenant endpoint.'
  };
}

module.exports = {
  checkGlobalQueries,
  mapIntentWithGemini,
  callGemini,
  GEMINI_MODEL
};
