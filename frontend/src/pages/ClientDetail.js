// src/pages/ClientDetail.js
import React, { useEffect, useState } from "react";
import { adminApiFunctions } from "../api/adminapi";
import { useParams, useNavigate } from "react-router-dom";

const formatDate = (dateStr) => {
  if (!dateStr) return "N/A";
  const d = new Date(dateStr);
  return d.toLocaleDateString();
};

const ClientDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [client, setClient] = useState(null);
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const clientResponse = await adminApiFunctions.getClient(Number(id));
        const clientData = clientResponse.data;
        setClient(clientData);

        const casesResponse = await adminApiFunctions.getCases();
        const allCases = casesResponse.data;
        
        // Use cases from client data if available, otherwise filter from all cases
        let clientCases = [];
        if (clientData.Cases && clientData.Cases.length > 0) {
          clientCases = clientData.Cases;
        } else {
          clientCases = allCases.filter((c) => c.ClientID?.toString() === id.toString());
        }

        // Enrich cases with lawyer information
        const enrichedCases = await Promise.all(
          clientCases.map(async (caseItem) => {
            if (!caseItem.LawyerID) {
              return {
                ...caseItem,
                LawyerName: "Not Assigned",
                LawyerEmail: "N/A"
              };
            }

            try {
              // Fetch lawyer details for each case
              const lawyerResponse = await adminApiFunctions.getLawyer(caseItem.LawyerID);
              const lawyerData = lawyerResponse.data;
              
              return {
                ...caseItem,
                LawyerName: lawyerData?.Name || "Unknown Lawyer",
                LawyerEmail: lawyerData?.Email || "N/A",
                LawyerSpecialization: lawyerData?.Specialization || "N/A"
              };
            } catch (error) {
              console.error(`Error fetching lawyer ${caseItem.LawyerID}:`, error);
              return {
                ...caseItem,
                LawyerName: "Lawyer Not Found",
                LawyerEmail: "N/A"
              };
            }
          })
        );
        
        setCases(enrichedCases);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) return <div style={loadingStyle}>Loading...</div>;
  if (!client) return <div style={loadingStyle}>Client not found</div>;

  const closedCasesCount = cases.filter((c) => c.Status?.toLowerCase() === "closed").length;
  const ongoingCasesCount = cases.filter((c) => c.Status?.toLowerCase() !== "closed").length;

  const handleDeleteClient = async () => {
    const confirmDelete = window.confirm(`Are you sure you want to delete ${client.Name}?`);
    if (!confirmDelete) return;

    try {
      await adminApiFunctions.deleteClient(client.ClientID);
      alert("Client deleted successfully!");
      navigate("/admin-dashboard/clients");
    } catch (error) {
      console.error(error);
      alert("Error deleting client.");
    }
  };

  return (
    <div style={pageStyle}>
      <button onClick={() => navigate("/admin-dashboard/clients")} style={backButtonStyle}>
        ← Back to Clients
      </button>

      {/* Client Header */}
      <h1 style={headingStyle}>{client.Name}</h1>
      <p style={subHeadingStyle}>
        {client.Email} | {client.Phone}
      </p>
      {client.Address && <p style={infoTextStyle}>📍 {client.Address}</p>}
      {client.DateJoined && <p style={infoTextStyle}>📅 Joined: {client.DateJoined}</p>}

      <button onClick={handleDeleteClient} style={deleteButtonStyle}>
        🗑 Delete Client
      </button>

      {/* Stats Cards */}
      <div style={statsContainer}>
        <div style={statCardStyle}>
          <h3>Total Cases</h3>
          <p style={statValueStyle}>{cases.length}</p>
        </div>
        <div style={statCardStyle}>
          <h3>Closed Cases</h3>
          <p style={{ ...statValueStyle, color: "#10b981" }}>{closedCasesCount}</p>
        </div>
        <div style={statCardStyle}>
          <h3>Ongoing Cases</h3>
          <p style={{ ...statValueStyle, color: "#f59e0b" }}>{ongoingCasesCount}</p>
        </div>
      </div>

      {/* Cases Section */}
      <div style={casesContainerStyle}>
        <h2 style={sectionTitle}>Cases</h2>
        {cases.length > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            {cases.map((c) => (
              <div key={c.CaseID} style={interactiveCaseCardStyle}>
                <p style={caseTitleStyle}>🏛️ {c.Title}</p>
                <span style={statusBadge(c.Status)}>{c.Status?.toUpperCase()}</span>

                <p style={caseInfoStyle}>
                  📅 <strong style={{ color: "#f59e0b" }}>Duration:</strong>{" "}
                  <span style={{ color: "#fff" }}>
                    {formatDate(c.StartDate)} - {formatDate(c.EndDate)}
                  </span>
                </p>

                <p style={caseInfoStyle}>
                  👩‍⚖️ <strong style={{ color: "#4f46e5" }}>Lawyer:</strong>{" "}
                  <span style={{ color: "#fff" }}>{c.LawyerName}</span>
                </p>

                {c.LawyerSpecialization && c.LawyerSpecialization !== "N/A" && (
                  <p style={caseInfoStyle}>
                    ⚖️ <strong style={{ color: "#4f46e5" }}>Specialization:</strong>{" "}
                    <span style={{ color: "#fff" }}>{c.LawyerSpecialization}</span>
                  </p>
                )}

                <div style={caseBadgeContainerStyle}>
                  {c.Priority && (
                    <span style={{ ...infoBadgeStyle, backgroundColor: "#f59e0b" }}>
                      ⚡ {c.Priority}
                    </span>
                  )}
                  {c.CaseType && (
                    <span style={{ ...infoBadgeStyle, backgroundColor: "#10b981" }}>
                      📄 {c.CaseType}
                    </span>
                  )}
                </div>

                {c.LawyerID && c.LawyerID !== "Not Assigned" && (
                  <button
                    onClick={() => navigate(`/admin-dashboard/lawyers/${c.LawyerID}`)}
                    style={viewLawyerButtonInteractiveStyle}
                  >
                    View Lawyer Profile
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p style={{ textAlign: "center", color: "#fbbf24" }}>No cases to display</p>
        )}
      </div>
    </div>
  );
};

// --- Styles ---
const pageStyle = { padding: "20px", minHeight: "100vh", backgroundColor: "#1f2937", color: "#fff", fontFamily: "Arial, sans-serif" };
const loadingStyle = { padding: "20px", color: "#fbbf24" };
const backButtonStyle = {  fontSize: "16px" ,marginBottom: "15px", padding: "20px 50px", borderRadius: "8px", border: "none", cursor: "pointer", background: "linear-gradient(90deg,#4f46e5,#9333ea)", color: "#fff", fontWeight: "bold" };
const deleteButtonStyle = {   fontSize: "18px" , marginTop: "10px",  marginBottom: "20px",  padding: "20px 20px",  borderRadius: "8px",  border: "none",  cursor: "pointer",  backgroundColor: "#dc2626", color: "white",  fontWeight: "bold",  width: "250px" };

const headingStyle = { fontSize: "32px", fontWeight: "bold", background: "linear-gradient(90deg,#f59e0b,#4f46e5)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", marginBottom: "6px" };
const subHeadingStyle = { fontSize: "16px", marginBottom: "8px", color: "#9ca3af" };
const infoTextStyle = { fontSize: "14px", marginBottom: "6px", color: "#d1d5db" };

const statsContainer = { display: "flex", gap: "16px", flexWrap: "wrap", marginTop: "20px", marginBottom: "30px" };
const statCardStyle = { flex: "1", minWidth: "150px", padding: "16px", borderRadius: "12px", background: "linear-gradient(135deg,#111827,#1f2937)", textAlign: "center", boxShadow: "0 4px 15px rgba(0,0,0,0.3)" };
const statValueStyle = { color: "#4f46e5", fontSize: "20px", fontWeight: "bold" };

const casesContainerStyle = { marginTop: "20px" };
const sectionTitle = { fontSize: "22px", fontWeight: "bold", marginBottom: "12px", color: "#4f46e5" };

// --- Case Card Styles ---
const interactiveCaseCardStyle = {
  backgroundColor: "#1f2937",
  padding: "20px",
  borderRadius: "14px",
  boxShadow: "0 6px 20px rgba(0,0,0,0.4)",
  transition: "all 0.3s ease",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "8px",
};

const caseTitleStyle = { fontWeight: "bold", fontSize: "20px", marginBottom: "6px", color: "#f59e0b", textAlign: "center" };
const caseInfoStyle = { fontSize: "14px", color: "#9ca3af", margin: "4px 0", textAlign: "center" };

const statusBadge = (status) => ({
  display: "inline-block",
  padding: "4px 12px",
  borderRadius: "12px",
  fontSize: "12px",
  fontWeight: "bold",
  backgroundColor: status?.toLowerCase() === "closed" ? "#10b981" : "#f59e0b",
  color: "#111",
  marginBottom: "6px",
});

const caseBadgeContainerStyle = { display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "center", marginTop: "10px" };
const infoBadgeStyle = { padding: "4px 12px", borderRadius: "12px", fontSize: "12px", fontWeight: "bold", color: "#111", boxShadow: "0 2px 8px rgba(0,0,0,0.3)" };

const viewLawyerButtonInteractiveStyle = {
  marginTop: "12px",
  padding: "10px 16px",
  borderRadius: "8px",
  border: "none",
  cursor: "pointer",
  background: "linear-gradient(90deg,#4f46e5,#9333ea)",
  color: "#fff",
  fontWeight: "bold",
  fontSize: "14px",
  transition: "all 0.3s ease",
};

export default ClientDetail;