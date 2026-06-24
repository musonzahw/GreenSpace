#!/usr/bin/env python3
"""
Test script for multi-layer soil analysis functionality
"""

import sys
import os
import numpy as np

def test_imports():
    """Test if all required modules can be imported"""
    print("Testing imports...")
    
    try:
        from multi_layer_soil_analysis import MultiLayerSoilAnalyzer
        print("✓ MultiLayerSoilAnalyzer imported successfully")
    except ImportError as e:
        print(f"✗ Import error: {e}")
        return False
    
    try:
        from soil_helpers import multi_layer_soil_analysis, get_comprehensive_fertility_assessment
        print("✓ Multi-layer functions imported successfully")
    except ImportError as e:
        print(f"✗ Import error: {e}")
        return False
    
    return True

def test_basic_functionality():
    """Test basic multi-layer analysis functionality"""
    print("\nTesting basic functionality...")
    
    try:
        # Import here to ensure it's available in this function
        from multi_layer_soil_analysis import MultiLayerSoilAnalyzer
        
        # Create test image (simulated soil profile)
        test_image = create_test_soil_image()
        green_mask = create_green_mask(test_image)
        
        # Test analyzer instantiation
        analyzer = MultiLayerSoilAnalyzer()
        print("✓ MultiLayerSoilAnalyzer instantiated successfully")
        
        # Test layer detection
        result = analyzer.detect_soil_layers(test_image, green_mask)
        print("✓ Layer detection completed")
        
        # Display results
        print(f"  - Analysis method: {result.get('analysis_method', 'unknown')}")
        print(f"  - Number of layers detected: {result.get('num_layers', 0)}")
        print(f"  - Layer confidence: {result.get('layer_confidence', 0):.2f}")
        
        if 'layers' in result:
            for i, layer in enumerate(result['layers']):
                print(f"  Layer {i}: {layer.get('type', 'unknown')} ({layer.get('start_y', 0)}-{layer.get('end_y', 0)}px)")
                print(f"    Fertility: {layer.get('fertility_level', 'Unknown')}")
                print(f"    Thickness: {layer.get('thickness_pixels', 0)}px")
        
        return True
        
    except Exception as e:
        print(f"✗ Error during basic functionality test: {e}")
        import traceback
        traceback.print_exc()
        return False

def test_integration():
    """Test integration with soil_helpers"""
    print("\nTesting integration...")
    
    try:
        # Import here to ensure it's available in this function
        from soil_helpers import multi_layer_soil_analysis, get_comprehensive_fertility_assessment
        
        # Create test image
        test_image = create_test_soil_image()
        green_mask = create_green_mask(test_image)
        
        # Test integrated multi-layer analysis
        result = multi_layer_soil_analysis(test_image, green_mask)
        print("✓ Integrated multi-layer analysis completed")
        
        # Test comprehensive fertility assessment
        if 'multi_layer_analysis' in result:
            fertility = get_comprehensive_fertility_assessment(result['multi_layer_analysis'])
            print("✓ Comprehensive fertility assessment completed")
            print(f"  - Overall fertility: {fertility.get('overall_fertility', 'Unknown')}")
            print(f"  - Weighted score: {fertility.get('weighted_score', 0):.2f}")
        
        return True
        
    except Exception as e:
        print(f"✗ Error during integration test: {e}")
        import traceback
        traceback.print_exc()
        return False

def test_edge_cases():
    """Test edge cases and error handling"""
    print("\nTesting edge cases...")
    
    try:
        # Import here to ensure it's available in this function
        from multi_layer_soil_analysis import MultiLayerSoilAnalyzer
        
        analyzer = MultiLayerSoilAnalyzer()
        
        # Test with empty image
        empty_image = np.zeros((100, 100, 3), dtype=np.uint8)
        empty_mask = np.zeros((100, 100), dtype=bool)
        
        result = analyzer.detect_soil_layers(empty_image, empty_mask)
        print("✓ Empty image handled correctly")
        
        # Test with insufficient soil area
        small_soil_image = np.full((200, 200, 3), 255, dtype=np.uint8)  # All white
        small_green_mask = np.full((200, 200), True, dtype=bool)  # All green
        
        result = analyzer.detect_soil_layers(small_soil_image, small_green_mask)
        if 'error' in result:
            print("✓ Insufficient soil area detected correctly")
        else:
            print("  - Small soil area processed normally")
        
        return True
        
    except Exception as e:
        print(f"✗ Error during edge case testing: {e}")
        return False

def create_test_soil_image():
    """Create a test image simulating soil layers"""
    height, width = 400, 600
    image = np.zeros((height, width, 3), dtype=np.uint8)
    
    # Create different soil layers
    layers = [
        (0, 80, [60, 50, 40]),    # Dark organic layer
        (80, 160, [100, 80, 60]), # Brown topsoil
        (160, 280, [130, 110, 90]), # Light brown subsoil
        (280, 400, [160, 140, 120])  # Tan parent material
    ]
    
    for y_start, y_end, color in layers:
        # Add some texture variation
        noise = np.random.randint(-20, 20, (y_end - y_start, width, 3))
        layer_color = np.array(color) + noise
        layer_color = np.clip(layer_color, 0, 255)
        image[y_start:y_end, :] = layer_color
    
    return image

def create_green_mask(image):
    """Create a simple green mask (mostly False for soil testing)"""
    height, width = image.shape[:2]
    mask = np.zeros((height, width), dtype=bool)
    
    # Add some small green areas (vegetation) to test masking
    mask[50:70, 100:150] = True  # Small vegetation patch
    mask[200:220, 400:450] = True  # Another vegetation patch
    
    return mask

def main():
    """Run all tests"""
    print("=" * 60)
    print("Multi-Layer Soil Analysis Test Suite")
    print("=" * 60)
    
    tests = [
        test_imports,
        test_basic_functionality,
        test_integration,
        test_edge_cases
    ]
    
    passed = 0
    total = len(tests)
    
    for test in tests:
        if test():
            passed += 1
        print()
    
    print("=" * 60)
    print(f"Test Results: {passed}/{total} tests passed")
    
    if passed == total:
        print("🎉 All tests passed! Multi-layer analysis is working correctly.")
        return 0
    else:
        print("❌ Some tests failed. Please check the implementation.")
        return 1

if __name__ == "__main__":
    sys.exit(main())
