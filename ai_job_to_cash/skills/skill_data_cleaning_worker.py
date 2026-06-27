# skills/skill_data_cleaning_worker.py
import csv
import os

try:
    import pandas as pd
    PANDAS_AVAILABLE = True
except ImportError:
    PANDAS_AVAILABLE = False

class DataCleaningWorkerSkill:
    def load_csv(self, file_path: str):
        if PANDAS_AVAILABLE:
            return pd.read_csv(file_path)
        
        # Fallback using built-in csv module
        rows = []
        with open(file_path, mode="r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            fieldnames = list(reader.fieldnames) if reader.fieldnames else []
            for row in reader:
                rows.append(row)
        return {"fieldnames": fieldnames, "rows": rows}

    def basic_clean(self, data):
        if PANDAS_AVAILABLE and isinstance(data, pd.DataFrame):
            df = data.drop_duplicates()
            df = df.dropna(how="all")
            df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]
            return df
        
        # Fallback deduplication and name stripping
        if not isinstance(data, dict) or "rows" not in data:
            return data
            
        fieldnames = data.get("fieldnames", [])
        rows = data.get("rows", [])
        
        # 1. Clean columns: strip, lower, replace space with _
        cleaned_fieldnames = [c.strip().lower().replace(" ", "_") for c in fieldnames]
        
        # 2. Clean rows: strip empty rows and deduplicate
        seen = set()
        cleaned_rows = []
        for r in rows:
            if all(not val or str(val).strip() == "" for val in r.values()):
                continue
                
            cleaned_row = {}
            for original_col, val in r.items():
                cleaned_col = original_col.strip().lower().replace(" ", "_")
                cleaned_row[cleaned_col] = val
                
            # Create a frozen representation for unique checks
            row_tuple = tuple(sorted(cleaned_row.items()))
            if row_tuple not in seen:
                seen.add(row_tuple)
                cleaned_rows.append(cleaned_row)
                
        return {"fieldnames": cleaned_fieldnames, "rows": cleaned_rows}

    def export_csv(self, data, output_path: str) -> str:
        out_dir = os.path.dirname(output_path)
        if out_dir and not os.path.exists(out_dir):
            os.makedirs(out_dir, exist_ok=True)
            
        if PANDAS_AVAILABLE and isinstance(data, pd.DataFrame):
            data.to_csv(output_path, index=False)
            return output_path
            
        # Fallback csv export
        if not isinstance(data, dict) or "rows" not in data:
            raise ValueError("Invalid clean data format for CSV export fallback")
            
        fieldnames = data.get("fieldnames", [])
        rows = data.get("rows", [])
        
        with open(output_path, mode="w", encoding="utf-8", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=fieldnames)
            writer.writeheader()
            for r in rows:
                writer.writerow(r)
        return output_path
