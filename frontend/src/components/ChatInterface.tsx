import React, { useState, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { DiagnosticLogger } from './DiagnosticLogger';
import { VisualResponse } from './VisualResponse';

interface Message {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  status: 'routing' | 'fetching' | 'api_data' | 'done' | 'idle' | 'error';
  reasoning: string;
  endpoints: string[];
  apiData: any;
}

const SHORTCUT_PROMPTS = [
  "Show battery optimized tenants list",
  "Top unreachable users last week",
  "Show app version adoption metrics",
  "Compare top tenants by GPS dropouts",
  "Get raw GPS tracking data for harish_krystal",
  "Which users spent the most time on duty?"
];

export const ChatInterface: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: "👋 Hello! I am the **Grow-Matic Admin Intelligence Assistant**. Ask me anything about tracking compliance, device battery drainages, GPS events, or active tenants registrations.",
      status: 'idle',
      reasoning: '',
      endpoints: [],
      apiData: null
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSend = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) return;

    const userMessageId = `user-${Date.now()}`;
    const botMessageId = `bot-${Date.now()}`;

    // 1. Add User Message
    const userMsg: Message = {
      id: userMessageId,
      sender: 'user',
      text: textToSend,
      status: 'idle',
      reasoning: '',
      endpoints: [],
      apiData: null
    };

    // 2. Add empty Bot message placeholder
    const botMsg: Message = {
      id: botMessageId,
      sender: 'bot',
      text: '',
      status: 'routing',
      reasoning: '🔍 Analyzing query intent...',
      endpoints: [],
      apiData: null
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
    setIsLoading(true);

    try {
      // Connect to Express backend SSE
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          query: textToSend
        })
      });

      if (!response.ok) {
        throw new Error(`Server returned error: ${response.statusText}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder('utf-8');
      if (!reader) throw new Error('Response stream not readable.');

      let buffer = '';
      
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || ''; // Hold trailing incomplete line in buffer

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed === 'data: [DONE]') continue;

          if (trimmed.startsWith('data: ')) {
            const dataStr = trimmed.slice(6);
            try {
              const payload = JSON.parse(dataStr);
              
              setMessages((prev) => {
                return prev.map((msg) => {
                  if (msg.id === botMessageId) {
                    const updated = { ...msg };
                    
                    if (payload.event === 'routing') {
                      updated.status = 'routing';
                      updated.reasoning = payload.reasoning || updated.reasoning;
                      updated.endpoints = payload.endpoints || updated.endpoints;
                    } else if (payload.event === 'fetching') {
                      updated.status = 'fetching';
                      updated.endpoints = payload.endpoints || updated.endpoints;
                    } else if (payload.event === 'api_data') {
                      updated.status = 'api_data';
                      updated.apiData = payload.data;
                    } else if (payload.event === 'content') {
                      updated.text += payload.chunk;
                    } else if (payload.event === 'done') {
                      updated.status = 'done';
                    } else if (payload.event === 'error') {
                      updated.status = 'error';
                      updated.text = `❌ Error: ${payload.message}`;
                    }
                    
                    return updated;
                  }
                  return msg;
                });
              });
            } catch (err) {
              console.warn('Failed parsing JSON line:', trimmed, err);
            }
          }
        }
      }

      // Finish loading state
      setMessages((prev) => 
        prev.map(msg => msg.id === botMessageId && msg.status !== 'error' ? { ...msg, status: 'done' } : msg)
      );

    } catch (e: any) {
      console.error('Chat error:', e);
      setMessages((prev) => 
        prev.map(msg => msg.id === botMessageId ? { ...msg, status: 'error', text: `⚠️ Connection Failed: ${e.message}` } : msg)
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="app-body">
      {/* Sidebar Suggestions */}
      <aside className="sidebar">
        <h3>💡 Quick Analysis</h3>
        <div className="suggestion-list">
          {SHORTCUT_PROMPTS.map((prompt, idx) => (
            <button
              key={idx}
              className="suggestion-btn"
              disabled={isLoading}
              onClick={() => handleSend(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>
      </aside>

      {/* Main Chat Feed */}
      <main className="chat-area">
        <div className="messages-container">
          {messages.map((msg) => (
            <div key={msg.id} className={`message-wrapper ${msg.sender}`}>
              <div className={`message-avatar ${msg.sender}-avatar`}>
                {msg.sender === 'user' ? <>You 👤</> : <>Grow-Matic AI 🤖</>}
              </div>

              {msg.sender === 'bot' && msg.id !== 'welcome' && (
                <DiagnosticLogger
                  status={msg.status}
                  reasoning={msg.reasoning}
                  endpoints={msg.endpoints}
                  apiData={msg.apiData}
                />
              )}

              <div className="message-bubble">
                <div className="markdown-body">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {msg.text || (msg.status === 'routing' || msg.status === 'fetching' ? 'Thinking...' : '')}
                  </ReactMarkdown>
                </div>
                
                {msg.sender === 'bot' && msg.apiData && (
                  <VisualResponse
                    apiData={msg.apiData}
                  />
                )}
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="message-wrapper bot">
              <div className="message-avatar bot-avatar">Grow-Matic AI 🤖</div>
              <div className="message-bubble" style={{ minWidth: '80px', display: 'inline-block' }}>
                <div className="typing-indicator">
                  <div className="typing-dot" />
                  <div className="typing-dot" />
                  <div className="typing-dot" />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Panel */}
        <div className="input-panel">
          <input
            type="text"
            className="chat-input"
            placeholder="Type a telemetry or admin query (e.g. show battery optimization status)..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend(input)}
            disabled={isLoading}
          />
          <button
            className="send-btn"
            onClick={() => handleSend(input)}
            disabled={isLoading || !input.trim()}
          >
            <Send size={18} />
          </button>
        </div>
      </main>
    </div>
  );
};
