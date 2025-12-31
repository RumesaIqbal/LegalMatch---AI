// src/api/precedentApi.js

const API_BASE_URL = 'http://localhost:8000';

/**
 * Fetch legal precedents based on a query
 * @param {string} query - The legal query or topic to search for
 * @returns {Promise<Object>} - Response object with precedents data
 */
export async function getPrecedents(query) {
    try {
        // Validate input
        if (!query || !query.trim()) {
            throw new Error('Query cannot be empty');
        }

        if (query.trim().length < 3) {
            throw new Error('Query must be at least 3 characters long');
        }

        const response = await fetch(`${API_BASE_URL}/precedents`, {  // Removed /api prefix
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ query: query.trim() }),
        });

        // Handle HTTP errors
        if (!response.ok) {
            if (response.status === 404) {
                throw new Error('API endpoint not found. Check if backend is running and routes are properly registered.');
            }
            const errorData = await response.json().catch(() => null);
            const errorMessage = errorData?.detail || `HTTP error! status: ${response.status}`;
            throw new Error(errorMessage);
        }

        const data = await response.json();
        
        // Validate response structure
        if (!data.success) {
            throw new Error(data.error || 'Failed to fetch precedents');
        }

        return data;

    } catch (error) {
        console.error("API call failed:", error);
        return {
            success: false,
            precedents: [],
            error: error.message,
            count: 0
        };
    }
}

/**
 * Health check for the API
 * @returns {Promise<Object>} - Health status
 */
export async function checkAPIHealth() {
    try {
        const response = await fetch(`${API_BASE_URL}/precedents/health`);  // Removed /api prefix
        if (!response.ok) {
            throw new Error(`Health check failed: ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        console.error("Health check failed:", error);
        return { status: "unhealthy", error: error.message };
    }
}

/**
 * Get test precedents for demonstration
 * @returns {Promise<Object>} - Test precedents data
 */
export async function getTestPrecedents() {
    try {
        const response = await fetch(`${API_BASE_URL}/precedents/test`);  // Removed /api prefix
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return await response.json();
    } catch (error) {
        console.error("Test API call failed:", error);
        return {
            success: false,
            precedents: [],
            error: error.message
        };
    }
}

/**
 * Quick test to verify backend connection
 */
export async function testBackendConnection() {
    try {
        const response = await fetch(`${API_BASE_URL}/precedents/health`);
        if (response.ok) {
            const health = await response.json();
            return { 
                connected: true, 
                status: health.status,
                mode: health.mode || 'unknown'
            };
        }
        return { connected: false, status: 'unhealthy' };
    } catch (error) {
        return { connected: false, error: error.message };
    }
}