// src/pages/Clients.js
import React, { useEffect, useState } from "react";
import { adminApiFunctions } from "../api/adminapi";
import { useNavigate } from "react-router-dom";

const Clients = () => {
  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const loadClients = async () => {
    try {
      setLoading(true);
      const response = await adminApiFunctions.getClients(search);
      setClients(response.data);
    } catch (error) {
      console.error('Error loading clients:', error);
    } finally {
      setLoading(false);
    }
  };

    useEffect(() => {
    const timer = setTimeout(() => {
      loadClients(search);
    }, 300); // Wait 500ms after user stops typing

    return () => clearTimeout(timer); // Cleanup on unmount or when search changes
  }, [search]);
  if (loading) {
    return (
      <div style={{ padding: "20px", color: "#fff" }}>
        <h1 style={gradientText}>Clients</h1>
        <div style={cardStyle}>
          <p>Loading clients...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: "20px" }}>
      <h1 style={gradientText}>Clients</h1>
      <input
        type="text"
        placeholder="Search clients..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={searchInputStyle}
      />

      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        {clients.length === 0 ? (
          <div style={cardStyle}>
            <p style={{ textAlign: "center", color: "#9ca3af" }}>No clients found.</p>
          </div>
        ) : (
          clients.map(client => (
            <div
              key={client.ClientID}
              onClick={() => navigate(`/admin-dashboard/clients/${client.ClientID}`)}
              className="interactive-card"
            >
              <div className="card-content">
                <h3>{client.Name}</h3>
                <p>✉️ {client.Email}</p>
                <p>📞 {client.Phone || "N/A"}</p>
                {client.Address && <p>📍 {client.Address}</p>}
              </div>
            </div>
          ))
        )}
      </div>

      <style>{`
        .interactive-card {
          width: 100%;
          border-radius: 16px;
          background: rgba(31,41,55,0.6);
          backdrop-filter: blur(10px);
          cursor: pointer;
          box-shadow: 0 4px 15px rgba(0,0,0,0.3);
          transition: transform 0.3s, box-shadow 0.3s;
          overflow: hidden;
        }
        .interactive-card:hover {
          transform: translateY(-6px) scale(1.02);
          box-shadow: 0 8px 25px rgba(79,70,229,0.5);
        }
        .card-content {
          padding: 24px;
          color: #fff;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .card-content h3 {
          font-size: 22px;
          font-weight: bold;
          margin-bottom: 4px;
          background: linear-gradient(90deg, #f59e0b, #4f46e5);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .card-content p {
          margin: 0;
          font-weight: 500;
          display: flex;
          align-items: center;
          gap: 6px;
        }
      `}</style>
    </div>
  );
};

const gradientText = {
  background: "linear-gradient(135deg, #3b82f6, #9333ea, #f472b6, #facc15, #4ade80, #06b6d4)",
  WebkitBackgroundClip: "text",
  WebkitTextFillColor: "transparent",
  fontSize: "44px",
  fontWeight: "bold",
  marginBottom: "30px",
  textShadow: "0 3px 8px rgba(0,0,0,0.4)"
};

const searchInputStyle = {
  padding: "12px",
  width: "100%",
  marginBottom: "20px",
  borderRadius: "8px",
  border: "none",
  outline: "none",
  fontSize: "16px",
  backgroundColor: "#111827",
  color: "#fff"
};

const cardStyle = {
  background: "linear-gradient(135deg, #1f2937, #111827)",
  padding: "25px",
  borderRadius: "12px",
  boxShadow: "0 4px 15px rgba(0,0,0,0.3)",
  marginBottom: "30px",
};

export default Clients;