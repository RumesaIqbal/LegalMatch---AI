import React, { useState } from 'react';
import './Register.css';

const Register = ({ onSwitchToLogin, onRegisterSuccess }) => {
    const [formData, setFormData] = useState({
        full_name: '',
        email: '',
        password: '',
        confirmPassword: '',
        user_type: 'client',
        phone: '',
        address: '',
        specialization: 'General',
        city: '',
        experience: '',
        education: '',
        languages: '',
        description: '',
        hourly_rate: ''
    });
    const [errors, setErrors] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [currentStep, setCurrentStep] = useState(1);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({
            ...formData,
            [name]: value
        });
        
        if (errors[name]) {
            setErrors({
                ...errors,
                [name]: ''
            });
        }
    };

    const validateStep1 = () => {
        const newErrors = {};

        if (!formData.full_name.trim()) {
            newErrors.full_name = 'Full name is required';
        }

        if (!formData.email.trim()) {
            newErrors.email = 'Email is required';
        } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
            newErrors.email = 'Email is invalid';
        }

        if (!formData.password) {
            newErrors.password = 'Password is required';
        } else if (formData.password.length < 6) {
            newErrors.password = 'Password must be at least 6 characters';
        }

        if (formData.password !== formData.confirmPassword) {
            newErrors.confirmPassword = 'Passwords do not match';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const validateStep2 = () => {
        const newErrors = {};

        if (formData.user_type === 'lawyer') {
            if (!formData.specialization.trim()) {
                newErrors.specialization = 'Specialization is required';
            }
            if (!formData.city.trim()) {
                newErrors.city = 'City is required';
            }
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const nextStep = () => {
        if (currentStep === 1 && validateStep1()) {
            setCurrentStep(2);
        }
    };

    const prevStep = () => {
        setCurrentStep(1);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (currentStep === 1) {
            nextStep();
            return;
        }

        if (!validateStep2()) {
            return;
        }

        setIsLoading(true);

        try {
            const response = await fetch('http://127.0.0.1:8000/api/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    full_name: formData.full_name,
                    email: formData.email,
                    password: formData.password,
                    user_type: formData.user_type,
                    phone: formData.phone,
                    address: formData.address,
                    specialization: formData.specialization,
                    city: formData.city,
                    experience: formData.experience ? parseInt(formData.experience) : 0,
                    education: formData.education,
                    languages: formData.languages,
                    description: formData.description,
                    hourly_rate: formData.hourly_rate ? parseFloat(formData.hourly_rate) : 0
                }),
            });

            const data = await response.json();

            if (data.success) {
                alert(`Registration successful! Please login.`);
                onSwitchToLogin();
            } else {
                setErrors({ submit: data.message || 'Registration failed. Please try again.' });
            }
        } catch (error) {
            console.error('Registration error:', error);
            setErrors({ submit: `Registration failed: ${error.message}. Please check your connection and try again.` });
        } finally {
            setIsLoading(false);
        }
    };

    const checkEmailAvailability = async (email) => {
        if (!email || !/\S+@\S+\.\S+/.test(email)) return;
        
        try {
            const response = await fetch(`http://127.0.0.1:8000/api/check-email/${email}`);
            const data = await response.json();
            
            if (!data.available) {
                setErrors(prev => ({
                    ...prev,
                    email: 'Email already registered'
                }));
            }
        } catch (error) {
            console.error('Error checking email:', error);
        }
    };

    const renderStepIndicator = () => (
        <div className="step-indicator">
            <div className={`step ${currentStep >= 1 ? 'active' : ''}`}>
                <div className="step-number">1</div>
                <div className="step-label">Account Info</div>
            </div>
            <div className="step-connector"></div>
            <div className={`step ${currentStep >= 2 ? 'active' : ''}`}>
                <div className="step-number">2</div>
                <div className="step-label">Profile Details</div>
            </div>
        </div>
    );

    const renderStep1 = () => (
        <>
            <div className="form-section">
                <h3 className="section-title">Account Information</h3>
                <div className="form-row">
                    <div className="form-group full-width">
                        <label className="form-label">Full Name *</label>
                        <input
                            type="text"
                            name="full_name"
                            placeholder="Enter your full name"
                            value={formData.full_name}
                            onChange={handleChange}
                            className={errors.full_name ? 'input-error' : ''}
                        />
                        {errors.full_name && <span className="error-text">{errors.full_name}</span>}
                    </div>
                </div>

                <div className="form-row">
                    <div className="form-group full-width">
                        <label className="form-label">Email Address *</label>
                        <input
                            type="email"
                            name="email"
                            placeholder="Enter your email"
                            value={formData.email}
                            onChange={handleChange}
                            onBlur={(e) => checkEmailAvailability(e.target.value)}
                            className={errors.email ? 'input-error' : ''}
                        />
                        {errors.email && <span className="error-text">{errors.email}</span>}
                    </div>
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <label className="form-label">Password *</label>
                        <input
                            type="password"
                            name="password"
                            placeholder="Create a password"
                            value={formData.password}
                            onChange={handleChange}
                            className={errors.password ? 'input-error' : ''}
                        />
                        {errors.password && <span className="error-text">{errors.password}</span>}
                    </div>
                    <div className="form-group">
                        <label className="form-label">Confirm Password *</label>
                        <input
                            type="password"
                            name="confirmPassword"
                            placeholder="Confirm your password"
                            value={formData.confirmPassword}
                            onChange={handleChange}
                            className={errors.confirmPassword ? 'input-error' : ''}
                        />
                        {errors.confirmPassword && <span className="error-text">{errors.confirmPassword}</span>}
                    </div>
                </div>
            </div>

            <button type="button" onClick={nextStep} className="btn-primary next-btn">
                Continue to Profile Details →
            </button>
        </>
    );

    const renderStep2 = () => (
        <>
            <div className="form-section">
                <h3 className="section-title">Profile Details</h3>
                
                <div className="form-row">
                    <div className="form-group full-width">
                        <label className="form-label">I am a *</label>
                        <div className="role-selector">
                            <button
                                type="button"
                                className={`role-option ${formData.user_type === 'client' ? 'active' : ''}`}
                                onClick={() => setFormData({...formData, user_type: 'client'})}
                            >
                                <div className="role-icon">👤</div>
                                <div className="role-text">
                                    <div className="role-title">Client</div>
                                    <div className="role-desc">Looking for legal help</div>
                                </div>
                            </button>
                            <button
                                type="button"
                                className={`role-option ${formData.user_type === 'lawyer' ? 'active' : ''}`}
                                onClick={() => setFormData({...formData, user_type: 'lawyer'})}
                            >
                                <div className="role-icon">⚖️</div>
                                <div className="role-text">
                                    <div className="role-title">Lawyer</div>
                                    <div className="role-desc">Providing legal services</div>
                                </div>
                            </button>
                        </div>
                    </div>
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <label className="form-label">Phone Number</label>
                        <input
                            type="text"
                            name="phone"
                            placeholder="Enter your phone number"
                            value={formData.phone}
                            onChange={handleChange}
                        />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Address</label>
                        <input
                            type="text"
                            name="address"
                            placeholder="Enter your address"
                            value={formData.address}
                            onChange={handleChange}
                        />
                    </div>
                </div>

                {formData.user_type === 'lawyer' && (
                    <div className="lawyer-fields">
                        <div className="form-row">
                            <div className="form-group">
                                <label className="form-label">Specialization *</label>
                                <select
                                    name="specialization"
                                    value={formData.specialization}
                                    onChange={handleChange}
                                    className={errors.specialization ? 'input-error' : ''}
                                >
                                    <option value="General">General Practice</option>
                                    <option value="Criminal">Criminal Law</option>
                                    <option value="Corporate">Corporate Law</option>
                                    <option value="Family">Family Law</option>
                                    <option value="Real Estate">Real Estate Law</option>
                                    <option value="Intellectual Property">Intellectual Property</option>
                                </select>
                                {errors.specialization && <span className="error-text">{errors.specialization}</span>}
                            </div>
                            <div className="form-group">
                                <label className="form-label">City *</label>
                                <input
                                    type="text"
                                    name="city"
                                    placeholder="Enter your city"
                                    value={formData.city}
                                    onChange={handleChange}
                                    className={errors.city ? 'input-error' : ''}
                                />
                                {errors.city && <span className="error-text">{errors.city}</span>}
                            </div>
                        </div>

                        <div className="form-row">
                            <div className="form-group">
                                <label className="form-label">Experience (Years)</label>
                                <input
                                    type="number"
                                    name="experience"
                                    placeholder="Years of experience"
                                    value={formData.experience}
                                    onChange={handleChange}
                                    min="0"
                                    max="50"
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Hourly Rate ($)</label>
                                <input
                                    type="number"
                                    name="hourly_rate"
                                    placeholder="Hourly rate"
                                    value={formData.hourly_rate}
                                    onChange={handleChange}
                                    min="0"
                                />
                            </div>
                        </div>

                        <div className="form-row">
                            <div className="form-group full-width">
                                <label className="form-label">Education</label>
                                <input
                                    type="text"
                                    name="education"
                                    placeholder="Your educational background"
                                    value={formData.education}
                                    onChange={handleChange}
                                />
                            </div>
                        </div>

                        <div className="form-row">
                            <div className="form-group full-width">
                                <label className="form-label">Languages</label>
                                <input
                                    type="text"
                                    name="languages"
                                    placeholder="Languages you speak (comma separated)"
                                    value={formData.languages}
                                    onChange={handleChange}
                                />
                            </div>
                        </div>

                        <div className="form-row">
                            <div className="form-group full-width">
                                <label className="form-label">Professional Description</label>
                                <textarea
                                    name="description"
                                    placeholder="Describe your professional background and expertise..."
                                    value={formData.description}
                                    onChange={handleChange}
                                    rows="4"
                                    className="description-textarea"
                                />
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <div className="form-actions">
                <button type="button" onClick={prevStep} className="btn-secondary">
                    ← Back
                </button>
                <button type="submit" disabled={isLoading} className="btn-primary">
                    {isLoading ? (
                        <>
                            <span className="loading-spinner"></span>
                            Creating Account...
                        </>
                    ) : (
                        'Create Account'
                    )}
                </button>
            </div>
        </>
    );

    return (
        <div className="register-container">
            <div className="register-background"></div>
            
            {/* Floating elements */}
            <div className="floating-element" style={{
                top: '20%', left: '10%', width: '120px', height: '120px',
                background: 'radial-gradient(circle, #4f46e5 0%, transparent 70%)',
                animationDelay: '0s'
            }}></div>
            <div className="floating-element" style={{
                top: '70%', left: '80%', width: '80px', height: '80px',
                background: 'radial-gradient(circle, #ec4899 0%, transparent 70%)',
                animationDelay: '2s'
            }}></div>
            
            <div className="register-card">
                <div className="register-header">
                    <div className="register-logo">
                        <div className="logo-icon">⚖️</div>
                        <span>LegalMatch AI</span>
                    </div>
                    <h1 className="register-title">Create Your Account</h1>
                    <p className="register-subtitle">Join our legal community in just a few steps</p>
                </div>

                {renderStepIndicator()}

                <form onSubmit={handleSubmit} className="register-form">
                    {errors.submit && <div className="error-banner">{errors.submit}</div>}
                    
                    {currentStep === 1 ? renderStep1() : renderStep2()}
                </form>

                <div className="register-footer">
                    <p>Already have an account? 
                        <button type="button" onClick={onSwitchToLogin} className="login-link">
                            Sign in here
                        </button>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Register;