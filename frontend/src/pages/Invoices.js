import React, { useEffect, useState } from "react";
import { adminApiFunctions } from "../api/adminapi";

const Invoices = () => {
  const [invoices, setInvoices] = useState([]);
  const [filter, setFilter] = useState("all"); // default: show all

  const loadInvoices = async () => {
    const response = await adminApiFunctions.getInvoices();
    setInvoices(response.data);
  };

  useEffect(() => {
    loadInvoices();
  }, []);

  // Filter invoices based on filter state
  const filteredInvoices =
    filter === "all"
      ? invoices
      : invoices.filter(inv => inv.Status?.toLowerCase() === filter);

  return (
    <div style={{ padding: "20px" }}>
      <h1 style={gradientText}>Invoices</h1>

      {/* Filter Buttons */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
        {["all", "pending", "paid", "overdue"].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={{
              padding: "8px 16px",
              borderRadius: "8px",
              border: "none",
              cursor: "pointer",
              fontWeight: "bold",
              color: filter === f ? "#fff" : "#ccc",
              background:
                filter === f
                  ? "linear-gradient(90deg, #4f46e5, #9333ea)"
                  : "#374151",
              transition: "all 0.3s"
            }}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {/* Invoice Cards */}
      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        {filteredInvoices.length === 0 && <p>No invoices to display.</p>}
        {filteredInvoices.map(inv => (
          <div key={inv.InvoiceID} className="interactive-card">
            <div className="card-content">
              <h2>Invoice #{inv.InvoiceID}</h2>
              <p>💼 Case ID: {inv.CaseID}</p>
              <p>👤 Client: {inv.ClientName}</p>
              <p>⚖️ Lawyer: {inv.LawyerName}</p>
              <p>💰 Amount: ${inv.Amount}</p>
              <p>
                Status:{" "}
                <span className={`status ${inv.Status?.toLowerCase()}`}>
                  {inv.Status}
                </span>
              </p>
            </div>
          </div>
        ))}
      </div>

      <style>{`
        .interactive-card {
          background: linear-gradient(135deg, #1f2937, #111827);
          border-radius: 16px;
          padding: 20px;
          box-shadow: 0 4px 15px rgba(0,0,0,0.3);
          cursor: pointer;
          transition: transform 0.3s, box-shadow 0.3s, background 0.3s;
        }
        .interactive-card:hover {
          transform: translateY(-5px) scale(1.02);
          box-shadow: 0 8px 25px rgba(0,0,0,0.5);
          background: linear-gradient(135deg, #4f46e5, #9333ea);
        }
        .card-content h2 {
          font-size: 22px;
          margin-bottom: 10px;
          font-weight: bold;
          background: linear-gradient(90deg, #f59e0b, #4f46e5);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .card-content p {
          margin: 4px 0;
          font-weight: 500;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .status.paid {
          color: #10b981;
          font-weight: bold;
        }
        .status.pending {
          color: #f59e0b;
          font-weight: bold;
        }
        .status.overdue {
          color: #ef4444;
          font-weight: bold;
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

export default Invoices;