import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function LawyerRecommender({ user, onLogout }) {
  const [formData, setFormData] = useState({
    case_title: '',
    case_description: '',
    practice_area: '',
    preferred_city: ''
  });
  
  // Load results from localStorage on component mount
  const [results, setResults] = useState(() => {
    const savedResults = localStorage.getItem('lawyerRecommendations');
    return savedResults ? JSON.parse(savedResults) : [];
  });
  
  const [loading, setLoading] = useState(false);
  const [activeNav, setActiveNav] = useState('home');
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [profileData, setProfileData] = useState({
    name: '',
    email: '',
    phone: '',
    address: ''
  });
  const [profileLoading, setProfileLoading] = useState(false);
  const [previousBookings, setPreviousBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  
  // Feedback and Payment states
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [feedbackData, setFeedbackData] = useState({
    rating: 0,
    comment: ''
  });
  const [paymentData, setPaymentData] = useState({
    amount: 0,
    method: 'bank_transfer'
  });
  const [paymentStatus, setPaymentStatus] = useState({});
  const [feedbackStatus, setFeedbackStatus] = useState({});
  
  const navigate = useNavigate();

  // Save results to localStorage whenever they change
  useEffect(() => {
    if (results.length > 0) {
      localStorage.setItem('lawyerRecommendations', JSON.stringify(results));
    }
  }, [results]);

  // Load profile data and previous bookings when user is available
  useEffect(() => {
    if (user && user.user_type === 'client') {
      loadProfileData();
      loadPreviousBookings();
    }
  }, [user]);

  const loadProfileData = async () => {
    try {
      setProfileLoading(true);
      const response = await fetch(`http://127.0.0.1:8000/api/client-profile/${user.user_id}`);
      
      if (!response.ok) throw new Error('Failed to fetch profile');
      
      const data = await response.json();
      setProfileData({
        name: data.name || '',
        email: data.email || '',
        phone: data.phone || '',
        address: data.address || ''
      });
    } catch (error) {
      console.error('Error loading profile:', error);
      alert('Failed to load profile data');
    } finally {
      setProfileLoading(false);
    }
  };

  const loadPreviousBookings = async () => {
    try {
      setBookingsLoading(true);
      
      const clientId = user.user_id || user.client_id;
      console.log(`🔍 Fetching bookings for client ID: ${clientId}`);
      
      const response = await fetch(`http://127.0.0.1:8000/api/client-bookings-by-id/${clientId}`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('📊 Full bookings API response:', data);
      
      if (data.success && data.bookings && data.bookings.length > 0) {
        const bookings = data.bookings;
        setPreviousBookings(bookings);
        
        // Load payment and feedback status for each booking
        bookings.forEach(booking => {
          if (booking.booking_id) {
            loadPaymentStatus(booking.booking_id);
          }
          if (booking.casefile_id) {
            loadFeedbackStatus(booking.casefile_id);
          }
        });
      } else {
        console.log('📭 No bookings found or empty response');
        setPreviousBookings([]);
      }
    } catch (error) {
      console.error('❌ Error loading previous bookings:', error);
      setPreviousBookings([]);
    } finally {
      setBookingsLoading(false);
    }
  };

  const loadFeedbackStatus = async (casefileId) => {
    try {
      const response = await fetch(`http://127.0.0.1:8000/api/feedback-status/${casefileId}`);
      if (response.ok) {
        const data = await response.json();
        setFeedbackStatus(prev => ({
          ...prev,
          [casefileId]: data
        }));
      }
    } catch (error) {
      console.error('Error loading feedback status:', error);
    }
  };

  const loadPaymentStatus = async (bookingId) => {
    try {
      console.log(`🔍 Loading payment status for booking: ${bookingId}`);
      const response = await fetch(`http://127.0.0.1:8000/api/payment-status-by-booking/${bookingId}`);
      
      if (response.ok) {
        const data = await response.json();
        console.log(`📊 Payment status for booking ${bookingId}:`, data);
        
        if (data.success) {
          setPaymentStatus(prev => ({
            ...prev,
            [bookingId]: data
          }));
        }
      }
    } catch (error) {
      console.error('Error loading payment status:', error);
    }
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    try {
      setProfileLoading(true);
      console.log('🔄 Updating profile with data:', profileData);
      
      const response = await fetch(`http://127.0.0.1:8000/api/update-client-profile/${user.user_id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: profileData.name,
          email: profileData.email,
          phone: profileData.phone || "",
          address: profileData.address || ""
        })
      });

      console.log('📡 Response status:', response.status);
      
      const result = await response.json();
      console.log('📄 Response data:', result);
      
      if (!result.success) {
        throw new Error(result.message || 'Profile update failed');
      }
      
      alert(result.message || 'Profile updated successfully!');
      setShowEditProfile(false);
      loadProfileData();
      
    } catch (error) {
      console.error('❌ Error updating profile:', error);
      alert(`Failed to update profile: ${error.message}`);
    } finally {
      setProfileLoading(false);
    }
  };

  // Feedback Functions
  const handleFeedbackClick = (booking) => {
    console.log("🔄 Feedback clicked - Booking data:", booking);
    
    const lawyerEmail = booking.lawyer_email;
    console.log("📧 Lawyer email:", lawyerEmail);
    
    if (!lawyerEmail || lawyerEmail === '' || lawyerEmail === 'Not Assigned') {
      console.error("❌ Missing or invalid lawyer email in booking data");
      alert("Cannot submit feedback: Lawyer information is incomplete for this booking.");
      return;
    }

    console.log("✅ Lawyer email found:", lawyerEmail);
    
    setSelectedBooking(booking);
    setFeedbackData({
      rating: 0,
      comment: ''
    });
    setShowFeedbackModal(true);
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    try {
      if (!selectedBooking) {
        alert('No booking selected');
        return;
      }

      console.log("📝 Processing feedback for booking:", selectedBooking);

      const clientId = user.user_id || user.client_id;
      const lawyerEmail = selectedBooking.lawyer_email;

      console.log("🔍 Found - clientId:", clientId, "lawyerEmail:", lawyerEmail);

      if (!lawyerEmail || !clientId) {
        console.error("❌ Missing required information:");
        console.error("   Lawyer email:", lawyerEmail);
        console.error("   Client ID:", clientId);
        
        alert(`Missing required information.\n\nPlease contact support.`);
        return;
      }

      // Step 1: Get lawyer ID from lawyer email
      console.log("🔍 Looking up lawyer ID for email:", lawyerEmail);
      const lawyerLookupResponse = await fetch(`http://127.0.0.1:8000/api/get-lawyer-id-by-email/${encodeURIComponent(lawyerEmail)}`);
      
      if (!lawyerLookupResponse.ok) {
        throw new Error(`Failed to lookup lawyer: HTTP ${lawyerLookupResponse.status}`);
      }
      
      const lawyerLookupResult = await lawyerLookupResponse.json();
      console.log("📥 Lawyer lookup response:", lawyerLookupResult);
      
      if (!lawyerLookupResult.success) {
        throw new Error(lawyerLookupResult.message || 'Lawyer not found');
      }

      const lawyerId = lawyerLookupResult.lawyer_id;
      console.log("✅ Found lawyer ID:", lawyerId);

      // Step 2: Submit feedback with the found lawyer ID
      const feedbackPayload = {
        lawyer_id: Number(lawyerId),
        client_id: Number(clientId),
        rating: Number(feedbackData.rating),
        comments: feedbackData.comment || ""
      };

      console.log("📤 Final feedback payload:", feedbackPayload);

      const response = await fetch('http://127.0.0.1:8000/api/submit-feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(feedbackPayload)
      });

      console.log("📥 Response status:", response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.log("❌ Error response:", errorText);
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const result = await response.json();
      console.log("✅ Success response:", result);
      
      if (result.success) {
        alert('Feedback submitted successfully!');
        setShowFeedbackModal(false);
        setSelectedBooking(null);
        setFeedbackData({ rating: 0, comment: '' });
        
        // Update feedback status
        if (selectedBooking.casefile_id) {
          setFeedbackStatus(prev => ({
            ...prev,
            [selectedBooking.casefile_id]: { has_feedback: true }
          }));
        }
      } else {
        alert(result.message || 'Failed to submit feedback');
      }
    } catch (error) {
      console.error('❌ Error submitting feedback:', error);
      alert('Failed to submit feedback: ' + error.message);
    }
  };

  // Payment Functions
  const handlePaymentClick = async (booking) => {
    console.log("💰 Payment clicked - Booking data:", booking);
    
    setSelectedBooking(booking);
    
    try {
      console.log("🔍 Loading payment details for booking:", booking.booking_id);
      const response = await fetch(`http://127.0.0.1:8000/api/payment-details-by-booking/${booking.booking_id}`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      console.log("📊 Payment details response:", data);
      
      if (data.success) {
        setPaymentData({
          amount: data.remaining_amount > 0 ? data.remaining_amount : 0,
          method: 'bank_transfer'
        });
        setShowPaymentModal(true);
      } else {
        throw new Error(data.message || 'Failed to load payment details');
      }
    } catch (error) {
      console.error('❌ Error loading payment details:', error);
      alert('Failed to load payment details: ' + error.message);
    }
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    try {
      if (!selectedBooking) {
        alert('No booking selected');
        return;
      }

      console.log("💳 Processing payment for booking:", selectedBooking);
      console.log("📤 Payment data:", paymentData);

      // Validate amount
      if (paymentData.amount <= 0) {
        alert('Payment amount must be greater than 0');
        return;
      }

      const paymentPayload = {
        booking_id: selectedBooking.booking_id,
        client_id: user.user_id,
        amount: Number(paymentData.amount),
        method: paymentData.method
      };

      console.log("📤 Final payment payload:", paymentPayload);

      const response = await fetch('http://127.0.0.1:8000/api/process-payment-by-booking', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(paymentPayload)
      });

      console.log("📥 Payment response status:", response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.log("❌ Payment error response:", errorText);
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const result = await response.json();
      console.log("✅ Payment success response:", result);
      
      if (result.success) {
        let successMessage = 'Payment processed successfully!';
        if (result.remaining_amount !== undefined && result.remaining_amount > 0) {
          successMessage += ` Remaining amount: ${result.remaining_amount.toFixed(2)}`;
        } else {
          successMessage += ' Invoice fully paid!';
        }
        
        alert(successMessage);
        setShowPaymentModal(false);
        setSelectedBooking(null);
        setPaymentData({ amount: 0, method: 'bank_transfer' });
        
        // Reload payment status
        await loadPaymentStatus(selectedBooking.booking_id);
        // Reload bookings to refresh UI
        await loadPreviousBookings();
      } else {
        alert(result.message || 'Failed to process payment');
      }
    } catch (error) {
      console.error('❌ Error processing payment:', error);
      alert('Failed to process payment: ' + error.message);
    }
  };

  const practiceAreas = [
    { value: 'Property', icon: '🏠', color: '#3b82f6', description: 'Real estate disputes, property rights' },
    { value: 'Family', icon: '👨‍👩‍👧', color: '#ec4899', description: 'Divorce, custody, family matters' },
    { value: 'Criminal', icon: '⚖️', color: '#f97316', description: 'Defense, litigation, legal protection' },
    { value: 'Corporate', icon: '💼', color: '#10b981', description: 'Business law, contracts, compliance' }
  ];

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleProfileChange = (e) => {
    setProfileData({ ...profileData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async () => {
    if (!formData.practice_area || !formData.case_title) {
      alert('Please select a practice area and enter a case title');
      return;
    }
    
    setLoading(true);
    
    try {
      const response = await fetch('http://127.0.0.1:8000/api/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      
      if (!response.ok) throw new Error('Network response was not ok');
      
      const data = await response.json();
      console.log('📊 Full API response:', data);
      console.log('👨‍💼 Results data:', data.results);
      
      const newResults = data.results || [];
      setResults(newResults);
      
      // Save to localStorage immediately
      localStorage.setItem('lawyerRecommendations', JSON.stringify(newResults));
      
      // Switch to find-lawyer tab to show results
      setActiveNav('find-lawyer');
      
      setTimeout(() => {
        document.getElementById('results-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } catch (error) {
      console.error('Error:', error);
      alert('Failed to fetch recommendations. Make sure your backend is running on http://127.0.0.1:8000');
    } finally {
      setLoading(false);
    }
  };

  // Add a function to clear results
  const clearResults = () => {
    setResults([]);
    localStorage.removeItem('lawyerRecommendations');
  };

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
    }
    navigate('/login');
  };

  // Format date for display
  const formatDate = (dateString) => {
    if (!dateString) return 'Date not available';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch (error) {
      return 'Invalid date';
    }
  };

  // Get status color
  const getStatusColor = (status) => {
    if (!status) return '#6b7280';
    
    switch (status.toLowerCase()) {
      case 'completed': return '#10b981';
      case 'in progress': return '#f59e0b';
      case 'pending': return '#6b7280';
      case 'cancelled': return '#ef4444';
      case 'confirmed': return '#3b82f6';
      case 'rejected': return '#ef4444';
      default: return '#6b7280';
    }
  };

  // Dashboard Components
  const renderHome = () => (
    <div style={styles.homeContainer}>
      <div style={styles.heroBackground}></div>
      <div style={styles.heroContent}>
        <h1 style={styles.nameTitle}>
          LEGALMATCH AI
        </h1>
        <div style={styles.subtitle}>
          INTELLIGENT LEGAL MATCHING
        </div>
        <p style={styles.heroDescription}>
          Welcome back, {user?.name}! Connect with qualified legal professionals through our AI-powered matching system. 
          Find the right lawyer for your specific case needs.
        </p>
        <div style={styles.heroStats}>
          <div style={styles.heroStat}>
            <div style={styles.heroStatNumber}>AI</div>
            <div style={styles.heroStatLabel}>Powered Matching</div>
          </div>
          <div style={styles.heroStat}>
            <div style={styles.heroStatNumber}>✓</div>
            <div style={styles.heroStatLabel}>Verified Lawyers</div>
          </div>
          <div style={styles.heroStat}>
            <div style={styles.heroStatNumber}>⚡</div>
            <div style={styles.heroStatLabel}>Fast Results</div>
          </div>
        </div>
        
        {/* Quick Actions */}
        <div style={styles.quickActions}>
          <button 
            style={styles.quickActionButton}
            onClick={() => setActiveNav('find-lawyer')}
          >
            <span style={styles.quickActionIcon}>🔍</span>
            <span style={styles.quickActionText}>Find a Lawyer</span>
          </button>
          <button 
            style={styles.quickActionButton}
            onClick={() => setActiveNav('bookings')}
          >
            <span style={styles.quickActionIcon}>📋</span>
            <span style={styles.quickActionText}>View Bookings</span>
          </button>
        </div>
      </div>
    </div>
  );

  const renderBookings = () => (
    <div style={styles.sectionContainer}>
      <h2 style={styles.sectionTitle}>
        Your <span style={styles.gradientText}>Previous Bookings</span>
      </h2>
      
      <div style={styles.bookingsContainer}>
        {bookingsLoading ? (
          <div style={{ textAlign: 'center', padding: '60px' }}>
            <div style={{ fontSize: '48px', marginBottom: '20px' }}>🔄</div>
            <div style={{ color: '#94a3b8', fontSize: '18px' }}>Loading your bookings...</div>
          </div>
        ) : previousBookings.length > 0 ? (
          <div style={styles.bookingsGrid}>
            {previousBookings.map((booking, idx) => {
              const isPending = booking.status?.toLowerCase() === 'pending';
              const hasFeedback = feedbackStatus[booking.casefile_id]?.has_feedback;
              const paymentInfo = paymentStatus[booking.booking_id];
              const isPaymentComplete = paymentInfo?.is_paid;
              const remainingAmount = paymentInfo?.remaining_amount || 0;
              
              return (
                <div
                  key={idx}
                  style={styles.bookingCard}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-5px)';
                    e.currentTarget.style.borderColor = 'rgba(79, 70, 229, 0.3)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)';
                  }}
                >
                  <div style={styles.bookingHeader}>
                    <div>
                      <div style={styles.bookingTitle}>{booking.case_title || 'Untitled Case'}</div>
                    </div>
                    <div
                      style={{
                        ...styles.bookingStatus,
                        backgroundColor: `${getStatusColor(booking.status)}20`,
                        color: getStatusColor(booking.status),
                        border: `1px solid ${getStatusColor(booking.status)}40`
                      }}
                    >
                      {booking.status || 'Pending'}
                    </div>
                  </div>
                  
                  <div style={styles.bookingDetails}>
                    {booking.lawyer_name && (
                      <div style={styles.bookingDetail}>
                        <span>👨‍💼</span>
                        <span>
                          <strong>Lawyer:</strong> {booking.lawyer_name}
                          {booking.specialization && ` (${booking.specialization})`}
                        </span>
                      </div>
                    )}
                    
                    {booking.lawyer_email && (
                      <div style={styles.bookingDetail}>
                        <span>📧</span>
                        <span>
                          <strong>Email:</strong> {booking.lawyer_email}
                        </span>
                      </div>
                    )}
                    
                    {booking.case_description && (
                      <div style={styles.bookingDetail}>
                        <span>📄</span>
                        <span>
                          <strong>Case:</strong> {booking.case_description.length > 100 
                            ? `${booking.case_description.substring(0, 100)}...` 
                            : booking.case_description}
                        </span>
                      </div>
                    )}
                    
                    {/* Payment Info */}
                    {paymentInfo && (
                      <div style={styles.bookingDetail}>
                        <span>💰</span>
                        <span>
                          <strong>Payment:</strong> 
                          {isPaymentComplete ? ' Completed' : ` ${remainingAmount} PKR remaining`}
                        </span>
                      </div>
                    )}
                    
                    {/* Action Buttons */}
                    <div style={styles.actionButtons}>
                      <button
                        style={{
                          ...styles.feedbackButton,
                          ...(isPending || hasFeedback ? styles.disabledButton : {})
                        }}
                        onClick={() => !isPending && !hasFeedback && handleFeedbackClick(booking)}
                        disabled={isPending || hasFeedback}
                      >
                        {hasFeedback ? 'Feedback Given' : 'Give Feedback'}
                      </button>
                      
                      <button
                        style={{
                          ...styles.paymentButton,
                          ...(isPending || isPaymentComplete ? styles.disabledButton : {})
                        }}
                        onClick={() => !isPending && !isPaymentComplete && handlePaymentClick(booking)}
                        disabled={isPending || isPaymentComplete}
                      >
                        {isPaymentComplete ? 'Payment Done' : 'Make Payment'}
                      </button>
                    </div>
                    
                    <div style={styles.bookingDate}>
                      Booked on {formatDate(booking.booking_date)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={styles.noBookings}>
            <div style={styles.noBookingsIcon}>📋</div>
            <div style={styles.noBookingsText}>No Previous Bookings</div>
            <div style={styles.noBookingsSubtext}>
              Your booking history will appear here once you start consulting with lawyers.
            </div>
            <button 
              style={styles.findLawyerButton}
              onClick={() => setActiveNav('find-lawyer')}
            >
              Find a Lawyer Now
            </button>
          </div>
        )}
      </div>
    </div>
  );

 const renderFindLawyer = () => {
  // Calculate max score for normalization
  const maxScore = results.length > 0 
    ? Math.max(...results.map(lawyer => lawyer.Score || 0))
    : 0;

  return (
    <div style={styles.sectionContainer}>
      {/* Practice Areas */}
      <div style={{ marginBottom: '60px' }}>
        <h2 style={styles.sectionTitle}>
          Choose Your <span style={styles.gradientText}>Practice Area</span>
        </h2>
        <div style={styles.practiceGrid}>
          {practiceAreas.map((area, idx) => (
            <div
              key={idx}
              style={{
                ...styles.practiceCard(formData.practice_area === area.value, area.color),
                transform: formData.practice_area === area.value ? 'translateY(-8px) scale(1.02)' : 'translateY(0)'
              }}
              onClick={() => setFormData({ ...formData, practice_area: area.value })}
              onMouseEnter={(e) => {
                if (formData.practice_area !== area.value) {
                  e.currentTarget.style.transform = 'translateY(-8px) scale(1.02)';
                  e.currentTarget.style.borderColor = `${area.color}40`;
                }
              }}
              onMouseLeave={(e) => {
                if (formData.practice_area !== area.value) {
                  e.currentTarget.style.transform = 'translateY(0) scale(1)';
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)';
                }
              }}
            >
              {formData.practice_area === area.value && (
                <div style={{
                  position: 'absolute', 
                  top: '20px', 
                  right: '20px', 
                  fontSize: '24px',
                  color: area.color
                }}>✓</div>
              )}
              <div style={styles.practiceIcon}>{area.icon}</div>
              <div style={styles.practiceTitle}>{area.value} Law</div>
              <div style={styles.practiceDesc}>{area.description}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Form Section */}
      <div style={styles.formContainer}>
        <h2 style={styles.formTitle}>
          Tell Us About <span style={styles.gradientText}>Your Case</span>
        </h2>
        
        <div style={styles.formGroup}>
          <label style={styles.label}>📝 Case Title *</label>
          <input
            type="text"
            name="case_title"
            value={formData.case_title}
            onChange={handleChange}
            placeholder="e.g., Property Dispute Resolution"
            style={styles.input}
            onFocus={(e) => {
              e.target.style.borderColor = '#4f46e5';
              e.target.style.background = 'rgba(255, 255, 255, 0.05)';
            }}
            onBlur={(e) => {
              e.target.style.borderColor = 'rgba(255,255,255,0.1)';
              e.target.style.background = 'rgba(255, 255, 255, 0.03)';
            }}
          />
        </div>

        <div style={styles.formGroup}>
          <label style={styles.label}>📄 Case Description</label>
          <textarea
            name="case_description"
            value={formData.case_description}
            onChange={handleChange}
            placeholder="Provide detailed information about your case, including key facts, timeline, and specific legal concerns..."
            style={styles.textarea}
            onFocus={(e) => {
              e.target.style.borderColor = '#4f46e5';
              e.target.style.background = 'rgba(255, 255, 255, 0.05)';
            }}
            onBlur={(e) => {
              e.target.style.borderColor = 'rgba(255,255,255,0.1)';
              e.target.style.background = 'rgba(255, 255, 255, 0.03)';
            }}
          />
        </div>

        <div style={styles.formGroup}>
          <label style={styles.label}>📍 Preferred City</label>
          <input
            type="text"
            name="preferred_city"
            value={formData.preferred_city}
            onChange={handleChange}
            placeholder="e.g., Karachi, Lahore, Islamabad"
            style={styles.input}
            onFocus={(e) => {
              e.target.style.borderColor = '#4f46e5';
              e.target.style.background = 'rgba(255, 255, 255, 0.05)';
            }}
            onBlur={(e) => {
              e.target.style.borderColor = 'rgba(255,255,255,0.1)';
              e.target.style.background = 'rgba(255, 255, 255, 0.03)';
            }}
          />
        </div>

        <button
          onClick={handleSubmit}
          disabled={loading || !formData.practice_area}
          style={{
            ...styles.button,
            opacity: loading || !formData.practice_area ? 0.6 : 1,
            cursor: loading || !formData.practice_area ? 'not-allowed' : 'pointer'
          }}
          onMouseEnter={(e) => {
            if (!loading && formData.practice_area) {
              e.target.style.transform = 'translateY(-3px)';
              e.target.style.boxShadow = '0 20px 40px rgba(79, 70, 229, 0.4)';
            }
          }}
          onMouseLeave={(e) => {
            e.target.style.transform = 'translateY(0)';
            e.target.style.boxShadow = 'none';
          }}
        >
          {loading ? (
            <>
              <span>🔄</span>
              <span>Finding Perfect Matches...</span>
            </>
          ) : (
            <>
              <span>🔍</span>
              <span>Find My Lawyer</span>
              <span>→</span>
            </>
          )}
        </button>
      </div>

      {/* Results Section */}
      {results.length > 0 && (
        <div id="results-section" style={{ marginTop: '80px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px', flexWrap: 'wrap' }}>
            <h2 style={styles.sectionTitle}>
              Your Perfect <span style={styles.gradientText}>Legal Matches</span>
            </h2>
            <button
              onClick={clearResults}
              style={styles.clearResultsButton}
              onMouseEnter={(e) => {
                e.target.style.background = 'rgba(239, 68, 68, 0.2)';
                e.target.style.borderColor = 'rgba(239, 68, 68, 0.5)';
              }}
              onMouseLeave={(e) => {
                e.target.style.background = 'rgba(239, 68, 68, 0.1)';
                e.target.style.borderColor = 'rgba(239, 68, 68, 0.3)';
              }}
            >
              Clear Results
            </button>
          </div>
          <div style={styles.successBadge}>
            ✓ {results.length} Expert Lawyers Found
          </div>
          
          <div style={styles.resultsGrid}>
            {results.map((lawyer, idx) => {
              // Calculate normalized score for this lawyer
              const normalizedScore = maxScore > 0 
                ? Math.round((lawyer.Score / maxScore) * 100)
                : 0;
              
              return (
                <div
                  key={idx}
                  style={styles.lawyerCard}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-8px)';
                    e.currentTarget.style.borderColor = 'rgba(79, 70, 229, 0.4)';
                    e.currentTarget.style.boxShadow = '0 20px 40px rgba(0,0,0,0.3)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  <div style={styles.rankBadge}>#{idx + 1}</div>
                  
                  <div style={styles.lawyerProfile}>
                    <div style={styles.avatar}>
                      {lawyer.Name?.charAt(0) || 'L'}
                    </div>
                    <div>
                      <div style={styles.lawyerName}>{lawyer.Name}</div>
                      <div style={styles.stars}>
                        {[...Array(5)].map((_, i) => (
                          <span key={i} style={{
                            color: i < Math.round((lawyer.RatingScore || 0) * 5) ? '#facc15' : '#374151',
                            filter: i < Math.round((lawyer.RatingScore || 0) * 5) ? 'drop-shadow(0 2px 4px rgba(250, 204, 21, 0.3))' : 'none'
                          }}>
                            ★
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div style={styles.detailItem}>
                    <span>⚖️</span>
                    <span>{lawyer.Specialization}</span>
                  </div>

                  {lawyer.City && (
                    <div style={styles.detailItem}>
                      <span>📍</span>
                      <span>{lawyer.City}</span>
                    </div>
                  )}

                  {lawyer.Experience && (
                    <div style={styles.detailItem}>
                      <span>📅</span>
                      <span>{lawyer.Experience} years experience</span>
                    </div>
                  )}

                  {/* Updated Progress Bar with Normalized Score */}
                  <div style={styles.progressBar}>
                    <div style={styles.progressLabel}>
                      <span style={{color: '#94a3b8'}}>Match Score</span>
                      <span style={{color: '#a5b4fc', fontWeight: '800'}}>
                        {normalizedScore}%
                      </span>
                    </div>
                    <div style={styles.progressTrack}>
                      <div style={{
                        width: `${normalizedScore}%`,
                        height: '100%',
                        background: 'linear-gradient(90deg, #4f46e5, #7c3aed)',
                        borderRadius: '12px',
                        transition: 'width 1s ease-out'
                      }}></div>
                    </div>
                  </div>

                  <button
                    style={styles.viewButton}
                    onClick={() => navigate(`/lawyer/${lawyer.LawyerID}`, { state: { lawyer } })}
                    onMouseEnter={(e) => {
                      e.target.style.background = 'rgba(79, 70, 229, 0.2)';
                      e.target.style.borderColor = 'rgba(79, 70, 229, 0.5)';
                      e.target.style.transform = 'translateY(-1px)';
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.background = 'rgba(79, 70, 229, 0.1)';
                      e.target.style.borderColor = 'rgba(79, 70, 229, 0.3)';
                      e.target.style.transform = 'translateY(0)';
                    }}
                  >
                    View Full Profile →
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
  // Modal Styles
  const modalStyles = {
    overlay: {
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      backdropFilter: 'blur(10px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 10000,
      padding: '20px'
    },
    modal: {
      background: 'linear-gradient(135deg, #1a1a1a 0%, #0f0f0f 100%)',
      borderRadius: '24px',
      padding: '40px',
      maxWidth: '500px',
      width: '100%',
      maxHeight: '90vh',
      overflowY: 'auto',
      border: '1px solid rgba(255,255,255,0.1)',
      boxShadow: '0 25px 50px rgba(0,0,0,0.5)',
      position: 'relative'
    },
    closeButton: {
      position: 'absolute',
      top: '20px',
      right: '20px',
      background: 'rgba(255,255,255,0.1)',
      border: 'none',
      borderRadius: '50%',
      width: '40px',
      height: '40px',
      color: '#fff',
      fontSize: '20px',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    },
    modalTitle: {
      fontSize: '28px',
      fontWeight: '700',
      marginBottom: '30px',
      background: 'linear-gradient(135deg, #fff 0%, #a5b4fc 100%)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      textAlign: 'center'
    },
    modalLabel: {
      display: 'block',
      fontSize: '14px',
      color: '#94a3b8',
      marginBottom: '8px',
      fontWeight: '600'
    },
    modalInput: {
      width: '100%',
      padding: '12px 16px',
      background: 'rgba(255, 255, 255, 0.03)',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: '12px',
      color: '#fff',
      fontSize: '14px',
      outline: 'none',
      transition: 'all 0.3s ease',
      boxSizing: 'border-box'
    },
    modalTextarea: {
      width: '100%',
      padding: '12px 16px',
      background: 'rgba(255, 255, 255, 0.03)',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: '12px',
      color: '#fff',
      fontSize: '14px',
      outline: 'none',
      transition: 'all 0.3s ease',
      resize: 'vertical',
      minHeight: '80px',
      boxSizing: 'border-box'
    },
    modalButton: {
      width: '100%',
      padding: '15px',
      background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
      border: 'none',
      borderRadius: '12px',
      color: '#fff',
      fontSize: '16px',
      fontWeight: '700',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      marginTop: '20px'
    },
    starsContainer: {
      display: 'flex',
      gap: '10px',
      marginBottom: '20px',
      justifyContent: 'center'
    },
    star: {
      fontSize: '32px',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
      color: '#374151'
    },
    activeStar: {
      color: '#facc15',
      transform: 'scale(1.1)',
      filter: 'drop-shadow(0 2px 4px rgba(250, 204, 21, 0.3))'
    }
  };

  // Dashboard Styles
  const styles = {
    container: {
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #0a0a0a 0%, #1a1a1a 50%, #0f172a 100%)',
      color: '#fff',
      fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      display: 'flex'
    },
    backgroundPattern: {
      position: 'fixed',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      backgroundImage: `
        radial-gradient(circle at 25% 25%, rgba(79, 70, 229, 0.1) 0%, transparent 50%),
        radial-gradient(circle at 75% 75%, rgba(236, 72, 153, 0.08) 0%, transparent 50%),
        linear-gradient(135deg, rgba(15, 23, 42, 0.9) 0%, rgba(10, 10, 10, 0.95) 100%)
      `,
      zIndex: 0,
      pointerEvents: 'none'
    },
    sidebar: {
      width: '280px',
      background: 'rgba(15, 23, 42, 0.9)',
      backdropFilter: 'blur(20px)',
      borderRight: '1px solid rgba(255,255,255,0.08)',
      padding: '30px 0',
      display: 'flex',
      flexDirection: 'column',
      position: 'fixed',
      height: '100vh',
      zIndex: 100
    },
    sidebarHeader: {
      padding: '0 30px 30px',
      borderBottom: '1px solid rgba(255,255,255,0.08)',
      marginBottom: '30px'
    },
    logo: {
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      fontSize: '20px',
      fontWeight: '800',
      background: 'linear-gradient(135deg, #fff 0%, #a5b4fc 100%)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      backgroundClip: 'text'
    },
    logoIcon: {
      background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
      padding: '10px',
      borderRadius: '12px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: '0 8px 32px rgba(79, 70, 229, 0.3)'
    },
    navItems: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      padding: '0 20px'
    },
    navItem: {
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      padding: '16px 20px',
      borderRadius: '12px',
      color: '#94a3b8',
      textDecoration: 'none',
      fontSize: '16px',
      fontWeight: '500',
      transition: 'all 0.3s ease',
      cursor: 'pointer',
      border: 'none',
      background: 'transparent',
      width: '100%',
      textAlign: 'left'
    },
    activeNavItem: {
      background: 'linear-gradient(135deg, rgba(79, 70, 229, 0.15), rgba(124, 58, 237, 0.1))',
      color: '#fff',
      border: '1px solid rgba(79, 70, 229, 0.3)'
    },
    navIcon: {
      fontSize: '20px',
      width: '24px',
      textAlign: 'center'
    },
    sidebarFooter: {
      padding: '20px 30px 0',
      borderTop: '1px solid rgba(255,255,255,0.08)',
      marginTop: 'auto'
    },
    userInfo: {
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      marginBottom: '20px'
    },
    userAvatar: {
      width: '40px',
      height: '40px',
      borderRadius: '10px',
      background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '16px',
      fontWeight: '600'
    },
    userName: {
      fontSize: '14px',
      fontWeight: '600',
      color: '#fff'
    },
    userEmail: {
      fontSize: '12px',
      color: '#94a3b8'
    },
    sidebarButtons: {
      display: 'flex',
      flexDirection: 'column',
      gap: '8px'
    },
    profileButton: {
      padding: '10px 16px',
      background: 'rgba(16, 185, 129, 0.1)',
      border: '1px solid rgba(16, 185, 129, 0.3)',
      borderRadius: '8px',
      color: '#10b981',
      fontSize: '14px',
      fontWeight: '500',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      textAlign: 'center'
    },
    logoutButton: {
      padding: '10px 16px',
      background: 'rgba(220, 38, 38, 0.1)',
      border: '1px solid rgba(220, 38, 38, 0.3)',
      borderRadius: '8px',
      color: '#fca5a5',
      fontSize: '14px',
      fontWeight: '500',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      textAlign: 'center'
    },
    mainContent: {
      flex: 1,
      marginLeft: '280px',
      padding: '0',
      minHeight: '100vh',
      position: 'relative'
    },
    contentArea: {
      padding: '40px',
      maxHeight: '100vh',
      overflowY: 'auto'
    },
    // Home Styles
    homeContainer: {
      minHeight: '80vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
      padding: '40px'
    },
    heroBackground: {
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      background: `
        radial-gradient(circle at 20% 50%, rgba(79, 70, 229, 0.15) 0%, transparent 50%),
        radial-gradient(circle at 80% 20%, rgba(236, 72, 153, 0.1) 0%, transparent 50%),
        radial-gradient(circle at 40% 80%, rgba(16, 185, 129, 0.1) 0%, transparent 50%)
      `,
      zIndex: -1
    },
    heroContent: {
      textAlign: 'center',
      maxWidth: '800px',
      width: '100%'
    },
    nameTitle: {
      fontSize: 'clamp(3rem, 6vw, 6rem)',
      fontWeight: '700',
      lineHeight: '0.9',
      marginBottom: '1rem',
      background: 'linear-gradient(135deg, #ffffff 0%, #a5b4fc 100%)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      backgroundClip: 'text',
      letterSpacing: '-0.02em'
    },
    subtitle: {
      fontSize: 'clamp(1.2rem, 3vw, 2rem)',
      fontWeight: '300',
      color: '#94a3b8',
      marginBottom: '2rem',
      letterSpacing: '0.1em',
      textTransform: 'uppercase'
    },
    heroDescription: {
      fontSize: 'clamp(1rem, 1.5vw, 1.2rem)',
      color: '#94a3b8',
      maxWidth: '600px',
      margin: '0 auto 3rem',
      lineHeight: '1.6'
    },
    heroStats: {
      display: 'flex',
      justifyContent: 'center',
      gap: '3rem',
      marginTop: '3rem',
      flexWrap: 'wrap'
    },
    heroStat: {
      textAlign: 'center'
    },
    heroStatNumber: {
      fontSize: 'clamp(1.5rem, 3vw, 2.5rem)',
      fontWeight: '700',
      background: 'linear-gradient(135deg, #a5b4fc, #c4b5fd)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      marginBottom: '0.5rem'
    },
    heroStatLabel: {
      fontSize: '0.875rem',
      color: '#64748b',
      fontWeight: '500',
      textTransform: 'uppercase',
      letterSpacing: '0.1em'
    },
    quickActions: {
      display: 'flex',
      justifyContent: 'center',
      gap: '20px',
      marginTop: '40px',
      flexWrap: 'wrap'
    },
    quickActionButton: {
      padding: '20px 30px',
      background: 'rgba(255, 255, 255, 0.02)',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: '16px',
      color: '#fff',
      fontSize: '16px',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      minWidth: '200px'
    },
    quickActionIcon: {
      fontSize: '24px'
    },
    quickActionText: {
      fontSize: '16px'
    },
    // Section Styles
    sectionContainer: {
      padding: '40px 0'
    },
    sectionTitle: {
      fontSize: 'clamp(2rem, 3vw, 2.5rem)',
      fontWeight: '700',
      textAlign: 'center',
      marginBottom: '40px',
      letterSpacing: '-0.02em',
      background: 'linear-gradient(135deg, #ffffff 0%, #a5b4fc 100%)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      backgroundClip: 'text'
    },
    gradientText: {
      background: 'linear-gradient(135deg, #a5b4fc, #c4b5fd)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      display: 'inline'
    },
    // Bookings Styles
    bookingsContainer: {
      maxWidth: '1200px',
      margin: '0 auto'
    },
    bookingsGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
      gap: '24px'
    },
    bookingCard: {
      background: 'rgba(255, 255, 255, 0.02)',
      backdropFilter: 'blur(20px)',
      borderRadius: '20px',
      padding: '30px',
      border: '1px solid rgba(255,255,255,0.08)',
      transition: 'all 0.3s ease',
      position: 'relative',
      overflow: 'hidden'
    },
    bookingHeader: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: '20px'
    },
    bookingTitle: {
      fontSize: '20px',
      fontWeight: '700',
      marginBottom: '8px',
      color: '#fff'
    },
    bookingStatus: {
      padding: '6px 12px',
      borderRadius: '20px',
      fontSize: '12px',
      fontWeight: '600',
      textTransform: 'uppercase',
      letterSpacing: '0.5px'
    },
    bookingDetails: {
      display: 'flex',
      flexDirection: 'column',
      gap: '12px'
    },
    bookingDetail: {
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
      fontSize: '14px',
      color: '#94a3b8'
    },
    bookingDate: {
      fontSize: '12px',
      color: '#64748b',
      marginTop: '15px',
      fontStyle: 'italic'
    },
    noBookings: {
      textAlign: 'center',
      padding: '60px 40px',
      background: 'rgba(255, 255, 255, 0.02)',
      borderRadius: '20px',
      border: '1px solid rgba(255,255,255,0.08)',
      maxWidth: '500px',
      margin: '0 auto'
    },
    noBookingsIcon: {
      fontSize: '64px',
      marginBottom: '20px',
      opacity: 0.5
    },
    noBookingsText: {
      fontSize: '18px',
      color: '#94a3b8',
      marginBottom: '10px'
    },
    noBookingsSubtext: {
      fontSize: '14px',
      color: '#64748b',
      marginBottom: '30px'
    },
    findLawyerButton: {
      padding: '12px 24px',
      background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
      border: 'none',
      borderRadius: '8px',
      color: '#fff',
      fontSize: '14px',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'all 0.3s ease'
    },
    // Practice Areas
    practiceGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
      gap: '24px',
      marginBottom: '40px'
    },
    practiceCard: (isSelected, color) => ({
      padding: '40px 30px',
      borderRadius: '24px',
      background: isSelected 
        ? `linear-gradient(135deg, ${color}15, ${color}08)` 
        : 'rgba(255, 255, 255, 0.02)',
      border: isSelected 
        ? `2px solid ${color}40` 
        : '1px solid rgba(255,255,255,0.08)',
      cursor: 'pointer',
      transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
      position: 'relative',
      textAlign: 'center',
      backdropFilter: 'blur(20px)',
      overflow: 'hidden'
    }),
    practiceIcon: {
      fontSize: '64px',
      marginBottom: '20px',
      filter: 'drop-shadow(0 8px 20px rgba(0,0,0,0.3))'
    },
    practiceTitle: {
      fontSize: '24px',
      fontWeight: '700',
      marginBottom: '12px'
    },
    practiceDesc: {
      fontSize: '15px',
      color: '#94a3b8',
      lineHeight: '1.5'
    },
    // Form Styles
    formContainer: {
      maxWidth: '800px',
      margin: '0 auto',
      background: 'rgba(255, 255, 255, 0.02)',
      backdropFilter: 'blur(20px)',
      borderRadius: '32px',
      padding: '60px',
      border: '1px solid rgba(255,255,255,0.08)',
      boxShadow: '0 25px 50px rgba(0,0,0,0.2)'
    },
    formTitle: {
      fontSize: 'clamp(2rem, 3vw, 2.5rem)',
      fontWeight: '700',
      textAlign: 'center',
      marginBottom: '50px',
      letterSpacing: '-0.02em',
      background: 'linear-gradient(135deg, #ffffff 0%, #a5b4fc 100%)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      backgroundClip: 'text'
    },
    formGroup: {
      marginBottom: '32px'
    },
    label: {
      display: 'block',
      fontSize: '15px',
      color: '#94a3b8',
      marginBottom: '12px',
      fontWeight: '600'
    },
    input: {
      width: '100%',
      padding: '18px 24px',
      background: 'rgba(255, 255, 255, 0.03)',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: '16px',
      color: '#fff',
      fontSize: '16px',
      outline: 'none',
      transition: 'all 0.3s ease',
      boxSizing: 'border-box',
      fontFamily: 'inherit'
    },
    textarea: {
      width: '100%',
      padding: '18px 24px',
      background: 'rgba(255, 255, 255, 0.03)',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: '16px',
      color: '#fff',
      fontSize: '16px',
      outline: 'none',
      transition: 'all 0.3s ease',
      resize: 'vertical',
      minHeight: '140px',
      fontFamily: 'inherit',
      boxSizing: 'border-box'
    },
    button: {
      width: '100%',
      padding: '20px',
      background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
      border: 'none',
      borderRadius: '16px',
      color: '#fff',
      fontSize: '18px',
      fontWeight: '700',
      cursor: 'pointer',
      transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '12px'
    },
    // Results Styles
    successBadge: {
      textAlign: 'center', 
      marginBottom: '40px', 
      color: '#10b981', 
      fontSize: '18px',
      fontWeight: '600',
      background: 'rgba(16, 185, 129, 0.1)',
      padding: '12px 24px',
      borderRadius: '50px',
      display: 'inline-block',
      margin: '0 auto 40px',
      border: '1px solid rgba(16, 185, 129, 0.2)'
    },
    resultsGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))',
      gap: '30px'
    },
    lawyerCard: {
      background: 'rgba(255, 255, 255, 0.02)',
      backdropFilter: 'blur(20px)',
      borderRadius: '28px',
      padding: '35px',
      border: '1px solid rgba(255,255,255,0.08)',
      position: 'relative',
      transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
      overflow: 'hidden'
    },
    rankBadge: {
      position: 'absolute',
      top: '-12px',
      right: '-12px',
      width: '56px',
      height: '56px',
      background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontWeight: '800',
      fontSize: '20px',
      boxShadow: '0 8px 32px rgba(79, 70, 229, 0.4)'
    },
    lawyerProfile: {
      display: 'flex',
      alignItems: 'center',
      gap: '18px',
      marginBottom: '25px'
    },
    avatar: {
      width: '68px',
      height: '68px',
      borderRadius: '20px',
      background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '32px',
      fontWeight: '800',
      flexShrink: 0
    },
    lawyerName: {
      fontSize: '22px',
      fontWeight: '800',
      marginBottom: '6px'
    },
    stars: {
      display: 'flex',
      gap: '4px',
      fontSize: '18px'
    },
    detailItem: {
      display: 'flex',
      alignItems: 'center',
      gap: '14px',
      padding: '14px',
      background: 'rgba(255,255,255,0.03)',
      borderRadius: '12px',
      marginBottom: '12px',
      fontSize: '15px',
      fontWeight: '500'
    },
    progressBar: {
      marginTop: '25px',
      paddingTop: '25px',
      borderTop: '1px solid rgba(255,255,255,0.08)'
    },
    progressLabel: {
      display: 'flex',
      justifyContent: 'space-between',
      marginBottom: '10px',
      fontSize: '15px',
      fontWeight: '600'
    },
    progressTrack: {
      width: '100%',
      height: '10px',
      background: 'rgba(255,255,255,0.08)',
      borderRadius: '12px',
      overflow: 'hidden'
    },
    viewButton: {
      width: '100%',
      padding: '14px',
      background: 'rgba(79, 70, 229, 0.1)',
      border: '1px solid rgba(79, 70, 229, 0.3)',
      borderRadius: '12px',
      color: '#a5b4fc',
      fontSize: '16px',
      fontWeight: '700',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      marginTop: '20px'
    },
    clearResultsButton: {
      padding: '10px 20px',
      background: 'rgba(239, 68, 68, 0.1)',
      border: '1px solid rgba(239, 68, 68, 0.3)',
      borderRadius: '8px',
      color: '#fca5a5',
      fontSize: '14px',
      cursor: 'pointer',
      transition: 'all 0.3s ease'
    },
    // Action Buttons
    actionButtons: {
      display: 'flex',
      gap: '12px',
      marginTop: '20px',
      flexWrap: 'wrap'
    },
    feedbackButton: {
      padding: '10px 16px',
      background: 'rgba(59, 130, 246, 0.1)',
      border: '1px solid rgba(59, 130, 246, 0.3)',
      borderRadius: '8px',
      color: '#93c5fd',
      fontSize: '14px',
      fontWeight: '500',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      flex: 1,
      minWidth: '120px'
    },
    paymentButton: {
      padding: '10px 18px',
      background: 'rgba(16, 185, 129, 0.1)',
      border: '1px solid rgba(16, 185, 129, 0.3)',
      borderRadius: '8px',
      color: '#6ee7b7',
      fontSize: '14px',
      fontWeight: '500',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      flex: 1,
      minWidth: '120px'
    },
    sidebarFooter: {
  padding: '20px 30px 0',
  borderTop: '1px solid rgba(255,255,255,0.08)',
  marginTop: 'auto',
  marginBottom: '40px' // Add this to move the entire section up
},
    disabledButton: {
      opacity: 0.5,
      cursor: 'not-allowed'
    }
  };

  // Navigation items
  const navItems = [
    { key: 'home', label: 'Home', icon: '🏠' },
    { key: 'bookings', label: 'Previous Bookings', icon: '📋' },
    { key: 'find-lawyer', label: 'Find a Lawyer', icon: '🔍' }
  ];

  const renderContent = () => {
    switch (activeNav) {
      case 'home':
        return renderHome();
      case 'bookings':
        return renderBookings();
      case 'find-lawyer':
        return renderFindLawyer();
      default:
        return renderHome();
    }
  };

  return (
    <div style={styles.container}>
      {/* Background Elements */}
      <div style={styles.backgroundPattern}></div>

      {/* Sidebar */}
      <div style={styles.sidebar}>
        <div style={styles.sidebarHeader}>
          <div style={styles.logo}>
            <div style={styles.logoIcon}>⚖️</div>
            <span>LegalMatch<span style={{color: 'transparent'}}>AI</span></span>
          </div>
        </div>

        <div style={styles.navItems}>
          {navItems.map((item) => (
            <button
              key={item.key}
              style={{
                ...styles.navItem,
                ...(activeNav === item.key ? styles.activeNavItem : {})
              }}
              onClick={() => setActiveNav(item.key)}
              onMouseEnter={(e) => {
                if (activeNav !== item.key) {
                  e.target.style.background = 'rgba(255,255,255,0.05)';
                  e.target.style.color = '#fff';
                }
              }}
              onMouseLeave={(e) => {
                if (activeNav !== item.key) {
                  e.target.style.background = 'transparent';
                  e.target.style.color = '#94a3b8';
                }
              }}
            >
              <span style={styles.navIcon}>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>

<div style={styles.sidebarFooter}>
  <div style={styles.userInfo}>
    <div style={styles.userAvatar}>
      {user?.name?.charAt(0) || 'U'}
    </div>
    <div>
      <div style={styles.userName}>{user?.name}</div>
      <div style={styles.userEmail}>{user?.email}</div>
    </div>
  </div>

  <div style={styles.sidebarButtons}>
    {user?.user_type === 'client' && (
      <button
        style={styles.profileButton}
        onClick={() => setShowEditProfile(true)}
        onMouseEnter={(e) => {
          e.target.style.background = 'rgba(16, 185, 129, 0.2)';
          e.target.style.borderColor = 'rgba(16, 185, 129, 0.5)';
        }}
        onMouseLeave={(e) => {
          e.target.style.background = 'rgba(16, 185, 129, 0.1)';
          e.target.style.borderColor = 'rgba(16, 185, 129, 0.3)';
        }}
      >
        Edit Profile
      </button>
    )}
    
    <button
      style={styles.logoutButton}
      onClick={handleLogout}
      onMouseEnter={(e) => {
        e.target.style.background = 'rgba(220, 38, 38, 0.2)';
        e.target.style.borderColor = 'rgba(220, 38, 38, 0.5)';
      }}
      onMouseLeave={(e) => {
        e.target.style.background = 'rgba(220, 38, 38, 0.1)';
        e.target.style.borderColor = 'rgba(220, 38, 38, 0.3)';
      }}
    >
      Logout
    </button>
  </div>
</div>



      </div>

      {/* Main Content */}
      <div style={styles.mainContent}>
        <div style={styles.contentArea}>
          {renderContent()}
        </div>
      </div>

      {/* Edit Profile Modal */}
      {showEditProfile && user?.user_type === 'client' && (
        <div style={modalStyles.overlay}>
          <div style={modalStyles.modal}>
            <button 
              style={modalStyles.closeButton}
              onClick={() => setShowEditProfile(false)}
            >
              ×
            </button>
            
            <h2 style={modalStyles.modalTitle}>Edit Your Profile</h2>
            
            <form onSubmit={handleProfileUpdate}>
              <div style={{ marginBottom: '20px' }}>
                <label style={modalStyles.modalLabel}>Full Name *</label>
                <input
                  type="text"
                  name="name"
                  value={profileData.name}
                  onChange={handleProfileChange}
                  style={modalStyles.modalInput}
                  required
                />
              </div>
              
              <div style={{ marginBottom: '20px' }}>
                <label style={modalStyles.modalLabel}>Email *</label>
                <input
                  type="email"
                  name="email"
                  value={profileData.email}
                  onChange={handleProfileChange}
                  style={modalStyles.modalInput}
                  required
                />
              </div>
              
              <div style={{ marginBottom: '20px' }}>
                <label style={modalStyles.modalLabel}>Phone</label>
                <input
                  type="tel"
                  name="phone"
                  value={profileData.phone}
                  onChange={handleProfileChange}
                  style={modalStyles.modalInput}
                  placeholder="+92 XXX XXXXXXX"
                />
              </div>
              
              <div style={{ marginBottom: '20px' }}>
                <label style={modalStyles.modalLabel}>Address</label>
                <textarea
                  name="address"
                  value={profileData.address}
                  onChange={handleProfileChange}
                  style={modalStyles.modalTextarea}
                  placeholder="Enter your complete address..."
                  rows="3"
                />
              </div>
              
              <button
                type="submit"
                style={modalStyles.modalButton}
                disabled={profileLoading}
              >
                {profileLoading ? 'Updating...' : 'Update Profile'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Feedback Modal */}
      {showFeedbackModal && selectedBooking && (
        <div style={modalStyles.overlay}>
          <div style={modalStyles.modal}>
            <button 
              style={modalStyles.closeButton}
              onClick={() => setShowFeedbackModal(false)}
            >
              ×
            </button>
            
            <h2 style={modalStyles.modalTitle}>Provide Feedback</h2>
            <p style={{ color: '#94a3b8', textAlign: 'center', marginBottom: '30px' }}>
              Rate your experience with {selectedBooking.lawyer_name}
            </p>
            
            <form onSubmit={handleFeedbackSubmit}>
              <div style={modalStyles.starsContainer}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <span
                    key={star}
                    style={{
                      ...modalStyles.star,
                      ...(star <= feedbackData.rating ? modalStyles.activeStar : {})
                    }}
                    onClick={() => setFeedbackData({ ...feedbackData, rating: star })}
                    onMouseEnter={(e) => {
                      if (feedbackData.rating === 0) {
                        e.target.style.color = '#facc15';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (feedbackData.rating === 0) {
                        e.target.style.color = '#374151';
                      }
                    }}
                  >
                    ★
                  </span>
                ))}
              </div>
              
              <div style={{ marginBottom: '20px' }}>
                <label style={modalStyles.modalLabel}>Comments</label>
                <textarea
                  name="comment"
                  value={feedbackData.comment}
                  onChange={(e) => setFeedbackData({ ...feedbackData, comment: e.target.value })}
                  style={modalStyles.modalTextarea}
                  placeholder="Share your experience with this lawyer..."
                  rows="4"
                />
              </div>
              
              <button
                type="submit"
                style={modalStyles.modalButton}
                disabled={feedbackData.rating === 0}
              >
                Submit Feedback
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {showPaymentModal && selectedBooking && (
        <div style={modalStyles.overlay}>
          <div style={modalStyles.modal}>
            <button 
              style={modalStyles.closeButton}
              onClick={() => setShowPaymentModal(false)}
            >
              ×
            </button>
            
            <h2 style={modalStyles.modalTitle}>Make Payment</h2>
            <p style={{ color: '#94a3b8', textAlign: 'center', marginBottom: '30px' }}>
              Case: {selectedBooking.case_title}
            </p>
            
            <form onSubmit={handlePaymentSubmit}>
              <div style={{ marginBottom: '20px' }}>
                <label style={modalStyles.modalLabel}>Amount to Pay (PKR) *</label>
                <input
                  type="number"
                  value={paymentData.amount}
                  onChange={(e) => {
                    const newAmount = Math.max(0, Number(e.target.value));
                    setPaymentData({ ...paymentData, amount: newAmount });
                  }}
                  style={modalStyles.modalInput}
                  min="0"
                  step="0.01"
                  required
                />
                <small style={{ color: '#64748b', fontSize: '12px' }}>
                  Enter the amount you want to pay
                </small>
              </div>
              
              <div style={{ marginBottom: '20px' }}>
                <label style={modalStyles.modalLabel}>Payment Method *</label>
                <select
                  value={paymentData.method}
                  onChange={(e) => setPaymentData({ ...paymentData, method: e.target.value })}
                  style={modalStyles.modalInput}
                  required
                >
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="credit_card">Credit Card</option>
                  <option value="debit_card">Debit Card</option>
                  <option value="jazzcash">JazzCash</option>
                  <option value="easypaisa">EasyPaisa</option>
                  <option value="cash">Cash</option>
                </select>
              </div>
              
              <button
                type="submit"
                style={{
                  ...modalStyles.modalButton,
                  opacity: paymentData.amount <= 0 ? 0.6 : 1,
                  cursor: paymentData.amount <= 0 ? 'not-allowed' : 'pointer'
                }}
                disabled={paymentData.amount <= 0}
              >
                Process Payment
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}