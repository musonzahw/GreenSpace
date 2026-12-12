#!/usr/bin/env python3
"""
Test the data collection system
"""

import os
import sys
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

def test_data_collection():
    """Test data collection functionality"""
    print("🧪 Testing Data Collection System...")
    
    try:
        from data_collection import collect_soil_sample, get_data_stats, SoilDataCollector
        import numpy as np
        
        # Create test data
        test_image_data = b"fake_image_data_for_testing"
        color_analysis = {
            'avg_color': (140.5, 85.2, 60.1),
            'is_fertile_by_color': True,
            'has_brown_red_pigment': True,
            'has_rich_organic_color': True,
            'color_confidence': 1.0
        }
        
        # Test sample collection
        sample_id = collect_soil_sample(
            image_data=test_image_data,
            original_label="barren",
            corrected_label="suspected fertile",
            cnn_confidence=0.95,
            color_analysis=color_analysis,
            fertility_percent=85.5,
            depth_cm=25.0,
            num_layers=3
        )
        
        print(f"✅ Sample collected: {sample_id}")
        
        # Test statistics
        stats = get_data_stats()
        print(f"✅ Statistics: {stats['total_samples']} samples, {stats['corrections']} corrections")
        
        # Test data manager
        from data_manager import SoilDataManager
        manager = SoilDataManager()
        
        recent_samples = manager.view_recent_samples(5)
        print(f"✅ Recent samples: {len(recent_samples)}")
        
        print("🎉 Data collection system working correctly!")
        return True
        
    except Exception as e:
        print(f"❌ Test failed: {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == "__main__":
    success = test_data_collection()
    sys.exit(0 if success else 1)
