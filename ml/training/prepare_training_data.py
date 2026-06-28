#!/usr/bin/env python3
"""
Merge verified user-collected samples from soil_training_data/samples.csv
into the training dataset (land classification v2/).

Run this BEFORE train.py to include field-collected corrections in the next
training run:

    python ml/training/prepare_training_data.py
    python ml/training/train.py

Only samples where soil_type_verified != 'pending' are used — unverified
auto-collected samples are skipped to avoid introducing noise.
"""

import os
import csv
import shutil
from datetime import datetime

# ── Paths ─────────────────────────────────────────────────────────────────────
BASE_DIR      = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SAMPLES_CSV   = os.path.join(BASE_DIR, 'soil_training_data', 'samples.csv')
DATASET_DIR   = os.path.join(BASE_DIR, 'land classification v2')

# Map verified labels to dataset folder names
LABEL_TO_FOLDER = {
    'barren':            'barren',
    'semi vegetative':   'semi-vegetative',
    'semi-vegetative':   'semi-vegetative',
    'suspected fertile': 'suspected-fertile',
    'suspected-fertile': 'suspected-fertile',
    'fertile':           'suspected-fertile',
}
# ─────────────────────────────────────────────────────────────────────────────


def load_verified_samples(csv_path: str) -> list:
    """Load only samples that have been verified by a user."""
    if not os.path.exists(csv_path):
        print(f"[PREPARE] No samples CSV found at {csv_path}")
        return []

    verified = []
    with open(csv_path, 'r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        for row in reader:
            status = row.get('soil_type_verified', 'pending').strip().lower()
            if status != 'pending' and status != '':
                verified.append(row)

    print(f"[PREPARE] Found {len(verified)} verified sample(s) in CSV")
    return verified


def copy_sample_to_dataset(sample: dict, dataset_dir: str) -> bool:
    """
    Copy a verified sample image into the correct class folder.
    Returns True if successfully copied, False otherwise.
    """
    verified_label = sample.get('soil_type_verified', '').strip().lower()
    image_path     = sample.get('image_path', '').strip()
    sample_id      = sample.get('sample_id', 'unknown')

    # Resolve label to folder name
    folder_name = LABEL_TO_FOLDER.get(verified_label)
    if not folder_name:
        print(f"[PREPARE] Skipping {sample_id} — unknown label '{verified_label}'")
        return False

    # Check source image exists
    if not image_path or not os.path.exists(image_path):
        print(f"[PREPARE] Skipping {sample_id} — image not found: {image_path}")
        return False

    # Destination folder
    dest_dir = os.path.join(dataset_dir, folder_name)
    os.makedirs(dest_dir, exist_ok=True)

    # Destination filename — prefix with sample_id to avoid collisions
    ext       = os.path.splitext(image_path)[1] or '.jpg'
    dest_name = f"collected_{sample_id}{ext}"
    dest_path = os.path.join(dest_dir, dest_name)

    # Skip if already copied
    if os.path.exists(dest_path):
        print(f"[PREPARE] Already exists, skipping: {dest_name}")
        return False

    shutil.copy2(image_path, dest_path)
    print(f"[PREPARE] Copied {sample_id} -> {folder_name}/{dest_name}")
    return True


def count_dataset(dataset_dir: str) -> dict:
    """Count images per class in the dataset directory."""
    counts = {}
    if not os.path.exists(dataset_dir):
        return counts
    for folder in os.listdir(dataset_dir):
        folder_path = os.path.join(dataset_dir, folder)
        if os.path.isdir(folder_path):
            images = [f for f in os.listdir(folder_path)
                      if f.lower().endswith(('.jpg', '.jpeg', '.png'))]
            counts[folder] = len(images)
    return counts


def main():
    print("=" * 55)
    print("  Greenspace — Training Data Preparation")
    print("=" * 55)
    print(f"  Samples CSV:  {SAMPLES_CSV}")
    print(f"  Dataset dir:  {DATASET_DIR}")
    print()

    # Count before
    before = count_dataset(DATASET_DIR)
    print("Dataset BEFORE merge:")
    for cls, cnt in sorted(before.items()):
        print(f"  {cls:<25} {cnt} images")
    print()

    # Load verified samples
    verified_samples = load_verified_samples(SAMPLES_CSV)

    if not verified_samples:
        print("[PREPARE] No verified samples to merge. Run the app to collect data,")
        print("[PREPARE] then verify samples using add_feedback.py")
        print()
        print("Dataset unchanged. Ready to train.")
        return

    # Copy each verified sample
    copied  = 0
    skipped = 0
    for sample in verified_samples:
        success = copy_sample_to_dataset(sample, DATASET_DIR)
        if success:
            copied  += 1
        else:
            skipped += 1

    print()
    print(f"[PREPARE] Merge complete: {copied} added, {skipped} skipped")
    print()

    # Count after
    after = count_dataset(DATASET_DIR)
    print("Dataset AFTER merge:")
    for cls, cnt in sorted(after.items()):
        added = cnt - before.get(cls, 0)
        added_str = f"  (+{added})" if added > 0 else ""
        print(f"  {cls:<25} {cnt} images{added_str}")

    total_before = sum(before.values())
    total_after  = sum(after.values())
    print()
    print(f"Total: {total_before} -> {total_after} images (+{total_after - total_before})")
    print()
    print("Ready to retrain. Run:  python ml/training/train.py")


if __name__ == '__main__':
    main()
