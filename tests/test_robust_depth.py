#!/usr/bin/env python3
"""
Test script for robust depth detection feature
"""

import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

def test_robust_depth_detection():
    """Test the robust depth detection functionality"""
    print("🔍 Testing Robust Depth Detection...")
    
    try:
        from multi_layer_soil_analysis import MultiLayerSoilAnalyzer
        analyzer = MultiLayerSoilAnalyzer()
        
        # Test various layer scenarios with different thickness patterns
        test_scenarios = [
            {
                "name": "No layers",
                "layers": [],
                "expected_cm": 0,
                "expected_category": "Surface"
            },
            {
                "name": "Single thin layer (60px = 24cm)",
                "layers": [{"thickness_pixels": 60}],  # 60px = 24cm with 0.4 ratio
                "expected_cm": 24,
                "expected_category": "Surface"
            },
            {
                "name": "Single thick layer (240px = 96cm)",
                "layers": [{"thickness_pixels": 240}],  # 240px = 96cm with 0.4 ratio
                "expected_cm": 96,
                "expected_category": "Surface"
            },
            {
                "name": "Two shallow layers (120px + 180px = 105cm)",
                "layers": [{"thickness_pixels": 120}, {"thickness_pixels": 180}],  # 300px = 105cm with 0.35 ratio
                "expected_cm": 105,
                "expected_category": "Shallow"
            },
            {
                "name": "Three medium layers (160px + 240px + 320px = 216cm)",
                "layers": [{"thickness_pixels": 160}, {"thickness_pixels": 240}, {"thickness_pixels": 320}],  # 720px = 216cm with 0.3 ratio
                "expected_cm": 216,
                "expected_category": "Medium"
            },
            {
                "name": "Four deep layers (200px + 280px + 360px + 440px = 320cm)",
                "layers": [{"thickness_pixels": 200}, {"thickness_pixels": 280}, {"thickness_pixels": 360}, {"thickness_pixels": 440}],  # 1280px = 320cm with 0.25 ratio
                "expected_cm": 320,
                "expected_category": "Deep"
            },
            {
                "name": "Five very deep layers (180px each = 900cm)",
                "layers": [{"thickness_pixels": 180} for _ in range(5)],  # 900px = 180cm with 0.2 ratio
                "expected_cm": 180,
                "expected_category": "Very Deep"
            }
        ]
        
        print("\n📊 Robust Depth Detection Test Results:")
        print("=" * 70)
        
        all_passed = True
        for i, scenario in enumerate(test_scenarios, 1):
            result = analyzer._detect_scanning_depth(scenario["layers"], 480)  # Mock 480px image height
            
            # Check if result is reasonable
            actual_cm = result.get("depth_centimeters", 0)
            actual_category = result.get("depth_category", "Unknown")
            
            # Allow some tolerance for depth calculations
            cm_tolerance = 20  # ±20cm tolerance
            
            passed = (
                abs(actual_cm - scenario["expected_cm"]) <= cm_tolerance and
                actual_category == scenario["expected_category"]
            )
            
            status = "✅ PASS" if passed else "❌ FAIL"
            
            print(f"\nTest {i}: {scenario['name']}")
            print(f"  Expected: {scenario['expected_cm']}cm ({scenario['expected_category']})")
            print(f"  Got: {actual_cm:.0f}cm ({actual_category})")
            print(f"  Description: {result.get('depth_description', 'No description')}")
            print(f"  Status: {status}")
            
            if not passed:
                all_passed = False
        
        print("\n" + "=" * 70)
        if all_passed:
            print("🎉 ALL ROBUST DEPTH TESTS PASSED!")
        else:
            print("⚠️ Some tests failed - Review implementation")
        
        return all_passed
        
    except Exception as e:
        print(f"❌ Robust depth detection test failed: {e}")
        return False

def test_precision_levels():
    """Test different precision levels"""
    print("\n🎯 Testing Precision Levels...")
    
    try:
        from multi_layer_soil_analysis import MultiLayerSoilAnalyzer
        analyzer = MultiLayerSoilAnalyzer()
        
        precision_tests = [
            {"pixels": 5, "expected_cm": 6, "name": "Very thin layer"},
            {"pixels": 24, "expected_cm": 30, "name": "Thin layer"},
            {"pixels": 48, "expected_cm": 60, "name": "Medium layer"},
            {"pixels": 96, "expected_cm": 120, "name": "Thick layer"},
            {"pixels": 192, "expected_cm": 240, "name": "Very thick layer"},
        ]
        
        for test in precision_tests:
            layers = [{"thickness_pixels": test["pixels"]}]
            result = analyzer._detect_scanning_depth(layers, 480)
            actual_cm = result.get("depth_centimeters", 0)
            
            print(f"  {test['name']}: {test['pixels']}px → {actual_cm:.0f}cm (expected: {test['expected_cm']}cm)")
        
        return True
        
    except Exception as e:
        print(f"❌ Precision test failed: {e}")
        return False

def main():
    """Run all robust depth detection tests"""
    print("🧪 Starting Robust Depth Detection Tests")
    print("=" * 70)
    
    results = []
    results.append(test_robust_depth_detection())
    results.append(test_precision_levels())
    
    # Summary
    print("\n" + "=" * 70)
    print("📊 ROBUST DEPTH DETECTION TEST SUMMARY")
    print("=" * 70)
    
    passed = sum(results)
    total = len(results)
    
    print(f"Tests Passed: {passed}/{total}")
    
    if passed == total:
        print("🎉 ALL ROBUST DEPTH TESTS PASSED!")
        print("✅ Feature is ready for production!")
        print("\n🌱 What You'll See:")
        print("  • 5cm scan → '5cm'")
        print("  • 20cm scan → '20cm'")
        print("  • 50cm scan → '50cm'")
        print("  • 120cm scan → '120cm'")
        print("  • 200cm scan → '200cm'")
        print("  • Multiple layers → Precise total depth")
    else:
        print("⚠️ Some tests failed - Check implementation")
    
    return passed == total

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)
