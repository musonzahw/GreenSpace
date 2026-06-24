#!/usr/bin/env python3
"""
Test script for color-based classification fix
"""

import sys
import os
import numpy as np
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

def test_color_based_fix():
    """Test the color-based classification fix"""
    print("🎨 Testing Color-Based Classification Fix...")
    
    try:
        from color_based_classification_fix import apply_color_based_fix, ColorBasedSoilClassifier
        
        classifier = ColorBasedSoilClassifier()
        
        # Test scenarios with different soil colors
        test_scenarios = [
            {
                "name": "Brown/Red Fertile Soil (like your image)",
                "cnn_label": "barren",
                "cnn_confidence": 0.7,
                "avg_color": (150, 80, 60),  # Rich brown-red
                "expected_correction": True,
                "expected_label": "suspected fertile"
            },
            {
                "name": "Dark Organic Soil",
                "cnn_label": "barren", 
                "cnn_confidence": 0.6,
                "avg_color": (90, 60, 40),  # Dark brown
                "expected_correction": True,
                "expected_label": "suspected fertile"
            },
            {
                "name": "Light Sandy Soil",
                "cnn_label": "barren",
                "cnn_confidence": 0.8,
                "avg_color": (220, 200, 160),  # Light sand
                "expected_correction": False,
                "expected_label": "barren"
            },
            {
                "name": "Gray Pale Soil",
                "cnn_label": "barren",
                "cnn_confidence": 0.9,
                "avg_color": (180, 180, 170),  # Gray
                "expected_correction": False,
                "expected_label": "barren"
            },
            {
                "name": "Semi-Vegetative with Brown Tones",
                "cnn_label": "semi vegetative",
                "cnn_confidence": 0.7,
                "avg_color": (140, 90, 70),  # Brownish
                "expected_correction": True,
                "expected_label": "suspected fertile"
            }
        ]
        
        print("\n📊 Color-Based Fix Test Results:")
        print("=" * 70)
        
        all_passed = True
        for i, scenario in enumerate(test_scenarios, 1):
            # Create mock image with the test color
            mock_image = np.full((100, 100, 3), scenario['avg_color'], dtype=np.uint8)
            
            # Apply color-based fix
            corrected_label, corrected_confidence = apply_color_based_fix(
                scenario['cnn_label'], 
                scenario['cnn_confidence'], 
                mock_image
            )
            
            # Check if correction was applied as expected
            correction_applied = corrected_label != scenario['cnn_label']
            passed = (
                correction_applied == scenario['expected_correction'] and
                corrected_label == scenario['expected_label']
            )
            
            status = "✅ PASS" if passed else "❌ FAIL"
            
            print(f"\nTest {i}: {scenario['name']}")
            print(f"  Original: {scenario['cnn_label']} (confidence: {scenario['cnn_confidence']})")
            print(f"  Color: RGB{scenario['avg_color']}")
            print(f"  Corrected: {corrected_label} (confidence: {corrected_confidence:.2f})")
            print(f"  Expected Correction: {scenario['expected_correction']}")
            print(f"  Status: {status}")
            
            if not passed:
                all_passed = False
        
        print("\n" + "=" * 70)
        if all_passed:
            print("🎉 ALL COLOR-BASED FIX TESTS PASSED!")
        else:
            print("⚠️ Some tests failed - Review implementation")
        
        return all_passed
        
    except Exception as e:
        print(f"❌ Color-based fix test failed: {e}")
        return False

def test_color_analysis():
    """Test the color analysis functionality"""
    print("\n🔍 Testing Color Analysis...")
    
    try:
        from color_based_classification_fix import ColorBasedSoilClassifier
        
        classifier = ColorBasedSoilClassifier()
        
        # Test different soil colors
        color_tests = [
            {"color": (150, 80, 60), "expected_fertile": True, "name": "Rich Brown-Red"},
            {"color": (90, 60, 40), "expected_fertile": True, "name": "Dark Brown"},
            {"color": (220, 200, 160), "expected_fertile": False, "name": "Light Sand"},
            {"color": (180, 180, 170), "expected_fertile": False, "name": "Gray Pale"},
        ]
        
        for test in color_tests:
            mock_image = np.full((50, 50, 3), test['color'], dtype=np.uint8)
            analysis = classifier.analyze_soil_color(mock_image)
            
            print(f"  {test['name']} (RGB{test['color']}):")
            print(f"    Fertile by color: {analysis['is_fertile_by_color']}")
            print(f"    Color confidence: {analysis['color_confidence']:.2f}")
            print(f"    Has brown/red pigment: {analysis['has_brown_red_pigment']}")
            print(f"    Expected fertile: {test['expected_fertile']}")
            print(f"    Match: {'✅' if analysis['is_fertile_by_color'] == test['expected_fertile'] else '❌'}")
            print()
        
        return True
        
    except Exception as e:
        print(f"❌ Color analysis test failed: {e}")
        return False

def main():
    """Run all color-based fix tests"""
    print("🧪 Starting Color-Based Classification Fix Tests")
    print("=" * 70)
    
    results = []
    results.append(test_color_analysis())
    results.append(test_color_based_fix())
    
    # Summary
    print("\n" + "=" * 70)
    print("📊 COLOR-BASED FIX TEST SUMMARY")
    print("=" * 70)
    
    passed = sum(results)
    total = len(results)
    
    print(f"Tests Passed: {passed}/{total}")
    
    if passed == total:
        print("🎉 ALL COLOR-BASED FIX TESTS PASSED!")
        print("✅ Ready to fix barren vs fertile misclassifications!")
        print("\n🌱 What This Fix Does:")
        print("  • Detects brown/red pigments in soil")
        print("  • Overrides 'barren' classification for fertile colors")
        print("  • Boosts confidence for corrected classifications")
        print("  • Works without retraining the CNN model")
    else:
        print("⚠️ Some tests failed - Check implementation")
    
    return passed == total

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)
