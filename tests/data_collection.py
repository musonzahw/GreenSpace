#!/usr/bin/env python3
"""
Data collection system for soil classification retraining
Collects and logs soil samples with correct labels for future model training
"""

import os
import json
import csv
import time
import hashlib
from datetime import datetime
from typing import Dict, List, Optional, Tuple
import numpy as np
from PIL import Image
import base64
from io import BytesIO

class SoilDataCollector:
    """Collects and manages soil classification data for retraining"""
    
    def __init__(self, data_dir: str = "soil_training_data"):
        self.data_dir = data_dir
        self.samples_file = os.path.join(data_dir, "samples.csv")
        self.images_dir = os.path.join(data_dir, "images")
        self.corrections_file = os.path.join(data_dir, "corrections.csv")
        
        # Create directories
        os.makedirs(data_dir, exist_ok=True)
        os.makedirs(self.images_dir, exist_ok=True)
        
        # Initialize CSV files
        self._init_csv_files()
        
        print(f"[DATA COLLECTION] Initialized data collection system")
        print(f"[DATA COLLECTION] Data directory: {data_dir}")
        print(f"[DATA COLLECTION] Samples file: {self.samples_file}")
        print(f"[DATA COLLECTION] Images directory: {self.images_dir}")
    
    def _init_csv_files(self):
        """Initialize CSV files with headers"""
        # Samples CSV
        if not os.path.exists(self.samples_file):
            with open(self.samples_file, 'w', newline='', encoding='utf-8') as f:
                writer = csv.writer(f)
                writer.writerow([
                    'timestamp', 'sample_id', 'image_path', 'original_label', 
                    'corrected_label', 'cnn_confidence', 'color_confidence',
                    'avg_r', 'avg_g', 'avg_b', 'has_brown_red', 'has_rich_organic',
                    'fertility_percent', 'depth_cm', 'num_layers', 'user_feedback',
                    'environmental_notes', 'location', 'weather', 'soil_type_verified'
                ])
        
        # Corrections CSV
        if not os.path.exists(self.corrections_file):
            with open(self.corrections_file, 'w', newline='', encoding='utf-8') as f:
                writer = csv.writer(f)
                writer.writerow([
                    'timestamp', 'sample_id', 'original_label', 'corrected_label',
                    'reason_for_correction', 'confidence_before', 'confidence_after',
                    'color_analysis_data', 'user_notes'
                ])
    
    def generate_sample_id(self, image_data: bytes) -> str:
        """Generate unique sample ID from image hash"""
        hash_obj = hashlib.md5(image_data)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        return f"soil_{timestamp}_{hash_obj.hexdigest()[:8]}"
    
    def save_sample_image(self, image_data: bytes, sample_id: str) -> str:
        """Save image sample with proper filename"""
        # Instead of duplicating, reference the visualization path
        # The images are already saved in visualizations folder
        filename = f"{sample_id}.jpg"
        filepath = os.path.join(self.images_dir, filename)
        
        try:
            # Create a symbolic link or reference to the visualization
            # For now, just return the path where it would be
            # The actual image will be referenced from visualizations
            return filepath
        except Exception as e:
            print(f"[DATA COLLECTION] Error with image path: {e}")
            return None
    
    def collect_sample(self, 
                      image_data: bytes,
                      original_label: str,
                      corrected_label: str,
                      cnn_confidence: float,
                      color_analysis: Dict,
                      fertility_percent: float,
                      depth_cm: float = None,
                      num_layers: int = None,
                      user_feedback: str = None,
                      environmental_notes: str = None,
                      location: str = None,
                      weather: str = None,
                      visualization_path: str = None) -> str:
        """
        Collect a soil sample for training data
        
        Args:
            image_data: Raw image bytes
            original_label: CNN's original prediction
            corrected_label: Color-corrected prediction
            cnn_confidence: CNN confidence score
            color_analysis: Color analysis results
            fertility_percent: Calculated fertility percentage
            depth_cm: Scanning depth in cm
            num_layers: Number of layers detected
            user_feedback: User's feedback on classification
            environmental_notes: Environmental conditions
            location: GPS coordinates or location name
            weather: Weather conditions
            visualization_path: Path to the saved visualization image
            
        Returns:
            Sample ID
        """
        
        # Generate sample ID
        sample_id = self.generate_sample_id(image_data)
        
        # Use visualization path if provided, otherwise save image
        if visualization_path and os.path.exists(visualization_path):
            image_path = visualization_path
            print(f"[DATA COLLECTION] Using existing visualization: {image_path}")
        else:
            image_path = self.save_sample_image(image_data, sample_id)
        
        # Extract color data
        avg_r, avg_g, avg_b = color_analysis.get('avg_color', (0, 0, 0))
        has_brown_red = color_analysis.get('has_brown_red_pigment', False)
        has_rich_organic = color_analysis.get('has_rich_organic_color', False)
        color_confidence = color_analysis.get('color_confidence', 0.0)
        
        # Record sample
        timestamp = datetime.now().isoformat()
        
        with open(self.samples_file, 'a', newline='', encoding='utf-8') as f:
            writer = csv.writer(f)
            writer.writerow([
                timestamp, sample_id, image_path, original_label, corrected_label,
                cnn_confidence, color_confidence, avg_r, avg_g, avg_b,
                has_brown_red, has_rich_organic, fertility_percent, depth_cm,
                num_layers, user_feedback, environmental_notes, location, weather,
                'pending'  # soil_type_verified status
            ])
        
        # Log correction if applied
        if original_label != corrected_label:
            self.log_correction(
                sample_id, original_label, corrected_label, 
                'Color-based override applied', cnn_confidence, 
                min(0.95, cnn_confidence + 0.1), color_analysis
            )
        
        print(f"[DATA COLLECTION] Collected sample: {sample_id}")
        print(f"[DATA COLLECTION]   Original: {original_label} -> Corrected: {corrected_label}")
        print(f"[DATA COLLECTION]   Image path: {image_path}")
        
        return sample_id
    
    def log_correction(self, 
                      sample_id: str,
                      original_label: str,
                      corrected_label: str,
                      reason: str,
                      confidence_before: float,
                      confidence_after: float,
                      color_analysis: Dict):
        """Log classification corrections"""
        
        timestamp = datetime.now().isoformat()
        color_data = json.dumps(color_analysis)
        
        with open(self.corrections_file, 'a', newline='', encoding='utf-8') as f:
            writer = csv.writer(f)
            writer.writerow([
                timestamp, sample_id, original_label, corrected_label,
                reason, confidence_before, confidence_after, color_data, ''
            ])
    
    def add_user_feedback(self, sample_id: str, feedback: str, verified_label: str):
        """Add user feedback to verify classification"""
        
        # Update sample with user feedback
        updated_samples = []
        
        try:
            with open(self.samples_file, 'r', encoding='utf-8') as f:
                reader = csv.DictReader(f)
                for row in reader:
                    if row['sample_id'] == sample_id:
                        row['user_feedback'] = feedback
                        row['soil_type_verified'] = verified_label
                    updated_samples.append(row)
            
            # Rewrite file with updated data
            with open(self.samples_file, 'w', newline='', encoding='utf-8') as f:
                if updated_samples:
                    writer = csv.DictWriter(f, fieldnames=updated_samples[0].keys())
                    writer.writeheader()
                    writer.writerows(updated_samples)
            
            print(f"[DATA COLLECTION] Added feedback for {sample_id}: {feedback}")
            
        except Exception as e:
            print(f"[DATA COLLECTION] Error adding feedback: {e}")
    
    def get_collection_stats(self) -> Dict:
        """Get statistics about collected data"""
        
        try:
            total_samples = 0
            corrections = 0
            verified_samples = 0
            label_distribution = {}
            
            with open(self.samples_file, 'r', encoding='utf-8') as f:
                reader = csv.DictReader(f)
                for row in reader:
                    total_samples += 1
                    
                    # Count corrections
                    if row['original_label'] != row['corrected_label']:
                        corrections += 1
                    
                    # Count verified samples
                    if row['soil_type_verified'] != 'pending':
                        verified_samples += 1
                    
                    # Label distribution
                    label = row['corrected_label']
                    label_distribution[label] = label_distribution.get(label, 0) + 1
            
            return {
                'total_samples': total_samples,
                'corrections': corrections,
                'verified_samples': verified_samples,
                'correction_rate': corrections / total_samples if total_samples > 0 else 0,
                'verification_rate': verified_samples / total_samples if total_samples > 0 else 0,
                'label_distribution': label_distribution
            }
            
        except Exception as e:
            print(f"[DATA COLLECTION] Error getting stats: {e}")
            return {}
    
    def export_training_data(self, output_file: str = None) -> str:
        """Export collected data for model retraining"""
        
        if output_file is None:
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            output_file = f"training_data_{timestamp}.json"
        
        training_data = {
            'metadata': {
                'export_date': datetime.now().isoformat(),
                'total_samples': 0,
                'corrections': 0,
                'verified_samples': 0
            },
            'samples': []
        }
        
        try:
            with open(self.samples_file, 'r', encoding='utf-8') as f:
                reader = csv.DictReader(f)
                for row in reader:
                    training_data['samples'].append({
                        'sample_id': row['sample_id'],
                        'image_path': row['image_path'],
                        'label': row['corrected_label'],
                        'original_label': row['original_label'],
                        'verified_label': row['soil_type_verified'],
                        'features': {
                            'avg_r': float(row['avg_r']),
                            'avg_g': float(row['avg_g']),
                            'avg_b': float(row['avg_b']),
                            'has_brown_red': row['has_brown_red'] == 'True',
                            'has_rich_organic': row['has_rich_organic'] == 'True',
                            'color_confidence': float(row['color_confidence']),
                            'cnn_confidence': float(row['cnn_confidence'])
                        },
                        'metadata': {
                            'timestamp': row['timestamp'],
                            'fertility_percent': float(row['fertility_percent']),
                            'depth_cm': row['depth_cm'],
                            'num_layers': row['num_layers'],
                            'user_feedback': row['user_feedback'],
                            'environmental_notes': row['environmental_notes'],
                            'location': row['location'],
                            'weather': row['weather']
                        }
                    })
                    
                    training_data['metadata']['total_samples'] += 1
                    if row['original_label'] != row['corrected_label']:
                        training_data['metadata']['corrections'] += 1
                    if row['soil_type_verified'] != 'pending':
                        training_data['metadata']['verified_samples'] += 1
            
            # Save training data
            with open(output_file, 'w', encoding='utf-8') as f:
                json.dump(training_data, f, indent=2, ensure_ascii=False)
            
            print(f"[DATA COLLECTION] Exported {training_data['metadata']['total_samples']} samples to {output_file}")
            return output_file
            
        except Exception as e:
            print(f"[DATA COLLECTION] Error exporting data: {e}")
            return None

# Global data collector instance
_data_collector = SoilDataCollector()

def collect_soil_sample(image_data: bytes, 
                       original_label: str,
                       corrected_label: str,
                       cnn_confidence: float,
                       color_analysis: Dict,
                       fertility_percent: float,
                       depth_cm: float = None,
                       num_layers: int = None,
                       visualization_path: str = None) -> str:
    """Convenience function to collect soil sample data"""
    return _data_collector.collect_sample(
        image_data, original_label, corrected_label, cnn_confidence,
        color_analysis, fertility_percent, depth_cm, num_layers,
        visualization_path=visualization_path
    )

def get_data_stats() -> Dict:
    """Get data collection statistics"""
    return _data_collector.get_collection_stats()

def export_training_data() -> str:
    """Export training data for retraining"""
    return _data_collector.export_training_data()

print("[DATA COLLECTION] Data collection system initialized")
print("[DATA COLLECTION] Ready to collect soil samples for retraining")
