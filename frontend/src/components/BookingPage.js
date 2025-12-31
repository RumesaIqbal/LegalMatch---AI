import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';

const BookingPage = () => {
  const { lawyerId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [lawyer, setLawyer] = useState(null);
  const [bookingData, setBookingData] = useState({
    client_name: '',
    client_email: '',
    client_phone: '',
    case_details: '',
    preferred_date: '',
    preferred_time: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Load lawyer data from backend API
  useEffect(() => {
    const loadLawyer = async () => {
      try {
        setLoading(true);
        
        // Check if we have lawyer data from navigation state first
        if (location.state?.lawyer) {
          setLawyer(location.state.lawyer);
          setLoading(false);
          return;
        }

        // Fetch lawyer data from backend API
        const response = await fetch(`http://localhost:8000/api/lawyers/${lawyerId}`);
        
        if (!response.ok) {
          if (response.status === 404) {
            throw new Error(`Lawyer with ID ${lawyerId} not found`);
          }
          throw new Error(`Failed to fetch lawyer: ${response.statusText}`);
        }

        const lawyerData = await response.json();
        
        // Format the lawyer data to match expected structure
        const formattedLawyer = {
          id: lawyerData.LawyerID,
          Name: lawyerData.Name,
          Specialization: lawyerData.Specialization,
          City: lawyerData.City,
          RatingScore: parseFloat(lawyerData.RatingScore) || 0,
          Experience: lawyerData.Experience,
          Education: lawyerData.Education,
          Languages: lawyerData.Languages ? 
            (Array.isArray(lawyerData.Languages) ? lawyerData.Languages : lawyerData.Languages.split(',').map(lang => lang.trim())) : 
            ['English'],
          Description: lawyerData.Description,
          HourlyRate: lawyerData.HourlyRate,
          CasesHandled: parseInt(lawyerData.CasesHandled) || 0,
          SuccessRate: lawyerData.SuccessRate,
          Contact: {
            email: lawyerData.Email,
            phone: lawyerData.Phone,
            address: lawyerData.Address
          },
          Availability: lawyerData.Availability ? 
            (Array.isArray(lawyerData.Availability) ? lawyerData.Availability : lawyerData.Availability.split(';').map(slot => slot.trim())) : 
            ['Monday-Friday: 9AM-5PM']
        };

        setLawyer(formattedLawyer);

      } catch (err) {
        setError(err.message);
        console.error('Failed to load lawyer:', err);
      } finally {
        setLoading(false);
      }
    };

    loadLawyer();
  }, [lawyerId, location.state]);

  const handleInputChange = (e) => {
    setBookingData({
      ...bookingData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      const response = await fetch('http://localhost:8000/api/book-appointment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          lawyer_id: lawyerId,
          ...bookingData
        })
      });

      if (response.ok) {
        const result = await response.json();
        alert(`Booking request submitted successfully! Your booking ID is ${result.booking_id}. The lawyer will review your request and contact you soon.`);
        navigate('/');
      } else {
        throw new Error('Failed to submit booking request');
      }
    } catch (err) {
      console.error('Booking failed:', err);
      alert('Booking failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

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
      padding: '10px 20px',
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
      maxWidth: '800px',
      margin: '40px auto',
      padding: '0 20px'
    },
    bookingCard: {
      backgroundColor: 'rgba(255, 255, 255, 0.02)',
      backdropFilter: 'blur(20px)',
      borderRadius: '24px',
      padding: '40px',
      border: '1px solid rgba(255,255,255,0.08)'
    },
    lawyerInfo: {
      textAlign: 'center',
      marginBottom: '30px',
      paddingBottom: '20px',
      borderBottom: '1px solid rgba(255,255,255,0.08)'
    },
    lawyerName: {
      fontSize: '28px',
      fontWeight: '800',
      marginBottom: '8px'
    },
    specialization: {
      fontSize: '16px',
      color: '#a5b4fc',
      marginBottom: '8px'
    },
    rate: {
      fontSize: '14px',
      color: '#94a3b8'
    },
    contactInfo: {
      fontSize: '14px',
      color: '#94a3b8',
      marginTop: '8px'
    },
    formGroup: {
      marginBottom: '25px'
    },
    label: {
      display: 'block',
      fontSize: '14px',
      color: '#94a3b8',
      marginBottom: '8px',
      fontWeight: '600'
    },
    input: {
      width: '100%',
      padding: '15px 20px',
      backgroundColor: 'rgba(255, 255, 255, 0.03)',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: '12px',
      color: '#fff',
      fontSize: '16px',
      outline: 'none',
      transition: 'all 0.3s ease',
      boxSizing: 'border-box'
    },
    textarea: {
      width: '100%',
      padding: '15px 20px',
      backgroundColor: 'rgba(255, 255, 255, 0.03)',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: '12px',
      color: '#fff',
      fontSize: '16px',
      outline: 'none',
      transition: 'all 0.3s ease',
      resize: 'vertical',
      minHeight: '100px',
      fontFamily: 'inherit',
      boxSizing: 'border-box'
    },
    submitButton: {
      width: '100%',
      padding: '18px',
      background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
      border: 'none',
      borderRadius: '12px',
      color: '#fff',
      fontSize: '18px',
      fontWeight: '700',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      marginTop: '10px'
    },
    disabledButton: {
      opacity: 0.6,
      cursor: 'not-allowed'
    },
    loadingText: {
      textAlign: 'center',
      color: '#94a3b8',
      fontSize: '16px',
      padding: '40px'
    },
    errorContainer: {
      textAlign: 'center',
      padding: '40px',
      color: '#ef4444'
    }
  };

  // Mouse enter/leave handlers
  const handleBackButtonMouseEnter = (e) => {
    e.target.style.backgroundColor = 'rgba(79, 70, 229, 0.2)';
  };

  const handleBackButtonMouseLeave = (e) => {
    e.target.style.backgroundColor = 'rgba(79, 70, 229, 0.1)';
  };

  const handleSubmitButtonMouseEnter = (e) => {
    if (!isSubmitting) {
      e.target.style.transform = 'translateY(-2px)';
      e.target.style.boxShadow = '0 8px 25px rgba(79, 70, 229, 0.4)';
    }
  };

  const handleSubmitButtonMouseLeave = (e) => {
    e.target.style.transform = 'translateY(0)';
    e.target.style.boxShadow = 'none';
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
          <div style={styles.loadingText}>Loading lawyer information...</div>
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
            <p>The lawyer you're trying to book doesn't exist in our database.</p>
            <p>Error: {error}</p>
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
            onClick={() => navigate(`/lawyer/${lawyer.id}`)}
            onMouseEnter={handleBackButtonMouseEnter}
            onMouseLeave={handleBackButtonMouseLeave}
          >
            ← Back to Profile
          </button>
        </div>
      </header>

      <div style={styles.content}>
        <div style={styles.bookingCard}>
          <div style={styles.lawyerInfo}>
            <h2 style={styles.lawyerName}>{lawyer.Name}</h2>
            <div style={styles.specialization}>{lawyer.Specialization}</div>
            <div style={styles.rate}>Hourly Rate: ${lawyer.HourlyRate}/hr</div>
            <div style={styles.rate}>Experience: {lawyer.Experience} years</div>
            {lawyer.Contact?.email && (
              <div style={styles.contactInfo}>Lawyer Email: {lawyer.Contact.email}</div>
            )}
            {lawyer.Contact?.phone && (
              <div style={styles.contactInfo}>Lawyer Phone: {lawyer.Contact.phone}</div>
            )}
          </div>

          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Full Name *</label>
                <input
                  type="text"
                  name="client_name"
                  value={bookingData.client_name}
                  onChange={handleInputChange}
                  placeholder="Your full name"
                  style={styles.input}
                  required
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Email Address *</label>
                <input
                  type="email"
                  name="client_email"
                  value={bookingData.client_email}
                  onChange={handleInputChange}
                  placeholder="your.email@example.com"
                  style={styles.input}
                  required
                />
              </div>
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Phone Number *</label>
              <input
                type="tel"
                name="client_phone"
                value={bookingData.client_phone}
                onChange={handleInputChange}
                placeholder="+92-300-1234567"
                style={styles.input}
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Preferred Date *</label>
                <input
                  type="date"
                  name="preferred_date"
                  value={bookingData.preferred_date}
                  onChange={handleInputChange}
                  style={styles.input}
                  required
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Preferred Time *</label>
                <input
                  type="time"
                  name="preferred_time"
                  value={bookingData.preferred_time}
                  onChange={handleInputChange}
                  style={styles.input}
                  required
                />
              </div>
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Case Details *</label>
              <textarea
                name="case_details"
                value={bookingData.case_details}
                onChange={handleInputChange}
                placeholder="Please describe your legal issue in detail. Include relevant information about your case, what you're hoping to achieve, and any specific questions you have for the lawyer."
                style={styles.textarea}
                required
              />
            </div>

            <button
              type="submit"
              style={{
                ...styles.submitButton,
                ...(isSubmitting ? styles.disabledButton : {})
              }}
              disabled={isSubmitting}
              onMouseEnter={handleSubmitButtonMouseEnter}
              onMouseLeave={handleSubmitButtonMouseLeave}
            >
              {isSubmitting ? 'Submitting Booking Request...' : `Send Booking Request to ${lawyer.Name}`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default BookingPage;