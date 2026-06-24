import os
import re

BASE_DIR = "land classification"  # Change if your batch dir is different

def normalize_label(label):
    label = label.replace('_', ' ').replace('-', ' ')
    label = re.sub(r'\s+', ' ', label).strip().lower()
    return label

def main():
    unique_folders = set()
    normalized_map = {}
    for folder in os.listdir(BASE_DIR):
        folder_path = os.path.join(BASE_DIR, folder)
        if os.path.isdir(folder_path):
            norm = normalize_label(folder)
            unique_folders.add(folder)
            normalized_map[folder] = norm
    print("Original Folder Name -> Normalized Label:")
    for folder in sorted(unique_folders):
        print(f"{folder} -> {normalized_map[folder]}")

if __name__ == "__main__":
    main()
