import React, { useState, useRef, useEffect } from 'react';
import './App.css';

const FUNCTION_URL = '/server/ksp_crime_assistant_function/execute';

function App() {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: "Hi, I'm the KSP Crime Database Assistant. Ask me anything about FIR records — e.g. \"How many chain snatching cases were reported in Whitefield?\"",
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function handleSend() {
    const question = input.trim();
    if (!question || loading) return;

    setMessages((prev) => [...prev, { role: 'officer', text: question }]);
    setInput('');
    setLoading(true);

    try {
      const url = `${FUNCTION_URL}?question=${encodeURIComponent(question)}`;
      const res = await fetch(url);
      const raw = await res.json();
      const data = typeof raw.output === 'string' ? JSON.parse(raw.output) : raw;

      if (data.clarification_needed) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: data.clarification_needed, isClarification: true },
        ]);
      } else if (data.error) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: `Error: ${data.error}`, isError: true },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: data.explanation || 'Here are the results.',
            query: data.query_used,
            rows: data.answer,
            rowCount: data.row_count,
          },
        ]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Something went wrong: ${err.message}`, isError: true },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function renderRows(rows) {
    if (!rows || rows.length === 0) return <p className="no-results">No matching records found.</p>;

    const record = rows[0].fir_records || rows[0];
    const keys = Object.keys(record);

    return (
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {keys.map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const row = r.fir_records || r;
              return (
                <tr key={i}>
                  {keys.map((k) => (
                    <td key={k}>{row[k]}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <h1>KSP Crime Database Assistant</h1>
      </header>

      <div className="chat-window">
        {messages.map((m, i) => (
          <div key={i} className={`bubble-row ${m.role}`}>
            <div className={`bubble ${m.role} ${m.isError ? 'error' : ''} ${m.isClarification ? 'clarify' : ''}`}>
              <p>{m.text}</p>

              {m.rowCount !== undefined && (
                <p className="row-count">{m.rowCount} result{m.rowCount === 1 ? '' : 's'}</p>
              )}

              {m.rows && renderRows(m.rows)}

              {m.query && (
                <details className="query-details">
                  <summary>View SQL query used</summary>
                  <code>{m.query}</code>
                </details>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="bubble-row assistant">
            <div className="bubble assistant loading">
              <span className="dot" /><span className="dot" /><span className="dot" />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="input-bar">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type your question... (e.g. How many theft cases in Koramangala?)"
          rows={1}
        />
        <button onClick={handleSend} disabled={loading || !input.trim()}>
          Send
        </button>
      </div>
    </div>
  );
}

export default App;