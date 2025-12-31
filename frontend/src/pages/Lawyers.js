// src/pages/Lawyers.js
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { adminApiFunctions } from "../api/adminapi";

const Lawyers = () => {
  const [lawyers, setLawyers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const loadLawyers = async () => {
    try {
      setLoading(true);
      const response = await adminApiFunctions.getLawyers();
      setLawyers(response.data);
    } catch (err) {
      console.error("Error fetching lawyers:", err);
    } finally {
      setLoading(false);
    }
  };

  // Load lawyers on component mount
  useEffect(() => {
    loadLawyers();
  }, []);

  const filtered = lawyers.filter(
    (l) =>
      l.Name?.toLowerCase().includes(search.toLowerCase()) ||
      l.Specialization?.toLowerCase().includes(search.toLowerCase()) ||
      l.City?.toLowerCase().includes(search.toLowerCase())
  );

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
  };

  if (loading) {
    return (
      <div style={{ padding: "20px", color: "#fff" }}>
        <h1 style={gradientText}>Lawyers</h1>
        <div style={cardStyle}>
          <p>Loading lawyers...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: "20px" }}>
      <h1 style={gradientText}>Lawyers</h1>
      <input
        placeholder="Search by name, specialization, city..."
        value={search}
        onChange={handleSearchChange}
        style={searchInputStyle}
      />

      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        {filtered.length === 0 ? (
          <div style={cardStyle}>
            <p style={{ textAlign: "center", color: "#9ca3af" }}>
              {search ? "No lawyers found matching your search." : "No lawyers found."}
            </p>
          </div>
        ) : (
          filtered.map((l) => (
            <div
              key={l.LawyerID}
              onClick={() => navigate(`/admin-dashboard/lawyers/${l.LawyerID}`)}
              className="interactive-card"
            >
              <div className="card-content">
                <h3>{l.Name}</h3>
                <span className="badge">{l.Specialization}</span>
                <p>📍 {l.City}</p>
                <p>💼 Cases Handled: {l.CasesHandled || 0}</p>
                <p>💰 Hourly Rate: $ {l.HourlyRate} / hr</p>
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
          gap: 6px;
        }
        .card-content h3 {
          font-size: 22px;
          font-weight: bold;
          margin-bottom: 6px;
          background: linear-gradient(90deg, #f59e0b, #4f46e5);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .badge {
          background: rgba(55,65,81,0.6);
          padding: 4px 10px;
          border-radius: 12px;
          font-size: 12px;
          color: #fff;
          font-weight: 500;
          display: inline-block;
          margin-bottom: 8px;
          width: fit-content;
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

export default Lawyers;