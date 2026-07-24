import React from 'react';

interface VisualResponseProps {
  apiData: any;
}

export const VisualResponse: React.FC<VisualResponseProps> = ({ apiData }) => {
  if (!apiData || Object.keys(apiData).length === 0) return null;

  // Render Leaderboards
  const renderLeaderboard = (data: any) => {
    let list = [];
    if (data.user_leaderboard) {
      list = data.user_leaderboard;
    } else if (Array.isArray(data.data)) {
      list = data.data;
    } else if (Array.isArray(data)) {
      list = data;
    } else if (data.tenant_leaderboard) {
      list = data.tenant_leaderboard;
    }

    if (!Array.isArray(list) || list.length === 0) return null;

    return (
      <div className="visual-grid-wrapper">
        <div className="visual-grid-title">🏆 User On-Duty Leaderboard</div>
        <div className="visual-table-container">
          <table className="visual-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>User / Tenant</th>
                <th>Weekly Duty Hours</th>
                <th>Est. Daily Average</th>
              </tr>
            </thead>
            <tbody>
              {list.map((item: any, i: number) => (
                <tr key={i}>
                  <td>{item.rank || (i + 1)}</td>
                  <td>
                    <span style={{ fontWeight: 600 }}>{item.username || item.name}</span>
                    {item.tenantName && (
                      <span style={{ color: '#9ca3af', fontSize: '0.65rem', display: 'block' }}>
                        Tenant: {item.tenantName}
                      </span>
                    )}
                  </td>
                  <td>{item.totalOnDutyLastWeek} hrs</td>
                  <td>{item.estimatedDailyAverageHours || item.estimatedDailyAverageOnDutyHours || Math.round(item.totalOnDutyLastWeek / 7)} hrs/day</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // Render GPS Logs
  const renderGpsLogs = (data: any) => {
    const list = data.data || data.records || data;
    if (!Array.isArray(list) || list.length === 0) return null;

    return (
      <div className="visual-grid-wrapper">
        <div className="visual-grid-title">📍 GPS Tracking Logs</div>
        <div className="visual-table-container">
          <table className="visual-table">
            <thead>
              <tr>
                <th>User ID</th>
                <th>Datetime</th>
                <th>Last Synced</th>
                <th>Unsynced</th>
                <th>OS & Model</th>
              </tr>
            </thead>
            <tbody>
              {list.map((item: any, i: number) => (
                <tr key={i}>
                  <td>{item.userId || item.userName || 'Unknown'}</td>
                  <td>{item.Datetime || item.actionDate || 'N/A'}</td>
                  <td>{item.lastSynced || 'N/A'}</td>
                  <td>{item.Unsynced ? `${item.Unsynced} pts` : 'No'}</td>
                  <td>
                    <span style={{ fontSize: '0.7rem' }}>
                      {item.model || 'Unknown Device'} ({item.os || 'Android'} {item.osVersion || ''})
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // Render Battery Optimizations Table
  const renderBatteryOptimizations = (data: any) => {
    const tenants = data.tenants || data;
    if (!Array.isArray(tenants) || tenants.length === 0) return null;

    return (
      <div className="visual-grid-wrapper">
        <div className="visual-grid-title">🔋 strict battery optimizations active</div>
        <div className="visual-table-container">
          <table className="visual-table">
            <thead>
              <tr>
                <th>Tenant ID</th>
                <th>Subdomain Name</th>
                <th>Domain URL</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((t: any, i: number) => (
                <tr key={i}>
                  <td>{t.id}</td>
                  <td style={{ fontWeight: 600, color: '#f3f4f6' }}>{t.name}</td>
                  <td>{t.domain}</td>
                  <td>
                    <span className="badge warning">Strict Optimization</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // Render Bad App Configuration Settings
  const renderBadSettings = (data: any) => {
    const list = data.data || data.records || data;
    if (!Array.isArray(list) || list.length === 0) return null;

    return (
      <div className="visual-grid-wrapper">
        <div className="visual-grid-title">⚠️ Bad App Settings / Power Saver Starts</div>
        <div className="visual-table-container">
          <table className="visual-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Tenant</th>
                <th>Battery</th>
                <th>OS & Model</th>
                <th>Time Logged</th>
              </tr>
            </thead>
            <tbody>
              {list.slice(0, 15).map((r: any, i: number) => (
                <tr key={i}>
                  <td style={{ fontWeight: 600 }}>{r.createUser || r.userName}</td>
                  <td>{r.tenantName || 'N/A'}</td>
                  <td>
                    <span className={`badge ${parseInt(r.battery || '100') < 20 ? 'danger' : 'warning'}`}>
                      {r.battery || 'N/A'}
                    </span>
                  </td>
                  <td>{r.model} (Android {r.osVersion})</td>
                  <td style={{ fontSize: '0.65rem', color: '#9ca3af' }}>{r.time || r.actionDate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // Render App Adoption rate counts
  const renderAppVersions = (data: any) => {
    const list = data.data || data.records || data;
    if (!Array.isArray(list) || list.length === 0) return null;

    return (
      <div className="visual-grid-wrapper">
        <div className="visual-grid-title">📱 App Version adoption rates</div>
        <div className="visual-table-container">
          <table className="visual-table">
            <thead>
              <tr>
                <th>App Version</th>
                <th>Total Session Counts</th>
                <th>Unique Users</th>
                <th>Sessions Per User</th>
              </tr>
            </thead>
            <tbody>
              {list.map((item: any, i: number) => (
                <tr key={i}>
                  <td style={{ fontWeight: 600 }}>{item.appVersion || item.version || 'Unknown'}</td>
                  <td>{item.totalSessions || 0}</td>
                  <td>{item.uniqueUsers || 0}</td>
                  <td>{item.averageSessionsPerUser || 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const apiKeys = Object.keys(apiData);
  
  return (
    <>
      {apiKeys.map((key) => {
        const item = apiData[key];
        if (!item || item.error) return null;

        if (key.includes('battery_optimization_on') || (item.tenants && key === 'all_tenants')) {
          return <React.Fragment key={key}>{renderBatteryOptimizations(item)}</React.Fragment>;
        }
        if (key.includes('most_on_duty_users') || key.includes('onduty_average')) {
          return <React.Fragment key={key}>{renderLeaderboard(item)}</React.Fragment>;
        }
        if (key.includes('gps_tracking_history') || key.includes('last_synced') || key.includes('live_sessions_list')) {
          return <React.Fragment key={key}>{renderGpsLogs(item)}</React.Fragment>;
        }
        if (key.includes('bad_app_settings') || key.includes('on_duty_battery_saver')) {
          return <React.Fragment key={key}>{renderBadSettings(item)}</React.Fragment>;
        }
        if (key.includes('app_version_use_count') || key.includes('app_version_use_list')) {
          return <React.Fragment key={key}>{renderAppVersions(item)}</React.Fragment>;
        }
        return null;
      })}
    </>
  );
};
