// Dashboard.js - Updated version
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { adminApiFunctions, getCurrentAdmin } from "../api/adminapi";
import {
  PieChart, Pie, Cell,
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, LabelList
} from "recharts";

const Dashboard = ({ user, onLogout }) => {  // Add user prop
  const [clients, setClients] = useState([]);
  const [lawyers, setLawyers] = useState([]);
  const [cases, setCases] = useState([]);
  const [admin, setAdmin] = useState({});
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  const COLORS = ["#4f46e5", "#10b981"];

  const dashboardHeadingStyle = {
    background: "linear-gradient(135deg, #3b82f6, #9333ea, #f472b6, #facc15, #4ade80, #06b6d4)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    fontSize: "44px",
    fontWeight: "bold",
    marginBottom: "30px",
    textShadow: "0 3px 8px rgba(0,0,0,0.4)"
  };

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        console.log("Loading dashboard data...");
        console.log("Logged in user:", user); // Debug log

        // Set admin data from the logged-in user FIRST (immediate display)
        if (user && user.user_type === 'admin') {
          setAdmin({
            Name: user.name || user.Name || "Admin User",
            Email: user.email || user.Email || "",
            Role: user.role || user.Role || "Administrator"
          });
        } else {
          // Fallback: try to get from localStorage
          const currentAdmin = getCurrentAdmin();
          if (currentAdmin) {
            setAdmin({
              Name: currentAdmin.name || currentAdmin.Name || "Admin User",
              Email: currentAdmin.email || currentAdmin.Email || "",
              Role: currentAdmin.role || currentAdmin.Role || "Administrator"
            });
          }
        }

        // Fetch all data in parallel
        const [dashboardResponse, clientsResponse, lawyersResponse, casesResponse] = await Promise.all([
          adminApiFunctions.getDashboardStats(),
          adminApiFunctions.getClients(),
          adminApiFunctions.getLawyers(),
          adminApiFunctions.getCases()
        ]);

        console.log("Dashboard API Response:", dashboardResponse);
        console.log("Clients Response:", clientsResponse);
        console.log("Lawyers Response:", lawyersResponse);
        console.log("Cases Response:", casesResponse);

        // Set the individual data arrays
        setClients(clientsResponse.data || []);
        setLawyers(lawyersResponse.data || []);
        setCases(casesResponse.data || []);
        setStats(dashboardResponse);

        // If dashboard returns admin data and we don't have user data, use it
        if (dashboardResponse.success && dashboardResponse.admin && (!user || !user.name)) {
          const dashboardAdmin = dashboardResponse.admin;
          setAdmin({
            Name: dashboardAdmin.Name || dashboardAdmin.NAME || "Admin User",
            Email: dashboardAdmin.Email || dashboardAdmin.EMAIL || "",
            Role: dashboardAdmin.Role || dashboardAdmin.ROLE || "Administrator"
          });
        }

      } catch (err) {
        console.error("Error loading dashboard data:", err);
        setError("Failed to load dashboard data");
        
        // Set fallback admin data on error
        if (user && user.user_type === 'admin') {
          setAdmin({
            Name: user.name || user.Name || "Admin User",
            Email: user.email || user.Email || "",
            Role: user.role || user.Role || "Administrator"
          });
        } else {
          setAdmin({
            Name: "Admin User",
            Email: "admin@example.com",
            Role: "Administrator"
          });
        }
      } finally {
        setLoading(false);
      }
    };
    
    loadData();
  }, [user]); // Add user to dependency array

  // Pie chart: Closed vs Ongoing - Use stats from dashboard
  const caseStatusData = stats.case_status_distribution ? [
    { name: "Closed", value: stats.closed_cases || 0 },
    { name: "Ongoing", value: (stats.total_cases || 0) - (stats.closed_cases || 0) }
  ] : [
    { name: "Closed", value: cases.filter(c => c.Status?.toLowerCase() === "closed").length },
    { name: "Ongoing", value: cases.filter(c => c.Status?.toLowerCase() !== "closed").length }
  ];

  // Top 5 Lawyers by Success Rate
  const topLawyers = lawyers
    .filter(l => l.SuccessRate != null)
    .map(l => ({
      name: l.Name || l.name || "Unknown Lawyer",
      successRate: parseFloat(l.SuccessRate || l.successRate || 0)
    }))
    .sort((a, b) => b.successRate - a.successRate)
    .slice(0, 5);

  if (loading) {
    return (
      <div style={{ padding: "20px", color: "#fff", textAlign: "center" }}>
        <h1 style={dashboardHeadingStyle}>Admin Dashboard</h1>
        <div style={cardStyle}>
          <p>Loading dashboard data...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: "20px", color: "#fff", fontFamily: "Arial, sans-serif" }}>
      <h1 style={dashboardHeadingStyle}>Admin Dashboard</h1>

      {error && (
        <div style={{
          background: "linear-gradient(135deg, #ef4444, #dc2626)",
          padding: "15px",
          borderRadius: "8px",
          marginBottom: "20px",
          color: "white"
        }}>
          ⚠️ {error}
        </div>
      )}

      {/* Interactive Admin Info Card */}
      <div
        style={interactiveAdminCardStyle}
        onMouseEnter={e => e.currentTarget.style.boxShadow = "0 8px 25px rgba(0,0,0,0.5)"}
        onMouseLeave={e => e.currentTarget.style.boxShadow = "0 4px 15px rgba(0,0,0,0.3)"}
      >
        <h2 style={gradientTextSmall}>Admin Info</h2>
        <div style={infoRow}>
          <span style={iconStyle}>👤</span>
          <span style={infoText}><strong>{admin.Name}</strong></span>
        </div>
        <div style={infoRow}>
          <span style={iconStyle}>📧</span>
          <span style={infoText}>{admin.Email}</span>
        </div>
        <div style={infoRow}>
          <span style={iconStyle}>🛡️</span>
          <span style={infoText}>{admin.Role}</span>
        </div>
        
      </div>

      {/* Summary Cards */}
      <div style={{ display: "flex", gap: "20px", marginBottom: "40px", flexWrap: "wrap", justifyContent: "flex-start" }}>
        <SummaryCard title="Total Clients" value={stats.total_clients || clients.length} color="#4f46e5" onClick={() => navigate("/admin-dashboard/clients")} />
        <SummaryCard title="Total Lawyers" value={stats.total_lawyers || lawyers.length} color="#f59e0b" onClick={() => navigate("/admin-dashboard/lawyers")} />
      </div>
      {/* Charts */}
      <div style={{ display: "flex", gap: "40px", flexWrap: "wrap" }}>
        {/* Pie chart */}
        <div style={{ ...chartContainerStyle, flex: 1, minWidth: "300px" }}>
          <h3 style={gradientTextSmall}>Cases Status Overview</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={caseStatusData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={80}
                label={({ name, value }) => `${name}: ${value}`}
              >
                {caseStatusData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Bar chart */}
        <div style={{ ...chartContainerStyle, flex: 1, minWidth: "350px" }}>
          <h3 style={gradientTextSmall}>Top 5 Lawyers by Success Rate (%)</h3>
          <ResponsiveContainer width="100%" height={350}>
            <BarChart
              data={topLawyers}
              margin={{ top: 20, right: 20, bottom: 120, left: 0 }}
            >
              <XAxis
                dataKey="name"
                interval={0}
                angle={-45}
                textAnchor="end"
                tick={{ fill: "#fff", fontWeight: "bold", fontSize: 12 }}
              />
              <YAxis tick={{ fill: "#fff", fontWeight: "bold" }} />
              <Tooltip formatter={(value) => [`${value}%`, "Success Rate"]} />
              <Legend />
              <Bar dataKey="successRate" fill="#f59e0b" barSize={40} radius={[6,6,0,0]}>
                <LabelList 
                  dataKey="successRate" 
                  position="top" 
                  fill="#fff" 
                  fontSize={12} 
                  fontWeight="bold"
                  formatter={(value) => `${value}%`}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Activity */}
      {stats.recent_activity && stats.recent_activity.cases && stats.recent_activity.cases.length > 0 && (
        <div style={chartContainerStyle}>
          <h3 style={gradientTextSmall}>Recent Cases</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '15px' }}>
            {stats.recent_activity.cases.slice(0, 5).map((caseItem, index) => (
              <div key={index} style={recentCaseStyle}>
                <h4 style={{ margin: '0 0 8px 0', color: '#fbbf24' }}>{caseItem.title}</h4>
                <p style={{ margin: '4px 0', fontSize: '14px' }}>
                  <strong>Status:</strong> <span style={{ 
                    color: caseItem.status === 'Closed' ? '#10b981' : '#f59e0b',
                    fontWeight: 'bold'
                  }}>{caseItem.status}</span>
                </p>
                <p style={{ margin: '4px 0', fontSize: '12px', color: '#9ca3af' }}>
                  Filed: {caseItem.filed_date}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// --- Styles ---
const gradientTextSmall = {
  background: "linear-gradient(90deg, #4f46e5, #9333ea)",
  WebkitBackgroundClip: "text",
  WebkitTextFillColor: "transparent",
  fontSize: "24px",
  fontWeight: "bold",
  marginBottom: "10px"
};

const interactiveAdminCardStyle = {
  background: "linear-gradient(135deg, #1f2937, #111827)",
  padding: "25px",
  borderRadius: "12px",
  boxShadow: "0 4px 15px rgba(0,0,0,0.3)",
  marginBottom: "30px",
  transition: "all 0.3s ease",
};

const infoRow = {
  display: "flex",
  alignItems: "center",
  margin: "10px 0",
};

const iconStyle = {
  fontSize: "20px",
  marginRight: "12px",
  color: "#f59e0b"
};

const infoText = {
  fontSize: "16px",
  color: "#fbbf24"
};

const recentCaseStyle = {
  background: "linear-gradient(135deg, #374151, #4b5563)",
  padding: "15px",
  borderRadius: "8px",
  border: "1px solid #6b7280"
};

const debugInfoStyle = {
  background: "linear-gradient(135deg, #374151, #4b5563)",
  padding: "15px",
  borderRadius: "8px",
  marginTop: "20px",
  fontSize: "12px",
  color: "#9ca3af",
  border: "1px dashed #6b7280"
};

const SummaryCard = ({ title, value, color, onClick }) => (
  <div style={{ 
    ...cardStyle, 
    borderLeft: `6px solid ${color}`, 
    transition: "transform 0.2s",
    cursor: "pointer"
  }}
    onClick={onClick}
    onMouseEnter={e => e.currentTarget.style.transform = "scale(1.05)"}
    onMouseLeave={e => e.currentTarget.style.transform = "scale(1.0)"}
  >
    <h3 style={{ fontWeight: "bold", fontSize: "20px", background: `linear-gradient(90deg, ${color}, #fff)`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>{title}</h3>
    <p style={{ fontSize: "32px", fontWeight: "700", color }}>{value}</p>
  </div>
);

const cardStyle = {
  background: "linear-gradient(135deg, #1f2937, #111827)",
  padding: "20px",
  borderRadius: "12px",
  boxShadow: "0 4px 15px rgba(0,0,0,0.3)",
  flex: "1",
  minWidth: "200px",
  textAlign: "center"
};

const chartContainerStyle = {
  background: "linear-gradient(135deg, #1f2937, #111827)",
  padding: "20px",
  borderRadius: "12px",
  boxShadow: "0 4px 15px rgba(0,0,0,0.3)",
  marginBottom: "20px"
};

export default Dashboard;