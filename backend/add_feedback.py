#!/usr/bin/env python3
"""
Simple interface to add user feedback to collected soil samples
"""

import os
import csv
from datetime import datetime
from data_collection import SoilDataCollector

def add_feedback():
    """Add user feedback to soil samples"""
    
    collector = SoilDataCollector()
    
    print("🌱 Add User Feedback to Soil Samples")
    print("=" * 40)
    
    # Show recent samples
    print("\nRecent samples needing verification:")
    recent_samples = []
    
    try:
        with open(collector.samples_file, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            for i, row in enumerate(reader):
                if i >= 10:  # Show last 10 samples
                    break
                if row['soil_type_verified'] == 'pending':
                    recent_samples.append(row)
                    print(f"{i+1}. {row['sample_id']}: {row['corrected_label']} (fertility: {row['fertility_percent']}%)")
    
    except Exception as e:
        print(f"Error reading samples: {e}")
        return
    
    if not recent_samples:
        print("No pending samples found!")
        return
    
    # Get user input
    try:
        choice = int(input("\nEnter sample number to verify (or 0 to skip): "))
        if choice <= 0 or choice > len(recent_samples):
            print("Invalid choice")
            return
        
        selected_sample = recent_samples[choice - 1]
        sample_id = selected_sample['sample_id']
        current_label = selected_sample['corrected_label']
        
        print(f"\nSample: {sample_id}")
        print(f"Current classification: {current_label}")
        print(f"Fertility: {selected_sample['fertility_percent']}%")
        
        # Ask for verification
        print("\nIs this classification correct?")
        print("1. Yes, correct")
        print("2. No, it should be 'barren'")
        print("3. No, it should be 'suspected fertile'")
        print("4. No, it should be 'semi vegetative'")
        
        verify_choice = input("Enter choice (1-4): ").strip()
        
        verified_label = None
        feedback = ""
        
        if verify_choice == '1':
            verified_label = current_label
            feedback = "User confirmed classification is correct"
        elif verify_choice == '2':
            verified_label = 'barren'
            feedback = "User corrected to barren"
        elif verify_choice == '3':
            verified_label = 'suspected fertile'
            feedback = "User corrected to suspected fertile"
        elif verify_choice == '4':
            verified_label = 'semi vegetative'
            feedback = "User corrected to semi vegetative"
        else:
            print("Invalid choice")
            return
        
        # Add optional notes
        notes = input("Add any notes (optional): ").strip()
        if notes:
            feedback += f" - {notes}"
        
        # Save feedback
        collector.add_user_feedback(sample_id, feedback, verified_label)
        
        print(f"\n✅ Feedback added for {sample_id}")
        print(f"   Verified as: {verified_label}")
        print(f"   Notes: {feedback}")
        
    except ValueError:
        print("Invalid input")
    except Exception as e:
        print(f"Error adding feedback: {e}")

def view_stats():
    """View collection statistics"""
    from data_collection import get_data_stats
    
    stats = get_data_stats()
    
    print("\n📊 Data Collection Statistics")
    print("=" * 30)
    print(f"Total samples: {stats.get('total_samples', 0)}")
    print(f"Corrections: {stats.get('corrections', 0)}")
    print(f"Verified: {stats.get('verified_samples', 0)}")
    print(f"Correction rate: {stats.get('correction_rate', 0):.1%}")
    print(f"Verification rate: {stats.get('verification_rate', 0):.1%}")
    
    print("\nLabel distribution:")
    for label, count in stats.get('label_distribution', {}).items():
        print(f"  {label}: {count}")

def main():
    """Main feedback interface"""
    
    while True:
        print("\n🌱 Soil Sample Feedback System")
        print("=" * 35)
        print("1. Add feedback to samples")
        print("2. View statistics")
        print("3. Exit")
        
        choice = input("\nEnter choice (1-3): ").strip()
        
        if choice == '1':
            add_feedback()
        elif choice == '2':
            view_stats()
        elif choice == '3':
            print("👋 Goodbye!")
            break
        else:
            print("❌ Invalid choice")

if __name__ == "__main__":
    main()
