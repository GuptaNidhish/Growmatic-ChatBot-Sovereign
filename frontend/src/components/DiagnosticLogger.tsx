import React, { useState } from 'react';

interface DiagnosticLoggerProps {
  status: 'routing' | 'fetching' | 'api_data' | 'done' | 'idle' | 'error';
  reasoning: string;
  endpoints: string[];
  apiData: any;
}

export const DiagnosticLogger: React.FC<DiagnosticLoggerProps> = ({
  status,
  reasoning,
  endpoints,
  apiData
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [showJson, setShowJson] = useState(false);

  if (status === 'idle') return null;

  const isRoutingDone = status !== 'routing';
  const isFetchingDone = status === 'api_data' || status === 'done';
  const isSynthesisDone = status === 'done';

  return (
    <div className="diagnostic-panel">
      <div className="diagnostic-header" onClick={() => setIsOpen(!isOpen)}>
        <span>⚙️ Diagnostic Pipeline Log</span>
        <span>{isOpen ? '▲ Hide Details' : '▼ Show Details'}</span>
      </div>

      {isOpen && (
        <div className="diagnostic-body">
          {/* Step 1: Intent Mapping */}
          <div className="step-item">
            <div className={`step-dot ${status === 'routing' ? 'active' : 'done'}`} />
            <div className="step-text">
              <div className="step-title">1. Intent Mapping (Gemini)</div>
              <div className="step-desc">
                {reasoning || 'Analyzing user prompt and mapping to backend capabilities...'}
              </div>
              {isRoutingDone && endpoints.length > 0 && (
                <div style={{ marginTop: '0.2rem', color: '#818cf8', fontWeight: 600 }}>
                  Selected APIs: {endpoints.join(', ')}
                </div>
              )}
            </div>
          </div>

          {/* Step 2: Data Fetching */}
          {isRoutingDone && (
            <div className="step-item">
              <div className={`step-dot ${status === 'fetching' ? 'active' : isFetchingDone ? 'done' : ''}`} />
              <div className="step-text">
                <div className="step-title">2. Backend Data Fetching</div>
                <div className="step-desc">
                  {isFetchingDone 
                    ? `Fetched data successfully from backend endpoints.` 
                    : `Contacting backend dashboard APIs...`
                  }
                </div>
                
                {isFetchingDone && apiData && (
                  <>
                    <button 
                       className="json-view-btn" 
                       onClick={() => setShowJson(!showJson)}
                    >
                      {showJson ? '{ } Hide Raw API JSON' : '{ } View Raw API JSON'}
                    </button>
                    {showJson && (
                      <pre className="json-code-block">
                        {JSON.stringify(apiData, null, 2)}
                      </pre>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* Step 3: Response Synthesis */}
          {isFetchingDone && (
            <div className="step-item">
              <div className={`step-dot ${status === 'api_data' ? 'active' : isSynthesisDone ? 'done' : ''}`} />
              <div className="step-text">
                <div className="step-title">3. Response Synthesis (Gemini Stream)</div>
                <div className="step-desc">
                  {isSynthesisDone 
                    ? 'Generated conversational narrative response.' 
                    : 'Formatting output tables and streaming response chunks...'
                  }
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
