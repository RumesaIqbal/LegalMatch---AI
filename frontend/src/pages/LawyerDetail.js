// src/pages/LawyerDetail.js
import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { adminApiFunctions } from "../api/adminapi";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer
} from "recharts";

// Styling helpers
const COLORS = ["#4f46e5", "#7c3aed", "#9333ea", "#6d28d9", "#facc15"];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DAY_MAP = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };

const formatDate = (dateStr) =>
  !dateStr ? "N/A" : new Date(dateStr).toLocaleDateString();

const LawyerDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [lawyer, setLawyer] = useState(null);
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch Lawyer + his cases
  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);

        const lawyerResponse = await adminApiFunctions.getLawyer(id);
        const lawyerData = lawyerResponse.data;
        if (!lawyerData) throw new Error("Lawyer not found");

        setLawyer(lawyerData);

        const casesResponse = await adminApiFunctions.getCases();
        const allCases = casesResponse.data;
        
        // Use cases from lawyer data if available, otherwise filter from all cases
        let lawyerCases = [];
        if (lawyerData.Cases && lawyerData.Cases.length > 0) {
          lawyerCases = lawyerData.Cases;
        } else {
          lawyerCases = allCases.filter(
            (c) => c.LawyerID?.toString() === id.toString()
          );
        }

        setCases(lawyerCases);
      } catch (err) {
        setError(err.message || "Error loading lawyer");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [id]);

  // Delete Lawyer
  const handleDelete = async () => {
    const q = window.confirm("Are you sure you want to delete this lawyer?");
    if (!q) return;

    try {
      await adminApiFunctions.deleteLawyer(id);
      alert("Lawyer deleted successfully.");
      navigate("/admin-dashboard/lawyers");
    } catch (err) {
      alert("Error deleting lawyer.");
      console.error(err);
    }
  };

  if (loading) return <div style={loadingStyle}>Loading...</div>;
  if (error) return <div style={errorStyle}>{error}</div>;
  if (!lawyer) return <div style={errorStyle}>Lawyer not found.</div>;

  // Case Status Pie Chart Data
  const statusData = Object.entries(
    cases.reduce((acc, c) => {
      acc[c.Status] = (acc[c.Status] || 0) + 1;
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value }));

  // ---- AVAILABILITY PARSER ----
  const availability = {};
  if (lawyer.Availability) {
    const segments = lawyer.Availability.split("|");
    segments.forEach((seg) => {
      const [dayPart, hours] = seg.split(":").map((s) => s.trim());
      if (!dayPart || !hours) return;

      if (dayPart.includes("-")) {
        const [start, end] = dayPart.split("-").map((d) => d.trim());
        const sI = DAYS.indexOf(DAY_MAP[start]);
        const eI = DAYS.indexOf(DAY_MAP[end]);
        for (let i = sI; i <= eI; i++) availability[DAYS[i]] = hours;
      } else {
        availability[DAY_MAP[dayPart]] = hours;
      }
    });
  }

  DAYS.forEach((d) => {
    if (!availability[d]) availability[d] = "Not Available";
  });

  return (
    <div style={pageStyle}>
      <button onClick={() => navigate("/admin-dashboard/lawyers")} style={backButtonStyle}>
        ← Back to Lawyers
      </button>

      <h1 style={headingStyle}>{lawyer.Name}</h1>
      <p style={subHeadingStyle}>
        {lawyer.Specialization || "N/A"} • {lawyer.City || "N/A"}
      </p>

      <button style={deleteButtonStyle} onClick={handleDelete}>
        🗑 Delete Lawyer
      </button>

      {/* Stats */}
      <div style={infoContainerStyle}>
        <StatCard
          title="Experience"
          value={`${lawyer.Experience || "N/A"} yrs`}
          gradient="linear-gradient(90deg,#4f46e5,#9333ea)"
        />
        <StatCard
          title="Cases Handled"
          value={lawyer.CasesHandled || 0}
          gradient="linear-gradient(90deg,#f59e0b,#ec4899)"
        />
        <StatCard
          title="Success Rate"
          value={
            lawyer.SuccessRate != null ? `${lawyer.SuccessRate}%` : "N/A"
          }
          progress={lawyer.SuccessRate}
          gradient="linear-gradient(90deg,#10b981,#06b6d4)"
        />
      </div>

      {/* Availability */}
      <Card title="Weekly Availability">
        <div style={availabilityGridStyle}>
          {DAYS.map((day) => (
            <div
              key={day}
              style={{
                ...availabilityCellStyle,
                background: "#0c1935",
                color: "#44e3a5"
              }}
            >
              <strong>{day}</strong>
              <p style={{ marginTop: 4 }}>{availability[day]}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Cases Pie Chart */}
      <Card title="Cases by Status">
        {statusData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={statusData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={90}
                label
              >
                {statusData.map((entry, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <p style={{ textAlign: "center", color: "#fbbf24" }}>
            No cases available.
          </p>
        )}
      </Card>

      {/* Case LIST */}
      <Card title="Cases List">
        {cases.length === 0 ? (
          <p style={{ color: "#fbbf24", textAlign: "center" }}>
            No cases available.
          </p>
        ) : (
          <div style={casesGridStyle}>
            {cases.map((c) => (
              <div
                key={c.CaseID}
                style={caseCardNew}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.transform = "translateY(-6px)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.transform = "translateY(0)")
                }
              >
                <div style={caseCardHeaderNew}>
                  <h3 style={caseTitleNew}>{c.Title}</h3>
                  <span style={statusBadgeNew(c.Status)}>{c.Status}</span>
                </div>

                <p style={caseInfoNew}>
                  <strong>📅 Duration:</strong> {formatDate(c.StartDate)} →{" "}
                  {formatDate(c.EndDate)}
                </p>

                {c.Category && (
                  <p style={caseInfoNew}>
                    <strong>⚖ Category:</strong> {c.Category}
                  </p>
                )}

                {c.Description && (
                  <p style={caseDescriptionNew}>
                    {c.Description.length > 120
                      ? c.Description.slice(0, 120) + "..."
                      : c.Description}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* PRO + CONTACT */}
      <Card title="Professional & Contact Info">
        <div style={infoGridStyle}>
          <InfoCard title="Professional Info">
            <p>
              <strong>Education:</strong> {lawyer.Education || "N/A"}
            </p>
            <p>
              <strong>Languages:</strong> {lawyer.Languages || "N/A"}
            </p>
            <p>
              <strong>Hourly Rate:</strong> ${lawyer.HourlyRate || "N/A"}/hr
            </p>
          </InfoCard>

          <InfoCard title="Contact Info">
            <p>
              <strong>Email:</strong> {lawyer.Email || "N/A"}
            </p>
            <p>
              <strong>Phone:</strong> {lawyer.Phone || "N/A"}
            </p>
            <p>
              <strong>Address:</strong> {lawyer.Address || "N/A"}
            </p>
          </InfoCard>
        </div>
      </Card>
    </div>
  );
};

// ---------------------------------------------------------
// REUSABLE COMPONENTS
// ---------------------------------------------------------
const Card = ({ title, children }) => (
  <div style={cardStyle}>
    <h2 style={sectionTitle}>{title}</h2>
    {children}
  </div>
);

const StatCard = ({ title, value, gradient, progress }) => (
  <div
    style={{
      ...statCardStyle,
      borderTop: "4px solid",
      borderImage: `${gradient} 1`
    }}
  >
    <h3 style={{ color: "#fbbf24", fontSize: 16, fontWeight: 700 }}>
      {title}
    </h3>
    <p
      style={{
        fontSize: 20,
        fontWeight: "bold",
        background: gradient,
        WebkitBackgroundClip: "text",
        WebkitTextFillColor: "transparent"
      }}
    >
      {value}
    </p>
    {progress != null && (
      <div style={progressBarBackground}>
        <div style={{ ...progressBarFill, width: `${progress}%` }} />
      </div>
    )}
  </div>
);

const InfoCard = ({ title, children }) => (
  <div style={infoCardStyle}>
    <h4 style={{ fontWeight: 700, marginBottom: 8, color: "#f59e0b" }}>
      {title}
    </h4>
    {children}
  </div>
);

// ---------------------------------------------------------
// STYLES
// ---------------------------------------------------------
const pageStyle = {
  padding: "20px",
  minHeight: "100vh",
  backgroundColor: "#0f172a",
  color: "#fff"
};

const loadingStyle = { padding: 20, color: "#fbbf24" };
const errorStyle = { padding: 20, color: "#f87171" };

const backButtonStyle = {  fontSize: "16px" ,marginBottom: "15px", padding: "20px 50px", borderRadius: "8px", border: "none", cursor: "pointer", background: "linear-gradient(90deg,#4f46e5,#9333ea)", color: "#fff", fontWeight: "bold" };
const deleteButtonStyle = {  fontSize: "18px",   marginTop: "10px",  marginBottom: "20px",  padding: "20px 20px",  borderRadius: "8px",  border: "none",  cursor: "pointer",  backgroundColor: "#dc2626", color: "white",  fontWeight: "bold",  width: "250px" };

const headingStyle = {
  fontSize: 34,
  fontWeight: 800,
  background: "linear-gradient(90deg,#f59e0b,#4f46e5)",
  WebkitBackgroundClip: "text",
  WebkitTextFillColor: "transparent"
};

const subHeadingStyle = { fontSize: 18, marginBottom: 20, color: "#a5b4fc" };

const infoContainerStyle = {
  display: "flex",
  gap: 20,
  flexWrap: "wrap",
  marginBottom: 20
};

const statCardStyle = {
  flex: 1,
  minWidth: 180,
  background: "#1e293b",
  padding: 16,
  borderRadius: 12
};

const progressBarBackground = {
  height: 10,
  background: "#374151",
  borderRadius: 20,
  marginTop: 8
};

const progressBarFill = {
  height: "100%",
  backgroundColor: "#10b981",
  borderRadius: 20
};

const cardStyle = {
  background: "#1e293b",
  padding: 20,
  borderRadius: 12,
  marginBottom: 20,
  boxShadow: "0 6px 20px rgba(0,0,0,0.5)"
};

const sectionTitle = { fontSize: 22, fontWeight: 700, marginBottom: 15 };

const availabilityGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))",
  gap: 12
};

const availabilityCellStyle = {
  padding: 12,
  borderRadius: 10,
  textAlign: "center",
  fontWeight: 600
};

const casesGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))",
  gap: 18
};

// Beautiful case card
const caseCardNew = {
  background: "linear-gradient(145deg,#1e293b,#0f172a)",
  padding: 22,
  borderRadius: 14,
  border: "1px solid rgba(255,255,255,0.07)",
  boxShadow: "0 10px 25px rgba(0,0,0,0.45)",
  cursor: "pointer",
  transition: "0.3s"
};

const caseCardHeaderNew = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center"
};

const caseTitleNew = {
  fontSize: 22,
  fontWeight: "bold",
  color: "#f8fafc"
};

const statusBadgeNew = (status) => ({
  padding: "6px 14px",
  borderRadius: 20,
  fontWeight: 700,
  backgroundColor:
    status?.toLowerCase() === "closed"
      ? "#34d399"
      : status?.toLowerCase() === "open"
      ? "#fbbf24"
      : "#60a5fa",
  color: "#111"
});

const caseInfoNew = {
  fontSize: 17,
  marginTop: 10,
  fontWeight: 500,
  color: "#cbd5e1"
};

const caseDescriptionNew = {
  marginTop: 12,
  fontSize: 16,
  color: "#94a3b8",
  lineHeight: 1.6
};

const infoGridStyle = {
  display: "flex",
  gap: 20,
  flexWrap: "wrap"
};

const infoCardStyle = {
  flex: 1,
  minWidth: 200,
  background: "#111827",
  padding: 16,
  borderRadius: 12
};

export default LawyerDetail;