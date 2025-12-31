// utils/lawyerData.js
import Papa from 'papaparse';

let lawyersData = [];

export const loadLawyersData = async () => {
  try {
    const response = await fetch('/data/Lawyers.csv');
    const csvText = await response.text();
    
    return new Promise((resolve, reject) => {
      Papa.parse(csvText, {
        header: true,
        complete: (results) => {
          lawyersData = results.data.map(lawyer => ({
            id: lawyer.ID || lawyer.id,
            Name: lawyer.Name,
            Specialization: lawyer.Specialization,
            City: lawyer.City,
            RatingScore: parseFloat(lawyer.RatingScore) || 0,
            Experience: lawyer.Experience,
            Education: lawyer.Education,
            Languages: lawyer.Languages ? lawyer.Languages.split(',') : [],
            Description: lawyer.Description,
            HourlyRate: lawyer.HourlyRate,
            CasesHandled: parseInt(lawyer.CasesHandled) || 0,
            SuccessRate: lawyer.SuccessRate,
            Contact: {
              email: lawyer.Email,
              phone: lawyer.Phone,
              address: lawyer.Address
            },
            Availability: lawyer.Availability ? lawyer.Availability.split(';') : ['Monday-Friday: 9AM-5PM']
          }));
          resolve(lawyersData);
        },
        error: (error) => reject(error)
      });
    });
  } catch (error) {
    console.error('Error loading lawyers data:', error);
    return [];
  }
};

export const getLawyerById = (id) => {
  return lawyersData.find(lawyer => lawyer.id === id);
};

export const getAllLawyers = () => {
  return lawyersData;
};