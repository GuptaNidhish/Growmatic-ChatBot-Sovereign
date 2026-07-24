import { useState, useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import { ChatInterface } from './components/ChatInterface';

interface UserProfile {
  displayName: string;
  email: string;
  avatar: string;
  roles: Record<string, boolean>;
}

function App() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isConnected, setIsConnected] = useState(true);

  // Fetch initial profile
  useEffect(() => {
    const initData = async () => {
      try {
        const profileResp = await fetch('/api/profile');
        if (profileResp.ok) {
          const profileData = await profileResp.json();
          setProfile(profileData);
        }
        setIsConnected(true);
      } catch (e) {
        console.error('Failed to initialize connection to API backend:', e);
        setIsConnected(false);
      }
    };
    initData();
  }, []);

  const getActiveRole = () => {
    if (!profile || !profile.roles) return 'Administrator';
    return Object.keys(profile.roles).filter(r => profile.roles[r])[0] || 'Admin';
  };

  return (
    <div className="app-container">
      {/* App Header */}
      <header className="app-header">
        <div className="logo-section">
          <div className="logo-icon">
            <Sparkles size={22} color="#ffffff" />
          </div>
          <div className="logo-text">
            <h1>Grow-Matic Intelligence Portal</h1>
            <span>
              <div className={`status-dot ${isConnected ? 'active' : ''}`} />
              {isConnected ? 'Connected to Grow-Matic API Service' : 'Backend offline'}
            </span>
          </div>
        </div>

        {/* Profile Card */}
        <div className="user-profile">
          <div className="profile-avatar">
            {profile?.displayName ? profile.displayName.charAt(0) : 'A'}
          </div>
          <div className="profile-info">
            <span className="profile-name">{profile?.displayName || 'Administrator'}</span>
            <span className="profile-role">{getActiveRole()}</span>
          </div>
        </div>
      </header>

      {/* Main Chat Content */}
      <ChatInterface />
    </div>
  );
}

export default App;
