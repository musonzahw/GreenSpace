#!/usr/bin/env python3
"""
Data management interface for soil training data
Provides tools to view, manage, and export collected data
"""

import os
import json
import csv
from datetime import datetime
from typing import Dict, List
import pandas as pd
import matplotlib.pyplot as plt
from data_collection import SoilDataCollector

class SoilDataManager:
    """Manages collected soil data for analysis and retraining"""
    
    def __init__(self, data_dir: str = "soil_training_data"):
        self.data_dir = data_dir
        self.samples_file = os.path.join(data_dir, "samples.csv")
        self.images_dir = os.path.join(data_dir, "images")
        self.corrections_file = os.path.join(data_dir, "corrections.csv")
        
        self.collector = SoilDataCollector(data_dir)
    
    def view_recent_samples(self, limit: int = 10) -> List[Dict]:
        """View recent collected samples"""
        samples = []
        
        try:
            with open(self.samples_file, 'r', encoding='utf-8') as f:
                reader = csv.DictReader(f)
                for i, row in enumerate(reader):
                    if i >= limit:
                        break
                    samples.append({
                        'sample_id': row['sample_id'],
                        'timestamp': row['timestamp'],
                        'original_label': row['original_label'],
                        'corrected_label': row['corrected_label'],
                        'cnn_confidence': float(row['cnn_confidence']),
                        'fertility_percent': float(row['fertility_percent']),
                        'verified': row['soil_type_verified']
                    })
        except Exception as e:
            print(f"[DATA MANAGER] Error reading samples: {e}")
        
        return samples
    
    def get_data_summary(self) -> Dict:
        """Get comprehensive data summary"""
        stats = self.collector.get_collection_stats()
        
        # Add detailed analysis
        try:
            df = pd.read_csv(self.samples_file)
            
            # Color analysis
            avg_colors = df[['avg_r', 'avg_g', 'avg_b']].mean()
            
            # Fertility distribution
            fertility_bins = [0, 20, 40, 60, 80, 100]
            fertility_dist = pd.cut(df['fertility_percent'], bins=fertility_bins).value_counts()
            
            # Depth analysis
            if 'depth_cm' in df.columns:
                depth_stats = df['depth_cm'].describe()
            else:
                depth_stats = {}
            
            stats.update({
                'avg_colors': avg_colors.to_dict(),
                'fertility_distribution': fertility_dist.to_dict(),
                'depth_statistics': depth_stats.to_dict(),
                'data_quality': {
                    'missing_images': df['image_path'].isna().sum(),
                    'missing_depth': df['depth_cm'].isna().sum() if 'depth_cm' in df.columns else 0,
                    'unverified_samples': (df['soil_type_verified'] == 'pending').sum()
                }
            })
            
        except Exception as e:
            print(f"[DATA MANAGER] Error analyzing data: {e}")
        
        return stats
    
    def generate_training_report(self) -> str:
        """Generate a comprehensive training data report"""
        stats = self.get_data_summary()
        
        report = f"""
# Soil Training Data Report
Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}

## Data Collection Summary
- **Total Samples**: {stats.get('total_samples', 0)}
- **Corrections Applied**: {stats.get('corrections', 0)}
- **Verified Samples**: {stats.get('verified_samples', 0)}
- **Correction Rate**: {stats.get('correction_rate', 0):.1%}
- **Verification Rate**: {stats.get('verification_rate', 0):.1%}

## Label Distribution
"""
        
        for label, count in stats.get('label_distribution', {}).items():
            report += f"- **{label}**: {count} samples\n"
        
        report += f"""
## Color Analysis
- **Average Red**: {stats.get('avg_colors', {}).get('avg_r', 0):.1f}
- **Average Green**: {stats.get('avg_colors', {}).get('avg_g', 0):.1f}
- **Average Blue**: {stats.get('avg_colors', {}).get('avg_b', 0):.1f}

## Data Quality
- **Missing Images**: {stats.get('data_quality', {}).get('missing_images', 0)}
- **Missing Depth Data**: {stats.get('data_quality', {}).get('missing_depth', 0)}
- **Unverified Samples**: {stats.get('data_quality', {}).get('unverified_samples', 0)}

## Recommendations for Retraining
"""
        
        # Add recommendations based on data
        total_samples = stats.get('total_samples', 0)
        correction_rate = stats.get('correction_rate', 0)
        verification_rate = stats.get('verification_rate', 0)
        
        if total_samples < 100:
            report += "- ❌ **Insufficient Data**: Collect at least 100 samples before retraining\n"
        elif total_samples < 500:
            report += "- ⚠️ **Limited Data**: Consider collecting more samples for better accuracy\n"
        else:
            report += "- ✅ **Sufficient Data**: Good amount of samples for retraining\n"
        
        if correction_rate > 0.3:
            report += "- ⚠️ **High Correction Rate**: Current model needs significant improvement\n"
        elif correction_rate > 0.1:
            report += "- ⚠️ **Moderate Correction Rate**: Some model improvement needed\n"
        else:
            report += "- ✅ **Low Correction Rate**: Current model performing well\n"
        
        if verification_rate < 0.5:
            report += "- ⚠️ **Low Verification**: Need more user feedback to validate classifications\n"
        else:
            report += "- ✅ **Good Verification**: Sufficient user feedback for training\n"
        
        # Save report
        report_file = f"training_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.md"
        with open(report_file, 'w', encoding='utf-8') as f:
            f.write(report)
        
        print(f"[DATA MANAGER] Report saved to {report_file}")
        return report_file
    
    def create_balanced_dataset(self, min_samples_per_class: int = 50) -> str:
        """Create a balanced dataset for training"""
        
        try:
            df = pd.read_csv(self.samples_file)
            
            # Filter verified samples only
            verified_df = df[df['soil_type_verified'] != 'pending'].copy()
            
            if len(verified_df) == 0:
                print("[DATA MANAGER] No verified samples available")
                return None
            
            # Count samples per class
            class_counts = verified_df['corrected_label'].value_counts()
            
            # Check if we have enough samples
            insufficient_classes = []
            for label, count in class_counts.items():
                if count < min_samples_per_class:
                    insufficient_classes.append(f"{label}: {count}")
            
            if insufficient_classes:
                print(f"[DATA MANAGER] Insufficient samples for: {', '.join(insufficient_classes)}")
                print(f"[DATA MANAGER] Need at least {min_samples_per_class} per class")
                return None
            
            # Create balanced dataset
            balanced_samples = []
            for label in class_counts.index:
                class_samples = verified_df[verified_df['corrected_label'] == label]
                
                # Sample minimum required
                if len(class_samples) > min_samples_per_class:
                    class_samples = class_samples.sample(n=min_samples_per_class, random_state=42)
                
                balanced_samples.extend(class_samples.to_dict('records'))
            
            # Save balanced dataset
            balanced_df = pd.DataFrame(balanced_samples)
            balanced_file = f"balanced_dataset_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
            balanced_df.to_csv(balanced_file, index=False)
            
            print(f"[DATA MANAGER] Created balanced dataset: {balanced_file}")
            print(f"[DATA MANAGER] Total samples: {len(balanced_samples)}")
            print(f"[DATA MANAGER] Samples per class: {min_samples_per_class}")
            
            return balanced_file
            
        except Exception as e:
            print(f"[DATA MANAGER] Error creating balanced dataset: {e}")
            return None
    
    def prepare_training_data(self, output_dir: str = "training_dataset") -> str:
        """Prepare complete training dataset with images and labels"""
        
        try:
            # Create output directory
            os.makedirs(output_dir, exist_ok=True)
            
            # Get verified samples
            df = pd.read_csv(self.samples_file)
            verified_df = df[df['soil_type_verified'] != 'pending'].copy()
            
            if len(verified_df) == 0:
                print("[DATA MANAGER] No verified samples for training")
                return None
            
            # Create class directories
            classes = verified_df['corrected_label'].unique()
            for class_name in classes:
                class_dir = os.path.join(output_dir, class_name.replace(' ', '_').replace('-', '_'))
                os.makedirs(class_dir, exist_ok=True)
            
            # Copy images to class directories
            training_data = []
            for _, row in verified_df.iterrows():
                source_path = row['image_path']
                if os.path.exists(source_path):
                    class_name = row['corrected_label'].replace(' ', '_').replace('-', '_')
                    filename = f"{row['sample_id']}.jpg"
                    dest_path = os.path.join(output_dir, class_name, filename)
                    
                    # Copy image
                    import shutil
                    shutil.copy2(source_path, dest_path)
                    
                    training_data.append({
                        'filename': filename,
                        'class': class_name,
                        'sample_id': row['sample_id'],
                        'original_label': row['original_label'],
                        'verified_label': row['soil_type_verified'],
                        'fertility_percent': row['fertility_percent'],
                        'depth_cm': row['depth_cm']
                    })
            
            # Save training metadata
            metadata_file = os.path.join(output_dir, "training_metadata.json")
            with open(metadata_file, 'w', encoding='utf-8') as f:
                json.dump({
                    'created_date': datetime.now().isoformat(),
                    'total_samples': len(training_data),
                    'classes': list(classes),
                    'samples': training_data
                }, f, indent=2, ensure_ascii=False)
            
            print(f"[DATA MANAGER] Training dataset prepared: {output_dir}")
            print(f"[DATA MANAGER] Classes: {list(classes)}")
            print(f"[DATA MANAGER] Total samples: {len(training_data)}")
            
            return output_dir
            
        except Exception as e:
            print(f"[DATA MANAGER] Error preparing training data: {e}")
            return None

def main():
    """Data management interface"""
    print("🔧 Soil Data Management Interface")
    print("=" * 50)
    
    manager = SoilDataManager()
    
    while True:
        print("\nOptions:")
        print("1. View recent samples")
        print("2. Get data summary")
        print("3. Generate training report")
        print("4. Create balanced dataset")
        print("5. Prepare training data")
        print("6. Export training data")
        print("7. Exit")
        
        choice = input("\nEnter choice (1-7): ").strip()
        
        if choice == '1':
            samples = manager.view_recent_samples()
            print(f"\nRecent {len(samples)} samples:")
            for sample in samples:
                print(f"  {sample['sample_id']}: {sample['original_label']} -> {sample['corrected_label']}")
        
        elif choice == '2':
            summary = manager.get_data_summary()
            print(f"\nData Summary:")
            print(f"  Total samples: {summary.get('total_samples', 0)}")
            print(f"  Corrections: {summary.get('corrections', 0)}")
            print(f"  Verified: {summary.get('verified_samples', 0)}")
            print(f"  Label distribution: {summary.get('label_distribution', {})}")
        
        elif choice == '3':
            report_file = manager.generate_training_report()
            print(f"\nReport generated: {report_file}")
        
        elif choice == '4':
            dataset_file = manager.create_balanced_dataset()
            if dataset_file:
                print(f"\nBalanced dataset created: {dataset_file}")
        
        elif choice == '5':
            training_dir = manager.prepare_training_data()
            if training_dir:
                print(f"\nTraining data prepared: {training_dir}")
        
        elif choice == '6':
            from data_collection import export_training_data
            export_file = export_training_data()
            if export_file:
                print(f"\nTraining data exported: {export_file}")
        
        elif choice == '7':
            print("👋 Goodbye!")
            break
        
        else:
            print("❌ Invalid choice")

if __name__ == "__main__":
    main()
