#!/usr/bin/env python3
"""
Test script to verify multi-layer analysis fix
"""

import sys
import os
import numpy as np
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

def test_multilayer_analysis():
    """Test the multi-layer analysis fix"""
    print("🔧 Testing Multi-Layer Analysis Fix...")
    
    try:
        from multi_layer_soil_analysis import MultiLayerSoilAnalyzer
        analyzer = MultiLayerSoilAnalyzer()
        
        # Create test image
        test_image = np.random.randint(0, 255, (100, 100, 3), dtype=np.uint8)
        
        # Test multi-layer analysis
        result = analyzer.detect_soil_layers(test_image)
        
        print("✅ Multi-layer analysis test passed!")
        print(f"Layers detected: {result.get('num_layers', 0)}")
        print(f"Scanning depth: {result.get('scanning_depth', {}).get('depth_category', 'Unknown')}")
        
        return True
        
    except Exception as e:
        print(f"❌ Multi-layer analysis test failed: {e}")
        return False

if __name__ == "__main__":
    success = test_multilayer_analysis()
    sys.exit(0 if success else 1)
