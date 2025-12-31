import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';

const LawyerProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [lawyer, setLawyer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [debugInfo, setDebugInfo] = useState('');
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [bookingForm, setBookingForm] = useState({
    client_name: '',
    client_email: '',
    client_phone: '',
    case_details: '',
    preferred_date: '',
    preferred_time: '',
    case_title: '',
    practice_area: 'General',
    case_status: 'Open',
    filed_date: '',
    closed_date: ''
  });
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);

  // Load lawyer data from backend API
  useEffect(() => {
    const loadLawyer = async () => {
      try {
        setLoading(true);

        const response = await fetch(`http://localhost:8000/api/lawyer-profile/${id}`);
        if (!response.ok) throw new Error("Lawyer not found");
      
        const lawyerData = await response.json();
        console.log('📊 RAW API DATA:', lawyerData); // Debug log
        setLawyer(formatLawyerData(lawyerData));
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadLawyer();
  }, [id]);

  // Set default dates when modal opens
  useEffect(() => {
    if (showBookingModal) {
      const today = new Date().toISOString().split('T')[0];
      const threeMonthsLater = new Date();
      threeMonthsLater.setMonth(threeMonthsLater.getMonth() + 3);
      const closedDate = threeMonthsLater.toISOString().split('T')[0];

      setBookingForm(prev => ({
        ...prev,
        filed_date: today,
        closed_date: closedDate,
        preferred_date: today
      }));
    }
  }, [showBookingModal]);

  // Fixed formatting function matching API fields
  const formatLawyerData = (apiData) => {
    if (!apiData) return null;

    console.log('🔧 Formatting lawyer data:', apiData);

    return {
      id: apiData.LawyerID || apiData.id,
      Name: apiData.Name || 'Unknown Lawyer',
      Specialization: apiData.Specialization || 'General Practice',
      City: apiData.City || 'Unknown City',
      RatingScore: parseFloat(apiData.RatingScore) || 0,
      Experience: apiData.Experience || 0,
      Education: apiData.Education || 'Not specified',
      Languages: apiData.Languages
        ? (Array.isArray(apiData.Languages) ? apiData.Languages : apiData.Languages.split(',').map(l => l.trim()))
        : ['English'],
      Description: apiData.Description || 'No description available.',
      HourlyRate: apiData.HourlyRate || 'Not specified',
      CasesHandled: parseInt(apiData.CasesHandled) || 0,
      SuccessRate: apiData.SuccessRate || 'Not specified',
      Contact: {
        email: apiData.Email || 'Not provided',
        phone: apiData.Phone || 'Not provided',
        address: apiData.Address || apiData.City
      },
      Availability: apiData.Availability
        ? (Array.isArray(apiData.Availability) ? apiData.Availability : apiData.Availability.split(';').map(a => a.trim()))
        : ['Mon-Fri: 9AM-5PM']
    };
  };
  
  const handleBookAppointment = () => {
    console.log('Book appointment clicked, lawyer:', lawyer);
    setShowBookingModal(true);
  };

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    setBookingLoading(true);

    try {
      console.log('=== STARTING BOOKING SUBMISSION ===');
      console.log('Current lawyer state:', lawyer);
      console.log('URL lawyer ID from params:', id);

      // Check if lawyer data is available
      if (!lawyer) {
        throw new Error('Lawyer data not loaded. Please refresh the page.');
      }

      // Use the URL parameter directly since we know it's correct
      const lawyerId = parseInt(id);
      
      if (isNaN(lawyerId)) {
        throw new Error(`Invalid lawyer ID from URL: "${id}"`);
      }

      console.log('Final lawyerId to send:', lawyerId, 'Type:', typeof lawyerId);

      // Convert time to minutes
      let totalMinutes = 60; // Default 1 hour
      if (bookingForm.preferred_time) {
        const timeParts = bookingForm.preferred_time.split(':');
        const hours = parseInt(timeParts[0]) || 0;
        const minutes = parseInt(timeParts[1]) || 0;
        totalMinutes = (hours * 60) + minutes;
      }

      // Prepare the data for backend with ALL required fields
      const bookingData = {
        lawyer_id: lawyerId,
        client_name: bookingForm.client_name,
        client_email: bookingForm.client_email,
        client_phone: bookingForm.client_phone,
        case_details: bookingForm.case_details,
        preferred_date: bookingForm.preferred_date,
        preferred_time: totalMinutes,
        case_title: bookingForm.case_title || `Consultation with ${lawyer.Name}`,
        practice_area: bookingForm.practice_area,
        case_status: bookingForm.case_status,
        filed_date: bookingForm.filed_date,
        closed_date: bookingForm.closed_date
      };

      console.log('Final booking data being sent:', bookingData);

      const response = await fetch('http://localhost:8000/api/book-appointment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(bookingData)
      });

      // Get the response text first to see what's coming back
      const responseText = await response.text();
      console.log('Raw response:', responseText);

      if (response.ok) {
        let result;
        try {
          result = JSON.parse(responseText);
        } catch (e) {
          result = { message: 'Booking created successfully' };
        }
        console.log('Booking successful:', result);
        setBookingSuccess(true);
        setDebugInfo(prev => prev + `\n✅ Booking created successfully`);
        
        // Reset form and close modal after 2 seconds
        setTimeout(() => {
          setShowBookingModal(false);
          setBookingSuccess(false);
          setBookingForm({
            client_name: '',
            client_email: '',
            client_phone: '',
            case_details: '',
            preferred_date: '',
            preferred_time: '',
            case_title: '',
            practice_area: 'General',
            case_status: 'Open',
            filed_date: '',
            closed_date: ''
          });
        }, 2000);
      } else {
        // Try to parse error response
        let errorMessage = `HTTP ${response.status}: Failed to create booking`;
        try {
          const errorData = JSON.parse(responseText);
          errorMessage = errorData.detail || errorData.message || errorMessage;
        } catch (e) {
          errorMessage = responseText || errorMessage;
        }
        throw new Error(errorMessage);
      }
    } catch (err) {
      console.error('Booking failed:', err);
      setDebugInfo(prev => prev + `\n❌ Booking error: ${err.message}`);
      alert(`Booking failed: ${err.message}. Please check the console for details.`);
    } finally {
      setBookingLoading(false);
      console.log('=== FINISHED BOOKING SUBMISSION ===');
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setBookingForm(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const closeBookingModal = () => {
    setShowBookingModal(false);
    setBookingForm({
      client_name: '',
      client_email: '',
      client_phone: '',
      case_details: '',
      preferred_date: '',
      preferred_time: '',
      case_title: '',
      practice_area: 'General',
      case_status: 'Open',
      filed_date: '',
      closed_date: ''
    });
    setBookingSuccess(false);
  };

  // STYLES OBJECT
  const styles = {
    container: {
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #0a0a0a 0%, #1a1a1a 50%, #0f172a 100%)',
      color: '#fff',
      fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      padding: '20px'
    },
    header: {
      padding: '20px 40px',
      borderBottom: '1px solid rgba(255,255,255,0.08)',
      backdropFilter: 'blur(20px)',
      backgroundColor: 'rgba(10, 10, 10, 0.85)',
      position: 'sticky',
      top: 0,
      zIndex: 1000
    },
    headerContent: {
      maxWidth: '1200px',
      margin: '0 auto',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between'
    },
    logo: {
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      fontSize: '24px',
      fontWeight: '800',
      background: 'linear-gradient(135deg, #fff 0%, #a5b4fc 100%)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      backgroundClip: 'text',
      cursor: 'pointer'
    },
    backButton: {
      padding: '16px 25px',
      backgroundColor: 'rgba(79, 70, 229, 0.1)',
      border: '1px solid rgba(79, 70, 229, 0.3)',
      borderRadius: '8px',
      color: '#a5b4fc',
      fontSize: '14px',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'all 0.3s ease'
    },
    content: {
      maxWidth: '1500px',
      margin: '40px auto',
      padding: '0 20px'
    },
    profileCard: {
      backgroundColor: 'rgba(255, 255, 255, 0.02)',
      backdropFilter: 'blur(20px)',
      borderRadius: '24px',
      padding: '40px',
      border: '1px solid rgba(255,255,255,0.08)',
      marginBottom: '30px'
    },
    profileHeader: {
      display: 'flex',
      alignItems: 'center',
      gap: '30px',
      marginBottom: '30px'
    },
    avatar: {
      width: '180px',
      height: '120px',
      borderRadius: '24px',
      background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '48px',
      fontWeight: '800',
      boxShadow: '0 8px 32px rgba(79, 70, 229, 0.3)'
    },
    profileInfo: {
      flex: 1
    },
    lawyerName: {
      fontSize: '46px',
      fontWeight: '1000',
      color: '#5c669bff',
      marginBottom: '8px'
    },
    specialization: {
      fontSize: '20px',
      color: '#afb3c4ff',
      marginBottom: '12px'
    },
    stars: {
      fontSize: '24px',
      marginBottom: '10px'
    },
    bookButton: {
      padding: '25px 40px',
      background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
      border: 'none',
      borderRadius: '12px',
      color: '#fff',
      fontSize: '16px',
      fontWeight: '700',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      marginTop: '30px',
      marginBottom: '30px',
      boxShadow: '0 4px 20px rgba(79, 70, 229, 0.3)'
    },
    detailsGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
      gap: '20px',
      marginBottom: '30px'
    },
    detailCard: {
      backgroundColor: 'rgba(255, 255, 255, 0.03)',
      borderRadius: '16px',
      padding: '30px',
      border: '1px solid rgba(255,255,255,0.08)'
    },
    detailTitle: {
      fontSize: '18px',
      color: '#94a3b8',
      marginBottom: '8px',
      fontWeight: '600',
      textTransform: 'uppercase',
      letterSpacing: '0.05em'
    },
    detailValue: {
      fontSize: '18px',
      color: '#fff',
      fontWeight: '500'
    },
    description: {
      fontSize: '22px',
      lineHeight: '1.6',
      color: '#94a3b8',
      marginBottom: '30px'
    },
    statsGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
      gap: '25px',
      marginBottom: '30px'
    },
    statCard: {
      backgroundColor: 'rgba(255, 255, 255, 0.03)',
      borderRadius: '18px',
      padding: '35px',
      textAlign: 'center',
      border: '1px solid rgba(255,255,255,0.08)'
    },
    statValue: {
      fontSize: '30px',
      fontWeight: '800',
      background: 'linear-gradient(135deg, #a5b4fc, #c4b5fd)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      marginBottom: '8px'
    },
    statLabel: {
      fontSize: '18px',
      color: '#94a3b8',
      fontWeight: '500'
    },
    errorContainer: {
      textAlign: 'center',
      padding: '40px',
      color: '#ef4444'
    },
    loadingContainer: {
      textAlign: 'center',
      padding: '40px',
      color: '#94a3b8'
    },
    // Updated Modal Styles
    modalOverlay: {
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 2000,
      padding: '20px'
    },
    modalContent: {
      backgroundColor: 'rgba(255, 255, 255, 0.05)',
      backdropFilter: 'blur(20px)',
      borderRadius: '20px',
      padding: '30px',
      border: '1px solid rgba(255,255,255,0.1)',
      width: '100%',
      maxWidth: '600px',
      maxHeight: '90vh',
      overflowY: 'auto'
    },
    modalHeader: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: '20px'
    },
    modalTitle: {
      fontSize: '22px',
      fontWeight: '700',
      background: 'linear-gradient(135deg, #a5b4fc, #c4b5fd)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent'
    },
    closeButton: {
      background: 'none',
      border: 'none',
      color: '#94a3b8',
      fontSize: '24px',
      cursor: 'pointer',
      padding: '5px'
    },
    form: {
      display: 'flex',
      flexDirection: 'column',
      gap: '15px'
    },
    formSection: {
      marginBottom: '20px'
    },
    sectionTitle: {
      fontSize: '16px',
      fontWeight: '600',
      color: '#a5b4fc',
      marginBottom: '12px',
      paddingBottom: '8px',
      borderBottom: '1px solid rgba(255,255,255,0.1)'
    },
    input: {
      width: '100%',
      padding: '12px 15px',
      backgroundColor: 'rgba(255, 255, 255, 0.03)',
      border: '1px solid rgba(255,255,255,0.2)',
      borderRadius: '8px',
      color: 'white',
      fontSize: '14px',
      fontFamily: 'inherit',
      boxSizing: 'border-box'
    },
    select: {
      width: '100%',
      padding: '12px 15px',
      backgroundColor: 'rgba(255, 255, 255, 0.03)',
      border: '1px solid rgba(255,255,255,0.2)',
      borderRadius: '8px',
      color: 'white',
      fontSize: '14px',
      fontFamily: 'inherit',
      cursor: 'pointer'
    },
    textarea: {
      width: '100%',
      padding: '12px 15px',
      backgroundColor: 'rgba(255, 255, 255, 0.03)',
      border: '1px solid rgba(255,255,255,0.2)',
      borderRadius: '8px',
      color: 'white',
      fontSize: '14px',
      fontFamily: 'inherit',
      resize: 'vertical',
      minHeight: '80px'
    },
    formRow: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '12px'
    },
    submitButton: {
      padding: '15px',
      background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
      border: 'none',
      borderRadius: '8px',
      color: 'white',
      fontSize: '16px',
      fontWeight: 'bold',
      cursor: 'pointer',
      marginTop: '10px',
      transition: 'all 0.3s ease'
    },
    successMessage: {
      textAlign: 'center',
      color: '#10b981',
      fontSize: '18px',
      fontWeight: '600',
      padding: '20px'
    },
    formNote: {
      fontSize: '12px',
      color: '#64748b',
      fontStyle: 'italic',
      marginTop: '4px'
    }
  };

  // Debug styles
  const debugStyles = {
    debugPanel: {
      backgroundColor: 'rgba(0,0,0,0.8)',
      color: '#00ff00',
      padding: '15px',
      borderRadius: '8px',
      fontSize: '12px',
      fontFamily: 'monospace',
      whiteSpace: 'pre-wrap',
      marginTop: '20px',
      border: '1px solid #00ff00'
    }
  };

  // Mouse enter/leave handlers for buttons
  const handleBackButtonMouseEnter = (e) => {
    e.target.style.backgroundColor = 'rgba(79, 70, 229, 0.2)';
  };

  const handleBackButtonMouseLeave = (e) => {
    e.target.style.backgroundColor = 'rgba(79, 70, 229, 0.1)';
  };

  const handleBookButtonMouseEnter = (e) => {
    e.target.style.transform = 'translateY(-2px)';
    e.target.style.boxShadow = '0 8px 25px rgba(79, 70, 229, 0.4)';
  };

  const handleBookButtonMouseLeave = (e) => {
    e.target.style.transform = 'translateY(0)';
    e.target.style.boxShadow = '0 4px 20px rgba(79, 70, 229, 0.3)';
  };

  if (loading) {
    return (
      <div style={styles.container}>
        <header style={styles.header}>
          <div style={styles.headerContent}>
            <div style={styles.logo} onClick={() => navigate('/')}>
              <span>⚖️ LegalMatch<span style={{color: 'transparent'}}>AI</span></span>
            </div>
            <button 
              style={styles.backButton}
              onClick={() => navigate('/')}
              onMouseEnter={handleBackButtonMouseEnter}
              onMouseLeave={handleBackButtonMouseLeave}
            >
              ← Back to Home
            </button>
          </div>
        </header>
        <div style={styles.content}>
          <div style={styles.loadingContainer}>
            <h3>Loading lawyer profile...</h3>
            {debugInfo && <div style={debugStyles.debugPanel}>{debugInfo}</div>}
          </div>
        </div>
      </div>
    );
  }

  if (error || !lawyer) {
    return (
      <div style={styles.container}>
        <header style={styles.header}>
          <div style={styles.headerContent}>
            <div style={styles.logo} onClick={() => navigate('/')}>
              <span>⚖️ LegalMatch<span style={{color: 'transparent'}}>AI</span></span>
            </div>
            <button 
              style={styles.backButton}
              onClick={() => navigate('/')}
              onMouseEnter={handleBackButtonMouseEnter}
              onMouseLeave={handleBackButtonMouseLeave}
            >
              ← Back to Home
            </button>
          </div>
        </header>
        <div style={styles.content}>
          <div style={styles.errorContainer}>
            <h2>Lawyer Not Found</h2>
            <p>The lawyer profile you're looking for doesn't exist in our database.</p>
            <p>Searching for: "{id}"</p>
            <p>Error: {error}</p>
            {debugInfo && (
              <div style={debugStyles.debugPanel}>
                <strong>Debug Info:</strong>
                <br />
                {debugInfo}
              </div>
            )}
            <button 
              style={{...styles.backButton, marginTop: '20px'}}
              onClick={() => navigate('/recommend')}
            >
              ← Back to Search
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <div style={styles.headerContent}>
          <div style={styles.logo} onClick={() => navigate('/')}>
            <span>⚖️ LegalMatch<span style={{color: 'transparent'}}>AI</span></span>
          </div>
          <button 
            style={styles.backButton}
            onClick={() => navigate(-1)}
            onMouseEnter={handleBackButtonMouseEnter}
            onMouseLeave={handleBackButtonMouseLeave}
          >
            ← Back to Results
          </button>
        </div>
      </header>

      <div style={styles.content}>
        <div style={styles.profileCard}>
          <div style={styles.profileHeader}>
            <div style={styles.avatar}>
              {lawyer.Name?.charAt(0)?.toUpperCase() || 'L'}
            </div>
            <div style={styles.profileInfo}>
              <h1 style={styles.lawyerName}>{lawyer.Name}</h1>
              <div style={styles.specialization}>{lawyer.Specialization}</div>
              <div style={styles.stars}>
                {[...Array(5)].map((_, i) => (
                  <span key={i} style={{
                    color: i < Math.round(lawyer.RatingScore) ? '#facc15' : '#374151'
                  }}>
                    ★
                  </span>
                ))}
                <span style={{ marginLeft: '8px', color: '#94a3b8' }}>
                  {lawyer.RatingScore}/5
                </span>
              </div>
              <button
                style={styles.bookButton}
                onClick={handleBookAppointment}
                onMouseEnter={handleBookButtonMouseEnter}
                onMouseLeave={handleBookButtonMouseLeave}
              >
                Book Consultation
              </button>
            </div>
          </div>

          <p style={styles.description}>{lawyer.Description}</p>

          <div style={styles.statsGrid}>
            <div style={styles.statCard}>
              <div style={styles.statValue}>{lawyer.Experience}</div>
              <div style={styles.statLabel}>Years Experience</div>
            </div>
            <div style={styles.statCard}>
              <div style={styles.statValue}>{lawyer.CasesHandled}+</div>
              <div style={styles.statLabel}>Cases Handled</div>
            </div>
            <div style={styles.statCard}>
              <div style={styles.statValue}>{lawyer.SuccessRate}%</div>
              <div style={styles.statLabel}>Success Rate</div>
            </div>
            <div style={styles.statCard}>
              <div style={styles.statValue}>PKR {lawyer.HourlyRate}/hr</div>
              <div style={styles.statLabel}>Hourly Rate</div>
            </div>
          </div>

          <div style={styles.detailsGrid}>
            <div style={styles.detailCard}>
              <div style={styles.detailTitle}>Education</div>
              <div style={styles.detailValue}>{lawyer.Education}</div>
            </div>
            <div style={styles.detailCard}>
              <div style={styles.detailTitle}>Languages</div>
              <div style={styles.detailValue}>
                {Array.isArray(lawyer.Languages) ? lawyer.Languages.join(', ') : lawyer.Languages}
              </div>
            </div>
            <div style={styles.detailCard}>
              <div style={styles.detailTitle}>Location</div>
              <div style={styles.detailValue}>{lawyer.City}</div>
            </div>
            <div style={styles.detailCard}>
              <div style={styles.detailTitle}>Availability</div>
              <div style={styles.detailValue}>
                {Array.isArray(lawyer.Availability) 
                  ? lawyer.Availability.map((slot, idx) => (
                      <div key={idx}>{slot}</div>
                    ))
                  : <div>Monday-Friday: 9AM-5PM</div>
                }
              </div>
            </div>
            {/* CONTACT SECTION */}
            <div 
              style={{
                marginTop: "45px",
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                width: "100%",
                gridColumn: '1 / -1'
              }}
            >
              <h2 
                style={{
                  fontSize: "28px",
                  fontWeight: "800",
                  marginBottom: "25px",
                  background: "linear-gradient(135deg, #facc15, #f59e0b)",
                  WebkitBackgroundClip: "text",
                  color: "transparent"
                }}
              >
                Contact
              </h2>

              <div style={{ fontSize: "20px", lineHeight: "2.2", color: "#e2e8f0" }}>
                <div>📧 {lawyer.Contact?.email}</div>
                <div>📞 {lawyer.Contact?.phone}</div>
                <div>📍 {lawyer.Contact?.address}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Enhanced Booking Modal with ALL fields */}
      {showBookingModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalContent}>
            <div style={styles.modalHeader}>
              <h2 style={styles.modalTitle}>Book Consultation with {lawyer.Name}</h2>
              <button style={styles.closeButton} onClick={closeBookingModal}>
                ×
              </button>
            </div>

            {bookingSuccess ? (
              <div style={styles.successMessage}>
                ✅ Booking request sent successfully!
                <br />
                The lawyer will review your request and get back to you soon.
              </div>
            ) : (
              <form style={styles.form} onSubmit={handleBookingSubmit}>
                {/* Personal Information Section */}
                <div style={styles.formSection}>
                  <div style={styles.sectionTitle}>Personal Information</div>
                  <input
                    type="text"
                    name="client_name"
                    placeholder="Full Name *"
                    value={bookingForm.client_name}
                    onChange={handleInputChange}
                    required
                    style={styles.input}
                     
                  />
                  <input
                    type="email"
                    name="client_email"
                    placeholder="Email Address *"
                    value={bookingForm.client_email}
                    onChange={handleInputChange}
                    required
                    style={styles.input}
                  />
                  <input
                    type="tel"
                    name="client_phone"
                    placeholder="Phone Number *"
                    value={bookingForm.client_phone}
                    onChange={handleInputChange}
                    required
                    style={styles.input}
                  />
                </div>

                {/* Case Information Section */}
                <div style={styles.formSection}>
                  <div style={styles.sectionTitle}>Case Information</div>
                  <input
                    type="text"
                    name="case_title"
                    placeholder="Case Title *"
                    value={bookingForm.case_title}
                    onChange={handleInputChange}
                    required
                    style={styles.input}
                  />
                  <div style={styles.formRow}>
                    <select
                      name="practice_area"
                      value={bookingForm.practice_area}
                      onChange={handleInputChange}
                      style={styles.select}
                      required
                    >
                      <option value="General">General Law</option>
                      <option value="Criminal">Criminal Law</option>
                      <option value="Civil">Civil Law</option>
                      <option value="Family">Family Law</option>
                      <option value="Property">Property Law</option>
                      <option value="Corporate">Corporate Law</option>
                      <option value="Employment">Employment Law</option>
                      <option value="Immigration">Immigration Law</option>
                      <option value="Intellectual">Intellectual Property</option>
                    </select>
                    <select
                      name="case_status"
                      value={bookingForm.case_status}
                      onChange={handleInputChange}
                      style={styles.select}
                      required
                    >
                      <option value="Open">Open</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Filed">Filed</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </div>
                </div>

                {/* Dates Section */}
                <div style={styles.formSection}>
                  <div style={styles.sectionTitle}>Dates</div>
                  <div style={styles.formRow}>
                    <div>
                      <input
                        type="date"
                        name="filed_date"
                        value={bookingForm.filed_date}
                        onChange={handleInputChange}
                        required
                        style={styles.input}
                      />
                      <div style={styles.formNote}>Filed Date</div>
                    </div>
                    <div>
                      <input
                        type="date"
                        name="closed_date"
                        value={bookingForm.closed_date}
                        onChange={handleInputChange}
                        required
                        style={styles.input}
                      />
                      <div style={styles.formNote}>Closed Date</div>
                    </div>
                  </div>
                  <div style={styles.formRow}>
                    <div>
                      <input
                        type="date"
                        name="preferred_date"
                        value={bookingForm.preferred_date}
                        onChange={handleInputChange}
                        required
                        style={styles.input}
                      />
                      <div style={styles.formNote}>Preferred Date</div>
                    </div>
                    <div>
                      <input
                        type="time"
                        name="preferred_time"
                        value={bookingForm.preferred_time}
                        onChange={handleInputChange}
                        required
                        style={styles.input}
                      />
                      <div style={styles.formNote}>Preferred Time</div>
                    </div>
                  </div>
                </div>

                {/* Case Details Section */}
                <div style={styles.formSection}>
                  <div style={styles.sectionTitle}>Case Details</div>
                  <textarea
                    name="case_details"
                    placeholder="Please describe your legal issue in detail... *"
                    value={bookingForm.case_details}
                    onChange={handleInputChange}
                    required
                    style={styles.textarea}
                  />
                </div>

                <button 
                  type="submit" 
                  style={styles.submitButton}
                  disabled={bookingLoading}
                >
                  {bookingLoading ? 'Sending Request...' : 'Send Booking Request'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default LawyerProfile;
