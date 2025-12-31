import React, { useState, useEffect } from 'react';
import PrecedentFinder from './PrecedentFinder';

const LawyerDashboard = ({ user, onLogout }) => {
    const [activeTab, setActiveTab] = useState('overview');
    const [bookings, setBookings] = useState([]);
    const [completedBookings, setCompletedBookings] = useState([]);
    const [pendingRequests, setPendingRequests] = useState([]);
    const [lawyerProfile, setLawyerProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [payments, setPayments] = useState([]);
    const [feedbacks, setFeedbacks] = useState([]);
    const [dataLoaded, setDataLoaded] = useState({
        profile: false,
        bookings: false,
        payments: false,
        feedback: false
    });

    // Helper function to extract case type from payment data
    const extractCaseTypeFromPayment = (payment) => {
        if (payment.case_details) {
            return extractCaseType(payment.case_details);
        }
        return 'General Consultation';
    };

    // Updated function to load payments data
    const loadPaymentsData = async (lawyerId) => {
        try {
            console.log('💰 Fetching payments for lawyer ID:', lawyerId);
           
            let paymentsData = [];
            let paymentsLoaded = false;
           
            // Try primary endpoint
            try {
                const paymentsResponse = await fetch(`http://localhost:8000/api/lawyer-payments/${lawyerId}`);
                if (paymentsResponse.ok) {
                    paymentsData = await paymentsResponse.json();
                    console.log('💰 RAW Payments data received:', paymentsData);
                    console.log('💰 Number of payments:', paymentsData.length);
                    
                    if (paymentsData.length > 0) {
                        console.log('💰 Sample payment:', paymentsData[0]);
                        console.log('💰 Available keys:', Object.keys(paymentsData[0]));
                    }
                    
                    paymentsLoaded = true;
                }
            } catch (primaryError) {
                console.log('⚠️ Primary payments endpoint error:', primaryError);
            }
           
            // Try alternative endpoint if primary failed
            if (!paymentsLoaded) {
                try {
                    const altPaymentsResponse = await fetch(`http://localhost:8000/api/payments/lawyer/${lawyerId}`);
                    if (altPaymentsResponse.ok) {
                        paymentsData = await altPaymentsResponse.json();
                        console.log('💰 Payments data received from alternative endpoint:', paymentsData.length, 'payments');
                        paymentsLoaded = true;
                    }
                } catch (altError) {
                    console.log('⚠️ Alternative payments endpoint also failed');
                }
            }

            if (paymentsLoaded && paymentsData.length > 0) {
                // Transform the data to match frontend expectations
                const transformedPayments = paymentsData.map(payment => {
                    console.log('🔄 Transforming payment:', payment);
                    
                    // Map backend fields to frontend expected fields
                    const transformed = {
                        payment_id: payment.payment_id || payment.id,
                        client_name: payment.client_name || 'Unknown Client',
                        client_email: payment.client_email || 'No email',
                        amount: parseFloat(payment.amount) || 0,
                        payment_date: payment.payment_date || new Date().toISOString(),
                        status: (payment.status || 'pending').toLowerCase(),
                        payment_method: payment.payment_method || 'bank_transfer',
                        case_type: extractCaseTypeFromPayment(payment) || 'General Consultation',
                        invoice_id: payment.invoice_id
                    };
                    
                    console.log('✅ Transformed payment:', transformed);
                    return transformed;
                });
                
                console.log('💰 All transformed payments:', transformedPayments);
                setPayments(transformedPayments);
            } else {
                console.log('💡 No payments data found, using empty array');
                setPayments([]);
            }
           
            setDataLoaded(prev => ({ ...prev, payments: true }));
           
        } catch (paymentError) {
            console.error('Error loading payments:', paymentError);
            setPayments([]);
            setDataLoaded(prev => ({ ...prev, payments: true }));
        }
    };

    const loadPaymentSummary = async (lawyerId) => {
        try {
            console.log('💰 Fetching payment summary for lawyer ID:', lawyerId);
            
            const paymentSummaryResponse = await fetch(`http://localhost:8000/api/lawyer-payment-summary/${lawyerId}`);
            
            if (paymentSummaryResponse.ok) {
                const paymentSummary = await paymentSummaryResponse.json();
                console.log('💰 Payment summary received:', paymentSummary);
                return paymentSummary;
            } else {
                console.error('❌ Failed to fetch payment summary. Status:', paymentSummaryResponse.status);
                return {
                    completed_payments: 0,
                    pending_payments: 0,
                    total_transactions: 0
                };
            }
        } catch (error) {
            console.error('❌ Error loading payment summary:', error);
            return {
                completed_payments: 0,
                pending_payments: 0,
                total_transactions: 0
            };
        }
    };

    // Separate function to load feedback data
    const loadFeedbackData = async (lawyerId) => {
        try {
            console.log('⭐ Fetching feedback for lawyer ID:', lawyerId);
           
            let feedbackData = [];
            let feedbackLoaded = false;
           
            // Try primary endpoint
            try {
                const feedbackResponse = await fetch(`http://localhost:8000/api/lawyer-feedback/${lawyerId}`);
                if (feedbackResponse.ok) {
                    feedbackData = await feedbackResponse.json();
                    console.log('⭐ Feedback data received from primary endpoint:', feedbackData.length, 'feedback entries');
                    feedbackLoaded = true;
                }
            } catch (primaryError) {
                console.log('⚠️ Primary feedback endpoint error:', primaryError);
            }
           
            // Try alternative endpoint if primary failed
            if (!feedbackLoaded) {
                try {
                    const altFeedbackResponse = await fetch(`http://localhost:8000/api/feedback/lawyer/${lawyerId}`);
                    if (altFeedbackResponse.ok) {
                        feedbackData = await altFeedbackResponse.json();
                        console.log('⭐ Feedback data received from alternative endpoint:', feedbackData.length, 'feedback entries');
                        feedbackLoaded = true;
                    }
                } catch (altError) {
                    console.log('⚠️ Alternative feedback endpoint also failed');
                }
            }

            if (feedbackLoaded && feedbackData.length > 0) {
                console.log('⭐ Sample feedback:', feedbackData[0]);
                setFeedbacks(feedbackData);
            } else {
                console.log('💡 No feedback data found, using empty array');
                setFeedbacks([]);
            }
           
            setDataLoaded(prev => ({ ...prev, feedback: true }));
           
        } catch (feedbackError) {
            console.error('Error loading feedback:', feedbackError);
            setFeedbacks([]);
            setDataLoaded(prev => ({ ...prev, feedback: true }));
        }
    };

    // Load lawyer profile, bookings, payments and feedback from backend
    useEffect(() => {
        const loadLawyerData = async () => {
            try {
                setLoading(true);
                console.log('=== DEBUG: Loading lawyer data ===');
                console.log('User object:', user);
               
                // Reset data loaded states
                setDataLoaded({
                    profile: false,
                    bookings: false,
                    payments: false,
                    feedback: false
                });

                let lawyerProfile = null;
               
                // Approach 1: Use email to get profile
                if (user?.email) {
                    try {
                        console.log('🔄 Trying to fetch profile by email:', user.email);
                        const profileResponse = await fetch(`http://localhost:8000/api/lawyer-profile-by-email/${user.email}`);
                        if (profileResponse.ok) {
                            lawyerProfile = await profileResponse.json();
                            console.log('✅ SUCCESS: Found lawyer profile by email:', lawyerProfile);
                        } else {
                            console.log('❌ Failed to fetch by email, trying user ID...');
                        }
                    } catch (emailError) {
                        console.log('❌ Error fetching by email:', emailError);
                    }
                }
               
                // Approach 2: Use user ID to get profile
                if (!lawyerProfile && user?.user_id) {
                    try {
                        console.log('🔄 Trying to fetch profile by user ID:', user.user_id);
                        const profileResponse = await fetch(`http://localhost:8000/api/lawyer-profile/${user.user_id}`);
                        if (profileResponse.ok) {
                            lawyerProfile = await profileResponse.json();
                            console.log('✅ SUCCESS: Found lawyer profile by user ID:', lawyerProfile);
                        }
                    } catch (idError) {
                        console.log('❌ Error fetching by user ID:', idError);
                    }
                }

                if (lawyerProfile) {
                    console.log('🎯 FINAL Lawyer profile found:', lawyerProfile);
                    setLawyerProfile(lawyerProfile);
                    setDataLoaded(prev => ({ ...prev, profile: true }));
                } else {
                    console.error('❌ ERROR: Could not find lawyer profile with any method');
                    // Create a default profile to prevent errors
                    const defaultProfile = {
                        name: user?.name || 'Lawyer',
                        email: user?.email || 'No email',
                        specialization: 'General Practice',
                        hourlyrate: 5000,
                        caseshandled: 0,
                        successrate: 0,
                        experience: 'Not specified',
                        education: 'Not specified',
                        languages: 'Not specified',
                        city: 'Not specified',
                        phone: 'Not specified',
                        address: 'Not specified'
                    };
                    setLawyerProfile(defaultProfile);
                    setDataLoaded(prev => ({ ...prev, profile: true }));
                }

                // Load bookings for this lawyer from database
                if (user?.user_id) {
                    try {
                        console.log('📅 Fetching bookings for lawyer ID:', user.user_id);
                        const bookingsResponse = await fetch(`http://localhost:8000/api/lawyer-bookings/${user.user_id}`);
                        
                        if (bookingsResponse.ok) {
                            const bookingsData = await bookingsResponse.json();
                            console.log('📅 RAW Bookings data received:', bookingsData);
                            console.log('📅 Number of bookings:', bookingsData.length);
                            
                            if (bookingsData.length > 0) {
                                console.log('📅 First booking sample:', bookingsData[0]);
                                console.log('📅 Available keys in first booking:', Object.keys(bookingsData[0]));
                            }

                            // FIXED: Better transformation with fallbacks
                            const transformedBookings = bookingsData.map(booking => {
                                console.log('🔄 Transforming booking:', booking);
                                
                                const transformed = {
                                    id: booking.booking_id || booking.id || Math.random(),
                                    clientName: booking.client_name || 'Unknown Client',
                                    caseType: extractCaseType(booking.case_details || ''),
                                    date: booking.preferred_date || 'N/A',
                                    time: booking.preferred_time || 'N/A',
                                    status: (booking.status || 'pending').toLowerCase(),
                                    amount: calculateFee(booking.case_details || ''),
                                    caseDetails: booking.case_details || 'No details provided',
                                    clientEmail: booking.client_email || 'No email',
                                    clientPhone: booking.client_phone || 'No phone',
                                    createdAt: booking.created_at || new Date().toISOString()
                                };
                                
                                console.log('✅ Transformed booking:', transformed);
                                return transformed;
                            });

                            console.log('📊 All transformed bookings:', transformedBookings);
                           
                            // FIXED: Better status categorization
                            const pending = transformedBookings.filter(booking => 
                                booking.status === 'pending' || booking.status === 'requested'
                            );
                            const confirmed = transformedBookings.filter(booking => 
                                booking.status === 'confirmed' || booking.status === 'active' || booking.status === 'accepted'
                            );
                            const completed = transformedBookings.filter(booking => 
                                booking.status === 'completed' || booking.status === 'finished' || booking.status === 'closed'
                            );
                           
                            console.log('📈 Categorized - Pending:', pending.length, 'Confirmed:', confirmed.length, 'Completed:', completed.length);
                           
                            setPendingRequests(pending);
                            setBookings(confirmed);
                            setCompletedBookings(completed);
                            setDataLoaded(prev => ({ ...prev, bookings: true }));
                        } else {
                            console.error('❌ Failed to fetch bookings. Status:', bookingsResponse.status);
                            setDataLoaded(prev => ({ ...prev, bookings: true }));
                        }
                    } catch (bookingError) {
                        console.error('❌ Error loading bookings:', bookingError);
                        setDataLoaded(prev => ({ ...prev, bookings: true }));
                    }

                    // Load payments for this lawyer
                    await loadPaymentsData(user.user_id);

                    // Load feedback for this lawyer
                    await loadFeedbackData(user.user_id);
                }

            } catch (error) {
                console.error('Error loading lawyer data:', error);
            } finally {
                setLoading(false);
            }
        };

        loadLawyerData();
    }, [user?.user_id, user?.email]);
       
    const formatCurrency = (amount) => {
        return `Rs. ${amount?.toLocaleString() || '0'}`;
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        try {
            return new Date(dateString).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            });
        } catch (error) {
            return 'Invalid Date';
        }
    };

    const renderStars = (rating) => {
        if (!rating) return '☆☆☆☆☆';
        const stars = [];
        const fullStars = Math.floor(rating);
        const hasHalfStar = rating % 1 !== 0;

        for (let i = 0; i < fullStars; i++) {
            stars.push('★');
        }
        if (hasHalfStar) {
            stars.push('☆');
        }
        while (stars.length < 5) {
            stars.push('☆');
        }
        return stars.join('');
    };

    // Stats calculation - Handle both individual payments and summary
    const stats = {
        totalBookings: bookings.length + pendingRequests.length + completedBookings.length,
        completedCases: completedBookings.length,
        pendingRequests: pendingRequests.length,
        activeBookings: bookings.length,
        successRate: lawyerProfile?.successrate || lawyerProfile?.SuccessRate || 0,
        
        // Calculate earnings from individual payments OR use summary
        totalEarnings: payments.length > 0 
            ? payments.filter(p => p.status === 'completed' || p.status === 'paid')
                  .reduce((sum, payment) => sum + (parseFloat(payment.amount) || 0), 0)
            : 0,
        
        pendingPayments: payments.length > 0
            ? payments.filter(p => p.status === 'pending' || p.status === 'unpaid')
                  .reduce((sum, payment) => sum + (parseFloat(payment.amount) || 0), 0)
            : 0,
        
        totalTransactions: payments.length,
        
        averageRating: Array.isArray(feedbacks) && feedbacks.length > 0
            ? (feedbacks.reduce((sum, feedback) => sum + (parseFloat(feedback.rating) || 0), 0) / feedbacks.length).toFixed(1)
            : 0,
        hourlyRate: lawyerProfile?.hourlyrate || lawyerProfile?.HourlyRate || 0,
        casesHandled: lawyerProfile?.caseshandled || lawyerProfile?.CasesHandled || 0
    };

    const extractCaseType = (caseDetails) => {
        if (!caseDetails) return 'General Consultation';
       
        const details = caseDetails.toLowerCase();
       
        if (details.includes('divorce') || details.includes('marriage') || details.includes('khula') || details.includes('custody'))
            return 'Family Law';
        if (details.includes('criminal') || details.includes('arrest') || details.includes('bail') || details.includes('fir'))
            return 'Criminal Defense';
        if (details.includes('real estate') || details.includes('property') || details.includes('land') || details.includes('mutation'))
            return 'Property Law';
        if (details.includes('business') || details.includes('contract') || details.includes('commercial') || details.includes('corporate'))
            return 'Commercial Law';
        if (details.includes('labor') || details.includes('employment') || details.includes('worker') || details.includes('termination'))
            return 'Labor Law';
        if (details.includes('tax') || details.includes('fbr') || details.includes('revenue') || details.includes('assessment'))
            return 'Tax Law';
        if (details.includes('trademark') || details.includes('copyright') || details.includes('patent') || details.includes('intellectual'))
            return 'Intellectual Property';
        if (details.includes('banking') || details.includes('loan') || details.includes('finance') || details.includes('recovery'))
            return 'Banking Law';
        if (details.includes('constitutional') || details.includes('writ') || details.includes('fundamental') || details.includes('rights'))
            return 'Constitutional Law';
        if (details.includes('immigration') || details.includes('visa') || details.includes('citizenship') || details.includes('passport'))
            return 'Immigration Law';
        if (details.includes('environment') || details.includes('pollution') || details.includes('conservation') || details.includes('climate'))
            return 'Environmental Law';
        if (details.includes('cyber') || details.includes('digital') || details.includes('internet') || details.includes('online'))
            return 'Cyber Law';
       
        return 'General Consultation';
    };

    const calculateFee = (caseDetails) => {
        if (!caseDetails) return 5000;
       
        const details = caseDetails.toLowerCase();
        let baseFee = 5000;
       
        if (details.includes('complex') || details.includes('corporate') || details.includes('merger') || details.includes('intellectual property')) {
            baseFee = 20000;
        } else if (details.includes('criminal') || details.includes('bail') || details.includes('fir')) {
            baseFee = 15000;
        } else if (details.includes('tax') || details.includes('commercial') || details.includes('banking')) {
            baseFee = 12000;
        } else if (details.includes('property') || details.includes('real estate') || details.includes('land')) {
            baseFee = 10000;
        } else if (details.includes('family') || details.includes('divorce') || details.includes('custody')) {
            baseFee = 8000;
        } else if (details.length > 200) {
            baseFee = 7500;
        }
       
        return baseFee;
    };

    const handleApproveRequest = async (requestId) => {
        try {
            const response = await fetch('http://localhost:8000/api/update-booking-status', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    booking_id: requestId,
                    status: 'confirmed'
                })
            });

            if (response.ok) {
                const approvedRequest = pendingRequests.find(req => req.id === requestId);
                if (approvedRequest) {
                    setPendingRequests(prev => prev.filter(req => req.id !== requestId));
                    setBookings(prev => [...prev, { ...approvedRequest, status: 'confirmed' }]);
                    alert('Booking approved successfully!');
                }
            } else {
                alert('Failed to approve booking. Please try again.');
            }
        } catch (error) {
            console.error('Error approving booking:', error);
            alert('Error approving booking. Please try again.');
        }
    };

    const handleRejectRequest = async (requestId) => {
        try {
            const response = await fetch('http://localhost:8000/api/update-booking-status', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    booking_id: requestId,
                    status: 'rejected'
                })
            });

            if (response.ok) {
                setPendingRequests(prev => prev.filter(req => req.id !== requestId));
                alert('Booking rejected successfully!');
            } else {
                alert('Failed to reject booking. Please try again.');
            }
        } catch (error) {
            console.error('Error rejecting booking:', error);
            alert('Error rejecting booking. Please try again.');
        }
    };

    const handleCompleteBooking = async (bookingId) => {
        try {
            const response = await fetch('http://localhost:8000/api/update-booking-status', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    booking_id: bookingId,
                    status: 'completed'
                })
            });

            if (response.ok) {
                const completedBooking = bookings.find(booking => booking.id === bookingId);
                if (completedBooking) {
                    setBookings(prev => prev.filter(booking => booking.id !== bookingId));
                    setCompletedBookings(prev => [...prev, { ...completedBooking, status: 'completed' }]);
                    alert('Booking marked as completed!');
                }
            } else {
                alert('Failed to mark booking as completed. Please try again.');
            }
        } catch (error) {
            console.error('Error completing booking:', error);
            alert('Error completing booking. Please try again.');
        }
    };

    const refreshAllData = async () => {
        if (user?.user_id) {
            try {
                setLoading(true);
               
                // Refresh bookings
                const bookingsResponse = await fetch(`http://localhost:8000/api/lawyer-bookings/${user.user_id}`);
                if (bookingsResponse.ok) {
                    const bookingsData = await bookingsResponse.json();
                    const transformedBookings = bookingsData.map(booking => ({
                        id: booking.booking_id || booking.id,
                        clientName: booking.client_name,
                        caseType: extractCaseType(booking.case_details),
                        date: booking.preferred_date,
                        time: booking.preferred_time,
                        status: (booking.status || 'pending').toLowerCase(),
                        amount: calculateFee(booking.case_details),
                        caseDetails: booking.case_details,
                        clientEmail: booking.client_email,
                        clientPhone: booking.client_phone,
                        createdAt: booking.created_at
                    }));
                   
                    const pending = transformedBookings.filter(booking => 
                        booking.status === 'pending' || booking.status === 'requested'
                    );
                    const confirmed = transformedBookings.filter(booking => 
                        booking.status === 'confirmed' || booking.status === 'active'
                    );
                    const completed = transformedBookings.filter(booking => 
                        booking.status === 'completed' || booking.status === 'finished'
                    );
                   
                    setPendingRequests(pending);
                    setBookings(confirmed);
                    setCompletedBookings(completed);
                }

                // Refresh payments
                await loadPaymentsData(user.user_id);

                // Refresh feedback
                await loadFeedbackData(user.user_id);

                alert('Data refreshed successfully!');

            } catch (error) {
                console.error('Error refreshing data:', error);
                alert('Error refreshing data. Please try again.');
            } finally {
                setLoading(false);
            }
        }
    };

    const renderOverview = () => (
        <div>
            <div style={styles.sectionHeader}>
                <h2 style={styles.sectionTitle}>Dashboard Overview</h2>
                <div>
                    <button
                        style={{...styles.btnOutline, marginRight: '10px'}}
                        onClick={refreshAllData}
                        disabled={loading}
                    >
                        {loading ? 'Refreshing...' : 'Refresh Data'}
                    </button>
                </div>
            </div>

            {/* Data Status Indicators */}
            <div style={styles.dataStatus}>
                <div style={styles.statusItem}>
                    <span style={styles.statusDot(dataLoaded.profile)}></span>
                    Profile Data
                </div>
                <div style={styles.statusItem}>
                    <span style={styles.statusDot(dataLoaded.bookings)}></span>
                    Bookings Data
                </div>
                <div style={styles.statusItem}>
                    <span style={styles.statusDot(dataLoaded.payments)}></span>
                    Payments Data
                </div>
                <div style={styles.statusItem}>
                    <span style={styles.statusDot(dataLoaded.feedback)}></span>
                    Feedback Data
                </div>
            </div>

            <div style={styles.statsGrid}>
                <div style={styles.statCard}>
                    <div style={styles.statIcon}>📅</div>
                    <div style={styles.statInfo}>
                        <div style={styles.statNumber}>{stats.totalBookings}</div>
                        <div style={styles.statLabel}>Total Bookings</div>
                    </div>
                </div>
                <div style={styles.statCard}>
                    <div style={styles.statIcon}>✅</div>
                    <div style={styles.statInfo}>
                        <div style={styles.statNumber}>{stats.completedCases}</div>
                        <div style={styles.statLabel}>Completed Cases</div>
                    </div>
                </div>
                <div style={styles.statCard}>
                    <div style={styles.statIcon}>⏳</div>
                    <div style={styles.statInfo}>
                        <div style={styles.statNumber}>{stats.pendingRequests}</div>
                        <div style={styles.statLabel}>Pending Requests</div>
                    </div>
                </div>
                <div style={styles.statCard}>
                    <div style={styles.statIcon}>📋</div>
                    <div style={styles.statInfo}>
                        <div style={styles.statNumber}>{stats.activeBookings}</div>
                        <div style={styles.statLabel}>Active Bookings</div>
                    </div>
                </div>
                
                {/* New Payment Cards */}
                <div style={{
                    ...styles.statCard,
                    background: 'rgba(34, 197, 94, 0.05)',
                    border: '1px solid rgba(34, 197, 94, 0.2)'
                }}>
                    <div style={styles.statIcon}>💰</div>
                    <div style={styles.statInfo}>
                        <div style={{...styles.statNumber, color: '#4ade80'}}>
                            {formatCurrency(stats.totalEarnings)}
                        </div>
                        <div style={styles.statLabel}>Completed Payments</div>
                    </div>
                </div>
                
                <div style={{
                    ...styles.statCard,
                    background: 'rgba(245, 158, 11, 0.05)',
                    border: '1px solid rgba(245, 158, 11, 0.2)'
                }}>
                    <div style={styles.statIcon}>⏰</div>
                    <div style={styles.statInfo}>
                        <div style={{...styles.statNumber, color: '#fcd34d'}}>
                            {formatCurrency(stats.pendingPayments)}
                        </div>
                        <div style={styles.statLabel}>Pending Payments</div>
                    </div>
                </div>
                
                <div style={styles.statCard}>
                    <div style={styles.statIcon}>💳</div>
                    <div style={styles.statInfo}>
                        <div style={styles.statNumber}>{stats.totalTransactions}</div>
                        <div style={styles.statLabel}>Total Transactions</div>
                    </div>
                </div>
                
                <div style={styles.statCard}>
                    <div style={styles.statIcon}>⭐</div>
                    <div style={styles.statInfo}>
                        <div style={styles.statNumber}>{stats.averageRating}/5</div>
                        <div style={styles.statLabel}>Average Rating</div>
                    </div>
                </div>
            </div>

            
            <div style={styles.cardGrid}>
                {bookings.slice(0, 3).map(booking => (
                    <div key={booking.id} style={styles.card}>
                        <div style={styles.cardHeader}>
                            <div style={styles.cardTitle}>{booking.clientName}</div>
                            <div style={styles.statusBadge(booking.status)}>{booking.status}</div>
                        </div>
                        <div style={styles.detailItem}>
                            <span style={styles.detailLabel}>Case Type:</span>
                            <span style={styles.detailValue}>{booking.caseType}</span>
                        </div>
                        <div style={styles.detailItem}>
                            <span style={styles.detailLabel}>Date & Time:</span>
                            <span style={styles.detailValue}>{booking.date} at {booking.time}</span>
                        </div>
                        <div style={styles.detailItem}>
                            <span style={styles.detailLabel}>Fee:</span>
                            <span style={styles.detailValue}>{formatCurrency(booking.amount)}</span>
                        </div>
                    </div>
                ))}
                {bookings.length === 0 && pendingRequests.length === 0 && completedBookings.length === 0 && (
                    <div style={styles.card}>
                        <div style={{textAlign: 'center', color: '#94a3b8', padding: '2rem'}}>
                            No bookings found. New client requests will appear here.
                        </div>
                    </div>
                )}
            </div>
        </div>
    );

    const renderPrecedentFinder = () => (
        <div>
            <div style={styles.sectionHeader}>
                <h2 style={styles.sectionTitle}>Legal Precedent Finder</h2>
                <p style={{color: '#94a3b8'}}>Search Pakistani court precedents and case laws</p>
            </div>
           
            <div style={{
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '12px',
                padding: '2rem',
                marginTop: '1rem'
            }}>
                <PrecedentFinder />
            </div>
        </div>
    );

    const [bookingsView, setBookingsView] = useState('active');

    const renderBookings = () => (
        <div>
            <div style={styles.sectionHeader}>
                <h2 style={styles.sectionTitle}>Bookings Management</h2>
                <div>
                    <div style={styles.viewToggle}>
                        <button
                            style={{
                                ...styles.toggleBtn,
                                ...(bookingsView === 'active' ? styles.toggleBtnActive : {})
                            }}
                            onClick={() => setBookingsView('active')}
                        >
                            Active Bookings ({bookings.length})
                        </button>
                        <button
                            style={{
                                ...styles.toggleBtn,
                                ...(bookingsView === 'completed' ? styles.toggleBtnActive : {})
                            }}
                            onClick={() => setBookingsView('completed')}
                        >
                            Completed ({completedBookings.length})
                        </button>
                    </div>
                </div>
            </div>

            {bookingsView === 'active' ? (
                <div>
                    <div style={styles.sectionHeader}>
                        <h3 style={{color: '#fff', fontSize: '1.25rem', fontWeight: '600'}}>Active Bookings</h3>
                        <button
                            style={{...styles.btnOutline, marginRight: '10px'}}
                            onClick={refreshAllData}
                            disabled={loading}
                        >
                            {loading ? 'Refreshing...' : 'Refresh'}
                        </button>
                    </div>
                    <div style={styles.cardGrid}>
                        {bookings.map(booking => (
                            <div key={booking.id} style={styles.card}>
                                <div style={styles.cardHeader}>
                                    <div style={styles.cardTitle}>{booking.clientName}</div>
                                    <div style={styles.statusBadge(booking.status)}>{booking.status}</div>
                                </div>
                                <div style={styles.detailItem}>
                                    <span style={styles.detailLabel}>Case Type:</span>
                                    <span style={styles.detailValue}>{booking.caseType}</span>
                                </div>
                                <div style={styles.detailItem}>
                                    <span style={styles.detailLabel}>Date & Time:</span>
                                    <span style={styles.detailValue}>{booking.date} at {booking.time}</span>
                                </div>
                                <div style={{...styles.detailItem, ...styles.fullWidth}}>
                                    <span style={styles.detailLabel}>Email:</span>
                                    <span style={{...styles.detailValue, ...styles.wrapText}}>{booking.clientEmail}</span>
                                </div>
                                <div style={styles.detailItem}>
                                    <span style={styles.detailLabel}>Phone:</span>
                                    <span style={styles.detailValue}>{booking.clientPhone}</span>
                                </div>
                                <div style={{...styles.detailItem, ...styles.fullWidth}}>
                                    <span style={styles.detailLabel}>Case Details:</span>
                                    <span style={styles.detailValue}>{booking.caseDetails}</span>
                                </div>
                                <div style={styles.detailItem}>
                                    <span style={styles.detailLabel}>Fee:</span>
                                    <span style={styles.detailValue}>{formatCurrency(booking.amount)}</span>
                                </div>
                                <div style={styles.actionButtons}>
                                    {/* ONLY Mark Complete button for active bookings */}
                                    <button
                                        style={styles.btnSuccess}
                                        onClick={() => handleCompleteBooking(booking.id)}
                                    >
                                        Mark Complete
                                    </button>
                                </div>
                            </div>
                        ))}
                        {bookings.length === 0 && (
                            <div style={styles.card}>
                                <div style={{textAlign: 'center', color: '#94a3b8', padding: '2rem'}}>
                                    No active bookings found.
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div>
                    <div style={styles.sectionHeader}>
                        <h3 style={{color: '#fff', fontSize: '1.25rem', fontWeight: '600'}}>Completed Bookings</h3>
                        <button
                            style={{...styles.btnOutline, marginRight: '10px'}}
                            onClick={refreshAllData}
                            disabled={loading}
                        >
                            {loading ? 'Refreshing...' : 'Refresh'}
                        </button>
                    </div>
                    <div style={styles.cardGrid}>
                        {completedBookings.map(booking => (
                            <div key={booking.id} style={{
                                ...styles.card,
                                background: 'rgba(34, 197, 94, 0.05)',
                                border: '1px solid rgba(34, 197, 94, 0.2)',
                                position: 'relative',
                                overflow: 'hidden'
                            }}>
                                {/* Success Badge */}
                                <div style={{
                                    top: '10px',
                                    right: '10px',
                                    background: 'rgba(34, 197, 94, 0.2)',
                                    color: '#4ade80',
                                    padding: '4px 8px',
                                    borderRadius: '12px',
                                    fontSize: '0.7rem',
                                    fontWeight: '600',
                                    border: '1px solid rgba(34, 197, 94, 0.3)'
                                }}>
                                    ✅ COMPLETED
                                </div>

                                <div style={styles.cardHeader}>
                                    <div style={styles.cardTitle}>{booking.clientName}</div>
                                </div>
                                
                                <div style={styles.detailItem}>
                                    <span style={styles.detailLabel}>Case Type:</span>
                                    <span style={{...styles.detailValue, color: '#4ade80', fontWeight: '600'}}>
                                        {booking.caseType}
                                    </span>
                                </div>
                                
                                <div style={styles.detailItem}>
                                    <span style={styles.detailLabel}>Completed Date:</span>
                                    <span style={{...styles.detailValue, color: '#4ade80'}}>
                                        {formatDate(booking.createdAt)}
                                    </span>
                                </div>
                                
                                <div style={{...styles.detailItem, ...styles.fullWidth}}>
                                    <span style={styles.detailLabel}>Client Contact:</span>
                                    <span style={styles.detailValue}>
                                        📧 {booking.clientEmail} | 📞 {booking.clientPhone}
                                    </span>
                                </div>
                                
                                <div style={{...styles.detailItem, ...styles.fullWidth}}>
                                    <span style={styles.detailLabel}>Case Summary:</span>
                                    <span style={{
                                        ...styles.detailValue,
                                        background: 'rgba(255, 255, 255, 0.05)',
                                        padding: '8px',
                                        borderRadius: '6px',
                                        border: '1px solid rgba(255, 255, 255, 0.1)',
                                        fontSize: '0.8rem',
                                        lineHeight: '1.4'
                                    }}>
                                        {booking.caseDetails}
                                    </span>
                                </div>
                                
                                <div style={styles.detailItem}>
                                    <span style={styles.detailLabel}>Final Fee:</span>
                                    <span style={{
                                        ...styles.detailValue,
                                        color: '#4ade80',
                                        fontWeight: 'bold',
                                        fontSize: '1.1rem'
                                    }}>
                                        {formatCurrency(booking.amount)}
                                    </span>
                                </div>

                                {/* Success Metrics */}
                                <div style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    marginTop: '1rem',
                                    padding: '12px',
                                    background: 'rgba(34, 197, 94, 0.1)',
                                    borderRadius: '8px',
                                    border: '1px solid rgba(34, 197, 94, 0.2)'
                                }}>
                                                                        
                                    <div style={{textAlign: 'center'}}>
                                        <div style={{fontSize: '0.7rem', color: '#94a3b8'}}>Client Rating</div>
                                        <div style={{color: '#4ade80', fontWeight: '600'}}>⭐ 5.0</div>
                                    </div>
                                </div>
                            </div>
                        ))}
                        {completedBookings.length === 0 && (
                            <div style={styles.card}>
                                <div style={{textAlign: 'center', color: '#94a3b8', padding: '2rem'}}>
                                    No completed bookings found.
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );

    const renderRequests = () => (
        <div>
            <div style={styles.sectionHeader}>
                <h2 style={styles.sectionTitle}>Client Requests</h2>
                <div style={styles.badge}>{pendingRequests.length} pending</div>
            </div>
           
            {pendingRequests.length > 0 ? (
                <div style={styles.cardGrid}>
                    {pendingRequests.map(request => (
                        <div key={request.id} style={styles.card}>
                            <div style={styles.cardHeader}>
                                <div style={styles.cardTitle}>{request.clientName}</div>
                                <div style={styles.urgencyBadge('medium')}>medium priority</div>
                            </div>
                            <div style={styles.detailItem}>
                                <span style={styles.detailLabel}>Case Type:</span>
                                <span style={styles.detailValue}>{request.caseType}</span>
                            </div>
                            <div style={styles.detailItem}>
                                <span style={styles.detailLabel}>Requested Date:</span>
                                <span style={styles.detailValue}>{request.date}</span>
                            </div>
                            <div style={{...styles.detailItem, ...styles.fullWidth}}>
                                <span style={styles.detailLabel}>Email:</span>
                                <span style={{...styles.detailValue, ...styles.wrapText}}>{request.clientEmail}</span>
                            </div>
                            <div style={styles.detailItem}>
                                <span style={styles.detailLabel}>Phone:</span>
                                <span style={styles.detailValue}>{request.clientPhone}</span>
                            </div>
                            <div style={{...styles.detailItem, ...styles.fullWidth}}>
                                <span style={styles.detailLabel}>Case Details:</span>
                                <span style={styles.detailValue}>{request.caseDetails}</span>
                            </div>
                            <div style={styles.detailItem}>
                                <span style={styles.detailLabel}>Fee:</span>
                                <span style={styles.detailValue}>{formatCurrency(request.amount)}</span>
                            </div>
                            <div style={styles.actionButtons}>
                                <button
                                    style={styles.btnReject}
                                    onClick={() => handleRejectRequest(request.id)}
                                >
                                    Reject
                                </button>
                                <button
                                    style={styles.btnPrimary}
                                    onClick={() => handleApproveRequest(request.id)}
                                >
                                    Approve Request
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div style={styles.emptyState}>
                    <div style={styles.emptyStateIcon}>📋</div>
                    <div style={styles.emptyStateTitle}>No Pending Requests</div>
                    <div style={styles.emptyStateText}>
                        You don't have any pending client requests at the moment.
                    </div>
                    <button
                        style={{...styles.btnOutline, marginTop: '1rem'}}
                        onClick={refreshAllData}
                        disabled={loading}
                    >
                        {loading ? 'Checking...' : 'Check for New Requests'}
                    </button>
                </div>
            )}
        </div>
    );

    const renderPayments = () => {
        const paymentData = Array.isArray(payments) ? payments : [];
       
        const paymentStats = {
            completed: paymentData.filter(p => p.status === 'completed' || p.status === 'paid')
                         .reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0),
            pending: paymentData.filter(p => p.status === 'pending' || p.status === 'unpaid')
                         .reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0),
            totalTransactions: paymentData.length
        };

        return (
            <div>
                <div style={styles.sectionHeader}>
                    <h2 style={styles.sectionTitle}>Payment History</h2>
                    <div>
                        <button
                            style={{...styles.btnOutline, marginRight: '10px'}}
                            onClick={refreshAllData}
                            disabled={loading}
                        >
                            {loading ? 'Refreshing...' : 'Refresh'}
                        </button>
                    </div>
                </div>

                {!dataLoaded.payments && (
                    <div style={styles.loadingMessage}>
                        ⏳ Loading payments data...
                    </div>
                )}

                <div style={styles.paymentStats}>
                    <div style={styles.paymentStat}>
                        <div style={styles.paymentStatLabel}>Completed Payments</div>
                        <div style={styles.paymentStatValue}>
                            {formatCurrency(paymentStats.completed)}
                        </div>
                    </div>
                    <div style={styles.paymentStat}>
                        <div style={styles.paymentStatLabel}>Pending Payments</div>
                        <div style={styles.paymentStatValue}>
                            {formatCurrency(paymentStats.pending)}
                        </div>
                    </div>
                    <div style={styles.paymentStat}>
                        <div style={styles.paymentStatLabel}>Total Transactions</div>
                        <div style={styles.paymentStatValue}>{paymentStats.totalTransactions}</div>
                    </div>
                </div>

                <div style={styles.tableContainer}>
                    <table style={styles.table}>
                        <thead>
                            <tr>
                                <th style={styles.tableHeader}>Client</th>
                                <th style={styles.tableHeader}>Case Type</th>
                                <th style={styles.tableHeader}>Amount</th>
                                <th style={styles.tableHeader}>Date</th>
                                <th style={styles.tableHeader}>Status</th>
                                <th style={styles.tableHeader}>Payment Method</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paymentData.map(payment => (
                                <tr key={payment.payment_id} style={styles.tableRow}>
                                    <td style={styles.tableCell}>
                                        <div style={styles.clientInfo}>
                                            <div style={styles.clientName}>{payment.client_name || 'N/A'}</div>
                                            <div style={styles.clientEmail}>{payment.client_email || 'N/A'}</div>
                                        </div>
                                    </td>
                                    <td style={styles.tableCell}>{payment.case_type || 'General Consultation'}</td>
                                    <td style={styles.tableCell}>
                                        <div style={styles.amountCell}>
                                            {formatCurrency(payment.amount)}
                                        </div>
                                    </td>
                                    <td style={styles.tableCell}>{formatDate(payment.payment_date)}</td>
                                    <td style={styles.tableCell}>
                                        <span style={styles.paymentStatusBadge(payment.status)}>
                                            {payment.status || 'pending'}
                                        </span>
                                    </td>
                                    <td style={styles.tableCell}>
                                        <div style={styles.paymentMethod}>
                                            <span style={styles.paymentMethodIcon}>
                                                {payment.payment_method === 'credit_card' ? '💳' :
                                                 payment.payment_method === 'bank_transfer' ? '🏦' : '📱'}
                                            </span>
                                            {payment.payment_method === 'credit_card' ? 'Credit Card' :
                                             payment.payment_method === 'bank_transfer' ? 'Bank Transfer' :
                                             payment.payment_method || 'Other'}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {paymentData.length === 0 && dataLoaded.payments && (
                                <tr>
                                    <td colSpan="6" style={styles.noDataCell}>
                                        <div style={{textAlign: 'center', padding: '2rem'}}>
                                            <div style={{fontSize: '3rem', marginBottom: '1rem'}}>💰</div>
                                            <div>No payment records found.</div>
                                            <div style={{fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.5rem'}}>
                                                Payments will appear here when clients make payments for your services.
                                            </div>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        );
    };

    const renderFeedback = () => {
        const feedbackData = Array.isArray(feedbacks) ? feedbacks : [];
       
        const averageRating = feedbackData.length > 0
            ? (feedbackData.reduce((sum, feedback) => sum + (parseFloat(feedback.rating) || 0), 0) / feedbackData.length).toFixed(1)
            : 0;

        const feedbackStats = {
            positive: feedbackData.filter(f => parseFloat(f.rating) >= 4).length,
            neutral: feedbackData.filter(f => parseFloat(f.rating) === 3).length,
            critical: feedbackData.filter(f => parseFloat(f.rating) <= 2).length
        };

        return (
            <div>
                <div style={styles.sectionHeader}>
                    <h2 style={styles.sectionTitle}>Client Feedback</h2>
                    <div style={styles.ratingSummary}>
                        <div style={styles.averageRating}>
                            <div style={styles.ratingNumber}>{averageRating}</div>
                            <div style={styles.ratingStars}>
                                <span style={styles.stars}>★</span>
                                <span style={styles.ratingText}>out of 5</span>
                            </div>
                        </div>
                        <div style={styles.ratingCount}>({feedbackData.length} reviews)</div>
                    </div>
                </div>

                {!dataLoaded.feedback && (
                    <div style={styles.loadingMessage}>
                        ⏳ Loading feedback data...
                    </div>
                )}

                <div style={styles.feedbackStats}>
                    <div style={styles.feedbackStat}>
                        <div style={styles.feedbackStatNumber}>{feedbackStats.positive}</div>
                        <div style={styles.feedbackStatLabel}>Positive Reviews</div>
                    </div>
                    <div style={styles.feedbackStat}>
                        <div style={styles.feedbackStatNumber}>{feedbackStats.neutral}</div>
                        <div style={styles.feedbackStatLabel}>Neutral Reviews</div>
                    </div>
                    <div style={styles.feedbackStat}>
                        <div style={styles.feedbackStatNumber}>{feedbackStats.critical}</div>
                        <div style={styles.feedbackStatLabel}>Critical Reviews</div>
                    </div>
                </div>

                <div style={styles.feedbackList}>
                    {feedbackData.map(feedback => (
                        <div key={feedback.feedback_id} style={styles.feedbackCard}>
                            <div style={styles.feedbackHeader}>
                                <div style={styles.feedbackClient}>
                                    <div style={styles.clientAvatar}>
                                        {feedback.client_name?.charAt(0).toUpperCase() || 'C'}
                                    </div>
                                    <div style={styles.clientDetails}>
                                        <div style={styles.clientName}>{feedback.client_name || 'Anonymous Client'}</div>
                                        <div style={styles.feedbackDate}>
                                            {formatDate(feedback.created_at)}
                                        </div>
                                    </div>
                                </div>
                                <div style={styles.ratingBadge}>
                                    <span style={styles.ratingStars}>
                                        {renderStars(feedback.rating)}
                                    </span>
                                    <span style={styles.ratingValue}>{feedback.rating}/5</span>
                                </div>
                            </div>
                            <div style={styles.feedbackContent}>
                                <p style={styles.feedbackText}>{feedback.comments || 'No comments provided.'}</p>
                            </div>
                            {feedback.booking_details && (
                                <div style={styles.bookingReference}>
                                    <span style={styles.referenceLabel}>Case:</span>
                                    <span style={styles.referenceValue}>{feedback.booking_details}</span>
                                </div>
                            )}
                        </div>
                    ))}
                    {feedbackData.length === 0 && dataLoaded.feedback && (
                        <div style={styles.noFeedback}>
                            <div style={styles.noFeedbackIcon}>💬</div>
                            <div style={styles.noFeedbackText}>No feedback received yet.</div>
                            <div style={styles.noFeedbackSubtext}>
                                Client feedback will appear here once they review your services.
                            </div>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    const renderProfile = () => {
        const profileData = lawyerProfile || user;
       
        const getField = (possibleNames, defaultValue = 'Not provided') => {
            for (const fieldName of possibleNames) {
                if (profileData?.[fieldName] !== undefined && profileData?.[fieldName] !== null) {
                    return profileData[fieldName];
                }
            }
            return defaultValue;
        };

        const getName = () => getField(['Name', 'name'], 'Lawyer Name');
        const getSpecialization = () => getField(['Specialization', 'specialization'], 'General Practice');
        const getEmail = () => getField(['Email', 'email'], 'No email provided');
        const getPhone = () => getField(['Phone', 'phone'], 'No phone provided');
        const getAddress = () => getField(['Address', 'address'], 'No address provided');
        const getCity = () => getField(['City', 'city'], 'No city provided');
        const getHourlyRate = () => getField(['HourlyRate', 'hourlyrate'], 5000);
        const getCasesHandled = () => getField(['CasesHandled', 'caseshandled'], 0);
        const getSuccessRate = () => getField(['SuccessRate', 'successrate'], 0);
        const getExperience = () => getField(['Experience', 'experience'], '5 years');
        const getEducation = () => getField(['Education', 'education'], 'LL.B. - University of Karachi');
        const getLanguages = () => getField(['Languages', 'languages'], 'English, Urdu');

        return (
            <div>
                <div style={styles.profileHeader}>
                    <div style={styles.profileAvatar}>
                        {getName().charAt(0).toUpperCase()}
                    </div>
                    <div style={styles.profileInfo}>
                        <div style={styles.profileName}>{getName()}</div>
                        <div style={styles.profileSpecialization}>
                            {getSpecialization()}
                        </div>
                        <div style={styles.rating}>
                            <span style={styles.stars}>★★★★★</span>
                            <span style={styles.ratingText}>
                                {stats.averageRating}/5 ({feedbacks.length} reviews)
                            </span>
                        </div>
                    </div>
                </div>
               
                <div style={styles.profileDetails}>
                    <div style={styles.detailGroup}>
                        <div style={styles.detailGroupTitle}>Contact Information</div>
                        <div style={styles.detailItem}>
                            <span style={styles.detailLabel}>Email:</span>
                            <span style={styles.detailValue}>{getEmail()}</span>
                        </div>
                        <div style={styles.detailItem}>
                            <span style={styles.detailLabel}>Phone:</span>
                            <span style={styles.detailValue}>{getPhone()}</span>
                        </div>
                        <div style={styles.detailItem}>
                            <span style={styles.detailLabel}>Address:</span>
                            <span style={styles.detailValue}>{getAddress()}</span>
                        </div>
                        <div style={styles.detailItem}>
                            <span style={styles.detailLabel}>City:</span>
                            <span style={styles.detailValue}>{getCity()}</span>
                        </div>
                    </div>
                   
                    <div style={styles.detailGroup}>
                        <div style={styles.detailGroupTitle}>Professional Information</div>
                        <div style={styles.detailItem}>
                            <span style={styles.detailLabel}>Experience:</span>
                            <span style={styles.detailValue}>{getExperience()}</span>
                        </div>
                        <div style={styles.detailItem}>
                            <span style={styles.detailLabel}>Education:</span>
                            <span style={styles.detailValue}>{getEducation()}</span>
                        </div>
                        <div style={styles.detailItem}>
                            <span style={styles.detailLabel}>Languages:</span>
                            <span style={styles.detailValue}>{getLanguages()}</span>
                        </div>
                        <div style={styles.detailItem}>
                            <span style={styles.detailLabel}>Hourly Rate:</span>
                            <span style={styles.detailValue}>{formatCurrency(getHourlyRate())}/hr</span>
                        </div>
                        <div style={styles.detailItem}>
                            <span style={styles.detailLabel}>Cases Handled:</span>
                            <span style={styles.detailValue}>{getCasesHandled()}+</span>
                        </div>
                        <div style={styles.detailItem}>
                            <span style={styles.detailLabel}>Success Rate:</span>
                            <span style={styles.detailValue}>{getSuccessRate()}%</span>
                        </div>
                    </div>

                    <div style={styles.detailGroup}>
                        <div style={styles.detailGroupTitle}>Practice Areas</div>
                        <div style={styles.practiceAreasGrid}>
                            {practiceAreas.map(area => (
                                <div key={area.value} style={styles.practiceAreaCard}>
                                    <div style={styles.practiceAreaIcon}>{area.icon}</div>
                                    <div style={styles.practiceAreaInfo}>
                                        <div style={styles.practiceAreaName}>{area.value}</div>
                                        <div style={styles.practiceAreaDescription}>{area.description}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    // Practice areas data
    const practiceAreas = [
        { value: 'Family Law', icon: '👨‍👩‍👧‍👦', description: 'Divorce, custody, marriage disputes' },
        { value: 'Criminal Defense', icon: '⚖️', description: 'Bail, FIR, criminal cases' },
        { value: 'Property Law', icon: '🏠', description: 'Real estate, land disputes' },
        { value: 'Commercial Law', icon: '💼', description: 'Contracts, business disputes' },
        { value: 'Labor Law', icon: '👷', description: 'Employment, worker rights' },
        { value: 'Tax Law', icon: '💰', description: 'Tax disputes, FBR cases' },
        { value: 'Intellectual Property', icon: '🔒', description: 'Trademarks, copyrights' },
        { value: 'Banking Law', icon: '🏦', description: 'Loans, finance, recovery' },
        { value: 'Constitutional Law', icon: '📜', description: 'Fundamental rights, writs' },
        { value: 'Immigration Law', icon: '🛂', description: 'Visas, citizenship, passports' },
        { value: 'Environmental Law', icon: '🌳', description: 'Pollution, conservation' },
        { value: 'Cyber Law', icon: '💻', description: 'Digital crimes, internet law' }
    ];

    // Styles object
    const styles = {
        container: {
            minHeight: '100vh',
            background: 'linear-gradient(135deg, #0f172a, #1e293b)',
            position: 'relative',
            overflow: 'hidden',
            color: 'white',
        },
        backgroundPattern: {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: `
                radial-gradient(circle at 20% 80%, rgba(120, 119, 198, 0.03) 0%, transparent 50%),
                radial-gradient(circle at 80% 20%, rgba(255, 119, 198, 0.03) 0%, transparent 50%),
                radial-gradient(circle at 40% 40%, rgba(120, 219, 255, 0.02) 0%, transparent 50%)
            `,
            zIndex: 0,
        },
        floatingElements: {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 0,
            overflow: 'hidden',
        },
        floatingElement: (top, left, size, color, delay) => ({
            position: 'absolute',
            top: `${top}%`,
            left: `${left}%`,
            width: `${size}px`,
            height: `${size}px`,
            background: `radial-gradient(circle, ${color}20, transparent)`,
            borderRadius: '50%',
            filter: 'blur(40px)',
            opacity: 0.6,
            animation: `float 6s ease-in-out ${delay}s infinite`,
            zIndex: 0,
        }),
        content: {
            position: 'relative',
            zIndex: 1,
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
        },
        header: {
            background: 'rgba(255, 255, 255, 0.02)',
            backdropFilter: 'blur(10px)',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
            padding: '1rem 0',
        },
        headerContent: {
            maxWidth: '1200px',
            margin: '0 auto',
            padding: '0 2rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
        },
        logo: {
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '1.5rem',
            fontWeight: 'bold',
            background: 'linear-gradient(135deg, #a5b4fc, #818cf8)',
            backgroundClip: 'text',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
        },
        logoIcon: {
            fontSize: '2rem',
        },
        userInfo: {
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
        },
        logoutButton: {
            background: 'rgba(220, 38, 38, 0.1)',
            border: '1px solid rgba(220, 38, 38, 0.3)',
            color: '#fca5a5',
            padding: '0.5rem 1rem',
            borderRadius: '8px',
            cursor: 'pointer',
            transition: 'all 0.3s ease',
        },
        dashboardContent: {
            flex: 1,
            display: 'flex',
            maxWidth: '1200px',
            margin: '0 auto',
            width: '100%',
            padding: '2rem',
        },
        sidebar: {
            width: '250px',
            marginRight: '2rem',
        },
        sidebarNav: {
            listStyle: 'none',
            padding: 0,
            margin: 0,
        },
        navItem: {
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            width: '100%',
            padding: '0.75rem 1rem',
            background: 'transparent',
            border: 'none',
            color: '#94a3b8',
            borderRadius: '8px',
            cursor: 'pointer',
            transition: 'all 0.3s ease',
            marginBottom: '0.5rem',
            position: 'relative',
        },
        activeNavItem: {
            background: 'rgba(79, 70, 229, 0.1)',
            color: '#a5b4fc',
            border: '1px solid rgba(79, 70, 229, 0.3)',
        },
        navIcon: {
            fontSize: '1.25rem',
        },
        notificationBadge: {
            background: '#ef4444',
            color: 'white',
            borderRadius: '50%',
            width: '20px',
            height: '20px',
            fontSize: '0.75rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'absolute',
            right: '1rem',
        },
        mainPanel: {
            flex: 1,
            background: 'rgba(255, 255, 255, 0.02)',
            backdropFilter: 'blur(10px)',
            borderRadius: '16px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            padding: '2rem',
            overflow: 'auto',
        },
        sectionHeader: {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '2rem',
        },
        sectionTitle: {
            fontSize: '1.75rem',
            fontWeight: '700',
            background: 'linear-gradient(135deg, #a5b4fc, #818cf8)',
            backgroundClip: 'text',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            margin: 0,
        },
        badge: {
            background: 'rgba(239, 68, 68, 0.1)',
            color: '#fca5a5',
            padding: '0.25rem 0.75rem',
            borderRadius: '20px',
            fontSize: '0.875rem',
            border: '1px solid rgba(239, 68, 68, 0.3)',
        },
        dataStatus: {
            display: 'flex',
            gap: '1rem',
            marginBottom: '1.5rem',
            flexWrap: 'wrap'
        },
        statusItem: {
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.875rem',
            color: '#94a3b8'
        },
        statusDot: (loaded) => ({
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: loaded ? '#10b981' : '#f59e0b',
            display: 'inline-block'
        }),
        loadingMessage: {
            background: 'rgba(245, 158, 11, 0.1)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            color: '#fcd34d',
            padding: '1rem',
            borderRadius: '8px',
            textAlign: 'center',
            marginBottom: '1rem'
        },
        statsGrid: {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '1.5rem',
            marginBottom: '2rem',
        },
        statCard: {
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '12px',
            padding: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            transition: 'all 0.3s ease',
        },
        statIcon: {
            fontSize: '2rem',
            opacity: 0.8,
        },
        statInfo: {
            flex: 1,
        },
        statNumber: {
            fontSize: '2rem',
            fontWeight: 'bold',
            color: '#fff',
            marginBottom: '0.25rem',
        },
        statLabel: {
            fontSize: '0.875rem',
            color: '#94a3b8',
        },
        cardGrid: {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))',
            gap: '1.5rem',
        },
        card: {
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '12px',
            padding: '1.5rem',
            transition: 'all 0.3s ease',
        },
        cardHeader: {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1rem',
        },
        cardTitle: {
            fontSize: '1.125rem',
            fontWeight: '600',
            color: '#fff',
        },
        statusBadge: (status) => ({
            padding: '0.25rem 0.75rem',
            borderRadius: '20px',
            fontSize: '0.75rem',
            fontWeight: '500',
            background: status === 'confirmed'
                ? 'rgba(59, 130, 246, 0.1)'
                : status === 'completed'
                ? 'rgba(34, 197, 94, 0.1)'
                : 'rgba(245, 158, 11, 0.1)',
            color: status === 'confirmed'
                ? '#60a5fa'
                : status === 'completed'
                ? '#4ade80'
                : '#fcd34d',
            border: status === 'confirmed'
                ? '1px solid rgba(59, 130, 246, 0.3)'
                : status === 'completed'
                ? '1px solid rgba(34, 197, 94, 0.3)'
                : '1px solid rgba(245, 158, 11, 0.3)',
        }),
        urgencyBadge: (priority) => ({
            padding: '0.25rem 0.75rem',
            borderRadius: '20px',
            fontSize: '0.75rem',
            fontWeight: '500',
            background: priority === 'high'
                ? 'rgba(239, 68, 68, 0.1)'
                : 'rgba(245, 158, 11, 0.1)',
            color: priority === 'high'
                ? '#fca5a5'
                : '#fcd34d',
            border: priority === 'high'
                ? '1px solid rgba(239, 68, 68, 0.3)'
                : '1px solid rgba(245, 158, 11, 0.3)',
        }),
        detailItem: {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: '0.75rem',
            gap: '1rem',
        },
        fullWidth: {
            flexDirection: 'column',
            alignItems: 'flex-start',
        },
        wrapText: {
            wordBreak: 'break-word',
            textAlign: 'right',
        },
        detailLabel: {
            fontSize: '0.875rem',
            color: '#94a3b8',
            fontWeight: '500',
            minWidth: '100px',
        },
        detailValue: {
            fontSize: '0.875rem',
            color: '#e2e8f0',
            textAlign: 'right',
            flex: 1,
        },
        actionButtons: {
            display: 'flex',
            gap: '0.75rem',
            marginTop: '1rem',
            flexWrap: 'wrap',
        },
        btnPrimary: {
            background: 'linear-gradient(135deg, #a5b4fc, #818cf8)',
            color: 'white',
            border: 'none',
            padding: '0.5rem 1rem',
            borderRadius: '8px',
            cursor: 'pointer',
            fontSize: '0.875rem',
            fontWeight: '500',
            transition: 'all 0.3s ease',
            flex: 1,
        },
        btnSuccess: {
            background: 'rgba(34, 197, 94, 0.1)',
            color: '#4ade80',
            border: '1px solid rgba(34, 197, 94, 0.3)',
            padding: '0.5rem 1rem',
            borderRadius: '8px',
            cursor: 'pointer',
            fontSize: '0.875rem',
            fontWeight: '500',
            transition: 'all 0.3s ease',
            flex: 1,
        },
        btnOutline: {
            background: 'transparent',
            color: '#a5b4fc',
            border: '1px solid rgba(165, 180, 252, 0.3)',
            padding: '0.5rem 1rem',
            borderRadius: '8px',
            cursor: 'pointer',
            fontSize: '0.875rem',
            fontWeight: '500',
            transition: 'all 0.3s ease',
        },
        btnReject: {
            background: 'rgba(239, 68, 68, 0.1)',
            color: '#fca5a5',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            padding: '0.5rem 1rem',
            borderRadius: '8px',
            cursor: 'pointer',
            fontSize: '0.875rem',
            fontWeight: '500',
            transition: 'all 0.3s ease',
            flex: 1,
        },
        viewToggle: {
            display: 'flex',
            background: 'rgba(255, 255, 255, 0.05)',
            borderRadius: '8px',
            padding: '4px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
        },
        toggleBtn: {
            background: 'transparent',
            border: 'none',
            padding: '0.5rem 1rem',
            borderRadius: '6px',
            color: '#94a3b8',
            cursor: 'pointer',
            fontSize: '0.875rem',
            fontWeight: '500',
            transition: 'all 0.3s ease',
        },
        toggleBtnActive: {
            background: 'rgba(79, 70, 229, 0.1)',
            color: '#a5b4fc',
            border: '1px solid rgba(79, 70, 229, 0.3)',
        },
        emptyState: {
            textAlign: 'center',
            padding: '3rem',
            background: 'rgba(255, 255, 255, 0.02)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '12px',
        },
        emptyStateIcon: {
            fontSize: '4rem',
            marginBottom: '1rem',
            opacity: 0.5,
        },
        emptyStateTitle: {
            fontSize: '1.5rem',
            fontWeight: '600',
            color: '#fff',
            marginBottom: '0.5rem',
        },
        emptyStateText: {
            color: '#94a3b8',
            fontSize: '1rem',
        },
        paymentStats: {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '1.5rem',
            marginBottom: '2rem',
        },
        paymentStat: {
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '12px',
            padding: '1.5rem',
            textAlign: 'center',
        },
        paymentStatLabel: {
            fontSize: '0.875rem',
            color: '#94a3b8',
            marginBottom: '0.5rem',
        },
        paymentStatValue: {
            fontSize: '1.5rem',
            fontWeight: 'bold',
            color: '#fff',
        },
        tableContainer: {
            background: 'rgba(255, 255, 255, 0.02)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '12px',
            overflow: 'hidden',
        },
        table: {
            width: '100%',
            borderCollapse: 'collapse',
        },
        tableHeader: {
            background: 'rgba(255, 255, 255, 0.05)',
            padding: '1rem',
            textAlign: 'left',
            fontSize: '0.875rem',
            fontWeight: '600',
            color: '#94a3b8',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        },
        tableRow: {
            borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
        },
        tableCell: {
            padding: '1rem',
            fontSize: '0.875rem',
            color: '#e2e8f0',
            verticalAlign: 'top',
        },
        noDataCell: {
            padding: '2rem',
            textAlign: 'center',
            color: '#94a3b8',
            fontSize: '0.875rem',
        },
        clientInfo: {
            display: 'flex',
            flexDirection: 'column',
        },
        clientName: {
            fontWeight: '600',
            color: '#fff',
            marginBottom: '0.25rem',
        },
        clientEmail: {
            fontSize: '0.75rem',
            color: '#94a3b8',
        },
        amountCell: {
            fontWeight: '600',
            color: '#4ade80',
        },
        paymentStatusBadge: (status) => ({
            padding: '0.25rem 0.75rem',
            borderRadius: '20px',
            fontSize: '0.75rem',
            fontWeight: '500',
            background: status === 'completed' || status === 'paid'
                ? 'rgba(34, 197, 94, 0.1)'
                : status === 'pending' || status === 'unpaid'
                ? 'rgba(245, 158, 11, 0.1)'
                : 'rgba(239, 68, 68, 0.1)',
            color: status === 'completed' || status === 'paid'
                ? '#4ade80'
                : status === 'pending' || status === 'unpaid'
                ? '#fcd34d'
                : '#fca5a5',
            border: status === 'completed' || status === 'paid'
                ? '1px solid rgba(34, 197, 94, 0.3)'
                : status === 'pending' || status === 'unpaid'
                ? '1px solid rgba(245, 158, 11, 0.3)'
                : '1px solid rgba(239, 68, 68, 0.3)',
        }),
        paymentMethod: {
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
        },
        paymentMethodIcon: {
            fontSize: '1rem',
        },
        ratingSummary: {
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
        },
        averageRating: {
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
        },
        ratingNumber: {
            fontSize: '2rem',
            fontWeight: 'bold',
            color: '#fff',
        },
        ratingStars: {
            display: 'flex',
            color: '#fbbf24',
            fontSize: '1rem',
        },
        ratingText: {
            fontSize: '0.875rem',
            color: '#94a3b8',
            marginLeft: '0.5rem',
        },
        ratingCount: {
            fontSize: '0.875rem',
            color: '#94a3b8',
        },
        feedbackStats: {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '1rem',
            marginBottom: '2rem',
        },
        feedbackStat: {
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '12px',
            padding: '1rem',
            textAlign: 'center',
        },
        feedbackStatNumber: {
            fontSize: '1.5rem',
            fontWeight: 'bold',
            color: '#fff',
            marginBottom: '0.5rem',
        },
        feedbackStatLabel: {
            fontSize: '0.75rem',
            color: '#94a3b8',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
        },
        feedbackList: {
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
        },
        feedbackCard: {
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '12px',
            padding: '1.5rem',
        },
        feedbackHeader: {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: '1rem',
        },
        feedbackClient: {
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
        },
        clientAvatar: {
            width: '40px',
            height: '40px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #a5b4fc, #818cf8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1rem',
            fontWeight: 'bold',
            color: 'white',
        },
        clientDetails: {
            display: 'flex',
            flexDirection: 'column',
        },
        clientName: {
            fontWeight: '600',
            color: '#fff',
            marginBottom: '0.25rem',
        },
        feedbackDate: {
            fontSize: '0.75rem',
            color: '#94a3b8',
        },
        ratingBadge: {
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            background: 'rgba(251, 191, 36, 0.1)',
            border: '1px solid rgba(251, 191, 36, 0.3)',
            borderRadius: '20px',
            padding: '0.5rem 1rem',
        },
        ratingValue: {
            fontSize: '0.875rem',
            fontWeight: '600',
            color: '#fbbf24',
        },
        feedbackContent: {
            marginBottom: '1rem',
        },
        feedbackText: {
            color: '#e2e8f0',
            lineHeight: '1.6',
            margin: 0,
        },
        bookingReference: {
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.75rem',
            background: 'rgba(255, 255, 255, 0.02)',
            borderRadius: '8px',
            border: '1px solid rgba(255, 255, 255, 0.05)',
        },
        referenceLabel: {
            fontSize: '0.75rem',
            color: '#94a3b8',
            fontWeight: '600',
        },
        referenceValue: {
            fontSize: '0.75rem',
            color: '#e2e8f0',
        },
        noFeedback: {
            textAlign: 'center',
            padding: '3rem',
            color: '#94a3b8',
        },
        noFeedbackIcon: {
            fontSize: '3rem',
            marginBottom: '1rem',
            opacity: 0.5,
        },
        noFeedbackText: {
            fontSize: '1.125rem',
            marginBottom: '0.5rem',
        },
        noFeedbackSubtext: {
            fontSize: '0.875rem',
            opacity: 0.7,
        },
        profileHeader: {
            display: 'flex',
            alignItems: 'center',
            gap: '1.5rem',
            marginBottom: '2rem',
            paddingBottom: '2rem',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        },
        profileAvatar: {
            width: '80px',
            height: '80px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #a5b4fc, #818cf8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '2rem',
            fontWeight: 'bold',
            color: 'white',
        },
        profileInfo: {
            flex: 1,
        },
        profileName: {
            fontSize: '1.75rem',
            fontWeight: 'bold',
            color: '#fff',
            marginBottom: '0.25rem',
        },
        profileSpecialization: {
            fontSize: '1.125rem',
            color: '#a5b4fc',
            marginBottom: '0.5rem',
        },
        rating: {
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
        },
        stars: {
            color: '#fbbf24',
            fontSize: '1rem',
        },
        ratingText: {
            fontSize: '0.875rem',
            color: '#94a3b8',
        },
        profileDetails: {
            display: 'flex',
            flexDirection: 'column',
            gap: '2rem',
        },
        detailGroup: {
            background: 'rgba(255, 255, 255, 0.02)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '12px',
            padding: '1.5rem',
        },
        detailGroupTitle: {
            fontSize: '1.125rem',
            fontWeight: '600',
            color: '#fff',
            marginBottom: '1rem',
            paddingBottom: '0.5rem',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        },
        practiceAreasGrid: {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
            gap: '1rem',
        },
        practiceAreaCard: {
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.05)',
            borderRadius: '8px',
            padding: '1rem',
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            transition: 'all 0.3s ease',
        },
        practiceAreaIcon: {
            fontSize: '1.5rem',
        },
        practiceAreaInfo: {
            flex: 1,
        },
        practiceAreaName: {
            fontSize: '0.875rem',
            fontWeight: '600',
            color: '#fff',
            marginBottom: '0.25rem',
        },
        practiceAreaDescription: {
            fontSize: '0.75rem',
            color: '#94a3b8',
        },
        loadingContainer: {
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            minHeight: '400px',
            color: '#94a3b8',
            fontSize: '1.125rem',
        }
    };

    // Add CSS animations for floating elements
    const floatingAnimationStyle = `
        @keyframes float {
            0%, 100% { transform: translateY(0px) rotate(0deg); }
            50% { transform: translateY(-20px) rotate(180deg); }
        }
    `;

    if (loading) {
        return (
            <div style={styles.container}>
                <style>{floatingAnimationStyle}</style>
                <div style={styles.backgroundPattern} />
                <div style={styles.floatingElements}>
                    <div style={styles.floatingElement(20, 10, 120, '#a5b4fc', 0)} />
                    <div style={styles.floatingElement(70, 80, 80, '#818cf8', 2)} />
                    <div style={styles.floatingElement(40, 60, 100, '#c084fc', 4)} />
                </div>
                <div style={styles.content}>
                    <div style={styles.loadingContainer}>
                        Loading dashboard...
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div style={styles.container}>
            <style>{floatingAnimationStyle}</style>
           
            {/* Background Pattern */}
            <div style={styles.backgroundPattern} />
           
            {/* Floating Elements */}
            <div style={styles.floatingElements}>
                <div style={styles.floatingElement(20, 10, 120, '#a5b4fc', 0)} />
                <div style={styles.floatingElement(70, 80, 80, '#818cf8', 2)} />
                <div style={styles.floatingElement(40, 60, 100, '#c084fc', 4)} />
            </div>

            {/* Main Content */}
            <div style={styles.content}>
                {/* Header */}
                <header style={styles.header}>
                    <div style={styles.headerContent}>
                        <div style={styles.logo}>
                            <span style={styles.logoIcon}>⚖️</span>
                            LegalMatch AI
                        </div>
                        <div style={styles.userInfo}>
                            <span>Welcome, {user?.name || 'Lawyer'}</span>
                            <button
                                style={styles.logoutButton}
                                onClick={onLogout}
                            >
                                Logout
                            </button>
                        </div>
                    </div>
                </header>

                {/* Dashboard Content */}
                <div style={styles.dashboardContent}>
                    {/* Sidebar Navigation */}
                    <nav style={styles.sidebar}>
                        <ul style={styles.sidebarNav}>
                            {[
                                { id: 'overview', label: 'Overview', icon: '📊', notification: 0 },
                                { id: 'precedent-finder', label: 'Precedent Finder', icon: '🔍', notification: 0 },
                                { id: 'bookings', label: 'Bookings', icon: '📅', notification: bookings.length },
                                { id: 'requests', label: 'Client Requests', icon: '👥', notification: pendingRequests.length },
                                { id: 'payments', label: 'Payments', icon: '💰', notification: payments.filter(p => p.status === 'pending' || p.status === 'unpaid').length },
                                { id: 'feedback', label: 'Feedback', icon: '⭐', notification: 0 },
                                { id: 'profile', label: 'Profile', icon: '👤', notification: 0 }
                            ].map(item => (
                                <li key={item.id}>
                                    <button
                                        style={{
                                            ...styles.navItem,
                                            ...(activeTab === item.id ? styles.activeNavItem : {})
                                        }}
                                        onClick={() => setActiveTab(item.id)}
                                    >
                                        <span style={styles.navIcon}>{item.icon}</span>
                                        {item.label}
                                        {item.notification > 0 && (
                                            <span style={styles.notificationBadge}>
                                                {item.notification}
                                            </span>
                                        )}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    {/* Main Panel */}
                    <main style={styles.mainPanel}>
                        {activeTab === 'overview' && renderOverview()}
                        {activeTab === 'precedent-finder' && renderPrecedentFinder()}
                        {activeTab === 'bookings' && renderBookings()}
                        {activeTab === 'requests' && renderRequests()}
                        {activeTab === 'payments' && renderPayments()}
                        {activeTab === 'feedback' && renderFeedback()}
                        {activeTab === 'profile' && renderProfile()}
                    </main>
                </div>
            </div>
        </div>
    );
};

export default LawyerDashboard;