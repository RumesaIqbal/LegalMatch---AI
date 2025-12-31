import { useState, useEffect } from "react";
import { getPrecedents, checkAPIHealth } from './precedentApi';

// Styles for the component
const styles = {
    container: {
        padding: "30px",
        maxWidth: "1000px",
        margin: "0 auto",
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        backgroundColor: "#100733ff",
        minHeight: "100vh"
    },
    header: {
        textAlign: "center",
        marginBottom: "30px",
        color: "#1e293b"
    },
    title: {
        fontSize: "2.5rem",
        fontWeight: "700",
        marginBottom: "10px",
        background: "linear-gradient(135deg, #1e40af, #7c3aed)",
        WebkitBackgroundClip: "text",
        WebkitTextFillColor: "transparent",
        backgroundClip: "text"
    },
    subtitle: {
        fontSize: "1.1rem",
        color: "#64748b",
        marginBottom: "20px"
    },
    searchSection: {
        backgroundColor: " rgba(0, 0, 0, 0.1)",
        padding: "25px",
        borderRadius: "12px",
        boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)",
        marginBottom: "30px"
    },
    textarea: {
        width: "100%",
        padding: "15px",
        border: "2px solid #222163ff",
        borderRadius: "8px",
        fontSize: "16px",
        marginBottom: "15px",
        resize: "vertical",
        minHeight: "120px",
        fontFamily: "inherit",
        transition: "all 0.3s ease",
        outline: "none"
    },
    textareaFocus: {
        borderColor: "#3b82f6",
        boxShadow: "0 0 0 3px rgba(59, 130, 246, 0.1)"
    },
    button: {
        padding: "12px 30px",
        backgroundColor: "#3b82f6",
        color: "white",
        border: "none",
        borderRadius: "8px",
        fontSize: "16px",
        fontWeight: "600",
        cursor: "pointer",
        transition: "all 0.3s ease",
        marginRight: "10px"
    },
    buttonHover: {
        backgroundColor: "#2563eb",
        transform: "translateY(-2px)",
        boxShadow: "0 4px 12px rgba(59, 130, 246, 0.3)"
    },
    buttonDisabled: {
        backgroundColor: "#3d4d69ff",
        cursor: "not-allowed",
        transform: "none",
        boxShadow: "none"
    },
    resultsSection: {
        marginTop: "20px"
    },
    resultCount: {
        fontSize: "1rem",
        color: "#64748b",
        marginBottom: "20px",
        textAlign: "center"
    },
    precedentCard: {
        backgroundColor: "white",
        padding: "25px",
        borderRadius: "12px",
        boxShadow: "0 2px 4px rgba(0, 0, 0, 0.05)",
        marginBottom: "20px",
        border: "1px solid #1e1041ff",
        transition: "all 0.3s ease"
    },
    precedentCardHover: {
        transform: "translateY(-2px)",
        boxShadow: "0 8px 25px rgba(0, 0, 0, 0.1)",
        borderColor: "#3b82f6"
    },
    caseTitle: {
        fontSize: "1.4rem",
        fontWeight: "600",
        color: "#1e293b",
        marginBottom: "10px"
    },
    citation: {
        fontSize: "1rem",
        color: "#3b82f6",
        fontWeight: "500",
        marginBottom: "5px"
    },
    detailRow: {
        display: "flex",
        marginBottom: "8px",
        alignItems: "flex-start"
    },
    detailLabel: {
        fontWeight: "600",
        color: "#475569",
        minWidth: "120px",
        marginRight: "10px"
    },
    detailValue: {
        color: "#334155",
        flex: 1
    },
    loadingSpinner: {
        textAlign: "center",
        padding: "40px",
        color: "#64748b"
    },
    errorMessage: {
        backgroundColor: "#fef2f2",
        color: "#dc2626",
        padding: "15px",
        borderRadius: "8px",
        marginBottom: "20px",
        border: "1px solid #fecaca"
    },
    successMessage: {
        backgroundColor: "#f0fdf4",
        color: "#16a34a",
        padding: "15px",
        borderRadius: "8px",
        marginBottom: "20px",
        border: "1px solid #bbf7d0"
    },
    emptyState: {
        textAlign: "center",
        padding: "40px",
        color: "#64748b",
        fontSize: "1.1rem"
    },
    apiStatus: {
        display: "inline-block",
        padding: "4px 12px",
        borderRadius: "20px",
        fontSize: "0.8rem",
        fontWeight: "500",
        marginLeft: "10px"
    },
    statusHealthy: {
        backgroundColor: "#dcfce7",
        color: "#16a34a"
    },
    statusUnhealthy: {
        backgroundColor: "#fecaca",
        color: "#dc2626"
    }
};

export default function PrecedentFinder() {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [apiStatus, setApiStatus] = useState("checking");
    const [isTextareaFocused, setIsTextareaFocused] = useState(false);
    const [hoveredCard, setHoveredCard] = useState(null);

    // Check API health on component mount
  

    const search = async () => {
        if (!query.trim()) {
            setError("Please enter a topic or section.");
            return;
        }

        if (query.trim().length < 3) {
            setError("Query must be at least 3 characters long.");
            return;
        }

        setLoading(true);
        setError("");
        setSuccess("");
        setResults([]);

        try {
            const data = await getPrecedents(query);
            
            if (data.success) {
                setResults(data.precedents);
                setSuccess(`Found ${data.count} precedent${data.count !== 1 ? 's' : ''} for "${query}"`);
            } else {
                setError(data.error || "Failed to fetch precedents. Please try again.");
            }
        } catch (err) {
            setError("An unexpected error occurred. Please check your connection and try again.");
            console.error("Search error:", err);
        } finally {
            setLoading(false);
        }
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && e.ctrlKey) {
            search();
        }
    };

    const clearSearch = () => {
        setQuery("");
        setResults([]);
        setError("");
        setSuccess("");
    };

    const getTextareaStyle = () => {
        return {
            ...styles.textarea,
            ...(isTextareaFocused ? styles.textareaFocus : {})
        };
    };

    const getButtonStyle = () => {
        const baseStyle = { ...styles.button };
        if (loading) {
            return { ...baseStyle, ...styles.buttonDisabled };
        }
        return baseStyle;
    };

    const getCardStyle = (index) => {
        const baseStyle = { ...styles.precedentCard };
        if (hoveredCard === index) {
            return { ...baseStyle, ...styles.precedentCardHover };
        }
        return baseStyle;
    };

    return (
        <div style={styles.container}>
            <header style={styles.header}>
                <h1 style={styles.title}>Court Precedent Finder</h1>
                <p style={styles.subtitle}>
                    Search for Pakistani legal precedents using AI
                    
                </p>
            </header>

            <section style={styles.searchSection}>
                <textarea
                    rows={4}
                    style={getTextareaStyle()}
                    placeholder="Enter legal topic, section, or issue (e.g., 'contract law', 'Section 302 IPC', 'property dispute', 'criminal evidence')"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onFocus={() => setIsTextareaFocused(true)}
                    onBlur={() => setIsTextareaFocused(false)}
                    onKeyPress={handleKeyPress}
                    disabled={loading}
                />

                <div>
                    <button 
                        onClick={search} 
                        disabled={loading}
                        style={getButtonStyle()}
                        onMouseEnter={(e) => {
                            if (!loading) {
                                e.target.style.backgroundColor = styles.buttonHover.backgroundColor;
                                e.target.style.transform = styles.buttonHover.transform;
                                e.target.style.boxShadow = styles.buttonHover.boxShadow;
                            }
                        }}
                        onMouseLeave={(e) => {
                            if (!loading) {
                                e.target.style.backgroundColor = styles.button.backgroundColor;
                                e.target.style.transform = 'none';
                                e.target.style.boxShadow = 'none';
                            }
                        }}
                    >
                        {loading ? "🔍 Searching..." : "⚖️ Find Precedents"}
                    </button>
                    
                    <button 
                        onClick={clearSearch}
                        style={{
                            ...styles.button,
                            backgroundColor: "#6b7280"
                        }}
                        onMouseEnter={(e) => {
                            e.target.style.backgroundColor = "#4b5563";
                            e.target.style.transform = "translateY(-2px)";
                        }}
                        onMouseLeave={(e) => {
                            e.target.style.backgroundColor = "#6b7280";
                            e.target.style.transform = "none";
                        }}
                    >
                        Clear
                    </button>
                </div>

                <div style={{ marginTop: "15px", fontSize: "0.9rem", color: "#64748b" }}>
                    💡 Tip: Press Ctrl+Enter to search quickly
                </div>
            </section>

            {error && (
                <div style={styles.errorMessage}>
                    ❌ {error}
                </div>
            )}

            {success && (
                <div style={styles.successMessage}>
                    ✅ {success}
                </div>
            )}

            <section style={styles.resultsSection}>
                {loading && (
                    <div style={styles.loadingSpinner}>
                        <div style={{ fontSize: "2rem", marginBottom: "10px" }}>⚖️</div>
                        <p>Searching legal database...</p>
                        <p style={{ fontSize: "0.9rem", color: "#94a3b8" }}>
                            Analyzing Pakistani case law and precedents
                        </p>
                    </div>
                )}

                {!loading && results.length > 0 && (
                    <div style={styles.resultCount}>
                        Showing {results.length} precedent{results.length !== 1 ? 's' : ''}
                    </div>
                )}

                {!loading && results.length === 0 && query && !error && (
                    <div style={styles.emptyState}>
                        No precedents found. Try a different search term or check the spelling.
                    </div>
                )}

                {!loading && !query && results.length === 0 && (
                    <div style={styles.emptyState}>
                        Enter a legal query above to search for Pakistani court precedents.
                    </div>
                )}

                {results.map((item, idx) => (
                    <div 
                        key={idx} 
                        style={getCardStyle(idx)}
                        onMouseEnter={() => setHoveredCard(idx)}
                        onMouseLeave={() => setHoveredCard(null)}
                    >
                        <h3 style={styles.caseTitle}>{item.case_title}</h3>
                        <p style={styles.citation}>📚 {item.citation}</p>
                        
                        <div style={styles.detailRow}>
                            <span style={styles.detailLabel}>🏛️ Court:</span>
                            <span style={styles.detailValue}>{item.court}</span>
                        </div>
                        
                        <div style={styles.detailRow}>
                            <span style={styles.detailLabel}>📖 Sections:</span>
                            <span style={styles.detailValue}>{item.sections_involved}</span>
                        </div>
                        
                        <div style={styles.detailRow}>
                            <span style={styles.detailLabel}>📝 Summary:</span>
                            <span style={styles.detailValue}>{item.summary}</span>
                        </div>
                        
                        <div style={styles.detailRow}>
                            <span style={styles.detailLabel}>⚖️ Ratio Decidendi:</span>
                            <span style={styles.detailValue}>{item.ratio_decidendi}</span>
                        </div>
                    </div>
                ))}
            </section>
        </div>
    );
}