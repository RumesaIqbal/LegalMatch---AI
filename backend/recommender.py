# recommender.py
import pandas as pd
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# ---------- Helper functions ----------
def normalize_scores(arr):
    arr = np.asarray(arr, dtype=float)
    if arr.size == 0:
        return arr
    if arr.max() == arr.min():
        return np.ones_like(arr) * 0.5
    return (arr - arr.min()) / (arr.max() - arr.min())

def build_text_for_lawyers(df_lawyers):
    docs = []
    for _, row in df_lawyers.iterrows():
        parts = []
        # Use the fields generated in datagen.py
        for key in ["Specialization", "Name", "Experience", "RatingScore", "HourlyRate"]:
            if key in row and pd.notna(row[key]):
                parts.append(str(row[key]))
        # Optional extra fields
        for key in ["Email", "City", "Address", "Languages"]:
            if key in row and pd.notna(row[key]):
                parts.append(str(row[key]))
        docs.append(" | ".join(parts))
    return docs

def build_text_for_case(case_row: pd.Series):
    parts = []
    for k in ["Title", "Description", "Status"]:
        if k in case_row and pd.notna(case_row[k]):
            parts.append(str(case_row[k]))
    if "PracticeArea" in case_row and pd.notna(case_row["PracticeArea"]):
        parts.append(str(case_row["PracticeArea"]))
    if "PreferredCity" in case_row and pd.notna(case_row["PreferredCity"]):
        parts.append(str(case_row["PreferredCity"]))
    return " | ".join(parts)

# ---------- Recommender class ----------
class LawyerRecommender:
    def __init__(self, df_lawyers: pd.DataFrame):
        self.df = df_lawyers.reset_index(drop=True).copy()
        if 'LawyerID' not in self.df.columns:
            self.df['LawyerID'] = self.df.index.astype(str)
        
        # Normalize rating score from datagen
        if 'RatingScore' in self.df.columns:
            self.df['RatingScore'] = pd.to_numeric(self.df['RatingScore'], errors='coerce')
        else:
            self.df['RatingScore'] = 3.5
        self.rating_norm = normalize_scores(self.df['RatingScore'].fillna(self.df['RatingScore'].median()).values)
        
        # Normalize availability: if field exists, consider 'Available' = 1, else 0
        if 'Availability' in self.df.columns:
            self.availability = self.df['Availability'].apply(lambda x: 1.0 if 'Available' in str(x) else 0.0).values
        else:
            self.availability = np.ones(len(self.df))
        self.avail_norm = normalize_scores(self.availability)

        # Build TF-IDF vectors for lawyers
        self.docs = build_text_for_lawyers(self.df)
        self.vectorizer = TfidfVectorizer(ngram_range=(1,2), stop_words='english', max_features=5000)
        if len(self.docs) == 0:
            self.lawyer_tfidf = None
        else:
            self.lawyer_tfidf = self.vectorizer.fit_transform(self.docs)

    def recommend_from_case_row(self, case_row: pd.Series, top_n: int = 5, weights=(0.7, 0.2, 0.1)):
        if self.lawyer_tfidf is None or self.lawyer_tfidf.shape[0] == 0:
            return []

        # Build TF-IDF vector for the case
        case_text = build_text_for_case(case_row)
        case_vec = self.vectorizer.transform([case_text])
        sim = cosine_similarity(case_vec, self.lawyer_tfidf).ravel()
        sim_norm = normalize_scores(sim)

        # Specialization match
        spec_mask = np.ones(len(self.df), dtype=float)
        if "PracticeArea" in case_row and pd.notna(case_row["PracticeArea"]):
            spec_mask = self.df['Specialization'].str.contains(
                str(case_row["PracticeArea"]), case=False, na=False
            ).values.astype(float)
            spec_mask = normalize_scores(spec_mask)

        # City match
        city_mask = np.ones(len(self.df), dtype=float)
        if "PreferredCity" in case_row and pd.notna(case_row["PreferredCity"]) and "City" in self.df.columns:
            city_mask = (self.df['City'].str.lower() == str(case_row["PreferredCity"]).lower()).values.astype(float)
            city_mask = normalize_scores(city_mask)

        # Final score = weighted sum
        final_score = (
            weights[0] * sim_norm +
            weights[1] * self.rating_norm +
            weights[2] * self.avail_norm +
            0.3 * spec_mask +  # extra weight for specialization match
            0.2 * city_mask    # extra weight for city match
        )

        # Rank lawyers
        ranked_idx = np.argsort(final_score)[::-1][:top_n]
        results = []
        for idx in ranked_idx:
            row = self.df.iloc[idx].to_dict()
            results.append({
                "LawyerID": row.get("LawyerID"),
                "Name": row.get("Name"),
                "Specialization": row.get("Specialization"),
                "City": row.get("City"),
                "Score": float(final_score[idx]),
                "ContentSim": float(sim_norm[idx]),
                "RatingScore": float(self.rating_norm[idx]),
                "AvailabilityScore": float(self.avail_norm[idx]),
                "RawRow": row
            })
        return results

# Example usage:
# df_lawyers = pd.read_csv("data/Lawyers.csv")
# df_cases = pd.read_csv("data/Cases.csv")
# recommender = LawyerRecommender(df_lawyers)
# top_lawyers = recommender.recommend_from_case_row(df_cases.iloc[0])
# print(top_lawyers)
