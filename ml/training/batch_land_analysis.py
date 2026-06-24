import os
import requests
import csv
import re

API_URL = "http://localhost:5000/analyze"
BASE_DIR = "land classification"  # Updated folder name (no trailing space)

# Determine CSV filename: if v1 exists, save as v2, v3, etc.
def get_next_csv_filename(base_name):
    if not os.path.exists(base_name + ".csv"):
        return base_name + ".csv"
    i = 2
    while os.path.exists(f"{base_name}_v{i}.csv"):
        i += 1
    return f"{base_name}_v{i}.csv"

CSV_FILE = get_next_csv_filename("land_classification_results")

results = []

total = 0
for category in os.listdir(BASE_DIR):
    category_path = os.path.join(BASE_DIR, category)
    if os.path.isdir(category_path):
        print(f"\n--- Category: {category} ---")
        for filename in os.listdir(category_path):
            if filename.lower().endswith(('.png', '.jpg', '.jpeg', '.bmp', '.tif', '.tiff')):
                total += 1

count = 0
def normalize_label(label):
    label = label.replace('_', ' ').replace('-', ' ')
    label = re.sub(r'\s+', ' ', label).strip().lower()
    return label

for category in os.listdir(BASE_DIR):
    category_path = os.path.join(BASE_DIR, category)
    if os.path.isdir(category_path):
        normalized_category = normalize_label(category)
        print(f"\n--- Category: {category} (normalized: {normalized_category}) ---")
        for filename in os.listdir(category_path):
            if filename.lower().endswith(('.png', '.jpg', '.jpeg', '.bmp', '.tif', '.tiff')):
                filepath = os.path.join(category_path, filename)
                count += 1
                print(f"[{count}/{total}] Analyzing {category}/{filename} (normalized label: {normalized_category}) ...", end=' ')
                with open(filepath, 'rb') as img_file:
                    files = {'file': img_file}
                    data_form = {'category': category}
                    try:
                        response = requests.post(API_URL, files=files, data=data_form)
                        data = response.json()
                        print(f"Reason: {data.get('reason')}")
                        print(f"  [DEBUG] Backend true_label: {data.get('true_label')}, Recommendation: {data.get('recommendation')}, Reason: {data.get('reason')}")
                        results.append({
                            'category': category,
                            'filename': filename,
                            'true_label': data.get('true_label'),
                            'vegetation': data.get('vegetation'),
                            'green': data.get('green'),
                            'fertility': data.get('fertility'),
                            'recommendation': data.get('recommendation'),
                            'reason': data.get('reason'),
                            'ndvi': data.get('ndvi'),
                            'warnings': '; '.join(data.get('warnings', []))
                        })
                    except Exception as e:
                        print(f"Error: {response.text if 'response' in locals() else str(e)}")
                        results.append({
                            'category': category,
                            'filename': filename,
                            'true_label': '',
                            'vegetation': '',
                            'green': '',
                            'fertility': '',
                            'recommendation': '',
                            'reason': '',
                            'ndvi': '',
                            'warnings': f"Error: {response.text if 'response' in locals() else str(e)}"
                        })
                print("-" * 40)

# Write results to CSV
with open(CSV_FILE, 'w', newline='', encoding='utf-8') as csvfile:
    fieldnames = ['category', 'filename', 'true_label', 'vegetation', 'green', 'fertility', 'recommendation', 'reason', 'ndvi', 'warnings']
    writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
    writer.writeheader()
    for row in results:
        writer.writerow(row)

print(f"Results saved to {CSV_FILE}")
